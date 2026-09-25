-- =====================================================================
-- 0005_shop_downloads.sql — atomic, capped, expiring shop downloads.
-- =====================================================================
create or replace function consume_order_download(p_token_hash text)
returns table (order_id uuid, editor_id uuid, file_path text, title text, remaining int)
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  update orders
     set download_count = download_count + 1
   where download_token_hash = p_token_hash
     and status = 'paid'
     and download_expires_at > now()
     and download_count < max_downloads
  returning * into o;
  if not found then return; end if;
  return query
    select o.id, o.editor_id, p.file_path, p.title, o.max_downloads - o.download_count
      from products p where p.id = o.product_id;
end $$;

revoke execute on function public.consume_order_download(text) from public, anon, authenticated;
grant execute on function public.consume_order_download(text) to service_role;
