-- Blue Grape Pet: banco de dados do chat de encomendas.
-- Cole tudo no Supabase > SQL Editor > New query > Run. Pode rodar uma vez só.

create extension if not exists pgcrypto;

-- Quem é administradora (a Sami)
create table if not exists public.admins (uid uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admins where uid = auth.uid());
$$;

-- Configurações (nome, boas-vindas, preço, dados da Wise)
create table if not exists public.settings (key text primary key, value text not null default '', public boolean not null default false);
alter table public.settings enable row level security;
create policy "settings read" on public.settings for select using (public or public.is_admin());
create policy "settings admin write" on public.settings for all using (public.is_admin()) with check (public.is_admin());
insert into public.settings(key,value,public) values
 ('artist_name','Blue Grape Pet',true),
 ('tagline','Pet portraits, hand drawn',true),
 ('greeting','Hi! Thank you for reaching out 💜 Send me a photo of your pet and tell me their name. I reply in order, so I''ll get to you as soon as I can!',true),
 ('price','20',false),
 ('payment_info','Wise
Name: [your name]
Email: [your Wise email]

Please send the receipt here after paying.',false)
on conflict (key) do nothing;

-- Conversas (um cartão do quadro = uma conversa)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  client_uid uuid not null unique default auth.uid(),
  name text not null check (char_length(name) between 1 and 60),
  handle text check (char_length(handle) <= 60),
  platform text not null default 'ig' check (platform in ('ig','tt','fb','outro')),
  status text not null default 'nova' check (status in ('nova','respondi','pagou','desenhando','entregue','reacao','postado','arquivada')),
  created_at timestamptz not null default now(),
  last_msg_at timestamptz,
  last_preview text,
  unread_admin boolean not null default false,
  invited_at timestamptz,   -- quando a Sami mandou o pagamento
  paid_at timestamptz,      -- quando o cliente mandou o comprovante (decide a fila)
  delivered_at timestamptz,
  reacted_at timestamptz,   -- quando o cliente respondeu depois da entrega (ordem da coluna Reação)
  posted_at timestamptz,    -- quando a Sami mandou o link do reels
  photos_deleted_at timestamptz  -- fotos apagadas (7 dias depois de postado) pra economizar espaço
);
alter table public.conversations enable row level security;
create policy "conv client read" on public.conversations for select using (client_uid = auth.uid() or public.is_admin());
create policy "conv client create" on public.conversations for insert to authenticated
  with check (client_uid = auth.uid() and status = 'nova' and invited_at is null and paid_at is null);
create policy "conv admin update" on public.conversations for update using (public.is_admin()) with check (public.is_admin());
create policy "conv admin delete" on public.conversations for delete using (public.is_admin());

-- Mensagens
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender text not null check (sender in ('client','artist')),
  kind text not null default 'text' check (kind in ('text','image','payment_request','receipt')),
  body text check (char_length(body) <= 4000),
  image_path text,
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages(conversation_id, created_at);
alter table public.messages enable row level security;
create policy "msg read" on public.messages for select using (
  public.is_admin() or exists(select 1 from public.conversations c where c.id = conversation_id and c.client_uid = auth.uid()));
create policy "msg client send" on public.messages for insert to authenticated with check (
  sender = 'client' and kind in ('text','image')
  and exists(select 1 from public.conversations c where c.id = conversation_id and c.client_uid = auth.uid()));
create policy "msg admin send" on public.messages for insert to authenticated with check (
  public.is_admin() and sender = 'artist' and kind in ('text','image'));

-- Atualiza o cartão quando chega mensagem
create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set
    last_msg_at = new.created_at,
    last_preview = case new.kind when 'image' then '📷 Foto' when 'receipt' then '🧾 Comprovante'
                   when 'payment_request' then '💳 Pagamento enviado' else left(coalesce(new.body,''),120) end,
    unread_admin = case when new.sender = 'client' then true else unread_admin end,
    reacted_at = case when new.sender = 'client' and status = 'entregue' then coalesce(reacted_at, new.created_at) else reacted_at end,
    status = case
      when new.sender = 'artist' and status = 'nova' then 'respondi'
      when new.sender = 'client' and status = 'arquivada' and new.kind <> 'receipt' then 'nova'  -- arquivado voltou a falar
      when new.sender = 'client' and status = 'entregue' then 'reacao'                          -- respondeu depois da entrega
      else status end
  where id = new.conversation_id;
  return new;
end $$;
drop trigger if exists trg_on_message on public.messages;
create trigger trg_on_message after insert on public.messages for each row execute function public.on_message();

-- Sami manda o pagamento (só ela)
create or replace function public.send_payment_request(conv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p text; i text;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select value into p from public.settings where key = 'price';
  select value into i from public.settings where key = 'payment_info';
  update public.conversations set invited_at = coalesce(invited_at, now()) where id = conv;
  insert into public.messages(conversation_id, sender, kind, body)
    values (conv, 'artist', 'payment_request', json_build_object('price', coalesce(p,'20'), 'info', coalesce(i,''))::text);
end $$;

-- Cliente manda o comprovante: só depois que a Sami mandou o pagamento.
-- O horário vem do servidor, então ninguém fura a fila.
create or replace function public.submit_receipt(conv uuid, path text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.conversations;
begin
  select * into c from public.conversations where id = conv and client_uid = auth.uid();
  if c.id is null then raise exception 'not allowed'; end if;
  if c.invited_at is null then raise exception 'payment not requested yet'; end if;
  if path is null or split_part(path,'/',1) <> conv::text then raise exception 'bad path'; end if;
  if c.paid_at is null then
    update public.conversations set paid_at = now(),
      status = case when status in ('nova','respondi','arquivada') then 'pagou' else status end
    where id = conv;
  end if;
  insert into public.messages(conversation_id, sender, kind, image_path) values (conv, 'client', 'receipt', path);
end $$;
revoke execute on function public.submit_receipt(uuid,text) from anon;
revoke execute on function public.send_payment_request(uuid) from anon;

-- Tempo real (o quadro e o chat atualizam sozinhos)
alter publication supabase_realtime add table public.messages, public.conversations;

-- Fotos (privadas: cada cliente só vê as da própria conversa)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat','chat',false, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'])
on conflict (id) do nothing;
create policy "chat upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat' and (public.is_admin() or exists(
    select 1 from public.conversations c where c.id::text = (storage.foldername(objects.name))[1] and c.client_uid = auth.uid())));
create policy "chat read" on storage.objects for select to authenticated using (
  bucket_id = 'chat' and (public.is_admin() or exists(
    select 1 from public.conversations c where c.id::text = (storage.foldername(objects.name))[1] and c.client_uid = auth.uid())));
create policy "chat admin delete" on storage.objects for delete to authenticated using (bucket_id = 'chat' and public.is_admin());


-- Só totais (bytes), sem nenhum dado de cliente. Usado pelo aviso do quadro e pela checagem automática.
create or replace function public.usage_stats() returns json
language sql stable security definer set search_path = public, storage as $$
  select json_build_object(
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects where bucket_id = 'chat'),
    'db_bytes', pg_database_size(current_database()));
$$;
grant execute on function public.usage_stats() to anon, authenticated;


-- DEPOIS de criar o seu usuário em Authentication > Users, rode esta linha trocando o e-mail:
-- insert into public.admins(uid) select id from auth.users where email = 'SEU-EMAIL-AQUI';
