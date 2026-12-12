import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** A well-formed YouTube video id (11 URL-safe characters); anything else is ignored rather than interpolated into an embed URL. */
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function getSupabase() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Server-side Supabase credentials are not configured');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}


export async function readPublishedVideos(articleId: string | null = null, limit = 20) {
    const supabase = getSupabase();

    // Query only columns that exist in the production videos schema (is_live/view_count/published_at do not).
    // youtube_id is mirrored from the delivery receipt by the videos_sync_youtube_ref trigger
    // (supabase/migrations/20261208010000_youtube_first_playback.sql).
    let videosQuery = supabase
      .from('videos')
      .select('id, article_id, title_bn, title_en, description_bn, category_key, thumbnail_url, video_url, youtube_id, duration_sec, duration_seconds, status, created_at')
      .eq('status', 'published');
    if (articleId) videosQuery = videosQuery.eq('article_id', articleId);

    const { data: videos, error } = await videosQuery
      .order('created_at', { ascending: false })
      .limit(articleId ? 1 : limit);
    if (error) throw error;
    const ids = (videos || []).map((video) => video.id);
    const { data: jobs, error: jobsError } = ids.length
      ? await supabase.from('video_generation_jobs').select('video_id, render_path')
          .in('video_id', ids).not('render_path', 'is', null)
          .order('updated_at', { ascending: false })
      : { data: [], error: null };
    if (jobsError) console.error('Video job lookup failed:', jobsError.code);
    const pathByVideo = new Map<string, string>();
    for (const job of jobs || []) if (job.video_id && job.render_path && !pathByVideo.has(job.video_id)) pathByVideo.set(job.video_id, job.render_path);

    const items = await Promise.all((videos || []).map(async (video) => {
      // YouTube is the permanent copy: a video with a valid id plays from YouTube and never touches Storage, so the website
      // keeps working after the temporary Supabase/Render files are purged (scripts/pipeline/storage-retention.mjs).
      const youtubeId = typeof video.youtube_id === 'string' && YOUTUBE_ID.test(video.youtube_id) ? video.youtube_id : undefined;
      const storagePath = pathByVideo.get(video.id);
      let playbackUrl = youtubeId ? undefined : video.video_url || undefined;
      if (!youtubeId && storagePath) {
        const { data: signed, error: signedError } = await supabase.storage.from('reels').createSignedUrl(storagePath, 3600);
        if (signedError) return null;
        playbackUrl = signed.signedUrl;
      }
      return {
        id: video.id,
        title_bn: video.title_bn,
        title_en: video.title_en || '',
        description: video.description_bn || '',
        category: video.category_key || '',
        thumbnail_url: video.thumbnail_url || undefined,
        video_url: playbackUrl,
        embed_url: undefined,
        youtube_id: youtubeId,
        // Rendered by our pipeline (a job holds its render_path) = a 1080x1920 Short: the player must not letterbox it in 16:9.
        vertical: Boolean(storagePath),
        duration_sec: video.duration_sec || video.duration_seconds || 0,
        is_live: video.status === 'live',
        view_count: 0,
        published_at: video.created_at,
      };
    }));

    const playable = items.filter((item): item is NonNullable<typeof item> => item !== null && Boolean(item.youtube_id || item.video_url));
  return playable;
}
