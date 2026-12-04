-- Apagar fotos depois de postado + números de uso (rodar uma vez no Supabase > SQL Editor)
alter table public.conversations add column if not exists photos_deleted_at timestamptz;

-- Só totais (bytes), sem nenhum dado de cliente. Usado pelo aviso do quadro e pela checagem automática.
create or replace function public.usage_stats() returns json
language sql stable security definer set search_path = public, storage as $$
  select json_build_object(
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects where bucket_id = 'chat'),
    'db_bytes', pg_database_size(current_database()));
$$;
grant execute on function public.usage_stats() to anon, authenticated;

select public.usage_stats();
