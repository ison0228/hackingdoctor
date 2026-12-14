-- 해킹닥터 정식 공개 전 시험 데이터 정리 (2026-12-14) — **12-14 14:35 오실장이 커넥터로 실행 완료** (기록용으로 남김)
-- 다시 실행할 일은 없음. 참고: 삭제 전 현황 group_interest 11·incident_stage 9·stage_hist 9·comments 3·notices 1·reports 1.
-- 지우지 않는 것: admins(운영자), push_subs(푸시 구독), member_nick(닉네임), consents(동의 기록), legal_docs, app_cfg, banned_words.

-- 1) 현황
select 'group_interest' t, count(*) n from public.group_interest
union all select 'incident_stage', count(*) from public.incident_stage
union all select 'stage_hist', count(*) from public.stage_hist
union all select 'stage_events', count(*) from public.stage_events
union all select 'comments', count(*) from public.comments
union all select 'comment_likes', count(*) from public.comment_likes
union all select 'comment_reports', count(*) from public.comment_reports
union all select 'inc_react', count(*) from public.inc_react
union all select 'inc_views', count(*) from public.inc_views
union all select 'inc_mute', count(*) from public.inc_mute
union all select 'notices', count(*) from public.notices
union all select 'incident_override', count(*) from public.incident_override
union all select 'reports', count(*) from public.reports
union all select 'rate_log', count(*) from public.rate_log;

-- 2) 집단분쟁 참여 신청·단계·이력 (시험 신청 11건, 단계 9건, 이력 9건 — 12-14 14:30 기준)
delete from public.stage_events;
delete from public.stage_hist;
delete from public.incident_stage;
delete from public.group_interest;
-- 확인
select (select count(*) from public.group_interest) gi, (select count(*) from public.incident_stage) st, (select count(*) from public.stage_hist) h;

-- 3) 댓글·추천·신고·반응·조회·관심 없음 (시험 댓글 3건 등)
delete from public.comment_reports;
delete from public.comment_likes;
delete from public.comments;
delete from public.inc_react;
delete from public.inc_views;
delete from public.inc_mute;
-- 확인
select (select count(*) from public.comments) c, (select count(*) from public.inc_react) r, (select count(*) from public.inc_views) v;

-- 4) 공지 (12-11 '테스트' 공지 1건) — 정식 첫 공지는 관리자 화면 > 공지사항에서 새로 작성
delete from public.notices;

-- 5) 제보·속도 제한 기록
delete from public.reports;
delete from public.rate_log;

-- 6) 사고 내용 고치기(incident_override)는 0건 — 건드릴 것 없음.

-- 7) 임시 운영자 2명 해제는 관리자 화면 > 운영 설정 > 운영자 계정 > 해제 (SQL 불필요).
--    해제 뒤 Supabase Authentication > Users 에서 해당 계정 삭제, Google 로그인 공급자 비활성화.
