-- Capacity fix for the Render free-tier wake cron (job `bvai-render-wake`, every 5 min).
--
-- Before: slot_due, job_active and delivery_pending pings all shared ONE 96-per-24h budget and a keep-alive ping went out on every
-- cron tick. Three delivery rows that nobody polled (see run-bvai.sh) produced 68 of 85 pings by 14:05 Dhaka, so the evening/prime
-- video slots (17-23h) would have hit `budget_exhausted` and never woken the renderer.
--
-- After:
--   * slot_due     : never throttled (a due slot must wake the renderer at once); own budget of 48 per 24 h.
--   * job_active / delivery_pending ("keep-alive"): at most one ping per 9 min (Render sleeps after 15 min idle, so a ping every
--     ~10 min keeps it awake), own budget of 96 per 24 h.
--   * delivery_pending only counts rows the worker can actually claim (queued/retrying, next_attempt_at reached, attempt_count < 5)
--     or that are processing; rows in back-off or past the retry limit no longer wake the service for nothing.
--   * p_force still bypasses every limit.
--
-- Rollback = re-run the previous definition below.
--
-- create or replace function public.render_wake_if_work(p_force boolean default false)
--  returns jsonb language plpgsql security definer set search_path to ''
-- as $f$
-- declare c_render_url constant text := 'https://bvai-70v0.onrender.com'; c_budget constant integer := 96; v_reason text; v_req bigint; v_recent integer;
-- begin
--   if p_force then v_reason := 'forced';
--   elsif public.video_job_due() then v_reason := 'slot_due';
--   elsif exists (select 1 from public.video_generation_jobs j where j.status in ('queued','processing') and j.updated_at > pg_catalog.now() - interval '30 minutes') then v_reason := 'job_active';
--   elsif exists (select 1 from public.video_delivery_outbox o where o.status in ('queued','processing','retrying') and o.created_at > pg_catalog.now() - interval '24 hours') then v_reason := 'delivery_pending';
--   else return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'idle'); end if;
--   select pg_catalog.count(*) into v_recent from public.render_wake_log w where w.at > pg_catalog.now() - interval '24 hours';
--   if v_recent >= c_budget and not p_force then return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'budget_exhausted', 'wake_pings_24h', v_recent); end if;
--   select net.http_get(url := c_render_url || '/api/health', timeout_milliseconds := 60000) into v_req;
--   insert into public.render_wake_log (reason, request_id) values (v_reason, v_req);
--   delete from public.render_wake_log w where w.at < pg_catalog.now() - interval '3 days';
--   return pg_catalog.jsonb_build_object('pinged', true, 'reason', v_reason, 'request_id', v_req);
-- end $f$;

create or replace function public.render_wake_if_work(p_force boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c_render_url constant text := 'https://bvai-70v0.onrender.com'; -- public service URL (not a secret)
  c_slot_budget constant integer := 48;       -- slot_due pings per rolling 24 h (<= ~4 h awake at 5-min spacing)
  c_keepalive_budget constant integer := 96;  -- job_active + delivery_pending pings per rolling 24 h (<= ~16 h awake at 10-min spacing)
  c_keepalive_gap constant interval := interval '9 minutes';
  v_reason text;
  v_req bigint;
  v_recent integer;
  v_last timestamptz;
begin
  if p_force then
    v_reason := 'forced';
  elsif public.video_job_due() then
    v_reason := 'slot_due';
  elsif exists (select 1 from public.video_generation_jobs j
                 where j.status in ('queued', 'processing') and j.updated_at > pg_catalog.now() - interval '30 minutes') then
    v_reason := 'job_active';
  elsif exists (select 1 from public.video_delivery_outbox o
                 where o.created_at > pg_catalog.now() - interval '24 hours'
                   and (o.status = 'processing'
                        or (o.status in ('queued', 'retrying') and o.next_attempt_at <= pg_catalog.now() and o.attempt_count < 5))) then
    v_reason := 'delivery_pending';
  else
    return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'idle');
  end if;

  if not p_force then
    if v_reason = 'slot_due' then
      select pg_catalog.count(*) into v_recent from public.render_wake_log w
       where w.reason = 'slot_due' and w.at > pg_catalog.now() - interval '24 hours';
      if v_recent >= c_slot_budget then
        return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'budget_exhausted', 'wake_reason', v_reason, 'wake_pings_24h', v_recent);
      end if;
    else
      select pg_catalog.max(w.at) into v_last from public.render_wake_log w;
      if v_last is not null and v_last > pg_catalog.now() - c_keepalive_gap then
        return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'throttled', 'wake_reason', v_reason, 'last_ping', v_last);
      end if;
      select pg_catalog.count(*) into v_recent from public.render_wake_log w
       where w.reason in ('job_active', 'delivery_pending') and w.at > pg_catalog.now() - interval '24 hours';
      if v_recent >= c_keepalive_budget then
        return pg_catalog.jsonb_build_object('pinged', false, 'reason', 'budget_exhausted', 'wake_reason', v_reason, 'wake_pings_24h', v_recent);
      end if;
    end if;
  end if;

  select net.http_get(url := c_render_url || '/api/health', timeout_milliseconds := 60000) into v_req;
  insert into public.render_wake_log (reason, request_id) values (v_reason, v_req);
  delete from public.render_wake_log w where w.at < pg_catalog.now() - interval '3 days';
  return pg_catalog.jsonb_build_object('pinged', true, 'reason', v_reason, 'request_id', v_req);
end
$function$;
