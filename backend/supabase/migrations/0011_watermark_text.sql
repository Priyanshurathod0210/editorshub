-- =====================================================================
-- 0011_watermark_text.sql: the editor's own watermark line.
--
-- Review previews carry one moving line of text plus a timecode. By
-- default the line reads "<STUDIO NAME> · WATERMARKED REVIEW COPY"; an
-- editor can replace it with their own words from Settings. Null means
-- the default. The worker reads it with the service role when it renders
-- a preview, and writes it into a file for ffmpeg, so it is never parsed
-- as filter syntax.
-- =====================================================================

alter table editors add column watermark_text text
  check (watermark_text is null or (
    length(btrim(watermark_text)) between 1 and 80
    and watermark_text !~ '[[:cntrl:]]'
  ));

grant update (watermark_text) on editors to authenticated;
