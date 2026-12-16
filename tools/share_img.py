#!/usr/bin/env python3
"""카카오톡 공유 카드 이미지(800x400) 생성.
- img/share/default.png : 공통 카드
- img/share/<사건id>.png : 사건별 카드(회사명 · 피해 규모 · 유출 항목 · 피해 발생일)
- img/share/index.json  : {"ids":[...], "hash":{id:내용해시}} — 내용이 바뀐 사건만 다시 그림
글자만 쓰고 회사 로고는 쓰지 않아요. 폰트: Noto Sans CJK KR (ubuntu: fonts-noto-cjk).
"""
import json, os, re, hashlib, glob, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'img', 'share')
W, H = 1200, 630

def font_path(weight):
    cands = [f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc',
             f'/usr/share/fonts/truetype/noto/NotoSansCJK-{weight}.ttc']
    cands += glob.glob(f'/usr/share/fonts/**/NotoSansCJK-{weight}.ttc', recursive=True)
    # 우분투 버전에 따라 파일 이름·확장자가 달라요(ttc/otf, KR 단일 파일, 가변 폰트).
    for pat in (f'NotoSansCJK*{weight}*', f'NotoSansKR*{weight}*', f'NotoSansCJK*', f'NotoSansKR*', 'NotoSans*CJK*'):
        cands += sorted(glob.glob(f'/usr/share/fonts/**/{pat}', recursive=True))
    for c in cands:
        if os.path.exists(c) and os.path.isfile(c):
            return c
    raise SystemExit('Noto Sans CJK 폰트가 없어요. fonts-noto-cjk를 설치해 주세요.')

def F(weight, size):
    p = font_path(weight)
    # ttc 안의 KR 얼굴은 보통 index 1
    for idx in (1, 0):
        try:
            return ImageFont.truetype(p, size, index=idx)
        except Exception:
            pass
    return ImageFont.truetype(p, size)

def vic_text(i):
    try:
        v = float(i.get('victims') or 0)
    except Exception:
        v = 0
    u = i.get('unit') or '명'
    if v > 0:
        if v >= 10000:
            t = ('%.1f' % (round(v / 1000) / 10)).replace('.0', '') + '만' + (' 명' if u == '명' else u)
        else:
            t = f'{int(v):,}' + u
        exact = str(i.get('victimsExact') or '') == '1' or (v < 1000 and int(v) % 10 != 0)
        return ('' if exact else '약 ') + t
    return i.get('victimsText') or ''

SENS = re.compile(r'주민\s*등록\s*번호|주민번호|여권|운전면허|면허|신분증|외국인등록|고유식별|비밀번호|카드번호|CVC|계좌|인증|CI\b|DI\b|연계정보|건강|진료|병력|의료|처방|민감|장애|환자|이력서|학력|경력|직업|소득|사진|가족|자격|위치|체중|주문|구매|결제|주소|생년월일|출생|전화|휴대|연락처|이메일|e-?mail|아이디|ID\b|회원번호|고객번호|성별|이름|성명|나이', re.I)
KEEP = re.compile(r'번호|내역|정보|이름|닉네임|소속|직급|직책|부서|사번|IP|기기|단말|국적|예약|적립|주주')

def neg_strip(text):
    # 사이트(estimate.js negStrip)와 같은 규칙: "…는 유출되지 않았다" 같은 부정 문장은 뺀다
    text = re.sub(r'\([^)]*(?:않|제외|미포함|없다|없음|미보유)[^)]*\)', ' ', str(text or ''))
    return '. '.join(x for x in re.split(r'[.。]|\s*/\s*', text) if not re.search(r'않|제외|미포함|없다고|없음|미보유', x))

def leaked_items(i, ext):
    raw = (ext or {}).get('leakedShort') or str(i.get('leaked') or '')
    raw = neg_strip(raw)
    raw = re.sub(r'\((보도|공개|민원|추정|유출 가능성|가능성)[^)]*\)', '·', raw).replace('(', '·').replace(')', '·')
    raw = re.sub(r'\s*등\s*$', '', raw)
    out, seen = [], set()
    for t in re.split(r'[·,、/]|\s+및\s+|\s+등\s+|\s+와\s+|\s+과\s+|\s+그리고\s+', raw):
        t = re.sub(r'^[^:]{1,8}:\s*', '', t)
        t = re.sub(r'^\s*(등|외)\s*|[()\s]+$', '', t).strip()
        t = re.sub(r'\s*(등|외)\s*\d*\s*(건|종|개|가지)?$', '', t).strip()
        t = re.sub(r'\s*(약\s*)?\d[\d,.]*\s*(만|천)?\s*(건|명|개|종|가지|회)$', '', t).strip()
        if len(t) > 12 and re.search(r'의\s+\S', t):
            t = re.sub(r'^.*의\s+', '', t)
        if not t or len(t) > 18 or re.match(r'^\d+(명|건|개|만|천)', t):
            continue
        if re.search(r'확인|미공개|불명|조사|보도|정황|규모|추정|여부|않|없|가능성|기준|전해짐|협박|함께|주로|열람', t):
            continue
        if not SENS.search(t) and not KEEP.search(t):
            continue
        if t in seen:
            continue
        seen.add(t); out.append(t)
    def rank(t):
        if re.search(r'주민\s*등록\s*번호|주민번호|여권|운전면허|면허|신분증|외국인등록|고유식별', t): return 0
        if re.search(r'비밀번호|카드번호|CVC|계좌|인증|CI\b|DI\b|연계정보|건강|진료|병력|의료|처방|민감|장애|환자|이력서|학력|경력|직업|소득|사진|가족|자격|위치|체중|주문|구매|결제', t, re.I): return 1
        return 2
    out.sort(key=rank)
    return out

def first_date(i):
    m = re.search(r'(\d{4})[.\-/](\d{1,2})(?:[.\-/](\d{1,2}))?', str(i.get('occurred') or i.get('date') or ''))
    if not m:
        return ''
    return f'{m.group(1)}-{int(m.group(2)):02d}' + (f'-{int(m.group(3)):02d}' if m.group(3) else '')

def bg():
    im = Image.new('RGB', (W, H), (15, 61, 62))
    px = im.load()
    for y in range(H):
        for x in range(0, W, 1):
            t = (x / W * 0.6 + y / H * 0.4)
            r = int(15 + (31 - 15) * t); g = int(61 + (111 - 61) * t); b = int(62 + (107 - 62) * t)
            px[x, y] = (r, g, b)
    d = ImageDraw.Draw(im, 'RGBA')
    d.ellipse((840, -240, 1470, 390), fill=(255, 255, 255, 14))
    d.ellipse((-180, 410, 360, 950), fill=(255, 255, 255, 10))
    return im

def fit(draw, text, weight, max_w, start, min_size=28):
    size = start
    while size > min_size:
        f = F(weight, size)
        if draw.textlength(text, font=f) <= max_w:
            return f
        size -= 2
    return F(weight, min_size)

def ellipsize(draw, text, f, max_w):
    if draw.textlength(text, font=f) <= max_w:
        return text
    while text and draw.textlength(text + '…', font=f) > max_w:
        text = text[:-1]
    return text + '…'

# 카카오톡이 위아래를 잘라 보여줄 수 있어 글자는 세로 15%~85% 띠(95~535) 안에만 둔다
def brand(d):
    d.rounded_rectangle((60, 100, 420, 150), radius=25, fill=(255, 255, 255, 34))
    d.text((84, 109), '해킹닥터 · 개인정보 유출 사고', font=F('Medium', 25), fill=(240, 250, 246))

def card_incident(i, ext):
    im = bg(); d = ImageDraw.Draw(im, 'RGBA')
    brand(d)
    name = str(i.get('name') or '').split(' (')[0]
    f1 = fit(d, name, 'Black', 1080, 96, 56)
    d.text((60, 168), name, font=f1, fill=(255, 255, 255))
    y = 168 + f1.size + 22
    vt = vic_text(i)
    if vt:
        vt = re.sub(r'\s*\([^)]*\)\s*', ' ', vt).strip()  # 괄호 설명(보도별 차이 등)은 이미지에서 생략
        f2 = fit(d, vt + ' 피해', 'Bold', 1080, 58, 40)
        d.text((60, y), ellipsize(d, vt + ' 피해', f2, 1080), font=f2, fill=(255, 224, 92))
        y += 80
    items = leaked_items(i, ext)
    if items:
        f3 = F('Medium', 36)
        txt = ' · '.join(items[:3]) + (f' 외 {len(items) - 3}건' if len(items) > 3 else '') + ' 유출'
        d.text((60, y), ellipsize(d, txt, f3, 1080), font=f3, fill=(226, 240, 234))
        y += 54
    fd = first_date(i)
    cta = '내 정보도 털렸을까? →'
    fc = F('Bold', 30); tw = d.textlength(cta, font=fc)
    d.rounded_rectangle((W - 60 - tw - 52, 468, W - 60, 532), radius=32, fill=(255, 224, 92))
    d.text((W - 60 - tw - 26, 481), cta, font=fc, fill=(20, 40, 40))
    if fd:
        d.text((60, 488), '피해 발생 ' + fd, font=F('Regular', 27), fill=(190, 214, 206))
    return im

def card_default():
    im = bg(); d = ImageDraw.Draw(im, 'RGBA')
    brand(d)
    d.text((60, 190), '내 정보도', font=F('Black', 104), fill=(255, 255, 255))
    d.text((60, 310), '털렸을까?', font=F('Black', 104), fill=(255, 224, 92))
    d.text((60, 460), '개인정보 유출 사고를 함께 확인하고 참여해요', font=F('Medium', 34), fill=(226, 240, 234))
    return im

def content_hash(i, ext):
    key = json.dumps({'ver': 3, 'n': i.get('name'), 'v': i.get('victims'), 'u': i.get('unit'), 'vx': i.get('victimsExact'), 'vt': i.get('victimsText'),
                      'l': (ext or {}).get('leakedShort') or i.get('leaked'), 'o': i.get('occurred'), 'd': i.get('date')}, ensure_ascii=False, sort_keys=True)
    return hashlib.sha1(key.encode('utf-8')).hexdigest()[:12]

def main():
    os.makedirs(OUT, exist_ok=True)
    data = json.load(open(os.path.join(ROOT, 'data.json'), encoding='utf-8'))
    inc = data['incidents'] if isinstance(data, dict) else data
    ext = {}
    p = os.path.join(ROOT, 'data', 'test', 'incident_ext.json')
    if os.path.exists(p):
        try:
            ext = json.load(open(p, encoding='utf-8'))
            if isinstance(ext, dict) and isinstance(ext.get('items'), dict):
                ext = ext['items']
        except Exception:
            ext = {}
    idxp = os.path.join(OUT, 'index.json')
    old = {}
    if os.path.exists(idxp):
        try:
            old = json.load(open(idxp, encoding='utf-8')).get('hash', {})
        except Exception:
            old = {}
    if not os.path.exists(os.path.join(OUT, 'default.png')) or '--force' in sys.argv:
        card_default().save(os.path.join(OUT, 'default.png'), optimize=True)
    hashes, made = {}, 0
    for i in inc:
        iid = str(i.get('id') or '')
        if not re.match(r'^[A-Za-z0-9_\-]+$', iid):
            continue
        e = ext.get(iid) if isinstance(ext, dict) else None
        h = content_hash(i, e)
        hashes[iid] = h
        fp = os.path.join(OUT, iid + '.png')
        if old.get(iid) == h and os.path.exists(fp) and '--force' not in sys.argv:
            continue
        card_incident(i, e).save(fp, optimize=True); made += 1
    # 사라진 사건 이미지는 그대로 둠(공유된 링크가 남아 있을 수 있음)
    json.dump({'ids': sorted(hashes), 'hash': hashes}, open(idxp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'share images: {made} made, {len(hashes)} total')

if __name__ == '__main__':
    main()
