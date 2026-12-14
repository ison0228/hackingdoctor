-- 집단분쟁조정 참여 신청·참여자 수·단계 관리 (해킹닥터, 2026-12-09 결정 C6 반영)
-- Supabase SQL Editor에서 한 번 실행하세요. group_interest.sql 이 먼저 실행돼 있어야 합니다.
-- 저장하는 개인정보: 회원 ID(auth.users)·사고 ID·신청 시각뿐. 전화번호·이메일은 받지 않습니다(contact는 '(미수집)' 고정).

-- 0. 운영 설정 (마감 일수 등) — 운영자만 수정
create table if not exists public.app_cfg(
  id int primary key check (id = 1),
  deadline_days int not null default 7 check (deadline_days between 1 and 90),
  group_min int not null default 50 check (group_min between 2 and 1000),
  updated_at timestamptz not null default now()
);
insert into public.app_cfg(id) values (1) on conflict (id) do nothing;
alter table public.app_cfg enable row level security;
drop policy if exists cfg_read on public.app_cfg;
create policy cfg_read on public.app_cfg for select to anon, authenticated using (true);
drop policy if exists cfg_admin on public.app_cfg;
create policy cfg_admin on public.app_cfg for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 1. 사고별 단계 (모든 신청자가 같은 단계를 공유)
create table if not exists public.incident_stage(
  incident text primary key check (char_length(incident) between 1 and 80),
  stage text not null default '접수' check (stage in ('접수','모임 성립','조정 신청','조정 진행','조정 결과','종료')),
  stage_at timestamptz not null default now(),
  reached_at timestamptz,          -- 참여자가 group_min(50명)에 도달한 시각
  deadline_at timestamptz,         -- reached_at + deadline_days (운영자가 직접 바꿀 수도 있음)
  note text check (char_length(note) <= 300),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.incident_stage enable row level security;
drop policy if exists st_read on public.incident_stage;
create policy st_read on public.incident_stage for select to anon, authenticated using (true);
drop policy if exists st_admin_ins on public.incident_stage;
create policy st_admin_ins on public.incident_stage for insert to authenticated with check (public.is_admin());
drop policy if exists st_admin_upd on public.incident_stage;
create policy st_admin_upd on public.incident_stage for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 2. 단계 변경 이력 (푸시 발송 큐 겸용: sent_at 이 비어 있으면 아직 안 보낸 것)
create table if not exists public.stage_events(
  id bigint generated always as identity primary key,
  incident text not null,
  kind text not null check (kind in ('stage','reached','deadline')),
  stage text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.stage_events enable row level security;
revoke all on public.stage_events from anon, authenticated;

-- 3. 참여자 수가 group_min 에 도달하면 reached_at·deadline_at 자동 기록
create or replace function public.gi_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare n bigint; cfg record;
begin
  select * into cfg from public.app_cfg where id = 1;
  select count(*) into n from public.group_interest where incident = new.incident;
  insert into public.incident_stage(incident) values (new.incident) on conflict (incident) do nothing;
  if n >= cfg.group_min then
    update public.incident_stage s
       set reached_at = coalesce(s.reached_at, now()),
           deadline_at = coalesce(s.deadline_at, now() + make_interval(days => cfg.deadline_days)),
           stage = case when s.stage = '접수' then '모임 성립' else s.stage end,
           stage_at = case when s.stage = '접수' then now() else s.stage_at end,
           updated_at = now()
     where s.incident = new.incident and s.reached_at is null;
    if found then
      insert into public.stage_events(incident, kind, stage) values (new.incident, 'reached', '모임 성립');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists gi_after_insert on public.group_interest;
create trigger gi_after_insert after insert on public.group_interest
  for each row execute function public.gi_after_insert();

-- 4. 운영자: 단계 변경 (이력 기록 → 푸시 큐)
create or replace function public.stage_set(p_incident text, p_stage text, p_note text default null) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.incident_stage(incident, stage, stage_at, note, updated_by)
    values (p_incident, p_stage, now(), p_note, auth.uid())
  on conflict (incident) do update
    set stage = excluded.stage, stage_at = now(), note = excluded.note, updated_by = auth.uid(), updated_at = now();
  insert into public.stage_events(incident, kind, stage) values (p_incident, 'stage', p_stage);
  return true;
end $$;
grant execute on function public.stage_set(text, text, text) to authenticated;

-- 5. 운영자: 마감일 직접 변경 (예: 연장)
create or replace function public.deadline_set(p_incident text, p_deadline timestamptz) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.incident_stage(incident, deadline_at, updated_by) values (p_incident, p_deadline, auth.uid())
  on conflict (incident) do update set deadline_at = excluded.deadline_at, updated_by = auth.uid(), updated_at = now();
  insert into public.stage_events(incident, kind) values (p_incident, 'deadline');
  return true;
end $$;
grant execute on function public.deadline_set(text, timestamptz) to authenticated;

-- 6. 누구나: 사고별 참여자 수·24시간 신규·단계·마감 (개인정보 없음)
create or replace function public.incident_public()
returns table(incident text, n bigint, n24 bigint, stage text, stage_at timestamptz, reached_at timestamptz, deadline_at timestamptz)
language sql security definer set search_path = public as $$
  select g.incident,
         count(*)::bigint as n,
         count(*) filter (where g.created_at > now() - interval '24 hours')::bigint as n24,
         coalesce(s.stage, '접수') as stage, s.stage_at, s.reached_at, s.deadline_at
    from public.group_interest g
    left join public.incident_stage s on s.incident = g.incident
   group by g.incident, s.stage, s.stage_at, s.reached_at, s.deadline_at
  union all
  select s.incident, 0, 0, s.stage, s.stage_at, s.reached_at, s.deadline_at
    from public.incident_stage s
   where not exists (select 1 from public.group_interest g where g.incident = s.incident);
$$;
grant execute on function public.incident_public() to anon, authenticated;

-- 7. 푸시 발송용: 아직 안 보낸 단계 이벤트 꺼내기·보냄 처리 (push_send.mjs 가 PUSH_SECRET 으로 호출)
create or replace function public.stage_events_pending(p_secret text)
returns table(id bigint, incident text, kind text, stage text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.push_ok(p_secret) then return; end if;
  return query select e.id, e.incident, e.kind, e.stage, e.created_at from public.stage_events e where e.sent_at is null order by e.id limit 100;
end $$;
create or replace function public.stage_events_mark(p_secret text, p_ids bigint[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.push_ok(p_secret) then return 0; end if;
  update public.stage_events set sent_at = now() where id = any(p_ids) and sent_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function public.stage_events_pending(text) to anon, authenticated;
grant execute on function public.stage_events_mark(text, bigint[]) to anon, authenticated;

-- 8. 운영자 조회: 사고별 신청자 목록은 회원 ID 앞 8자리·신청 시각만 (이메일은 admin_members.sql 의 가림 규칙 그대로)
create or replace function public.gi_admin_list(p_incident text)
returns table(user_short text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select left(g.user_id::text, 8), g.created_at from public.group_interest g where g.incident = p_incident order by g.created_at;
end $$;
grant execute on function public.gi_admin_list(text) to authenticated;

-- 2026-12-14 추가: 마감 14일, 마감 뒤 신청은 받되 '마감 후'로 따로 관리
-- app_cfg.deadline_days = 14. group_interest.override ('include'|'exclude'|null) + override_by/at.
-- gi_admin_detail2(p_incident): late(마감 뒤 신청), override, listed(명단 포함 여부: override 우선, 없으면 마감 기준)
-- gi_override(p_incident, p_user, p_override): 운영자 포함/제외/자동(null)
-- incident_public3(): n(전체), n_in(명단 포함), n_late(마감 후·제외), n24, 단계·hist. 관리자 표는 이걸 씀.

-- 2026-12-14 stage_set2: 관리자가 단계를 바꿀 때 시작 날짜를 직접 골라 확정. 모임 성립이면 reached_at=날짜, 마감이 비어 있으면 날짜+deadline_days.
-- (DB에 적용됨. 관리자 화면 '단계 바꾸기' 대화창에서 호출. 날짜만 고칠 때는 stage_date_set.)
