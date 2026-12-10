-- 사고 상세 하단: 관심(하트)·긍정/부정·조회수·댓글(대댓글)·신고. 2026-12-10
-- 용어: 참여 신청(group_interest) / 참여자 / 단계. 댓글은 posts(구 모임방)와 별개 표.
alter table public.app_cfg add column if not exists report_hide_n int not null default 3;   -- 이 수 이상 신고(서로 다른 회원)면 자동 숨김
alter table public.app_cfg add column if not exists comment_max int not null default 500;

create table if not exists public.inc_react(
  incident text not null, user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('heart','up','down')), created_at timestamptz not null default now(),
  primary key (incident,user_id,kind));
alter table public.inc_react enable row level security;
drop policy if exists react_sel on public.inc_react; create policy react_sel on public.inc_react for select to authenticated using (user_id=auth.uid());
drop policy if exists react_ins on public.inc_react; create policy react_ins on public.inc_react for insert to authenticated with check (user_id=auth.uid());
drop policy if exists react_del on public.inc_react; create policy react_del on public.inc_react for delete to authenticated using (user_id=auth.uid());

create table if not exists public.inc_views(incident text primary key, n bigint not null default 0, updated_at timestamptz not null default now());
alter table public.inc_views enable row level security;

create table if not exists public.comments(
  id uuid primary key default gen_random_uuid(), incident text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  nick text not null default '회원',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,                       -- 본인 삭제
  hidden boolean not null default false,        -- 신고 누적 자동 숨김 또는 운영자 숨김
  hidden_by text,                               -- 'auto' | 'admin'
  hidden_at timestamptz,
  admin_kept boolean not null default false);   -- 운영자가 '문제 없음' 판정 → 자동 숨김 다시 안 함
create index if not exists comments_inc_idx on public.comments(incident, created_at);
create index if not exists comments_parent_idx on public.comments(parent_id);
alter table public.comments enable row level security;
-- 직접 select 금지(숨김 글 본문 보호). 목록은 comments_list()로만.
drop policy if exists cm_ins on public.comments; create policy cm_ins on public.comments for insert to authenticated with check (user_id=auth.uid());
drop policy if exists cm_upd on public.comments; create policy cm_upd on public.comments for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

create table if not exists public.comment_reports(
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('spam','inappropriate','hate','false','other')),
  reason text not null check (char_length(reason) between 10 and 150),
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','kept','removed')),
  resolved_by uuid, resolved_at timestamptz,
  unique (comment_id,user_id));
alter table public.comment_reports enable row level security;

-- 댓글 작성(닉네임은 토큰 메타데이터에서 스냅샷)
create or replace function public.comment_add(p_incident text, p_body text, p_parent uuid default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_nick text; v_max int; v_depth int;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  select comment_max into v_max from public.app_cfg where id=1;
  if char_length(btrim(p_body)) < 1 or char_length(p_body) > coalesce(v_max,500) then raise exception '댓글은 1~%자로 적어 주세요.', coalesce(v_max,500); end if;
  if p_parent is not null then
    select case when parent_id is null then 1 else 2 end into v_depth from public.comments where id=p_parent and incident=p_incident and deleted_at is null;
    if v_depth is null then raise exception '답글을 달 댓글이 없어요.'; end if;
    if v_depth=2 then select parent_id into p_parent from public.comments where id=p_parent; end if; -- 대댓글은 1단계까지만(답글의 답글은 같은 묶음으로)
  end if;
  v_nick := left(coalesce(auth.jwt()->'user_metadata'->>'nickname', auth.jwt()->'user_metadata'->>'name', auth.jwt()->'user_metadata'->>'full_name', '회원'), 20);
  insert into public.comments(incident,user_id,parent_id,body,nick) values (p_incident, auth.uid(), p_parent, btrim(p_body), v_nick) returning id into v_id;
  return v_id;
end $$;

-- 본인 삭제(소프트)
create or replace function public.comment_del(p_id uuid) returns boolean
language sql security definer set search_path=public as $$
  update public.comments set deleted_at=now() where id=p_id and user_id=auth.uid() and deleted_at is null returning true $$;

-- 목록: 숨김·삭제 글은 본문 대신 상태만
create or replace function public.comments_list(p_incident text)
returns table(id uuid, parent_id uuid, nick text, body text, created_at timestamptz, state text, mine boolean, reported boolean, replies int)
language sql stable security definer set search_path=public as $$
  select c.id, c.parent_id,
         case when c.hidden or c.deleted_at is not null then '' else c.nick end,
         case when c.hidden or c.deleted_at is not null then '' else c.body end,
         c.created_at,
         case when c.deleted_at is not null then 'deleted' when c.hidden then 'hidden' else 'ok' end,
         c.user_id = auth.uid(),
         exists(select 1 from public.comment_reports r where r.comment_id=c.id and r.user_id=auth.uid()),
         (select count(*)::int from public.comments k where k.parent_id=c.id)
  from public.comments c where c.incident=p_incident order by c.created_at $$;

-- 신고: 같은 회원 1회, 사유 10~150자. 서로 다른 회원 report_hide_n명 이상이면 자동 숨김
create or replace function public.comment_report(p_id uuid, p_kind text, p_reason text) returns text
language plpgsql security definer set search_path=public as $$
declare n int; lim int; v_uid uuid; v_kept boolean;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  select user_id, admin_kept into v_uid, v_kept from public.comments where id=p_id and deleted_at is null;
  if v_uid is null then raise exception '신고할 댓글이 없어요.'; end if;
  if v_uid = auth.uid() then raise exception '내 댓글은 신고할 수 없어요.'; end if;
  insert into public.comment_reports(comment_id,user_id,kind,reason) values (p_id, auth.uid(), p_kind, btrim(p_reason));
  select count(distinct user_id) into n from public.comment_reports where comment_id=p_id;
  select report_hide_n into lim from public.app_cfg where id=1;
  if n >= coalesce(lim,3) and not coalesce(v_kept,false) then
    update public.comments set hidden=true, hidden_by='auto', hidden_at=now() where id=p_id and not hidden;
    return 'hidden';
  end if;
  return 'reported';
exception when unique_violation then raise exception '이미 신고한 댓글이에요.';
end $$;

-- 관심/긍정/부정 토글. 긍정·부정은 하나만
create or replace function public.react_toggle(p_incident text, p_kind text) returns boolean
language plpgsql security definer set search_path=public as $$
declare had boolean;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  if p_kind not in ('heart','up','down') then raise exception 'kind'; end if;
  delete from public.inc_react where incident=p_incident and user_id=auth.uid() and kind=p_kind returning true into had;
  if had then return false; end if;
  if p_kind in ('up','down') then delete from public.inc_react where incident=p_incident and user_id=auth.uid() and kind in ('up','down'); end if;
  insert into public.inc_react(incident,user_id,kind) values (p_incident,auth.uid(),p_kind);
  return true;
end $$;

-- 조회수 +1 (비로그인 포함; 중복은 기기에서 하루 1회로 거름)
create or replace function public.inc_view(p_incident text) returns void
language sql security definer set search_path=public as $$
  insert into public.inc_views(incident,n) values (p_incident,1) on conflict (incident) do update set n=public.inc_views.n+1, updated_at=now() $$;

-- 사고 하나의 수치 + 내 상태
create or replace function public.inc_social(p_incident text)
returns table(hearts int, ups int, downs int, comments int, views bigint, my_heart boolean, my_vote text)
language sql stable security definer set search_path=public as $$
  select (select count(*)::int from public.inc_react where incident=p_incident and kind='heart'),
         (select count(*)::int from public.inc_react where incident=p_incident and kind='up'),
         (select count(*)::int from public.inc_react where incident=p_incident and kind='down'),
         (select count(*)::int from public.comments where incident=p_incident and deleted_at is null and not hidden),
         coalesce((select n from public.inc_views where incident=p_incident),0),
         exists(select 1 from public.inc_react where incident=p_incident and kind='heart' and user_id=auth.uid()),
         (select kind from public.inc_react where incident=p_incident and kind in ('up','down') and user_id=auth.uid() limit 1) $$;

-- 목록 카드용 일괄 수치
create or replace function public.inc_social_all()
returns table(incident text, hearts int, ups int, downs int, comments int, views bigint)
language sql stable security definer set search_path=public as $$
  with k as (select incident from public.inc_react union select incident from public.comments union select incident from public.inc_views)
  select k.incident,
    (select count(*)::int from public.inc_react r where r.incident=k.incident and kind='heart'),
    (select count(*)::int from public.inc_react r where r.incident=k.incident and kind='up'),
    (select count(*)::int from public.inc_react r where r.incident=k.incident and kind='down'),
    (select count(*)::int from public.comments c where c.incident=k.incident and deleted_at is null and not hidden),
    coalesce((select n from public.inc_views v where v.incident=k.incident),0)
  from k $$;

-- 운영자: 신고 관리
create or replace function public.report_list(p_status text default 'open')
returns table(comment_id uuid, incident text, nick text, body text, created_at timestamptz, state text, n_reports int, kinds text, reasons text, last_report timestamptz)
language sql stable security definer set search_path=public as $$
  select c.id, c.incident, c.nick, c.body, c.created_at,
         case when c.deleted_at is not null then 'deleted' when c.hidden then 'hidden' else 'ok' end,
         count(distinct r.user_id)::int,
         string_agg(distinct r.kind, ','),
         string_agg(left(r.reason,150), ' | ' order by r.created_at desc),
         max(r.created_at)
  from public.comments c join public.comment_reports r on r.comment_id=c.id
  where public.is_admin() and (p_status='all' or r.status=p_status)
  group by c.id order by max(r.created_at) desc limit 200 $$;

-- 운영자 처리: keep(복구·문제 없음) / remove(숨김 확정)
create or replace function public.report_resolve(p_comment uuid, p_action text) returns boolean
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception '운영자만 할 수 있어요.'; end if;
  if p_action='keep' then
    update public.comments set hidden=false, hidden_by=null, hidden_at=null, admin_kept=true where id=p_comment;
    update public.comment_reports set status='kept', resolved_by=auth.uid(), resolved_at=now() where comment_id=p_comment and status='open';
  elsif p_action='remove' then
    update public.comments set hidden=true, hidden_by='admin', hidden_at=now(), admin_kept=false where id=p_comment;
    update public.comment_reports set status='removed', resolved_by=auth.uid(), resolved_at=now() where comment_id=p_comment and status='open';
  else raise exception 'action'; end if;
  return true;
end $$;

revoke all on function public.comment_add(text,text,uuid), public.comment_del(uuid), public.comment_report(uuid,text,text), public.react_toggle(text,text), public.report_list(text), public.report_resolve(uuid,text) from public;
grant execute on function public.comment_add(text,text,uuid), public.comment_del(uuid), public.comment_report(uuid,text,text), public.react_toggle(text,text), public.report_list(text), public.report_resolve(uuid,text) to authenticated;
revoke all on function public.comments_list(text), public.inc_view(text), public.inc_social(text), public.inc_social_all() from public;
grant execute on function public.comments_list(text), public.inc_view(text), public.inc_social(text), public.inc_social_all() to anon, authenticated;

-- ===== 2026-12-10 추가: 자동 검토 1겹(규칙) — Supabase에 적용됨 =====
-- comments.review_state(none|pending|kept|removed), review_reason, norm. banned_words 표(기본 39개).
-- cm_norm(t): 공백·특수문자 제거 소문자. cm_check(uid, body): 'reject:사유'(저장 거부: 1분 5개, 10분 내 같은 내용, 의미 없는 도배, 같은 글자 10회 반복)
--   / 'hold:사유'(보류 저장: 링크, 전화번호, 메신저 아이디, 금칙어) / null(통과).
-- comment_add → jsonb {id, held, reason}. comments_list: state 'pending' 추가(작성자 본인에게만 본문·사유).
-- review_list(p_state), ban_list/ban_add/ban_del (운영자). report_resolve가 pending도 처리(keep→kept 공개, remove→removed).
-- 2겹(AI 검토)은 Edge Function + Anthropic API 키 준비 뒤: hidden_by='ai', review_state='pending' 로 같은 큐 사용.

-- 2026-12-10 22:40: 금칙어 2,586개로 확장(대표 제공 slang.csv 4,240개 중 선별 → tools/data/banned_words_2026-12-10.json).
--   제외: 1글자, 숫자 시작(18년 등), 일반어와 겹치는 것(보지·자지·년·놈·십년·이년·세끼·젓가·뒤져·닥치·미친·어미·어미·엿·좇·젖 등),
--   4자 미만 영어, 게임사·브랜드·올림픽·정치인 이름·중국 정부기관/정치 용어·일본 역사차별어(중립어), 운영자/관리자/고객센터 같은 역할어.
