// data.json 에 새 사고가 생기면 폰 알림(웹 푸시)을 보낸다. GitHub Actions 에서 실행.
// 환경: PUSH_SECRET(필수), SUPABASE_URL, SUPABASE_KEY(공개 키), PREV(이전 data.json 경로), MODE=send|stage|test|setup, DRY=1
// 알림 종류: new(사고 발생) · upd(공식 절차 변동) · ready(신청 가능: '공식 확인'으로 바뀌고 예상 보상액이 나올 때) · stage(진행 상황: stage_events 큐, 30분마다) · manual(관리자 수동 알림: push_manual 큐, stage 모드에서 함께)
import crypto from 'node:crypto';
import fs from 'node:fs';
import webpush from 'web-push';
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);

const SECRET = process.env.PUSH_SECRET || '';
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_KEY;
const MODE = process.env.MODE || 'send', DRY = process.env.DRY === '1';
if (!SECRET || SECRET.length < 16) { console.error('PUSH_SECRET 이 없거나 너무 짧아요(16자 이상).'); process.exit(1); }

// 비밀 문자열에서 알림 서명용 키쌍을 항상 같은 값으로 만든다(키를 따로 보관하지 않음).
const b64u = b => Buffer.from(b).toString('base64url');
const N = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');
let d = BigInt('0x' + crypto.createHmac('sha256', SECRET).update('hackingdoctor-vapid-v1').digest('hex')) % (N - 1n) + 1n;
const ecdh = crypto.createECDH('prime256v1');
ecdh.setPrivateKey(Buffer.from(d.toString(16).padStart(64, '0'), 'hex'));
const PUB = b64u(ecdh.getPublicKey()), PRIV = b64u(Buffer.from(d.toString(16).padStart(64, '0'), 'hex'));
webpush.setVapidDetails('mailto:costac74888@gmail.com', PUB, PRIV);

const rpc = async (fn, args) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn} ${r.status} ${await r.text()}`);
  return r.json();
};
const nameOf = i => String(i.name || '').replace(/\s*[\(（][^)）]*[\)）]/g, '').replace(/\s*[–-]\s*다수 고객사\s*$/, '').trim() || String(i.name || '');
const readInc = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')).incidents || []; } catch { return null; } };

if (DRY) { console.log('공개키', PUB); }
else if (!(await rpc('push_set_pub', { p_secret: SECRET, p_pub: PUB }))) { console.error('push_set_pub 실패: 비밀 문자열이 Supabase에 넣은 값과 달라요.'); process.exit(1); }
else console.log('공개키 저장 확인');

let payloads = [];
if (MODE === 'test') payloads.push({ k: 'test', items: [] });
else if (MODE === 'send') {
  const prev = readInc(process.env.PREV || ''), cur = readInc('data.json');
  if (!prev || !prev.length || !cur) { console.log('이전 데이터가 없어 보내지 않아요.'); process.exit(0); }
  const seen = new Set(prev.map(i => i.id));
  // 과거 사고를 뒤늦게 채워 넣는 경우(백필)는 알리지 않고, 최초 공개가 최근 3일 안인 새 사고만 알린다.
  const recent = i => { const t = Date.parse(i.firstAt || ''); return Number.isFinite(t) && Date.now() - t < 72 * 3600e3; };
  const fresh = cur.filter(i => !seen.has(i.id) && recent(i)).slice(0, 10);
  if (fresh.length) payloads.push({ k: 'new', items: fresh.map(i => ({ id: i.id, n: nameOf(i) })) });
  // 공식 절차(분쟁조정·소송 등)가 바뀐 기존 사고: 참여한 사람의 기기에서만 걸러 보여 준다(기기 안 비교).
  const procs = i => (i.ev && i.ev.procs) || [];
  const sig = i => procs(i).map(p => [p.d, p.t, p.s, p.sub].join('|')).join(';');
  const prevMap = new Map(prev.map(i => [i.id, sig(i)]));
  const newest = i => procs(i).map(p => String(p.d || '')).sort().pop() || '';
  const upd = cur.filter(i => prevMap.has(i.id) && procs(i).length && prevMap.get(i.id) !== sig(i) && Date.now() - Date.parse(newest(i) + 'T00:00:00+09:00') < 45 * 86400e3).slice(0, 10);
  if (upd.length) payloads.push({ k: 'upd', items: upd.map(i => { const p = procs(i).slice().sort((a, b) => String(b.d).localeCompare(String(a.d)))[0]; return { id: i.id, n: nameOf(i), t: String(p.t || '').slice(0, 60) }; }) });
  // 신청 가능: 상태가 '공식 확인'으로 바뀐 사고 중 예상 보상액(estimate.js, 사례집 기준)이 나오는 것만. 숫자가 안 나오면 보내지 않는다.
  try {
    const E = require_('../test/estimate.js');
    const cases = (JSON.parse(fs.readFileSync('data/test/past_cases.json', 'utf8')).cases || []);
    let ext = {}; try { ext = JSON.parse(fs.readFileSync('data/test/incident_ext.json', 'utf8')).items || {}; } catch {}
    const prevSt = new Map(prev.map(i => [i.id, i.status]));
    const ready = cur.filter(i => i.status === '공식 확인' && prevSt.has(i.id) && prevSt.get(i.id) !== '공식 확인').map(i => {
      const x = ext[i.id] || {}; let max = Number(x.expectedCompensationMax) || 0;
      if (!max) { try { max = Number((E.estimate({ victims: i.victims, leaked: x.leakedShort ? x.leakedShort + ' ' + (i.leaked || '') : i.leaked }, cases) || {}).max) || 0; } catch { max = 0; } }
      return { id: i.id, n: nameOf(i), m: max };
    }).filter(i => i.m > 0).slice(0, 10);
    if (ready.length) payloads.push({ k: 'ready', items: ready.map(i => ({ id: i.id, n: i.n, m: E.manwon(i.m) })) });
  } catch (e) { console.log('ready 계산 건너뜀', e.message); }
  if (!payloads.length) { console.log('새 사고·절차 변동·확정 없음'); process.exit(0); }
} else if (MODE === 'stage') {
  // 진행 상황: 관리자 화면(stage_set/deadline_set)·50명 도달 트리거가 쌓은 stage_events 큐를 비운다. 기기에서 '내가 신청한 사고'만 걸러 보여 준다.
  // 관리자 수동 알림(push_manual) 큐: 제목·내용은 서버(push_text_check)에서 이미 걸러졌다. target=incident 면 기기에서 참여자만 보여 준다.
  const man = await rpc('push_manual_pending', { p_secret: SECRET });
  if (man && man.length) { payloads.push({ k: 'manual', items: man.map(m => ({ id: m.id, t: m.title, b: m.body, u: m.url || '', tg: m.target, inc: m.incident || '' })) }); if (!DRY) globalThis.__manualIds = man.map(m => m.id); }
  const ev = await rpc('stage_events_pending', { p_secret: SECRET });
  if ((!ev || !ev.length) && !payloads.length) { console.log('보낼 단계 변경·수동 알림 없음'); process.exit(0); }
  const cur = readInc('data.json') || [], nm = new Map(cur.map(i => [i.id, nameOf(i)]));
  const last = new Map(); for (const e of ev) last.set(e.incident + '|' + e.kind, e); // 같은 사고·종류는 마지막 것만
  // 모임 성립 알림에는 마감일(한국 날짜)을 함께 싣는다
  let dl = new Map(); try { const pub = await rpc('incident_public2', {}); for (const x of (pub || [])) if (x.deadline_at) dl.set(x.incident, new Date(Date.parse(x.deadline_at) + 9 * 3600000).toISOString().slice(0, 10)); } catch (e) { console.log('마감일 조회 실패', e.message || e); }
  const items = [...last.values()].map(e => ({ id: e.incident, n: nm.get(e.incident) || e.incident, kind: e.kind, st: e.stage || '', dl: e.kind === 'reached' ? (dl.get(e.incident) || '') : '' })).slice(0, 20);
  if (items.length) { payloads.push({ k: 'stage', items }); if (!DRY) globalThis.__stageIds = ev.map(e => e.id); }
} else { console.log('설정만 확인했어요.'); process.exit(0); }

if (DRY) { console.log('보낼 내용', JSON.stringify(payloads)); process.exit(0); }
const subs = await rpc('push_list', { p_secret: SECRET });
console.log('구독', subs.length, '건');
const dead = []; let ok = 0;
for (let i = 0; i < subs.length; i += 50) {
  await Promise.all(subs.slice(i, i + 50).map(async s => {
    try { for (const payload of payloads) await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600, urgency: 'high' }); ok++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); else console.log('실패', e.statusCode || e.message); }
  }));
}
if (dead.length) console.log('만료 삭제', await rpc('push_prune', { p_secret: SECRET, p_endpoints: dead }));
console.log('발송 완료', ok, '건');
if (globalThis.__stageIds) console.log('단계 이벤트 보냄 처리', await rpc('stage_events_mark', { p_secret: SECRET, p_ids: globalThis.__stageIds }), '건');
if (globalThis.__manualIds) console.log('수동 알림 보냄 처리', await rpc('push_manual_mark', { p_secret: SECRET, p_ids: globalThis.__manualIds, p_count: ok }), '건');
