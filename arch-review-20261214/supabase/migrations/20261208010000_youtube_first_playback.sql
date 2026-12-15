-- YouTube-first playback.
--
-- Problem: the delivery worker records the YouTube upload only inside videos.platform_posted->'youtube', while the website
-- player reads videos.youtube_id / embed_url. Every row had youtube_id NULL, so the site streamed the temporary Supabase
-- Storage copy (private bucket, signed URLs) and would break the moment that copy is purged.
--
-- This migration makes the YouTube receipt authoritative:
--   1. videos_sync_youtube_ref(): on INSERT or on any write of platform_posted, copy a PUBLIC, well-formed YouTube video id into
--      youtube_id (+ privacy-enhanced embed_url). Only ever sets values; never clears them, so a later receipt rewrite cannot
--      un-publish a video.
--   2. Backfill of existing rows by re-writing platform_posted to itself (fires the trigger; require_video_quality_approval()
--      returns early because status/article_id do not change).
--   3. videos.storage_purged_at: set by scripts/pipeline/storage-retention.mjs when the Storage copy has been deleted.
-- Idempotent: safe to run more than once.

ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS storage_purged_at timestamptz;

CREATE OR REPLACE FUNCTION public.videos_sync_youtube_ref()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  yid text := NEW.platform_posted #>> '{youtube,id}';
  privacy text := lower(COALESCE(NEW.platform_posted #>> '{youtube,privacy}', ''));
BEGIN
  IF yid ~ '^[A-Za-z0-9_-]{11}$' AND privacy = 'public' THEN
    NEW.youtube_id := yid;
    NEW.embed_url := 'https://www.youtube-nocookie.com/embed/' || yid;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS videos_sync_youtube_ref ON public.videos;
CREATE TRIGGER videos_sync_youtube_ref
  BEFORE INSERT OR UPDATE OF platform_posted ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.videos_sync_youtube_ref();

-- Backfill (fires the trigger above).
UPDATE public.videos
   SET platform_posted = platform_posted
 WHERE (youtube_id IS NULL OR youtube_id = '')
   AND platform_posted #>> '{youtube,id}' IS NOT NULL;
