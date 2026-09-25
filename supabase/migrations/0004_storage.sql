-- =====================================================================
-- 0004_storage.sql — buckets. Every upload goes through a short-lived
-- signed upload URL minted server-side after an ownership check, and every
-- private read goes through a short-lived signed URL. So there are no
-- storage.objects policies for anon/authenticated at all: the only direct
-- access is public reads of the public-assets bucket.
--
--   masters        private  full-quality source files (the thing clients pay for)
--   previews       private  ffmpeg burned-in watermarked 720p previews + posters
--   public-assets  public   avatars, portfolio thumbnails, shop covers
--   shop-files     private  digital products
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('masters', 'masters', false, null),
  ('previews', 'previews', false, null),
  ('public-assets', 'public-assets', true, 20971520),
  ('shop-files', 'shop-files', false, null)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit;
