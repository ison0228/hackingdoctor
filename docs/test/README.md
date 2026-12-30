# 해킹닥터 테스트 화면(보상 기대 중심 플로우) — 접근·구조

## 접근 방법
- 운영자 패널: `https://hackingdoctor365.co.kr/#/test/_switch`
  - "테스트 화면으로 보기" → 이 기기에서 홈(`#/`) 진입 시 `#/test`로 이동 (localStorage `hd_ui_variant`=test)
  - "기존 화면으로 보기" → 기본값(legacy). 일반 이용자는 영향 없음
  - URL로도 가능: `/?ui=test` 또는 `/?ui=legacy`
  - 로그인 강제 토글(mock), 새 사고 알림 만들기, 첫 신청 건 다음 단계로, 초기화
- 화면: T1 `#/test` · T2 `#/test/feed` · 사고 전체 `#/test/list` · T3 `#/test/inc/:id` · T4 `#/test/applied`, `#/test/applied/:id` · T5 `#/test/notice`

## 파일
| 파일 | 역할 |
|---|---|
| `test/flow.js` | 테스트 화면 전체(T0~T5), 저장소(applicationRepo/notificationRepo), 알림톡 스텁 |
| `test/flow.css` | 테스트 화면 전용 스타일(기존 토큰만 사용) |
| `test/estimate.js` | 예상 보상액 추정 순수 함수(v1 규칙 기반) + LLM 스텁 |
| `test/estimate.test.js` | 단위 테스트 (`node test/estimate.test.js`) |
| `data/test/major_breaches.json` | T1 카드(최근 1년·100만 명 이상). 관리자 수동 갱신 |
| `data/test/past_cases.json` | 과거 분쟁조정 사례(추정 근거). 사례집 2024·2025에서 요약 |
| `data/test/incident_ext.json` | 사고 확장 필드(유출 한 줄, 신청자 수 mock) |
| `docs/test/alimtalk_templates.md` | 알림톡 템플릿 초안·서버 제안 |

## index.html 변경(불가피, 9줄)
단일 파일 IIFE 구조라 외부 모듈이 상태·헬퍼에 접근할 길이 없어 아래만 추가했다. 기존 화면 로직·스타일은 손대지 않았고, 기존 9개 라우트 스크린샷이 변경 전과 픽셀 동일함을 확인했다.
1. `<link rel="stylesheet" href="/test/flow.css">`, `<script src="/test/estimate.js" defer>`, `<script src="/test/flow.js" defer>`
2. `window.HD = {S, esc, byId, sorted, vic, …, need, render}` 읽기 전용 브리지
3. 라우터: `r==='test'`면 `HDT.view()` 결과를 그리고, `#/` 진입 시 `hd_ui_variant`가 test면 `#/test`로 보냄, `?ui=` 파라미터 저장

## 저장(localStorage, 접두 hd_test_)
`hd_test_apps`(신청), `hd_test_notis`(알림), `hd_test_settings`(알림 토글), `hd_test_mocklogin`, `hd_test_kch`(채널 추가했어요 표시), `hd_test_sort`, `hd_ui_variant`

## 예상 보상액 추정 v2 (사례집 2022~2025 분석 반영)
- 근거 사례: `data/test/past_cases.json` — 분쟁조정 사례집 2024·2025의 해킹 사례 11건(유출 항목별 그룹을 나눠 16행) + 2022·2023 조정 전 합의 2건(금액 없음, 제외). 2018·2019 「개인정보 보호 상담 사례집」은 상담 Q&A라 금액 사례 없음. 개별 노출·오발송 사례(5만~300만원)는 대량 해킹과 성격이 달라 제외.
- 위원회가 실제로 쓰는 기준을 그대로 규칙화: ① 유출 항목 등급 T1 일반 / T2 중요(학력·경력·직업·소득·차량·자격·이력서·사진·CI·민감) / T3 고유식별(주민번호·여권·면허·신분증) ② 일반 항목 2개 이하 vs 3개 이상 ③ 규모 구간 ④ 최근 3년 가중. "유출되지 않았다"고 적힌 항목은 등급에서 뺀다.
- 결과: `max`(상위 3건 최댓값, 만원 올림), `min`, `typical`, `basis`(사례·항목·가중 사유·출처), `tierLabel`. 사례집 관찰 범위: 일반 2개 이하 5만~15만원, 일반 3개 이상 5만~15만원, 중요 포함 15만~30만원, 주민번호 포함 25만원. 매칭 0건·항목 미공개면 "산정 중".
- 한계: 사례집 금액은 모두 위원회 조정안이며 해킹 사례 전부가 피신청인 불수락으로 불성립. 실제 지급액이 아님을 면책에 명시.

## 화면 규칙(12-08 추가)
- 유출 내역은 빨간 글씨 `.lk`(카드·상세·보상 블록)
- 기업명 옆 디데이 칩: 서버 `incident_public()`의 `deadline_at`(없으면 `reached_at`+`deadlineDays`) 기준. 서버 값이 없으면 칩을 숨김(12-10 서버 연동 완료, `incident_ext.json`의 모의 값은 더 이상 안 씀)
- 기업명 아래 "최초 피해 YYYY-MM-DD": data.json `occurred`에서 날짜 추출, 없으면 공개일(사고일)로 표시하고 "(공개일 기준)" 표기
- 정렬: 최신순(최초 피해일) · 보상액 높은순 · 참여자 많은순 · 마감순 — T2 홈 "피해 사건"과 `#/test/list`에 칩, `hd_test_sort` 저장
- 공유하기: 내 참여 목록·참여 완료·신청한 사고 상세에 버튼. 폰은 OS 공유 시트(navigator.share: 카톡·문자·SNS), PC는 문구 복사. 카카오톡 전용 버튼은 카카오 JS SDK·앱 키 등록 뒤 `doShare()`에 추가

## 진행 현황 중앙값·예상 완료 일정 (12-08)
- `data/test/stage_stats.json`: 단계별 중앙값(일)·법정 기한·근거. 사례집은 날짜가 마스킹돼 단계별 기간을 뽑을 수 없어, 공개된 전체 일정이 확인되는 SKT 2025 집단분쟁조정(유출 확인 4/18 → 접수 5/14 → 조정안 11/3 → 통지 11/5 → 불수락 11/20, 216일)을 n=1 기준으로 둠. "모임 성립 → 조정 신청" 45일은 개시 의결 날짜가 미확인이라 '추정' 표시
- 참여 완료 화면: 진행 현황(현재 단계 "N일째 진행 중 (중앙값 M일)") + 예상 완료 일정 표(단계 전이·예상 완료 연월·중앙값·법정 기한) + 남은 단계 합계·예상 결과 연월
- 해킹닥터 신청 데이터(접수·모임 성립 시각)가 쌓이면 중앙값을 자체 집계로 교체. 집계 지점: `stage_stats.json`만 갱신하면 됨

## 홈 목록 기준 (12-08)
- 정렬 칩에 따라 상위 5건 + "○○순 상위 5건 · 전체 N건" 문구 + 전체 폭 버튼 "피해 사건 전체 보기 (N건)"
- 최신순 = 최초 피해일(없으면 공개일) 늦은 순 / 보상액 높은순 = 추정 max / 참여자 많은순 = 서버 `incident_public().n` / 마감순 = 남은 일수 적은 순(없으면 뒤)

## 회사 자체 보상안 표시 (12-08)
- `incident_ext.json`의 `companyRelief`(발표일·항목·합의서 조항 여부·출처). 지금 삼성증권(12/4 발표: 보상보험·3만원·수수료 면제)·대신증권(1만원 등)·티빙(안심보험·포인트) 3건
- 카드에 "회사 보상안 있음" 칩, 상세에 노란 카드 + 빨간 경고("받기 전에 확인: 합의서·이의 포기 조항" + 시행령 제52조 제1호 가목 조문), 참여 신청 시트에도 경고
- 지원금 수령이 '합의'인지는 수령 조건에 따라 달라 법률 판단 대상 → 화면은 조문과 확인 사항만. 법무 확인 목록 추가. 회사 안내문(개별 통지)에 합의 조항이 확인되면 `agreementClause`에 기록

## 단계 중앙값 (12-08 조사 교체)
- `stage_stats.json`: 공개 일정이 확인되는 집단분쟁조정 5건(페이스북 2021·SKT 2025 개인정보위/소비자원·쿠팡 2026 개인정보위/소비자원)의 날짜로 구간별 일수를 계산. 개인정보위 조사 일시정지(SKT 70일·쿠팡 123일)는 구간에서 빼고 `pause`로 분리.
- 중앙값: 접수→모임 21일(n=5) · 신청→공고 종료 101일(n=5) · 공고 종료→결정 86일(n=4) · 결정→결과 42일(n=3). 신청→결정 210일(n=4), 신청→결과 266일(n=3). 쿠팡 개인정보위 건은 진행 중이라 결정 구간에서 제외.
- 화면: 예상 완료 표에 n 표시, 일시정지 경고, '중앙값 근거' 접기(사건별 신청→개시→결정 날짜·결과·출처). 일반(개인) 분쟁조정 평균 처리기간(2025년 22.7일, 2026년 9월 26일)도 각주.
- 갱신 규칙: 새 집단분쟁조정 결정·결과가 보도되면 `cases`에 추가하고 중앙값 재계산(스크립트는 커밋 메시지 참고). 해킹닥터 자체 데이터가 쌓이면 교체.

## 피해 사건 목록 분류·검색 (12-08)
- 분류 칩: 전체·금융·사기업·공공기관. `catOf()`가 data.json의 `sector`와 기관명으로 자동 분류(공공 키워드 → 금융 키워드 → 공공형 기관명 → 나머지 사기업). 틀리면 data.json `sector`를 고치거나 catOf 규칙에 예외 추가.
- 검색: 기업·기관명 부분 일치(대소문자 무시), 입력 후 250ms 반영. localStorage에는 분류(`hd_test_cat`)만 저장, 검색어는 저장 안 함.

## 마이페이지 (12-08, `#/test/menu`)
- 상단 ☰가 구 메뉴(#/menu) 대신 테스트 플로우 마이페이지로 감. 구성: 계정(로그인/로그아웃) · 내 참여(건수) · 알림(설정 상태) · 카카오톡 채널 · 기업·기관 서비스(#/b) · 소개 · 후원·문의 · 약관 · 개인정보처리방침 · 계정·데이터 삭제 · (관리자) · 테스트 화면 설정. 바로 하기·도움 받기·보관함·광고·제휴·소개·후원문의는 뺌. 하단 탭은 홈·사고·내 참여·마이페이지(알림은 상단 종 아이콘). 약관·방침은 하단 작은 링크.
- 내 정보 `#/test/me`: Supabase user 객체에서 로그인 수단·이름·이메일·가입일·최근 로그인·회원번호 앞 8자리만 표시(서버에 있는 것만). 아래 작은 글씨 '계정·데이터 삭제(탈퇴)' → '삭제' 입력 → `delete_my_account` RPC(기존 함수) → 테스트 localStorage 키 전부 삭제 → 로그아웃 → #/page/deleted. index.html 브리지에 `HD.sb()`·`HD.render()` 추가.

## 푸시 알림 3종 (12-09)
- 종류: `new_incident` 사고 발생(최초 보도 즉시) · `apply_ready` 신청 가능(사고 상태가 '확인 중'이 아니고 예상 보상액이 나오면, 보상액과 함께) · `status_update` 진행 상황(내 신청 단계 변경). 설정 키 `newInc`/`applyReady`/`status`(`hd_test_settings`), 알림 화면에서 종류별 필터·설정.
- 이벤트: `NEW_INCIDENT_PUBLISHED` → 사고 발생, `INCIDENT_CONFIRMED` → 신청 가능, `APPLICATION_STATUS_CHANGED` → 진행 상황 (`notificationRepo.push`). 서버 푸시(FCM/웹푸시) 연동 전까지는 인앱 목록이며, 화면의 내역은 저장된 알림 + 최근 사고 20건·확정 사고 10건·내 참여 상태에서 만든 자동 항목.
- 서버 연동 시: 수집기가 사고 상태를 '공식 확인'으로 바꾸는 시점에 `INCIDENT_CONFIRMED` 발행, 보상액은 estimate.js 결과를 함께 실어 보냄.

## 서버 연동 설계 (12-09 결정: 참여 신청·참여자 수·단계는 반드시 우리가 관리)
- 테이블: 기존 `group_interest`(회원 ID·사고 ID·신청 시각, contact '(미수집)') 를 참여 신청 저장소로 그대로 씀. 새로 `incident_stage`(사고별 단계·50명 도달 시각·마감), `app_cfg`(groupMin 50, deadlineDays 7), `stage_events`(단계 변경 이력 = 푸시 큐). SQL: `tools/sql/incident_stage.sql` (대표님이 Supabase SQL Editor에서 실행).
- 마감 규칙: 참여자가 50명에 도달한 시각 + 7일(`app_cfg.deadline_days`, 운영자 변경 가능). 도달 시 단계가 접수→모임 성립으로 자동(트리거 `gi_after_insert`). 12-10: SQL 적용 완료, 클라이언트는 서버 값만 사용.
- 공개 RPC `incident_public()`: 사고별 참여자 수·24h 신규·단계·마감 (개인정보 없음) → 카드 "N명 신청 중"·D-day·내 참여 단계. 운영자 RPC `stage_set`, `deadline_set`, `gi_admin_list`.
- 클라이언트 연동(12-10, `test/flow.js` `srv`·`applicationRepo`):
  - `srv.pub()` = `incident_public()` → `T.pub[incident]`. 시작 시·신청/취소 직후·탭 복귀 시·5분마다 갱신. supabase-js 로드 전이면 0.5초 간격 재시도.
  - `srv.mine()` = `group_interest` select(incident, created_at) → `T.mine`. `HD.S.user`가 바뀌면 `view()`의 `srv.sync()`가 다시 읽음.
  - 로그인 상태: `applicationRepo.list()`는 `T.mine` + `T.pub`(단계·stage_at)로 만듦. `add(id)` = insert `{incident, contact:'(미수집)'}`(중복 23505는 성공 처리), `remove(id)` = delete. 둘 다 Promise<boolean>. 레거시 화면의 `HD.S.mine`도 같이 맞춤.
  - 비로그인(openTest) 상태: 예전처럼 localStorage `hd_test_apps`. 신청 시트에 "이 기기에만 저장" 안내 + 로그인 버튼. 운영자 패널의 샘플·단계 변경·초기화는 로컬 데이터만 다룸(로그인 상태에선 `/admin/`에서 `stage_set`).
  - 접수 단계 시작 시각 = `incident_stage.stage_at`(첫 신청 때 트리거가 행을 만들므로 첫 신청 시각). 기존 3건(11st·e9pay·nhnpayco)은 12-10 `min(created_at)`으로 보정.
  - 참여자 수·D-day는 서버 값만 쓴다(숫자를 지어내지 않음). `incident_ext.json`의 모의 필드(`applicantCount`·`reachedAt`·`openedAt`·`_mock*`)는 12-10 삭제함(남은 필드: leakedShort·expectedCompensationMax·Basis·companyRelief).
  - '참여 신청 취소' 버튼: 내 참여 상세 하단 작은 글씨(confirm 후 delete).
- 운영자 화면(12-10): `/admin/` 왼쪽 메뉴 회원 → **참여 신청·단계**. 사고별 참여자 수·24h·단계·도달·마감 표시, 단계 변경(`stage_set`, 메모 포함 → stage_events 큐), 마감일 변경(`deadline_set`, KST 23:59), 신청자 목록(`gi_admin_list`, 회원 번호 앞 8자리·시각만), 운영 설정(`app_cfg` group_min·deadline_days 직접 update; RLS cfg_admin). 기존 '집단분쟁 참여'(admin_gm_list)는 '(구)'로 남김.
- 푸시: 기존 웹푸시(push_subs + GitHub Actions `push.yml` + `tools/push_send.mjs`)를 3종으로 확장. 사고 발생 = 기존 'new'. 신청 가능 = data.json에서 status가 '공식 확인'으로 바뀌고 예상 보상액이 있을 때 'ready'. 진행 상황 = `stage_events_pending` 큐를 30분마다 보내는 'stage' (사고 참여자 기기에서만 표시: sw.js의 gnames 필터). 앱(플레이스토어 TWA)에서도 같은 웹푸시가 울림.
- 남은 구현: ① 클라이언트 applicationRepo → group_interest insert/delete + incident_public 반영 ② 알림 설정에 푸시 구독 버튼(레거시 pushInit 재사용) ③ push_send.mjs 'ready'·'stage' + sw.js 표시 ④ 관리자 화면 단계 변경 UI.

## 채워야 할 데이터
- `past_cases.json`: 사례집 실제 값. 지금은 프로젝트 보관 사례집(2024·2025)에서 금액이 확인된 5건 + 금액 미확인 1건(VMS). 사례 번호가 "확인 필요"로 표시된 항목은 쪽수로만 특정됨
- `major_breaches.json`: `expectedCompensationMax`는 null(=추정 로직 사용). 수동 값을 넣으면 그 값이 우선

## 법무 확인 필요(코드가 판단하지 않음)
- "최대 N만원 보상 가능" 문구의 표시 가능 여부(추정치·면책 포함)
- 유출 여부 "확인 중"인 사고에도 참여 신청을 받는지
- 전화번호는 받지 않기로 결정(12-08). 진행 상황 알림은 카카오톡 채널 친구 추가 + 앱 푸시. 채널 메시지의 동의 문구('광고·마케팅 메시지 수신')와 정보성 발송 내용의 정합성은 법무 확인 필요
- 카카오톡 채널 개설(빌드리머스 명의) 뒤 `test/flow.js`의 `KAKAO_CHANNEL`에 URL 입력. 친구 여부 실제 확인은 비즈 앱 전환 + 동의항목 승인 뒤 `kakaoFriendCheck()` 교체

## 카카오 연결 (12-10)
- 채널 `https://pf.kakao.com/_fxlixmX`(빌드리머스). 채널 추가 버튼은 `/friend` 페이지를 새 창으로 열고, 돌아와서 '채널 추가했어요'(자기 신고, `hd_test_kch`). 실제 친구 여부 확인은 비즈 앱 전환(A3) + '카카오톡 채널 추가 상태 및 내역' 동의항목(A4) 승인 뒤 API로 교체.
- 카카오톡 공유: JS SDK 2.8.4를 버튼 누를 때만 로드(`kakaoReady`), `Kakao.Share.sendDefault` feed 템플릿(제목·예상 보상액 한 줄·참여 신청 버튼). SDK 로드 실패 시 기존 `doShare`(OS 공유/복사)로 대체. JavaScript 키는 공개용 클라이언트 키라 코드에 둠. 디벨로퍼스 → 플랫폼 → Web에 `https://hackingdoctor365.co.kr` 등록돼 있어야 동작.

## 푸시 3종 (12-10 구현, 기존 웹푸시 확장)
- 구독은 익명(push_subs에 endpoint만). **누구에게 보일지는 기기 안에서 결정**: `flow.js pushMirror()`가 IndexedDB `hd-push`에 `tset`(알림 설정 3종)·`tapps`(내 신청 사고 ID)·`twatch`(관심 설정)를 복사하고, `sw.js`가 받은 푸시를 그 값으로 거른다. 서버에는 아무것도 안 보낸다.
- 발송(`tools/push_send.mjs`, Actions `push.yml`):
  - `new` 사고 발생: data.json 변경 푸시 때(기존). 새 화면 사용자(tset 있음)는 서비스 목록이 없으므로 모든 새 사고를 알리고, `newInc` 끄면 조용히.
  - `ready` 신청 가능: data.json에서 status가 '공식 확인'으로 **바뀐** 사고 중 estimate.js(사례집)로 예상 보상액이 나오는 것만. 숫자 없으면 안 보냄. `applyReady` 끄면 조용히. 관심 설정한 사고가 있으면 그것만 표시.
  - `stage` 진행 상황: 30분마다(cron 7,37분) `stage_events_pending` 큐를 비워 발송 → `stage_events_mark`. 같은 사고·종류는 마지막 것만. 기기에서 `tapps`에 있는 사고만 표시(reached=모임 성립, deadline=마감 변경, stage=단계). 수동: Actions → push → Run workflow(mode=stage).
- 알림 탭 → '알림 설정'에 **앱 푸시 켜기/끄기/테스트** 카드(`pushCard`, 레거시 `pushInit/pushAct` 재사용, `HD.PUSH/pushOK/pushInit/pushAct/pSet` 브리지). 켤 때 mode='all'로.
- 인앱 '진행 상황' 알림: `stageSweep()` — 내 신청 사고의 서버 단계가 마지막 본 값(`hd_test_stageseen:<uid>`)과 다르면 `notificationRepo.push`. 첫 확인은 기록만.
- 12-10 정리: 실수로 커밋됐던 `node_modules/`(playwright) 제거, `.gitignore` 추가.

## 댓글·반응·신고 (2026-12-10, `test/social.js`, `tools/sql/social.sql`)
- 사고 상세 맨 아래: 관심(♥)·댓글 수·긍정·부정·조회수 막대 → "이 사고, 회사 대응은 어떻게 보세요?" 긍정/부정 카드(%) → 댓글(대댓글 1단계, 답글달기·신고하기·내 댓글 삭제) → 입력창(Enter 등록, Shift+Enter 줄바꿈).
- 로그인 없이 열람·조회수 집계. 관심·투표·댓글·신고는 카카오 로그인 필요. 조회수는 기기당 사고별 하루 1회.
- 신고: 유형 5가지(스팸·광고/부적절한 내용/혐오 발언/허위 정보/기타) + 사유 10~150자. 같은 댓글 1회, 내 댓글 불가. 서로 다른 회원 `app_cfg.report_hide_n`(기본 3)명 이상 → 자동 숨김 "신고가 누적되어 삭제된 댓글이에요".
- 운영자: 관리자 화면 "댓글 신고 관리" 탭(처리 대기/문제 없음/삭제 확정/전체). 문제 없음=복구+이후 자동 숨김 제외(admin_kept), 삭제 확정=숨김 유지. 신고자 정보는 화면에 표시하지 않음.
- 표는 RLS만 켜고 정책 없음 → 모든 접근은 security definer RPC(comment_add/comment_del/comments_list/comment_report/react_toggle/inc_view/inc_social/inc_social_all/report_list/report_resolve)로만.
- 용어: 참여 신청(회원 행동) / 참여자 / 단계. 구 '모임방·게시글(posts)'은 보류 기능(글 0건) — 관리자 메뉴에서 글이 생길 때만 표시.
- **자동 검토 1겹(규칙, 12-10)**: 저장 거부(도배·반복) / 보류(링크·전화번호·메신저 아이디·금칙어 → 작성자에게만 "운영자 확인 중", 남에게는 "운영자 확인 중인 댓글이에요"). 관리자 "댓글 신고 관리 → 자동 보류(규칙)" 큐에서 공개/삭제 확정, "금칙어 관리"에서 단어 추가·삭제(즉시 적용). 2겹(AI)은 API 키 준비 뒤 Edge Function으로 같은 큐에 올림.
- **홈 상단 숫자(12-10)**: 올해 1월 1일 이후 `date` 기준 사고 전체. 기업 수 = 사고명 중복 제거, 유출 건수 = `victims` 합계(단위 명·건·계정, '곳'·규모 미확인 제외). 카운트 애니메이션 1.4초. **화면에는 산출 기준 문구를 쓰지 않는다**(대표 지시) — 데이터 기준·집계 방식 설명은 화면이 아니라 FAQ/문서에만.

## 운영자 화면 v2 (2026-12-10)
- `/admin/` = 새 운영자 화면(`admin/index.html` + `admin/app.js`, 구 사이트 코드 미포함). 메뉴: 대시보드 / 사고 관리(조회, override는 다음 단계) / 참여 신청·단계 / 댓글·신고 / 회원 / 운영 설정(app_cfg·운영자 계정) / 구 관리자 화면.
- `/admin-legacy/` = 2026-12-10 기준 구 관리자 화면 보존본(기능 추가 금지, 참고용). 상단에 빨간 보존 안내 띠. 새 화면의 "구 관리자 화면" 메뉴에서만 연결.
- 두 화면 모두 운영자 이메일·비밀번호 로그인(admins.role super/admin). app.js 수정 시 `admin/index.html`의 `?v=` 수동 갱신.

- **매크로 방지(12-10)**: 서버 `rl()`로 회원별 행동 제한 — 좋아요/싫어요/관심 1분 30회·하루 400회·최소 0.5초 간격, 신고 10분 10회·하루 40회·최소 2초, 댓글 3초 간격·1분 5개·하루 100개·같은 내용 10분 1회. 조회수는 사고당 1초 안 중복 무시. 화면에서도 같은 버튼 연타 잠금(0.9~3초). 자동 숨김 기준은 서로 다른 회원 **10명**(유형 무관, app_cfg.report_hide_n).
- **지금 수집하기(운영자 대시보드)**: `collect_requests` 표에 요청 → 15분 주기 확인 작업이 수집 작업·동기화 작업을 차례로 호출. 상태(대기/수집 중/완료/실패)는 카드에 표시.

## 카카오 직접 로그인 (2026-12-10 전환)
- Supabase 내장 카카오 로그인은 이메일·프로필 사진 요청이 고정이라 사용 중단. 대신 `Kakao.Auth.authorize(scope=profile_nickname)` → `/?code=&state=` → Edge Function **kakao-login**(토큰 교환 → /v2/user/me → 계정 찾기/만들기 → magiclink hashed_token) → `verifyOtp(type=magiclink)` 로 세션.
- 계정 이메일 칸에는 `kakao_<회원번호>@id.hackingdoctor365.co.kr` 식별자만 들어가고 실제 이메일·사진은 저장하지 않음. 기존 카카오(Supabase 내장) 계정은 `auth.identities.provider_id`로 자동 연결(`kakao_find_user`).
- 가입 방식 표기는 `prov_of()`: user_metadata.provider_kind='kakao_direct' → 'kakao'. 운영자 화면은 `@id.hackingdoctor365.co.kr` 식별자를 이메일로 표시하지 않음.
- 필요한 설정: 카카오 콘솔 Redirect URI `https://hackingdoctor365.co.kr/` 등록, 동의항목 닉네임 필수(사진·이메일 사용 안 함 유지), Supabase Edge Function 비밀값 `KAKAO_REST_KEY`(REST API 키; Client Secret을 켰다면 `KAKAO_CLIENT_SECRET`도).

## 닉네임·댓글 추천 (2026-12-10 밤)
- 가입(첫 로그인) 때 `감정 + 동물 + 숫자 4자리` 닉네임을 자동으로 줘요(`member_nick` 표, `nick_me()`). 카카오 프로필 이름은 화면 어디에도 쓰지 않고 운영자 화면의 "가입 방식 · 카카오 이름" 칸에만 보여요.
- 내 정보 → 닉네임 카드에서 **7일에 1번** 바꿀 수 있어요(`nick_set`, `app_cfg.nick_change_days`). 2~12자, 한글·영문·숫자, 금칙어·운영진 사칭어·중복 불가.
- 운영자는 회원 상세의 "닉네임 변경"으로 바꿀 수 있어요(`admin_nick_set`, 빈값이면 새 랜덤). 운영자 변경은 회원의 7일 제한과 무관해요.
- 댓글마다 👍 추천(`comment_like`, 1인 1회 토글, 매크로 제한은 좋아요와 같은 rl 규칙). 목록은 `comments_list2`(현재 닉네임 + 추천 수).
- 회원 목록·상세는 `admin_members2`/`admin_member_one2`. 옛 `profiles(id,nickname)` 표는 손대지 않았어요.
- 원칙(대표님 확정): **해킹닥터는 회원 정보를 법무법인 등 외부에 전달하지 않고, 우리 서비스 목적으로만 수집·이용한다.** 방침·안내 문구는 이 원칙에 맞춰 써요.
- 진행 현황의 "카카오톡으로 알려 드려요"는 알림톡이 없어서 "알림 탭에서 알려 드려요"로 바꿨어요.

## 카카오톡 공유 카드 (2026-12-10 밤)
- 제목 "OOO 쓰셨나요? 내 정보도 털렸는지 확인해 보세요", 설명은 피해 규모 · 유출 항목 · 지금 N명 참여 중 · (추정치 있을 때만) 비슷한 사례 최대 N만원. 결과를 약속하는 말은 쓰지 않아요.
- 버튼 2개(내 피해 확인하기 / 같이 참여하기), itemContent(피해 발생·유출 항목 수·진행 단계), social(좋아요·댓글·조회).
- 이미지: `tools/share_img.py`가 `img/share/<사건id>.png`(800×400, 글자만, 로고 없음)와 `default.png`, `index.json`을 만들어요. 사이트는 index.json에 있는 사건만 사건별 이미지를 쓰고 나머지는 default.
- 자동 갱신: `.github/workflows/share.yml` — data.json·incident_ext.json이 바뀌면 내용이 바뀐 사건만 다시 그려 커밋.

## 사고 내용 수정 · 마감 후 신청 · 보관기간 (2026-12-14)
- 관리자 사고·참여 관리 → 기업명 팝업 → **내용 고치기**: 기관명·상태·피해 규모·단위·규모 설명·요약·유출 항목·원인·처분을 덮어써요(`incident_override`). 비우면 원본. 회원 화면은 `incident_overrides()`를 받아 data.json 값을 덮어써요(원본은 `_orig`).
- 마감 = 모임 성립 +14일(`app_cfg.deadline_days`). 마감 뒤 신청은 받되 `gi_admin_detail2`가 `late`로 표시, 운영자가 `gi_override`로 포함/제외/자동. 표는 `incident_public3`(n_in·n_late).
- 보관기간 정리는 `tools/sql/retention.sql`(대표님이 SQL Editor에서 실행: pg_cron 매일 03:17 KST).

## 첫 방문 "내 서비스 고르기" (2026-12-14)
- 홈 첫 방문(비로그인 테스트 모드 포함) 또는 로그인 뒤 서버 `member_nick.onboard_at`이 비어 있으면 1회 표시. 완료/건너뛰기 → 기기 `hd_pick_done` + 서버 `onboard_done()`.
- 목록: 알려진 날 90일 안(8개 미만이면 180일) 사고를 추천 고정(`incident_override.fields.pinned`) → 공식 확인 → 피해 규모 → 참여자 수 순으로 8~12개, 같은 기업 중복 제거.
- 체크 = 관심(로그인 시 서버 하트 `react_set`, 유출 항목 미확인이면 관심 목록·신청 가능 알림), 체크한 사고에 "참여 신청도 할래요" 토글 = 참여 신청(A방식). 마이페이지 → 내 활동 → 내 서비스 고르기에서 다시 열 수 있어요.

## 관심 없어요 (2026-12-14)
- 카드 아래 "관심 없어요 ×" → 홈·목록·첫 방문 추천에서 숨기고, 인앱 알림·푸시(새 사고·내용 확정)도 그 사고는 보내지 않아요(진행 상황 알림은 참여 신청한 사고라 유지). 기기 `hd_test_mute:<uid>` + 서비스워커 `tmute` + 로그인이면 서버 `inc_mute`(`mute_list/mute_set`, 로그인 시 기기↔서버 합침).
- 되돌리기: 마이페이지 → 내 활동 → 관심 없는 사고(`#/test/muted`), 홈·목록 맨 아래 "관심 없음으로 숨긴 사고 N건".

## 정식 공개 전환 (2026-12-14)
- 라우트: `#/test/…` → `#/…`. index.html `rt()`가 기본 화면(`hd_ui_variant`='test', 내부 이름 유지)일 때 모든 `#/…`를 `HDT.view(p)`로 넘기고, 옛 `#/test/…` 주소는 `#/…`로 돌린다(푸시·공유·즐겨찾기 호환). `?ui=app`도 `?ui=test`와 같음. 옛 화면은 `?ui=legacy`를 한 번 열어 둔 기기에서만.
- `openTest=false` (config.json + flow.js 기본값): 참여 신청·내 참여는 로그인 필요. 홈·목록·상세·알림함은 비로그인 열람.
- TEST 배지·'테스트 모드' 문구 제거. 마이페이지 비로그인 제목 '로그인이 필요해요'.
- sw.js `hd-shell-v7`: 알림 URL `#/…`, 옛 `#/test/…` 데이터도 `#/…`로 변환해 연다.
- manifest 바로가기: 사고 목록·내 참여·알림함. 스크린샷(shot-1~4)은 옛 화면 — 교체 필요.
- 파일 경로(`test/flow.js`, `data/test/*`)와 localStorage 키(`hd_test_*`)는 그대로(바꾸면 기기 저장값이 날아감).

## 자동 갱신 중단 감지·단계 푸시 보강 (2026-12-14)
- `freshness.yml`(12-10 작성): data.json generatedAt이 3.5시간(야간 11.5시간) 넘으면 실패 → 저장소 소유자에게 GitHub 실패 메일. **실측 문제**: GitHub가 schedule 실행을 8~15시간씩 늦춰(12-10~13 6회만 실행) 2시간 cron이 안 지켜짐 → 매시 cron으로 변경해 기회를 늘림. 그래도 보장은 아님.
- `push.yml`: 단계 변경 큐(stage_events) 발송이 30분 schedule에만 묶여 있어 같은 지연을 받음 → 매시 data.json 커밋(push 이벤트) 때도 `MODE=stage`를 함께 실행. 사고 동기화가 살아 있는 한 단계 푸시는 1시간 안에 나감.
- 남은 약점: 동기화 자체가 멈추면 둘 다 schedule에만 의존. 관리자 현황 화면의 '수집·동기화 상태'가 2차 확인.

## 적법 구조 개편 1·2차 (2026-12-15)
근거: 「적법 웹 구조·서브페이지 UI 설계 명세서 v2」 + 리스크 검토 한 장 v0.3의 대표 선택(R1·R4·R5·R7·R8·R10 공격적, R2·R3·R6·R9 안정적).
- 고지: `LEGAL_A`(상단 상시 고지)를 홈·사고 목록·사고 상세·내 참여·모임 현황에, `LEGAL_E`(외부 미제공 면책)를 하단에. 문구는 법무 확정 전 임시.
- 보상액 표현(R4): `compChip` → `casesChip`. 계산값(max/min)은 화면에 쓰지 않고 `estimate.basis`(유출 항목 유사 사례 ≤3건)를 "과거 유사 조정 사례 N건 보기"로. 누르면 `casesSheet`가 사례집 내용(연도·기관 유형·유출 항목·조정안 1인당·결과)을 그대로 나열 + DIS. 홈 집계 칩·사고 상세·모임 현황·공유 카드 항목·알림 문구·sw 푸시 문구에서 금액 제거. `es.max`는 '모임 참여 가능' 판정(유사 사례 존재)에만 내부 사용.
- 명칭: 참여 신청 → 피해자 모임 참여, 진행 단계 → 모임 현황, 태그 모임 참여 가능 / 모임 참여 중 · N/50 / 50명 충족, 알림 종류 사고 발생 · 모임 참여 가능 · 모임 현황.
- 모임 현황 2단계(`timeline`): ① 모임 참여 접수(hist 접수 시작일·인원) → ② 법정 요건 50명 충족(`reached()`: stage≥모임 성립 또는 reached_at 또는 인원≥groupMin). 예상 완료 일정(`schedule`)·중앙값 표시 삭제. 조정 3단계 DB 값은 보존, 관리자 선택지는 접수(모집 중)/50명 충족 두 개(`STG_UI`), 기록상 조정 단계면 '기록상 …' 표기.
- 사건 공식 진행(R10, `officialBox`): `i.timeline[]`(d·t·s{k,n,u})을 날짜순으로 출처 칩과 함께. 개인정보위·분쟁조정위 항목이 없으면 '날짜 미정 · 공개된 자료 없음' 행을 빈 점으로. 로펌 정보·예측 없음.
- 사고 상세: `meetBox`(모임 현황 요약 게이지) + `lawAdsBox`(3차 law_ads 연동 자리, `window.HDLaw`).
- 참여 확인 창: 저장/미수집/법무법인 미전달 안내, 버튼 '모임에 참여할게요'.
- 버그: `#/applied` 비로그인에서 `need()`→`render()`→`need()` 무한 재귀 → 로그인 창이 이미 떠 있으면 재호출 안 함.
- 미반영(별도): PASS 본인확인(중개사 계약 후), 약관·방침 v0.3(R5 자발 준수 문구 포함) 법무 송부, 푸시 'reached' 마감 문구는 "모임 집계 마감"으로 유지.

## 적법 구조 개편 3차 — 법무법인 안내(광고) (2026-12-15)
- 서버 `tools/sql/law_ads.sql`(DB 적용 완료): `law_ads`·`law_ad_stats`, RPC `law_ads_public`·`law_ad_hit`·`admin_law_ads`·`law_ad_save`·`law_ad_active`. 금액·보수 열 없음. 게재는 심의 확인서 필수, URL은 https·해킹닥터 도메인 금지.
- 클라이언트 `test/law.js`(`window.HDLaw.box(i, reached)`): 50명 충족 사고에만 카드(모든 사고 동일 규칙), 접속마다 무작위 순서, '광고' 배지·고지문, CTA는 외부 새 창(`rel=noopener`), 노출/클릭은 `law_ad_hit`로 숫자만(회원번호 없음). 0곳이면 "아직 안내 중인 법무법인이 없어요 · 개방형 광고 지면"만(대표 지시로 직접 신청 안내 문구 제외). 미충족이면 안내 한 줄. 사고 상세·모임 현황에 `lawAdsBox(i)`.
- 관리자 `#law` '법무법인 광고' 메뉴: KPI 4칸, 목록(심의 확인서 미첨부 경고), 등록·수정 폼, 게재/일시중지. 삭제 없음(중지로 대체).

## 2026-12-15 참여 자격(연령)
- 피해자 모임 단독 참여는 **만 19세 이상 본인**만. 19세 미만 피해자는 **법정대리인**(부모 등)이 대신 참여 — 개인정보 분쟁조정위원회 신청 안내(19세 미만은 법정대리인을 통해 신청, 가족관계증명서 첨부) 기준.
- 참여 시트에 '누가 참여하나요?' 선택(본인/법정대리인) → `group_interest.applicant`('self'|'guardian', 기본 self). 관리자 참여자 목록·내보내기에 '신청자' 열.
- 법정대리권 증빙은 해킹닥터가 받지 않고 법무법인 위임 단계에서 제출. PASS 본인확인은 생년월일로 만 19세 여부만 판정해 '성인 확인' 여부·출생연도만 저장(예정).

## 2026-12-15 카카오 로그인 동의항목 0개
- `Kakao.Auth.authorize`에서 `scope` 제거, Edge Function `kakao-login` v4: 회원번호(id)만 사용, 닉네임·이름을 user_metadata에 저장하지 않음(기존 회원은 다음 로그인 때 지움). 응답에서 `nick` 제거.
- 화면 닉네임은 member_nick(자동 생성)만. 관리자 화면 '카카오' 칸은 비어 보임.
- 콘솔 동의항목은 대표님이 전부 '사용 안 함'으로(할 일 v2.1 2-1).

## 2026-12-15 본인확인 정보 보관·관리자
- tools/sql/member_verify.sql 요약 참고. 관리자 회원 상세 '본인확인 정보' 카드(마스킹·전체 보기는 super+사유·삭제+사유), 운영 설정 '본인확인 필수' 스위치(app_cfg.verify_required, PASS 연동 후 켬), '본인확인 보관 현황·운영자 행위 기록' 카드.
- 결정(12-15): 본인확인 전 참여 불가, 본인확인(성인)한 회원만 50명 집계. 명단 내보내기 이메일 열 제거, '본인확인' 열 추가.
- 참여 등록이 RLS(42501)로 거부되면 사용자 화면에 "본인확인을 먼저 해야…" 안내.

## 2026-12-16 새 배포 자동 반영
- GitHub Pages가 index.html을 최대 10분 캐시해 PC에서 옛 화면이 남던 문제. `build.json`을 캐시 없이 읽어 index.html의 `BUILD`와 다르면 세션당 한 번만 `location.reload()`. scripts_bump.sh가 BUILD·build.json을 함께 갱신하므로 **배포 전 반드시 ./scripts_bump.sh**.
- PC·모바일은 같은 코드. 둘이 다르게 보이면 캐시 차이이며, 이 장치로 자동 해소.

## 2026-12-16 알려진 날 = 가장 빠른 공개 시점
- `HD.knownOf(i)`: date(최초 공개일)·firstAt·sources[].at 중 가장 이른 시점을 '알려진 날'로 쓰고 종류(기업 공지/기관 공지/언론 보도(매체)/공식 자료)를 표시. 최신순 정렬(HD.ts)도 같은 값 사용 → 카드의 '알려짐' 날짜와 정렬 순서가 항상 일치.
- 피해 발생(occurred·timeline 첫 날짜)은 사건 발생일이라 '알려진 날'과 다름. 사고 상세 '알려진 날' 줄에 공지일이 더 늦으면 괄호로 병기.

## 2026-12-16 관리자 보완 1차
- 사고 상세 **경과 편집**(incident_timeline_set/reset): 날짜·내용·출처(https) 필수, 불성립류 문구 저장 거부, 행위 기록. 회원 화면 경과·공식 진행이 이 값으로.
- 운영 설정 **참여 시트 제목·자격 안내 문구**(app_cfg.join_title/join_notice) + `cfg_public()`로 회원 화면이 서버 설정(정원·마감·본인확인 필수·문구) 사용.
- **조정 사례 관리**(past_cases 표, tools/sql/past_cases.sql): 관리자 메뉴 '조정 사례'. 회원 화면은 `past_cases_public()` 우선, data/test/past_cases.json 은 예비. outcome 필드 없음, 출처 필수.

## 2026-12-18
- 서브페이지 헤더(`bar()`/`topSm()`)에 로고(`.hlogo`) 추가 — 클릭 시 홈(`#/`)으로 이동(새로고침).
- 맨 위로 버튼(`#totop`, index.html): 420px 이상 스크롤 시 표시, 하단 메뉴 위 오른쪽. 일괄 참여 바가 있으면 더 위로(`body.hasbulk`).
- 사고 목록 "10건 더 보기" 버튼 제거 → 바닥 근처에서 자동으로 20건씩 이어 붙임(`.tmoresent` + IntersectionObserver, afterRender).
- 일괄 참여(사고 목록): `☑ 여러 건 한 번에 참여` → 카드가 체크 카드(`bulkCard`)로 바뀜. 선택 가능 = 유출 항목 확인됨·모임 중 아님·미참여(`bulkOk`). 하단 바 `bulkBar` → `bulkSheet`(선택 목록·본인/법정대리인 1회 선택·알림 동의) → `applicationRepo.add`를 순차 호출(서버는 건별 insert, RLS 42501이면 본인확인 안내). 완료 후 `#/applied`로 이동. 로그인(또는 openTest) 필요.
- 홈 주소를 루트(/)로 통일: `#/`·`#/feed`로 들어와도 피드를 그린 뒤 `history.replaceState`로 해시 제거. `ROUTES.feed='#/'`. 옛 `#/feed` 링크(푸시·즐겨찾기)도 그대로 동작.

## 2026-12-21
- 참여 거부(42501) 안내: 본인확인 필수가 꺼져 있으면 계정당 30건 한도(`JOIN_CAP`) 안내. 일괄 참여도 사전 체크.
- 비슷한 사례 박스 안내문·출처 문구 제거. 유출 항목 파서에 문장형 서술 정리 추가.
- **알림 발송(관리자 → 시스템 → 알림 발송)**: `push_manual` 표 + `admin_push_queue/cancel/list`, 발송기용 `push_manual_pending/mark`(비밀 문자열). 서버 `push_text_check`가 금액·보상·승소·조정 결과·법무법인 추천 표현을 거부. `tools/push_send.mjs` stage 모드가 큐를 함께 보냄(payload k:'manual', target=incident면 기기 tapps로 거름). sw.js v9: manual 처리 + notificationclick 주소 버그(`#/inc/..`를 잘라 열던 것) 수정.

## 릴레이 서버(hd-relay, Lightsail 서울, 13.124.54.38, relay.hackingdoctor365.co.kr)
- 관리 계정(2189-5098-5836) Lightsail. 반영 방식 A(수동): 설정 변경은 대표님이 브라우저 SSH에서 명령을 실행해야 반영됨(자동 반영 없음).
- 초기 설정: `tools/relay/bootstrap.sh` (12-22 실행 완료).
- Caddyfile 반영: `curl -fsSL https://raw.githubusercontent.com/ison0228/hackingdoctor/main/tools/relay/Caddyfile -o /tmp/Caddyfile && sudo caddy validate --config /tmp/Caddyfile --adapter caddyfile && sudo install -m 644 /tmp/Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy && echo 반영완료`
- 홈 '모임 완성 임박한 사건'(12-22): 50명 전·30명(NEAR_MIN) 이상, 내 참여·관심 없음·유출 확인 중 제외, 많이 모인 순 3건. 없으면 섹션 숨김.
- 화면 이동 규칙(12-22): 하단 탭 누르면 그 탭 초기화(검색어·일괄선택 지움·맨 위, 이미 그 탭이면 맨 위로 부드럽게). 뒤로가기는 보던 스크롤 위치 복원(30분 안). 분류·정렬은 sessionStorage(hd_sort/hd_cat). 전환 효과: 앞으로 .rtin(오른쪽에서 0.18초), 뒤로 .rtback(왼쪽에서), 움직임 줄이기 설정 시 없음.
- 카드 간결화(12-22, .tc2): ①이름·규모(알 때만) ②알려진 날·발생일(다를 때)·반응(0이면 숨김) ③유출 칩 3개+N ④과거 유사 조정 사례·상태, 관심 없어요는 × 아이콘.
- 중복 사고 정리(12-22): 수집 DB에 dupOf(대표 id)·dupNote 표시, 대표 문서에 dupAliases. 사이트는 dupOf 문서를 목록에서 빼고 #/inc/<중복id> → 대표로 자동 이동(index.html byId·render). 합친 그룹: 웅진씽크빅(woongjinthinkbig←woongjin_think,woongjin_thinkbig), 식약처(mfds_dataportal←mfds_datapotal), 웅진프리드라이프(woongjin_freedlife←woongjin_prelife), 예별(yebyeol_nonlife←yebyeol), 인크로스(inkross←incross_tdeal), 링크(lynk_pos←lynk).

## 휴대폰 본인확인(드림시큐리티 mobile-ok 표준창) 릴레이 — 2026-12-30
- 사이트: `test/verify.js`(HDV) — 마이페이지 본인확인 카드, 참여 신청 전 본인확인(운영 설정 `verify_required` 켤 때만), 완료 후 신청 이어가기.
- 서버: `tools/relay/app/` (Node 22 CommonJS, 의존성 없음) — `/verify/start`(회원 토큰→거래 ID·티켓), `/mok/client-info`(표준창이 호출, 거래요청정보), `/mok/return`(결과 토큰 수신→5초 안에 검증 요청→복호화·해시 검증→`member_verify_set`), `/verify/status`. 개인정보는 로그에 남기지 않음. 개발가이드 V3 27.06 기준.
- DB: `verify_tx`(거래 ID 1회 사용 보장) + `verify_tx_open/close`(service_role 전용).
- 설치·갱신(A방식, 대표님이 브라우저 SSH에서): `curl -fsSL https://raw.githubusercontent.com/ison0228/hackingdoctor/main/tools/relay/deploy.sh | sudo bash`
  - 처음 한 번: `/etc/hd-relay/env`에 `MOK_PASSWORD`, `SUPABASE_SERVICE_KEY` 채우기, 드림시큐리티가 보낸 `mok_keyInfo.dat`를 `/etc/hd-relay/`에 두기(`sudo chown hdrelay:hdrelay /etc/hd-relay/mok_keyInfo.dat && sudo chmod 600 /etc/hd-relay/mok_keyInfo.dat`), 그다음 Caddyfile 반영 명령(위 '릴레이 서버' 참고).
  - 테스트 키로 확인이 끝나면 env의 `MOK_ENV=prod`로 바꾸고 `sudo systemctl restart hd-relay`. 테스트 키를 운영에 쓰지 않음(계약 제11조).
- 로컬 자체 검사: `node tools/relay/app/selftest.js` (가짜 키쌍으로 암복호화·변조 탐지 확인).
