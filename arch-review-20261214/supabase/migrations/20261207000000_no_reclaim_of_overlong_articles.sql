-- Do not hand the same article straight back to the renderer after a `narration_too_long` failure.
--
-- claim_reviewed_video_job() and video_job_due() already skip an article for 24 h after `article_too_short_for_video%` or
-- `duplicate_story_or_script%`. `narration_too_long%` was missing, so the failed article was claimed again at once (and again on
-- every later 5-minute cycle up to the 3-attempts-per-24h limit), spending TTS credits and failed-job slots (cap 12/day) each time.
-- On 2026-12-06 23:00 the immediate re-claim also left a job "processing" until its 25-minute lease expired (fixed in
-- continuity.mjs: the repeat claim is now released).
--
-- Only the exclusion list changes; everything else is the definition that was live before this migration.
-- Rollback = remove `or j.error_message like 'narration_too_long%'` from both functions.

create or replace function public.claim_reviewed_video_job(p_article_id uuid default null::uuid)
 returns table(article_id uuid, job_id uuid, claim_token uuid)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare chosen uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(73920511);
  if not public.video_slot_available(p_article_id is not null) then return; end if;
  select a.id into chosen from public.articles a
   where a.status = 'published' and length(a.content_bn) > 200
     and public.video_gate_basis(a.id) is not null
     and coalesce(a.source_published_at, a.published_at) between now() - interval '24 hours' and now() + interval '5 minutes'
     and (p_article_id is null or a.id = p_article_id)
     and not exists (select 1 from public.videos v where v.article_id = a.id)
     and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status in ('queued','processing','needs_review'))
     and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status = 'failed'
                       and j.created_at > now() - interval '24 hours'
                       and (j.error_message like 'article_too_short_for_video%' or j.error_message like 'duplicate_story_or_script%'
                            or j.error_message like 'narration_too_long%'))
     and (select count(*) from public.video_generation_jobs j where j.article_id = a.id and j.created_at > now() - interval '24 hours') < 3
   order by a.published_at desc nulls last, a.id
   for update of a skip locked
   limit 1;
  if chosen is null then return; end if;
  return query select * from public.claim_video_generation_job(chosen);
end $function$;

create or replace function public.video_job_due()
 returns boolean
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  hr integer := extract(hour from timezone('Asia/Dhaka', now()))::integer;
  day_start timestamptz := date_trunc('day', timezone('Asia/Dhaka', now())) at time zone 'Asia/Dhaka';
  w record; last_in_window timestamptz; gap interval;
begin
  if not public.video_slot_available(false) then return false; end if;
  select * into w from public.video_peak_windows where enabled and quota > 0 and hr >= start_hour and hr < end_hour order by start_hour limit 1;
  if not found then return false; end if;
  -- Spread the window quota across the window instead of firing every slot at its first minute (20% jitter allowance).
  gap := make_interval(secs => floor(((w.end_hour - w.start_hour) * 3600.0 / w.quota) * 0.8)::integer);
  select max(created_at) into last_in_window from public.video_generation_jobs
   where status <> 'failed' and created_at >= day_start + make_interval(hours => w.start_hour) and created_at < day_start + make_interval(hours => w.end_hour);
  if last_in_window is not null and now() < last_in_window + gap then return false; end if;
  return exists (
    select 1 from public.articles a
     where a.status = 'published' and length(a.content_bn) > 200
       and public.video_gate_basis(a.id) is not null
       and coalesce(a.source_published_at, a.published_at) between now() - interval '24 hours' and now() + interval '5 minutes'
       and not exists (select 1 from public.videos v where v.article_id = a.id)
       and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status in ('queued','processing','needs_review'))
       and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status = 'failed' and j.created_at > now() - interval '24 hours'
                         and (j.error_message like 'article_too_short_for_video%' or j.error_message like 'duplicate_story_or_script%'
                              or j.error_message like 'narration_too_long%'))
       and (select count(*) from public.video_generation_jobs j where j.article_id = a.id and j.created_at > now() - interval '24 hours') < 3);
end $function$;
