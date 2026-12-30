'use strict';
/* hd-relay: 휴대폰 본인확인(mobile-ok 표준창) 릴레이. 127.0.0.1:8787 에서 돌고 Caddy 가 /verify/*, /mok/* 를 넘겨 줌.
   환경변수(/etc/hd-relay/env, 대표님이 직접 작성):
     MOK_KEYFILE=/etc/hd-relay/mok_keyInfo.dat   MOK_PASSWORD=...   MOK_ENV=dev|prod
     SUPABASE_URL=https://uvtsdamfxdrjwkuildqm.supabase.co   SUPABASE_ANON_KEY=sb_publishable_...   SUPABASE_SERVICE_KEY=...(service_role)
     SITE_ORIGIN=https://hackingdoctor365.co.kr   RELAY_ORIGIN=https://relay.hackingdoctor365.co.kr   PORT=8787
   개인정보(이름·전화·생년월일·DI)는 로그에 쓰지 않음. 결과는 Supabase RPC member_verify_set 으로만 저장(암호화). */
const http = require('http');
const crypto = require('crypto');
const mok = require('./mok');

const ENV = process.env;
const PORT = +(ENV.PORT || 8787);
const SITE = (ENV.SITE_ORIGIN || 'https://hackingdoctor365.co.kr').replace(/\/$/, '');
const RELAY = (ENV.RELAY_ORIGIN || 'https://relay.hackingdoctor365.co.kr').replace(/\/$/, '');
const PROD = ENV.MOK_ENV === 'prod';
const MOK_HOST = PROD ? 'https://cert.mobile-ok.com' : 'https://scert.mobile-ok.com';
const SCRIPT_URL = MOK_HOST + '/resources/js/index.js';
const RESULT_URL = MOK_HOST + '/gui/service/v1/result/request';
const SB = (ENV.SUPABASE_URL || '').replace(/\/$/, '');
const TICKET_TTL = 10 * 60 * 1000;
const START_LIMIT = { n: 5, win: 10 * 60 * 1000 }; // 한 회원이 10분에 5번까지 시작(남용 방지)

let KEY = null;
function keyInfo() { if (!KEY) KEY = mok.loadKeyInfo(ENV.MOK_KEYFILE, ENV.MOK_PASSWORD); return KEY; }

const log = (...a) => console.log(new Date().toISOString(), ...a);
const tickets = new Map(); // ticket -> {uid, txId, at, used}
const txs = new Map();     // txId -> {uid, ticket, at, status, adult, error}
const starts = new Map();  // uid -> [ts]
setInterval(() => { const now = Date.now(); for (const [k, v] of tickets) if (now - v.at > TICKET_TTL) tickets.delete(k); for (const [k, v] of txs) if (now - v.at > 2 * TICKET_TTL) txs.delete(k); }, 60 * 1000).unref();

function send(res, code, body, headers) {
  const h = Object.assign({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, headers || {});
  if (typeof body === 'object' && !(body instanceof Buffer)) { body = JSON.stringify(body); h['Content-Type'] = 'application/json; charset=utf-8'; }
  res.writeHead(code, h); res.end(body);
}
function cors(req, res) {
  const o = req.headers.origin;
  if (o === SITE || o === RELAY) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Max-Age', '600'); return true; }
  return !o; // 브라우저 밖(서버 간)에서 온 요청은 Origin 이 없음
}
function readBody(req, max) {
  return new Promise((ok, no) => { let b = []; let n = 0; req.on('data', c => { n += c.length; if (n > (max || 65536)) { no(new Error('too_large')); req.destroy(); } else b.push(c); }); req.on('end', () => ok(Buffer.concat(b).toString('utf8'))); req.on('error', no); });
}
async function sbUser(token) { // 접속 토큰으로 회원 확인
  if (!token) return null;
  const r = await fetch(SB + '/auth/v1/user', { headers: { apikey: ENV.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  if (!r.ok) return null;
  const j = await r.json(); return j && j.id ? j.id : null;
}
async function sbRpc(fn, args) { // service_role 로 RPC
  const r = await fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: ENV.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + ENV.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) throw new Error('rpc_' + fn + '_' + r.status + ':' + (j && j.message || t).slice(0, 120));
  return j;
}
function bearer(req) { const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || ''); return m ? m[1].trim() : ''; }
function rateOk(uid) { const now = Date.now(); const a = (starts.get(uid) || []).filter(t => now - t < START_LIMIT.win); if (a.length >= START_LIMIT.n) return false; a.push(now); starts.set(uid, a); return true; }
function isMobileUA(ua) { return /Android|iPhone|iPad|iPod|Mobile/i.test(ua || ''); }
function yyyymmddToDate(s) { s = String(s || '').replace(/\D/g, ''); if (s.length !== 8) return null; return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }

const html = (title, msg) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;display:flex;align-items:center;justify-content:center;min-height:90vh;margin:0;background:#F4F7F8;color:#0B1F2A}div{background:#fff;border-radius:16px;padding:28px 24px;max-width:360px;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.08)}b{font-size:17px}p{color:#2E4A57;font-size:14px;line-height:1.6}</style></head><body><div><b>${title}</b><p>${msg}</p></div><script>setTimeout(function(){try{window.close()}catch(e){}},1500)</script></body></html>`;

async function handle(req, res) {
  const u = new URL(req.url, RELAY);
  const p = u.pathname;
  if (!cors(req, res)) return send(res, 403, { error: 'origin' });
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (p === '/health' || p === '/verify/health') return send(res, 200, 'hd-relay ok', { 'Content-Type': 'text/plain' });

  /* 1) 시작: 회원 확인 → 거래 ID·티켓 발급 */
  if (p === '/verify/start' && req.method === 'POST') {
    const uid = await sbUser(bearer(req));
    if (!uid) return send(res, 401, { error: 'login' });
    if (!rateOk(uid)) return send(res, 429, { error: 'too_many' });
    const txId = mok.newClientTxId();
    const ticket = crypto.randomBytes(24).toString('base64url');
    const rec = { uid, txId, ticket, at: Date.now(), status: 'pending' };
    tickets.set(ticket, rec); txs.set(txId, rec);
    try { await sbRpc('verify_tx_open', { p_tx: txId, p_user: uid }); } catch (e) { log('tx_open_fail', e.message); return send(res, 500, { error: 'server' }); }
    return send(res, 200, { ticket, scriptUrl: SCRIPT_URL, clientInfoUrl: RELAY + '/mok/client-info?t=' + ticket, device: isMobileUA(req.headers['user-agent']) ? 'MB' : 'WB', env: PROD ? 'prod' : 'dev' });
  }
  /* 2) 표준창 스크립트가 호출: 거래요청정보 JSON */
  if (p === '/mok/client-info' && req.method === 'POST') {
    const t = u.searchParams.get('t') || '';
    const rec = tickets.get(t);
    if (!rec || Date.now() - rec.at > TICKET_TTL || rec.infoUsed) return send(res, 400, { error: 'ticket' });
    rec.infoUsed = true;
    let info; try { info = mok.reqClientInfo(keyInfo(), rec.txId, RELAY + '/mok/return'); } catch (e) { log('keyinfo_fail', e.message); return send(res, 500, { error: 'key' }); }
    return send(res, 200, info);
  }
  /* 3) 표준창 → 결과 토큰 수신(returnUrl). 5초 안에 검증 요청 → 복호화 → 저장 */
  if (p === '/mok/return' && req.method === 'POST') {
    let data = ''; try { const raw = await readBody(req, 200000); const ct = req.headers['content-type'] || ''; data = /x-www-form-urlencoded/.test(ct) ? (new URLSearchParams(raw).get('data') || '') : raw.replace(/^data=/, ''); } catch (e) { return send(res, 400, html('요청 오류', '다시 시도해 주세요.'), { 'Content-Type': 'text/html; charset=utf-8' }); }
    let token = '';
    try { let s = decodeURIComponent(data); try { s = decodeURIComponent(s); } catch (e) {} token = JSON.parse(s).encryptMOKKeyToken || ''; } catch (e) {}
    if (!token) return send(res, 400, html('본인확인 결과를 받지 못했어요', '창을 닫고 다시 시도해 주세요.'), { 'Content-Type': 'text/html; charset=utf-8' });
    let rec = null, fail = '';
    try {
      const r = await fetch(RESULT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ encryptMOKKeyToken: token }) });
      const j = await r.json();
      if (j.resultCode !== '2000') throw new Error('mok_' + j.resultCode + ':' + String(j.resultMsg || '').slice(0, 80));
      const ki = keyInfo();
      if (j.serviceId && j.serviceId !== ki.serviceId) throw new Error('service_id');
      const out = mok.decryptResult(j.encryptMOKResult, ki.privateKey);
      rec = txs.get(out.clientTxId);
      if (!rec) throw new Error('tx_unknown');
      if (rec.status !== 'pending') throw new Error('tx_reused');
      rec.status = 'checking';
      const birth = yyyymmddToDate(out.userBirthday);
      const gender = out.userGender === '1' || out.userGender === 1 ? 'M' : (out.userGender === '2' || out.userGender === 2 ? 'F' : null);
      const sv = await sbRpc('member_verify_set', { p_user: rec.uid, p_phone: out.userPhone, p_di: out.di, p_birth: birth, p_gender: gender, p_name: out.userName, p_provider: 'mobile-ok' });
      if (!sv || sv.ok !== true) { rec.status = 'fail'; rec.error = (sv && sv.error) || 'save'; }
      else { rec.status = 'ok'; rec.adult = !!sv.adult; }
      await sbRpc('verify_tx_close', { p_tx: out.clientTxId, p_status: rec.status, p_error: rec.error || null });
    } catch (e) {
      fail = e.message; log('return_fail', fail.replace(/[0-9]{6,}/g, '#'));
      if (rec) { rec.status = 'fail'; rec.error = fail.split(':')[0]; try { await sbRpc('verify_tx_close', { p_tx: rec.txId, p_status: 'fail', p_error: rec.error }); } catch (x) {} }
    }
    const ok = rec && rec.status === 'ok';
    const dup = rec && rec.error === 'di_duplicate';
    return send(res, 200, html(ok ? '본인확인이 끝났어요' : (dup ? '이미 다른 계정에서 확인된 번호예요' : '본인확인을 완료하지 못했어요'), ok ? '이 창은 곧 닫혀요. 원래 화면으로 돌아가 주세요.' : (dup ? '한 사람당 한 계정만 참여할 수 있어요. 기존 계정으로 로그인해 주세요.' : '창을 닫고 잠시 뒤 다시 시도해 주세요.')), { 'Content-Type': 'text/html; charset=utf-8' });
  }
  /* 4) 결과 조회(사이트가 짧게 폴링) */
  if (p === '/verify/status' && req.method === 'GET') {
    const uid = await sbUser(bearer(req));
    const rec = tickets.get(u.searchParams.get('t') || '');
    if (!uid || !rec || rec.uid !== uid) return send(res, 404, { error: 'none' });
    return send(res, 200, { status: rec.status === 'checking' ? 'pending' : rec.status, adult: rec.adult, error: rec.error || null });
  }
  return send(res, 404, { error: 'not_found' });
}

http.createServer((req, res) => { handle(req, res).catch(e => { log('err', e.message); try { send(res, 500, { error: 'server' }); } catch (x) {} }); })
  .listen(PORT, '127.0.0.1', () => log('hd-relay listening', PORT, PROD ? 'prod' : 'dev'));
