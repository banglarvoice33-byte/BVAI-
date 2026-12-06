-- 2026-12-08：claim_reviewed_video_job() 与 video_job_due() 的失败排除条件
-- 三个前缀共享 24h 窗口（created_at 起算）：
--   article_too_short_for_video%
--   duplicate_story_or_script%
--   narration_too_long%   ← 本次修复新增，原缺失导致超长旁白 24h 内反复重试
-- 与 2026-12-08 Dashboard 中的最终定义一致。

create or replace function public.claim_reviewed_video_job()
returns /* 原样照抄 */ language plpgsql as $$
  /* 原样照抄 Dashboard 完整函数体 */
$$;

create or replace function public.video_job_due()
returns /* 原样照抄 */ language plpgsql as $$
  /* 原样照抄 Dashboard 完整函数体 */
$$;
