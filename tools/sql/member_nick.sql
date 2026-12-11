-- 해킹닥터 회원 닉네임(2026-12-10)
-- 가입(첫 로그인) 때 "감정 + 동물 + 숫자 4자리" 닉네임을 자동으로 주고, 마이페이지에서 7일에 1번 바꿀 수 있어요.
-- 카카오 프로필 이름은 화면에 쓰지 않고 운영자 화면에서만 "카카오" 칸에 보여요. 운영자는 필요하면 닉네임을 바꿀 수 있어요.
-- 표 이름은 member_nick (옛 profiles 표가 따로 있어 겹치지 않게). Supabase에 적용됨. 여러 번 실행해도 안전합니다.

create table if not exists public.member_nick(
  user_id uuid primary key references auth.users(id) on delete cascade,
  nick text not null,
  nick_changed_at timestamptz,            -- 회원이 마지막으로 바꾼 시각(null이면 아직 안 바꿈)
  nick_set_by text not null default 'auto', -- auto | user | admin
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists member_nick_uq on public.member_nick (lower(nick));
alter table public.member_nick enable row level security;
revoke all on public.member_nick from anon, authenticated;

insert into public.app_cfg(id) values (1) on conflict do nothing;
alter table public.app_cfg add column if not exists nick_change_days int not null default 7;

-- 랜덤 닉네임 만들기
create or replace function public.nick_gen() returns text
language plpgsql volatile as $$
declare
  emo text[] := array['기쁜','설레는','느긋한','씩씩한','차분한','당당한','명랑한','따뜻한','용감한','포근한','상쾌한','유쾌한','다정한','신나는','든든한','반짝이는','호기심많은','평온한','의젓한','활기찬','수줍은','졸린','배고픈','궁금한','똑똑한','엉뚱한','진지한','발랄한','부지런한','여유로운','씩씩한','슬기로운','꼼꼼한','재빠른','묵직한','산뜻한','싱그러운','점잖은','용의주도한','너그러운'];
  ani text[] := array['고양이','강아지','수달','펭귄','판다','코알라','다람쥐','토끼','여우','부엉이','고래','돌고래','사슴','햄스터','알파카','기린','물개','오리','참새','고슴도치','너구리','늑대','호랑이','사자','곰','두더지','카피바라','미어캣','치타','거북이','올빼미','북극곰','바다표범','앵무새','코끼리','하마','얼룩말','캥거루','라쿤','족제비'];
  n text; i int := 0;
begin
  loop
    n := emo[1+floor(random()*array_length(emo,1))::int] || ani[1+floor(random()*array_length(ani,1))::int] || lpad((floor(random()*10000))::int::text, 4, '0');
    exit when not exists(select 1 from public.member_nick where lower(nick)=lower(n));
    i := i+1; if i > 50 then raise exception '닉네임을 만들지 못했어요. 다시 시도해 주세요.'; end if;
  end loop;
  return n;
end $$;
revoke all on function public.nick_gen() from public;

-- 내 닉네임(없으면 자동 생성). 반환: nick, can_change, next_change_at
create or replace function public.nick_me() returns jsonb
language plpgsql security definer set search_path=public as $$
declare r public.member_nick; d int;
begin
  if auth.uid() is null then return null; end if;
  select * into r from public.member_nick where user_id=auth.uid();
  if r.user_id is null then
    insert into public.member_nick(user_id, nick) values (auth.uid(), public.nick_gen()) returning * into r;
  end if;
  select nick_change_days into d from public.app_cfg where id=1;
  return jsonb_build_object('nick', r.nick,
    'can_change', r.nick_changed_at is null or r.nick_changed_at + make_interval(days=>coalesce(d,7)) <= now(),
    'next_change_at', case when r.nick_changed_at is null then null else r.nick_changed_at + make_interval(days=>coalesce(d,7)) end,
    'days', coalesce(d,7));
end $$;
revoke all on function public.nick_me() from public;
grant execute on function public.nick_me() to authenticated;

-- 닉네임 검사(공통): 2~12자, 한글·영문·숫자만, 금칙어 없음, 중복 없음
create or replace function public.nick_valid(p_nick text, p_self uuid default null) returns text
language plpgsql stable security definer set search_path=public as $$
declare n text := btrim(coalesce(p_nick,'')); nn text;
begin
  if char_length(n) < 2 or char_length(n) > 12 then return '닉네임은 2~12자로 적어 주세요.'; end if;
  if n !~ '^[가-힣A-Za-z0-9]+$' then return '한글·영문·숫자만 쓸 수 있어요.'; end if;
  nn := public.cm_norm(n);
  if exists(select 1 from public.banned_words b where position(b.word in nn) > 0) then return '쓸 수 없는 말이 들어 있어요.'; end if;
  -- 운영진·기관·전문가로 오해될 수 있는 말(띄어쓰기·기호 제거 후 비교, 영문은 소문자). 2026-12-11 확대
  if nn ~ '(운영자|운영진|관리자|관리인|최고관리|admin|administrator|manager|매니저|master|마스터|moderator|모더|staff|스태프|official|공식|system|시스템|support|서포트|고객센터|상담원|상담사|해킹닥터|hackingdoctor|빌드리머스|buildreamers|개인정보위|보호위원회|분쟁조정|kisa|경찰|검찰|정부|변호사|법무법인|로펌|판사|검사|기자|대표님|대표이사)' then
    return '운영진·기관·전문가로 오해될 수 있는 닉네임은 쓸 수 없어요.';
  end if;
  if exists(select 1 from public.member_nick p where lower(p.nick)=lower(n) and (p_self is null or p.user_id<>p_self)) then return '이미 쓰고 있는 닉네임이에요.'; end if;
  return null;
end $$;
revoke all on function public.nick_valid(text,uuid) from public;

-- 회원이 바꾸기(7일에 1번)
create or replace function public.nick_set(p_nick text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r public.member_nick; d int; e text; n text := btrim(coalesce(p_nick,''));
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  perform public.nick_me();
  select * into r from public.member_nick where user_id=auth.uid() for update;
  select nick_change_days into d from public.app_cfg where id=1;
  if r.nick_changed_at is not null and r.nick_changed_at + make_interval(days=>coalesce(d,7)) > now() then
    raise exception '닉네임은 %일에 한 번만 바꿀 수 있어요. 다음 변경은 % 이후예요.', coalesce(d,7), to_char(r.nick_changed_at + make_interval(days=>coalesce(d,7)) at time zone 'Asia/Seoul', 'MM월 DD일');
  end if;
  if lower(n) = lower(r.nick) then raise exception '지금 쓰는 닉네임과 같아요.'; end if;
  e := public.nick_valid(n, auth.uid());
  if e is not null then raise exception '%', e; end if;
  update public.member_nick set nick=n, nick_changed_at=now(), nick_set_by='user', updated_at=now() where user_id=auth.uid();
  return public.nick_me();
end $$;
revoke all on function public.nick_set(text) from public;
grant execute on function public.nick_set(text) to authenticated;

-- 운영자가 바꾸기(빈값이면 새 랜덤 닉네임). 변경 제한은 걸리지 않고, 회원의 변경 대기도 초기화하지 않아요.
create or replace function public.admin_nick_set(p_uid uuid, p_nick text default null) returns text
language plpgsql security definer set search_path=public as $$
declare n text := btrim(coalesce(p_nick,'')); e text;
begin
  if not public.is_admin() then raise exception '운영자만 할 수 있어요.'; end if;
  if n = '' then n := public.nick_gen(); else
    e := public.nick_valid(n, p_uid); if e is not null then raise exception '%', e; end if;
  end if;
  insert into public.member_nick(user_id, nick, nick_set_by) values (p_uid, n, 'admin')
  on conflict (user_id) do update set nick=excluded.nick, nick_set_by='admin', updated_at=now();
  return n;
end $$;
revoke all on function public.admin_nick_set(uuid,text) from public;
grant execute on function public.admin_nick_set(uuid,text) to authenticated;

-- 닉네임 조회(없으면 만들어 줌) — 댓글 작성 등 내부용
create or replace function public.nick_of(p_uid uuid) returns text
language plpgsql security definer set search_path=public as $$
declare n text;
begin
  select nick into n from public.member_nick where user_id=p_uid;
  if n is null and p_uid is not null then
    insert into public.member_nick(user_id, nick) values (p_uid, public.nick_gen()) on conflict (user_id) do nothing;
    select nick into n from public.member_nick where user_id=p_uid;
  end if;
  return coalesce(n, '회원');
end $$;
revoke all on function public.nick_of(uuid) from public;

-- 카카오 프로필 이름(운영자 전용)
create or replace function public.kakao_nick_of(u auth.users) returns text
language sql stable as $$
  select left(coalesce(u.raw_user_meta_data->>'nickname', u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', ''), 20) $$;
