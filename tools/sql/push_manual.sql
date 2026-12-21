-- 관리자 수동 푸시(2026-12-21). 관리자가 쓴 알림을 큐에 넣고, push.yml(stage 모드)이 비운다.
-- 규칙: 금액·보상·승소 약속, 조정 결과(불성립·불수락·기각·조정 거부) 단어는 저장 자체를 거부한다.
create table if not exists public.push_manual (
  id bigserial primary key,
  title text not null,
  body text not null,
  url text,                              -- '#/inc/<id>' 등 앱 내부 주소만
  target text not null default 'all',    -- all | incident(참여자만, 기기에서 거름)
  incident text,
  status text not null default 'queued', -- queued | sent | canceled
  created_by uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  sent_count integer,
  constraint push_manual_target_check check (target in ('all','incident')),
  constraint push_manual_status_check check (status in ('queued','sent','canceled'))
);
alter table public.push_manual enable row level security;
-- 직접 접근 없음(함수로만)

create or replace function public.push_text_check(p_title text, p_body text)
returns text language plpgsql immutable as $$
declare t text := coalesce(p_title,'') || ' ' || coalesce(p_body,'');
begin
  if char_length(btrim(coalesce(p_title,''))) < 2 or char_length(p_title) > 40 then return '제목은 2~40자로 적어 주세요.'; end if;
  if char_length(btrim(coalesce(p_body,''))) < 2 or char_length(p_body) > 120 then return '내용은 2~120자로 적어 주세요.'; end if;
  if t ~ '(불성립|불수락|기각|조정 ?거부|조정 ?결렬)' then return '조정 결과(불성립·불수락·기각 등)는 알림에 쓸 수 없어요.'; end if;
  if t ~ '(\d[\d,.]*\s*(만\s*)?원|보상\s*(액|금)|배상\s*(액|금)|보상(을|이)?\s*(받|보장|약속|확정)|승소|무조건|확실)' then return '금액·보상·승소를 약속하는 표현은 알림에 쓸 수 없어요.'; end if;
  if t ~ '(변호사|법무법인)\s*(추천|소개|알선)' then return '법무법인 추천·소개 표현은 쓸 수 없어요.'; end if;
  return null;
end $$;

create or replace function public.admin_push_queue(p_title text, p_body text, p_url text default null, p_target text default 'all', p_incident text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare e text; nid bigint; u text := nullif(btrim(coalesce(p_url,'')),'');
begin
  if not public.is_admin() then raise exception '운영자만 할 수 있어요.'; end if;
  e := public.push_text_check(p_title, p_body);
  if e is not null then raise exception '%', e; end if;
  if u is not null and u !~ '^#/[A-Za-z0-9/_\-\.%?=&]*$' then raise exception '이동 주소는 #/ 로 시작하는 앱 내부 주소만 쓸 수 있어요.'; end if;
  if p_target = 'incident' and nullif(btrim(coalesce(p_incident,'')),'') is null then raise exception '사고를 골라 주세요.'; end if;
  if (select count(*) from public.push_manual where status='queued') >= 5 then raise exception '대기 중인 알림이 5건이에요. 먼저 보내지거나 취소된 뒤 추가해 주세요.'; end if;
  insert into public.push_manual(title, body, url, target, incident, created_by)
    values (btrim(p_title), btrim(p_body), u, coalesce(p_target,'all'), case when p_target='incident' then p_incident end, auth.uid())
    returning id into nid;
  begin perform public.admin_log('push_queue', null, nid::text, left(p_title,40)); exception when others then null; end;
  return nid;
end $$;
revoke all on function public.admin_push_queue(text,text,text,text,text) from public;
grant execute on function public.admin_push_queue(text,text,text,text,text) to authenticated;

create or replace function public.admin_push_cancel(p_id bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '운영자만 할 수 있어요.'; end if;
  update public.push_manual set status='canceled' where id=p_id and status='queued';
  return found;
end $$;
revoke all on function public.admin_push_cancel(bigint) from public;
grant execute on function public.admin_push_cancel(bigint) to authenticated;

create or replace function public.admin_push_list()
returns table(id bigint, title text, body text, url text, target text, incident text, status text, created_by uuid, nick text, created_at timestamptz, sent_at timestamptz, sent_count integer)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '운영자만 할 수 있어요.'; end if;
  return query select m.id, m.title, m.body, m.url, m.target, m.incident, m.status, m.created_by, n.nick, m.created_at, m.sent_at, m.sent_count
    from public.push_manual m left join public.member_nick n on n.user_id = m.created_by
    order by m.id desc limit 50;
end $$;
revoke all on function public.admin_push_list() from public;
grant execute on function public.admin_push_list() to authenticated;

-- 발송기(push.yml) 전용: 비밀 문자열로 확인
create or replace function public.push_manual_pending(p_secret text)
returns table(id bigint, title text, body text, url text, target text, incident text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.push_ok(p_secret) then return; end if;
  return query select m.id, m.title, m.body, m.url, m.target, m.incident from public.push_manual m where m.status='queued' order by m.id limit 5;
end $$;
revoke all on function public.push_manual_pending(text) from public;
grant execute on function public.push_manual_pending(text) to anon, authenticated;

create or replace function public.push_manual_mark(p_secret text, p_ids bigint[], p_count integer default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.push_ok(p_secret) then return 0; end if;
  update public.push_manual set status='sent', sent_at=now(), sent_count=p_count where id = any(p_ids) and status='queued';
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.push_manual_mark(text,bigint[],integer) from public;
grant execute on function public.push_manual_mark(text,bigint[],integer) to anon, authenticated;
