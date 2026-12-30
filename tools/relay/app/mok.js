'use strict';
/* 드림시큐리티 휴대폰 본인확인(mobile-ok) 표준창 V3 — 암복호화 (개발가이드 V3 27.06 기준, Node.js 22 CommonJS)
   1) mok_keyInfo.dat 복호화  2) 거래요청정보(encryptReqClientInfo) 생성  5) 검증결과(encryptMOKResult) 복호화 */
const crypto = require('crypto');
const fs = require('fs');

/* 1. 키 파일: AES-256-CBC. key = SHA256(pw)[0:16] + SHA256(SHA256(pw))[16:32], iv = SHA256(SHA256(pw))[0:16] */
function keyFromPassword(password) {
  const h1 = crypto.createHash('sha256').update(Buffer.from(password, 'utf8')).digest();
  const h2 = crypto.createHash('sha256').update(h1).digest();
  return { key: Buffer.concat([h1.subarray(0, 16), h2.subarray(16, 32)]), iv: h2.subarray(0, 16) };
}
function loadKeyInfo(filePath, password) {
  const enc = fs.readFileSync(filePath);
  const { key, iv } = keyFromPassword(password);
  const d = crypto.createDecipheriv('aes-256-cbc', key, iv);
  const plain = Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  const j = JSON.parse(plain);
  if (!j.ServiceId || !j.ClientPrivateKey || !j.ServerPublicKey) throw new Error('keyinfo_fields');
  return {
    serviceId: j.ServiceId,
    privateKey: crypto.createPrivateKey({ key: Buffer.from(j.ClientPrivateKey, 'base64'), format: 'der', type: 'pkcs8' }),
    serverPublicKey: crypto.createPublicKey({ key: Buffer.from(j.ServerPublicKey, 'base64'), format: 'der', type: 'spki' })
  };
}
/* 테스트용: 같은 규칙으로 키 파일 만들기 */
function makeKeyInfoFile(filePath, password, obj) {
  const { key, iv } = keyFromPassword(password);
  const c = crypto.createCipheriv('aes-256-cbc', key, iv);
  fs.writeFileSync(filePath, Buffer.concat([c.update(Buffer.from(JSON.stringify(obj), 'utf8')), c.final()]));
}

const OAEP = { padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' };
function rsaEncrypt(pubKey, buf) { return crypto.publicEncrypt(Object.assign({ key: pubKey }, OAEP), buf); }
function rsaDecrypt(privKey, buf) { return crypto.privateDecrypt(Object.assign({ key: privKey }, OAEP), buf); }

/* 2. 거래 ID: 20~40자, 유일. 'HD-' + 32자 */
function newClientTxId() {
  const id = 'HD-' + crypto.randomUUID().replace(/-/g, '');
  if (id.length < 20 || id.length > 40) throw new Error('txid_len');
  return id;
}
function nowKst14() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().replace(/\D/g, '').slice(0, 14);
}
/* 거래요청정보: {version:V2, clientTxId, requestTime} → RSA-OAEP(SHA-256) → Base64 */
function encryptReqClientInfo(serverPublicKey, clientTxId) {
  const json = JSON.stringify({ version: 'V2', clientTxId: clientTxId, requestTime: nowKst14() });
  return rsaEncrypt(serverPublicKey, Buffer.from(json, 'utf8')).toString('base64');
}
/* 표준창 요청 JSON(MOKReqClientInfo) */
function reqClientInfo(keyInfo, clientTxId, returnUrl, usageCode) {
  return {
    serviceId: keyInfo.serviceId,
    encryptReqClientInfo: encryptReqClientInfo(keyInfo.serverPublicKey, clientTxId),
    serviceType: 'telcoAuth',
    usageCode: usageCode || '01005',
    retTransferType: 'MOKToken',
    returnUrl: returnUrl,
    encryptVersion: 'V2'
  };
}

/* 5. 결과 복호화: "RSA(base64KeyIv|hashB64)|AES(결과)" */
function decryptResult(encryptMOKResult, privateKey) {
  const parts = String(encryptMOKResult || '').split('|');
  if (parts.length !== 2) throw new Error('result_format');
  const keyIvHash = rsaDecrypt(privateKey, Buffer.from(parts[0], 'base64')).toString('utf8');
  const kh = keyIvHash.split('|');
  if (kh.length !== 2) throw new Error('keyiv_format');
  const keyIv = Buffer.from(kh[0], 'base64');
  if (keyIv.length !== 48) throw new Error('keyiv_len');
  const d = crypto.createDecipheriv('aes-256-cbc', keyIv.subarray(0, 32), keyIv.subarray(32, 48));
  const plain = Buffer.concat([d.update(Buffer.from(parts[1], 'base64')), d.final()]).toString('utf8');
  const hash = crypto.createHash('sha256').update(Buffer.from(plain, 'utf8')).digest('base64');
  if (hash !== kh[1]) throw new Error('hash_mismatch');
  return JSON.parse(plain);
}
/* 테스트용: 서버가 하는 암호화를 흉내 냄 (서버 공개키 짝의 개인키 없이 이용기관 공개키로) */
function encryptResultForTest(resultObj, clientPublicKey) {
  const plain = JSON.stringify(resultObj);
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-256-cbc', key, iv);
  const enc = Buffer.concat([c.update(Buffer.from(plain, 'utf8')), c.final()]).toString('base64');
  const hash = crypto.createHash('sha256').update(Buffer.from(plain, 'utf8')).digest('base64');
  const keyIvHash = Buffer.concat([key, iv]).toString('base64') + '|' + hash;
  return rsaEncrypt(clientPublicKey, Buffer.from(keyIvHash, 'utf8')).toString('base64') + '|' + enc;
}

module.exports = { loadKeyInfo, makeKeyInfoFile, newClientTxId, reqClientInfo, encryptReqClientInfo, decryptResult, encryptResultForTest, rsaDecrypt };
