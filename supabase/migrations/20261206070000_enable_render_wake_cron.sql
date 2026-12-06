-- Render's free instance sleeps when idle. This cron pings it every 5 minutes, but render_wake_if_work() only sends the ping
-- when a video slot is due, a job is active or a delivery is pending (capped at 96 pings per rolling 24 h).
-- Idempotent: creates the job if it is missing, otherwise re-activates it with the same schedule and command.
-- Note: public.render_wake_if_work() and public.render_wake_log exist in the live database but are not tracked in these migrations.
do $$
declare v_id bigint;
begin
  select jobid into v_id from cron.job where jobname = 'bvai-render-wake';
  if v_id is null then
    perform cron.schedule('bvai-render-wake', '*/5 * * * *', 'select public.render_wake_if_work();');
  else
    perform cron.alter_job(v_id, schedule := '*/5 * * * *', command := 'select public.render_wake_if_work();', active := true);
  end if;
end $$;
