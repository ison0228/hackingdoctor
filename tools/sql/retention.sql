-- 해킹닥터 보관기간 자동 정리 (2026-12-14) — 방침 개정안 v0.2 §2 기준
-- ※ 자동 모드가 삭제 함수·예약 생성을 막아 오실장이 실행하지 못함. Supabase SQL Editor에서 대표님이 한 번 실행.
-- 하는 일(매일 03:17 KST = 18:17 UTC):
--   1) 이용 제한 기록(rate_log) 24시간 지난 행 삭제
--   2) 삭제된 댓글(comments.deleted_at) 30일 지나면 본문·닉네임 비움(답글 구조는 유지, "작성자가 삭제한 댓글" 표시 그대로)
--   3) 발송 끝난 푸시 큐(stage_events) 90일 지난 행 삭제
-- 여러 번 실행해도 안전합니다.

create extension if not exists pg_cron;

create or replace function public.retention_sweep() returns jsonb
language plpgsql security definer set search_path=public as $$
declare a int; b int; c int;
begin
  delete from public.rate_log where at < now() - interval '24 hours'; get diagnostics a = row_count;
  update public.comments set body='', norm='', nick='', review_reason=null
   where deleted_at is not null and deleted_at < now() - interval '30 days' and body<>''; get diagnostics b = row_count;
  delete from public.stage_events where sent_at is not null and sent_at < now() - interval '90 days'; get diagnostics c = row_count;
  return jsonb_build_object('rate_log', a, 'comments_purged', b, 'stage_events', c, 'at', now());
end $$;
revoke all on function public.retention_sweep() from public;

-- 같은 이름이 있으면 지우고 다시 등록
select cron.unschedule(jobid) from cron.job where jobname='hd_retention_sweep';
select cron.schedule('hd_retention_sweep', '17 18 * * *', $$select public.retention_sweep()$$);

-- 확인: 등록된 작업과 지금 한 번 실행한 결과
select jobname, schedule, command from cron.job where jobname='hd_retention_sweep';
select public.retention_sweep();
