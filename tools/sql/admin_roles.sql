-- 운영자 역할(super/admin) + 이메일·비밀번호 운영자 계정 (2026-12-10 적용됨)
-- 이미 execute_sql로 적용. 기록용. 재적용 시 그대로 실행해도 안전(idempotent).
alter table public.admins add column if not exists role text not null default 'admin' check (role in ('super','admin'));
alter table public.admins add column if not exists email text;
alter table public.admins add column if not exists note text;
alter table public.admins add column if not exists created_at timestamptz not null default now();
alter table public.admins enable row level security;
create or replace function public.admin_role() returns text language sql stable security definer set search_path=public as $$
  select a.role from public.admins a where a.user_id = auth.uid() limit 1 $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select public.admin_role() in ('super','admin') $$;
create or replace function public.is_super() returns boolean language sql stable security definer set search_path=public as $$
  select public.admin_role() = 'super' $$;
-- admin_grant(p_email, p_role, p_note) / admin_revoke(p_email) / admin_list(): 본문은 Supabase에 적용된 정의 참조.
-- 최초 지정(SQL Editor, service role): select public.admin_grant('운영자@메일', 'super', '대표');
