-- video_slot_available(): turn the per-day failure cap into a rolling cool-down.
--
-- Why: on 2026-12-10 twelve renders failed between 12:00 and 12:36 (Edge-TTS throttling). The old rule
-- "12 failed jobs since local midnight => no slot until tomorrow" then switched the pipeline off for the evening,
-- prime and late windows even though 75 eligible articles were waiting and the outage was long over.
-- A provider outage is temporary; a cap that lasts until midnight turns it into a lost day.
--
-- What changes (and only this): failures are counted over the last `failed_window` (2 h) instead of the whole local day.
--   * still a circuit breaker: 12 failures inside 2 h stop new claims, which also gives a throttled TTS provider time to recover;
--   * self-healing: once those failures are older than 2 h the pipeline resumes by itself;
--   * spend stays bounded: day cap (10 good jobs), window quota, 3 attempts per article per 24 h (video_job_due) and the
--     slot_due wake budget (48 pings / 24 h, render_wake_if_work) are untouched.
-- Rollback: re-create the function with `count(*) filter (where status = 'failed')` over the whole day.
create or replace function public.video_slot_available(p_ignore_window boolean default false)
 returns boolean
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  day_start     timestamptz := date_trunc('day', timezone('Asia/Dhaka', now())) at time zone 'Asia/Dhaka';
  hr            integer     := extract(hour from timezone('Asia/Dhaka', now()))::integer;
  w             record;
  day_active    integer;
  recent_failed integer;
  win_used      integer;
  day_cap       constant integer  := 10;
  failed_cap    constant integer  := 12;
  failed_window constant interval := interval '2 hours';
begin
  select count(*) filter (where status <> 'failed' and created_at >= day_start),
         count(*) filter (where status = 'failed' and created_at > now() - failed_window)
    into day_active, recent_failed
    from public.video_generation_jobs
   where created_at >= least(day_start, now() - failed_window);
  if day_active >= day_cap or recent_failed >= failed_cap then return false; end if;
  if p_ignore_window then return true; end if;

  select * into w
    from public.video_peak_windows
   where enabled and quota > 0 and hr >= start_hour and hr < end_hour
   order by start_hour
   limit 1;
  if not found then return false; end if;

  select count(*) into win_used
    from public.video_generation_jobs
   where status <> 'failed'
     and created_at >= day_start + make_interval(hours => w.start_hour)
     and created_at <  day_start + make_interval(hours => w.end_hour);
  return win_used < w.quota;
end $function$;
