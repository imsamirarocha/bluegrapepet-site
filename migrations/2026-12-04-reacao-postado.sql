-- Colunas "Reação do cliente" e "Postado" (rodar uma vez no Supabase > SQL Editor)
alter table public.conversations drop constraint if exists conversations_status_check;
alter table public.conversations add constraint conversations_status_check
  check (status in ('nova','respondi','pagou','desenhando','entregue','reacao','postado','arquivada'));
alter table public.conversations add column if not exists reacted_at timestamptz;
alter table public.conversations add column if not exists posted_at timestamptz;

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
