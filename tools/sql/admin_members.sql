-- 해킹닥터 관리자 모드: 회원현황·집단분쟁 참여·마지막 접속일
-- Supabase SQL Editor에 통째로 붙여 넣고 Run. 여러 번 실행해도 안전합니다.
-- 모든 함수는 운영자(public.is_admin())만 쓸 수 있고, 이메일·연락처는 가려서만 돌려줍니다.

-- 1) 마지막 접속일(날짜만). 개인정보처리방침에 항목을 반영·시행한 뒤 사이트의 SEEN_ON 을 true 로 바꾸면 쌓이기 시작합니다.
create table if not exists public.member_seen(
  uid uuid primary key references auth.users(id) on delete cascade,
  last_seen date not null
);
alter table public.member_seen enable row level security;
revoke all on public.member_seen from anon, authenticated;

create or replace function public.touch_seen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.member_seen(uid, last_seen)
  values (auth.uid(), (now() at time zone 'Asia/Seoul')::date)
  on conflict (uid) do update set last_seen = excluded.last_seen;
end $$;
revoke all on function public.touch_seen() from public;
grant execute on function public.touch_seen() to authenticated;

-- 2) 회원 목록(20명씩 불러오기). 이메일은 구글 가입자만, 앞 2글자만 보이게 가려서 돌려줍니다.
create or replace function public.admin_members(p_q text default '', p_limit int default 20, p_offset int default 0)
returns table(id uuid, nick text, provider text, email_masked text, created_at timestamptz,
              last_sign_in_at timestamptz, last_seen date, rooms int, posts int, gm int, total bigint)
language plpgsql security definer set search_path = public, auth as $$
declare q text := replace(replace(replace(coalesce(trim(p_q),''), '\', '\\'), '%', '\%'), '_', '\_');
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with m as (
    select u.id,
           left(coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'nickname', u.raw_user_meta_data->>'full_name', ''), 20) as nick,
           coalesce(u.raw_app_meta_data->>'provider', '') as provider,
           u.email, u.created_at, u.last_sign_in_at
    from auth.users u
    where q = ''
       or coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'nickname', u.raw_user_meta_data->>'full_name', '') ilike '%' || q || '%' escape '\'
       or (coalesce(u.raw_app_meta_data->>'provider','') = 'google' and coalesce(u.email,'') ilike q || '%' escape '\')
  )
  select m.id, m.nick, m.provider,
         case when m.provider = 'google' and position('@' in coalesce(m.email,'')) > 1
              then left(m.email, 2) || '***' || substring(m.email from position('@' in m.email)) else null end,
         m.created_at, m.last_sign_in_at, s.last_seen,
         (select count(distinct p.incident)::int from public.posts p where p.user_id = m.id),
         (select count(*)::int from public.posts p where p.user_id = m.id),
         (select count(*)::int from public.group_interest g where g.user_id = m.id),
         count(*) over()
  from m left join public.member_seen s on s.uid = m.id
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end $$;
revoke all on function public.admin_members(text,int,int) from public;
grant execute on function public.admin_members(text,int,int) to authenticated;

-- 3) 대시보드 숫자(가입·신규·DAU/MAU·푸시 구독 수)
create or replace function public.admin_member_stats()
returns table(total bigint, new_today bigint, new_7d bigint, google bigint, kakao bigint,
              dau_login bigint, mau_login bigint, dau_seen bigint, mau_seen bigint, push bigint)
language plpgsql security definer set search_path = public, auth as $$
declare d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
        kd date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select (select count(*) from auth.users),
         (select count(*) from auth.users u where u.created_at >= d0),
         (select count(*) from auth.users u where u.created_at >= d0 - interval '6 days'),
         (select count(*) from auth.users u where u.raw_app_meta_data->>'provider' = 'google'),
         (select count(*) from auth.users u where u.raw_app_meta_data->>'provider' = 'kakao'),
         (select count(*) from auth.users u where u.last_sign_in_at >= d0),
         (select count(*) from auth.users u where u.last_sign_in_at >= d0 - interval '29 days'),
         (select count(*) from public.member_seen s where s.last_seen = kd),
         (select count(*) from public.member_seen s where s.last_seen >= kd - 29),
         (select count(*) from public.push_subs);
end $$;
revoke all on function public.admin_member_stats() from public;
grant execute on function public.admin_member_stats() to authenticated;

-- 4) 집단분쟁 참여 의사 목록(연락처는 가려서). p_user 를 주면 그 회원 것만.
create or replace function public.admin_gm_list(p_user uuid default null)
returns table(incident text, user_id uuid, nick text, contact_masked text, created_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select g.incident, g.user_id,
         left(coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'nickname', u.raw_user_meta_data->>'full_name', ''), 20),
         case when position('@' in g.contact) > 1 then left(g.contact, 2) || '***' || substring(g.contact from position('@' in g.contact))
              else repeat('*', greatest(char_length(g.contact) - 4, 0)) || right(g.contact, 4) end,
         g.created_at
  from public.group_interest g left join auth.users u on u.id = g.user_id
  where p_user is null or g.user_id = p_user
  order by g.created_at desc
  limit 1000;
end $$;
revoke all on function public.admin_gm_list(uuid) from public;
grant execute on function public.admin_gm_list(uuid) to authenticated;

-- 2026-12-10: 필터 인자 추가 (p_prov 가입 방식, p_gm yes|no 참여 신청 유무, p_role admin|member). Supabase에 적용됨.
-- 시그니처: admin_members(p_q text, p_limit int, p_offset int, p_prov text, p_gm text, p_role text)

-- 2026-12-10 22:10: gi_admin_detail(p_incident) 신청자 상세(닉네임·이메일·가입 방식·신청일·연락처·총 신청), admin_member_one(p_uid) 회원 1명 상세. admin_members 이메일 전체 표시(운영자 화면 전용). Supabase 적용됨.
