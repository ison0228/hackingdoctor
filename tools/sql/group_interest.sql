-- 집단분쟁조정 참여 의사 접수 (해킹닥터)
-- Supabase SQL Editor에서 한 번 실행하세요.
create table if not exists public.group_interest(
  id bigint generated always as identity primary key,
  incident text not null check (char_length(incident) between 1 and 80),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact text not null check (char_length(contact) between 5 and 120),
  created_at timestamptz not null default now(),
  unique (incident, user_id)
);
alter table public.group_interest enable row level security;

drop policy if exists gi_insert on public.group_interest;
create policy gi_insert on public.group_interest for insert to authenticated
  with check (user_id = auth.uid()
    and (select count(*) from public.group_interest g where g.user_id = auth.uid()) < 30);

drop policy if exists gi_select_own on public.group_interest;
create policy gi_select_own on public.group_interest for select to authenticated
  using (user_id = auth.uid());

drop policy if exists gi_delete_own on public.group_interest;
create policy gi_delete_own on public.group_interest for delete to authenticated
  using (user_id = auth.uid());

-- 운영자(관리자)가 전체를 볼 수 있게 하려면 아래 줄의 주석을 풀고, 기존에 쓰는 관리자 확인 함수 이름에 맞추세요.
-- create policy gi_admin_select on public.group_interest for select to authenticated using (public.is_admin());

-- 사고별 참여 인원 수만 공개 (이메일은 공개되지 않음)
create or replace function public.gm_counts()
returns table(incident text, n bigint)
language sql security definer set search_path = public as $$
  select incident, count(*)::bigint from public.group_interest group by incident
$$;
revoke all on function public.gm_counts() from public;
grant execute on function public.gm_counts() to anon, authenticated;

-- 2026-12-22: 계정당 참여 한도를 설정값으로(app_cfg.join_cap, 기본 30, 1~1000). gi_insert 정책이 이 값을 읽음. cfg_public 에 joinCap 추가.
-- 관리자 → 운영 설정 → '계정당 참여 한도(건)'에서 변경.
