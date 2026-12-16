-- 2026-12-16 조정 사례(past_cases) DB 관리: 관리자 화면에서 추가·수정, 회원 화면은 DB 값을 우선 사용(정적 JSON은 예비)
-- 결과(outcome) 필드는 아예 두지 않음(조정 결과 미표시 원칙). 출처(사례집 권·쪽) 필수.
create table if not exists public.past_cases(
  id text primary key,
  year int not null check (year between 2000 and 2100),
  org text not null,
  type text,
  channel text default '분쟁조정',
  affected int,
  affected_note text,
  leaked_items text[] not null default '{}',
  tier text,
  general_count int,
  compensation_per_person int check (compensation_per_person is null or compensation_per_person >= 0),
  factors text[] not null default '{}',
  source text not null,
  note text,
  active boolean not null default true,
  created_by uuid, created_at timestamptz not null default now(),
  updated_by uuid, updated_at timestamptz not null default now()
);
alter table public.past_cases enable row level security;
revoke all on public.past_cases from public, anon, authenticated;

create or replace function public.past_cases_public() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',id,'year',year,'org',org,'type',type,'channel',channel,'affected',affected,'affectedNote',affected_note,
    'leakedItems',to_jsonb(leaked_items),'tier',tier,'generalCount',general_count,'compensationPerPerson',compensation_per_person,'factors',to_jsonb(factors),'source',source,'note',note))
    order by year desc, id desc), '[]'::jsonb)
  from public.past_cases where active $$;
grant execute on function public.past_cases_public() to anon, authenticated;

create or replace function public.admin_past_cases() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when public.is_admin() then coalesce(jsonb_agg(jsonb_build_object('id',id,'year',year,'org',org,'type',type,'channel',channel,'affected',affected,'affectedNote',affected_note,
    'leakedItems',to_jsonb(leaked_items),'tier',tier,'generalCount',general_count,'compensationPerPerson',compensation_per_person,'factors',to_jsonb(factors),'source',source,'note',note,'active',active,'updatedAt',updated_at)
    order by year desc, id desc), '[]'::jsonb) else null end from public.past_cases $$;
grant execute on function public.admin_past_cases() to authenticated;

create or replace function public.past_case_save(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_id text; li text[]; fa text[]; comp int; yr int;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  v_id := btrim(coalesce(p->>'id',''));
  if v_id = '' then v_id := 'c' || to_char(now() at time zone 'Asia/Seoul','YYYYMMDD-HH24MISS'); end if;
  if v_id !~ '^[A-Za-z0-9_.-]{3,40}$' then raise exception 'ID는 영문·숫자·-_. 3~40자로 적어 주세요.'; end if;
  yr := nullif(btrim(coalesce(p->>'year','')),'')::int;
  if yr is null then raise exception '연도를 적어 주세요.'; end if;
  if btrim(coalesce(p->>'org','')) = '' then raise exception '기관(사례집 표기)을 적어 주세요.'; end if;
  if btrim(coalesce(p->>'source','')) = '' then raise exception '출처(사례집 권·사례 번호·쪽)를 적어 주세요.'; end if;
  if (coalesce(p->>'org','')||' '||coalesce(p->>'note','')||' '||coalesce(p->>'affectedNote','')) ~ '불성립|불수락|기각' then raise exception '조정 결과(불성립·불수락·기각) 문구는 어디에도 넣지 않기로 했어요.'; end if;
  select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}') into li from jsonb_array_elements_text(coalesce(p->'leakedItems','[]'::jsonb)) x;
  if coalesce(array_length(li,1),0) = 0 then raise exception '유출 항목을 1개 이상 적어 주세요.'; end if;
  select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}') into fa from jsonb_array_elements_text(coalesce(p->'factors','[]'::jsonb)) x;
  comp := nullif(btrim(coalesce(p->>'compensationPerPerson','')),'')::int;
  insert into public.past_cases(id,year,org,type,channel,affected,affected_note,leaked_items,tier,general_count,compensation_per_person,factors,source,note,active,created_by,updated_by)
  values (v_id, yr, btrim(p->>'org'), nullif(btrim(coalesce(p->>'type','')),''), coalesce(nullif(btrim(coalesce(p->>'channel','')),''),'분쟁조정'),
          nullif(btrim(coalesce(p->>'affected','')),'')::int, nullif(btrim(coalesce(p->>'affectedNote','')),''), li, nullif(btrim(coalesce(p->>'tier','')),''),
          nullif(btrim(coalesce(p->>'generalCount','')),'')::int, comp, fa, btrim(p->>'source'), nullif(btrim(coalesce(p->>'note','')),''),
          coalesce((p->>'active')::boolean, true), auth.uid(), auth.uid())
  on conflict (id) do update set year=excluded.year, org=excluded.org, type=excluded.type, channel=excluded.channel, affected=excluded.affected, affected_note=excluded.affected_note,
    leaked_items=excluded.leaked_items, tier=excluded.tier, general_count=excluded.general_count, compensation_per_person=excluded.compensation_per_person, factors=excluded.factors,
    source=excluded.source, note=excluded.note, active=excluded.active, updated_by=auth.uid(), updated_at=now();
  perform public.admin_log('past_case_save', null, v_id, left(coalesce(p->>'org',''),120));
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.past_case_save(jsonb) from public;
grant execute on function public.past_case_save(jsonb) to authenticated;

create or replace function public.past_case_active(p_id text, p_on boolean) returns boolean
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  update public.past_cases set active=p_on, updated_by=auth.uid(), updated_at=now() where id=p_id;
  perform public.admin_log('past_case_active', null, p_id, case when p_on then '표시' else '숨김' end);
  return found;
end $$;
revoke all on function public.past_case_active(text,boolean) from public;
grant execute on function public.past_case_active(text,boolean) to authenticated;
