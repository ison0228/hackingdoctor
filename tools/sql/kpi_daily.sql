-- 2026-12-23 기업가치 지표(DAU·WAU·MAU·리텐션 등) 일별 보관
-- 원자료: member_visit_day(회원 방문일), anon_visit_day(비회원 하루 단위 임의 번호), pv_day(페이지뷰 수), member_exit_day(탈퇴 수)
-- 보관용 집계: kpi_daily (개인 식별 정보 없음, 영구 보관)
-- 하루 지난 날짜의 kpi_daily 행은 그날 첫 방문(touch_seen) 또는 관리자 조회 때 자동으로 만들어져요(별도 cron 없음).

create table if not exists public.member_visit_day(uid uuid not null, d date not null, primary key(uid,d));
create index if not exists member_visit_day_d on public.member_visit_day(d);
create table if not exists public.anon_visit_day(d date not null, vid text not null, n int not null default 1, primary key(d,vid));
create table if not exists public.pv_day(d date primary key, n bigint not null default 0, m bigint not null default 0);
create table if not exists public.member_exit_day(d date primary key, n int not null default 0);
create table if not exists public.kpi_daily(
  d date primary key,
  members_total int, members_new int, new_kakao int, new_google int, new_other int, members_exit int,
  dau int, wau int, mau int, anon_uv int, pageviews bigint, pageviews_member bigint,
  apps_new int, apps_total int, joiners_total int, comments_new int,
  push_subs int, verified_total int,
  coh_d1 int, ret_d1 int, coh_d7 int, ret_d7 int, coh_d30 int, ret_d30 int,
  final boolean not null default false,  -- 그날이 끝난 뒤 만든 확정값이면 true
  made_at timestamptz not null default now());
alter table public.member_visit_day enable row level security;
alter table public.anon_visit_day enable row level security;
alter table public.pv_day enable row level security;
alter table public.member_exit_day enable row level security;
alter table public.kpi_daily enable row level security;
-- 정책 없음 = 클라이언트에서 직접 읽기·쓰기 불가 (아래 security definer 함수로만)

-- 방문 집계 시작일: 이 날 이전 DAU·WAU·MAU·리텐션은 기록이 없어 비워 둠(null)
create or replace function public.kpi_visit_since() returns date language sql immutable as $$ select date '2026-12-23' $$;

-- 탈퇴 수 (auth.users 삭제 시 날짜별 건수만 남김)
create or replace function public._hd_on_user_delete() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.member_exit_day(d,n) values ((now() at time zone 'Asia/Seoul')::date,1)
  on conflict (d) do update set n = member_exit_day.n + 1;
  delete from public.member_visit_day where uid = old.id;
  return old;
end $$;
drop trigger if exists hd_user_delete_kpi on auth.users;
create trigger hd_user_delete_kpi after delete on auth.users for each row execute function public._hd_on_user_delete();

-- 하루치 스냅숏
create or replace function public.kpi_snapshot(p_d date) returns void language plpgsql security definer set search_path = public, auth as $$
declare e timestamptz := ((p_d + 1)::timestamp at time zone 'Asia/Seoul');
        vstart date := public.kpi_visit_since();
begin
  insert into public.kpi_daily as k (d, members_total, members_new, new_kakao, new_google, new_other, members_exit,
     dau, wau, mau, anon_uv, pageviews, pageviews_member, apps_new, apps_total, joiners_total, comments_new,
     push_subs, verified_total, coh_d1, ret_d1, coh_d7, ret_d7, coh_d30, ret_d30, final, made_at)
  select p_d,
    (select count(*) from auth.users u where u.created_at < e),
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d),
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d and public.prov_of(u)='kakao'),
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d and public.prov_of(u)='google'),
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d and coalesce(public.prov_of(u),'') not in ('kakao','google')),
    (select n from public.member_exit_day where d = p_d),
    case when vstart is null or p_d < vstart then null else (select count(*) from public.member_visit_day where d = p_d) end,
    case when vstart is null or p_d - 6 < vstart then null else (select count(distinct uid) from public.member_visit_day where d between p_d-6 and p_d) end,
    case when vstart is null or p_d - 29 < vstart then null else (select count(distinct uid) from public.member_visit_day where d between p_d-29 and p_d) end,
    (select count(*) from public.anon_visit_day where d = p_d),
    (select n from public.pv_day where d = p_d),
    (select m from public.pv_day where d = p_d),
    (select count(*) from public.group_interest g where (g.created_at at time zone 'Asia/Seoul')::date = p_d),
    (select count(*) from public.group_interest g where g.created_at < e),
    (select count(distinct user_id) from public.group_interest g where g.created_at < e),
    (select count(*) from public.comments c where c.deleted_at is null and (c.created_at at time zone 'Asia/Seoul')::date = p_d),
    case when p_d = (now() at time zone 'Asia/Seoul')::date - 1 or p_d = (now() at time zone 'Asia/Seoul')::date then (select count(*) from public.push_subs) else null end,
    (select count(*) from public.member_verify v where v.verified_at < e),
    -- 코호트 리텐션: n일 전 가입자 중 오늘 방문한 사람
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d-1),
    case when vstart is null or p_d-1 < vstart then null else (select count(*) from auth.users u join public.member_visit_day v on v.uid=u.id and v.d=p_d where (u.created_at at time zone 'Asia/Seoul')::date = p_d-1) end,
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d-7),
    case when vstart is null or p_d-7 < vstart then null else (select count(*) from auth.users u join public.member_visit_day v on v.uid=u.id and v.d=p_d where (u.created_at at time zone 'Asia/Seoul')::date = p_d-7) end,
    (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date = p_d-30),
    case when vstart is null or p_d-30 < vstart then null else (select count(*) from auth.users u join public.member_visit_day v on v.uid=u.id and v.d=p_d where (u.created_at at time zone 'Asia/Seoul')::date = p_d-30) end,
    now() >= e,
    now()
  on conflict (d) do update set
    members_total=excluded.members_total, members_new=excluded.members_new, new_kakao=excluded.new_kakao, new_google=excluded.new_google, new_other=excluded.new_other,
    members_exit=excluded.members_exit, dau=excluded.dau, wau=excluded.wau, mau=excluded.mau, anon_uv=excluded.anon_uv, pageviews=excluded.pageviews,
    pageviews_member=excluded.pageviews_member, apps_new=excluded.apps_new, apps_total=excluded.apps_total, joiners_total=excluded.joiners_total,
    comments_new=excluded.comments_new, push_subs=coalesce(excluded.push_subs,k.push_subs), verified_total=excluded.verified_total,
    coh_d1=excluded.coh_d1, ret_d1=excluded.ret_d1, coh_d7=excluded.coh_d7, ret_d7=excluded.ret_d7, coh_d30=excluded.coh_d30, ret_d30=excluded.ret_d30,
    final=excluded.final, made_at=now();
end $$;

-- 지난 날짜 중 빠진 스냅숏 채우기 (가볍게: 이미 어제 행이 있으면 바로 끝)
create or replace function public.kpi_fill() returns void language plpgsql security definer set search_path = public, auth as $$
declare y date := (now() at time zone 'Asia/Seoul')::date - 1; last date; dd date;
begin
  if exists(select 1 from public.kpi_daily where d = y and final) then return; end if;
  if not pg_try_advisory_xact_lock(424242) then return; end if;
  select max(d) into last from public.kpi_daily where final;
  if last is null then select coalesce(min((created_at at time zone 'Asia/Seoul')::date), y) - 1 into last from auth.users; end if;
  dd := last + 1;
  while dd <= y loop perform public.kpi_snapshot(dd); dd := dd + 1; end loop;
end $$;

-- 회원 방문 기록 (기존 last_seen + 일별 방문일)
create or replace function public.touch_seen() returns void language plpgsql security definer set search_path = public as $$
declare kd date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then return; end if;
  insert into public.member_seen(uid, last_seen) values (auth.uid(), kd)
  on conflict (uid) do update set last_seen = excluded.last_seen;
  insert into public.member_visit_day(uid, d) values (auth.uid(), kd) on conflict do nothing;
  perform public.kpi_fill();
end $$;

-- 페이지 방문 수 (로그인 여부 무관). p_vid = 브라우저가 하루마다 새로 만드는 임의 번호(다음 날과 연결 안 됨)
create or replace function public.visit_hit(p_vid text) returns void language plpgsql security definer set search_path = public as $$
declare kd date := (now() at time zone 'Asia/Seoul')::date;
begin
  if p_vid is null or p_vid !~ '^[a-z0-9]{16}$' then return; end if;
  if auth.uid() is null then
    insert into public.anon_visit_day(d, vid) values (kd, p_vid)
      on conflict (d,vid) do update set n = anon_visit_day.n + 1 where anon_visit_day.n < 300;
    if not found then return; end if;  -- 같은 번호로 하루 300회 넘는 호출은 세지 않음(부풀리기 방지)
    insert into public.pv_day(d,n,m) values (kd,1,0) on conflict (d) do update set n = pv_day.n + 1;
  else
    insert into public.pv_day(d,n,m) values (kd,1,1) on conflict (d) do update set n = pv_day.n + 1, m = pv_day.m + 1;
  end if;
end $$;

-- 관리자 조회: 오늘 값은 실시간 계산해 붙여 줌
create or replace function public.admin_kpi_daily(p_from date default null) returns setof public.kpi_daily language plpgsql security definer set search_path = public, auth as $$
declare kd date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform public.kpi_fill();
  perform public.kpi_snapshot(kd);
  return query select * from public.kpi_daily where d >= coalesce(p_from, '2000-01-01'::date) order by d;
end $$;

revoke all on function public.kpi_snapshot(date), public.kpi_fill(), public._hd_on_user_delete() from public, anon, authenticated;
revoke all on function public.admin_kpi_daily(date) from public, anon;
grant execute on function public.admin_kpi_daily(date) to authenticated;
grant execute on function public.visit_hit(text) to anon, authenticated;
grant execute on function public.touch_seen() to authenticated;


-- ===== 2026-12-23 추가: 방문 집계 스위치 (개인정보처리방침 반영 전에는 아무것도 저장하지 않음) =====
-- app_cfg.visit_log(boolean, 기본 false), app_cfg.visit_since(date, 켜는 순간 트리거 _hd_cfg_visit 가 자동 기록)
-- kpi_visit_since() 는 app_cfg.visit_since 를 읽고, touch_seen()·visit_hit() 는 _hd_visit_on() 이 false 면 바로 끝냄.
-- cfg_public() 에 visitLog 추가. 위 본문의 kpi_visit_since 고정일(2026-12-23)은 이 스위치로 대체됨.
