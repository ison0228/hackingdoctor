-- 사고 내용 운영자 수정(2026-12-14). Supabase에 적용됨.
-- 표 incident_override(incident pk, fields jsonb, note, updated_by, updated_at). 허용 키: name, summary, victims, unit, victimsText, leaked, cause, outcome, status.
-- 공개 RPC incident_overrides() → 회원 화면이 data.json을 읽은 뒤 덮어씀(index.html ovLoad/ovApply, 원본은 i._orig에 보관).
-- 운영자 RPC incident_override_set(p_incident, p_fields, p_note): 빈 값은 제거, 전부 비면 행 삭제(=원본 복귀). incident_override_get(p_incident).
-- 수집기가 data.json을 다시 써도 수정값은 남는다(별도 표). 동기화 작업에 합치는 것은 추후.

-- 2026-12-16 경과(timeline) 편집: incident_timeline_set(p_incident, p_rows jsonb, p_note) / incident_timeline_reset(p_incident)
--  규칙: d YYYY-MM-DD · t 2~400자 · s.n 필수 · s.u https 필수 · s.k 공식|언론 · '불성립|불수락|조정 거부|기각' 포함 시 거부 · admin_access_log 에 timeline_set/reset 기록
--  저장 위치: incident_override.fields.timeline (원본 data.json 불변). 회원 화면 '경과'와 '이 사고의 공식 진행'(개인정보위·분쟁조정 문장 감지) 모두 이 값 사용. Supabase 에 적용됨(마이그레이션 incident_timeline_set).
