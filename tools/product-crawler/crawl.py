"""헤어·두피 제품 수집기 (다나와 인기상품순).

사용:  py crawl.py                # 전체 수집 (out/ 에 저장)
       py crawl.py --no-images    # 이미지는 받지 않음
       py crawl.py --limit 5      # 카테고리마다 5개만 (시험용)

규칙은 rules.py, 결과 형식은 README.md 참고. 표준 라이브러리만 쓴다.
"""
import argparse, csv, datetime, json, os, re, sys, time
import urllib.error, urllib.request, urllib.robotparser
from urllib.parse import urlparse

import rules

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
SCHEMA_VERSION = 1
BASE = 'https://prod.danawa.com'

_robots = {}
_last = {}


def allowed(url):
    host = urlparse(url).scheme + '://' + urlparse(url).netloc
    if host not in _robots:
        # robotparser.read()는 기본 UA로 요청해 차단될 수 있어, 우리 UA로 받아서 넘긴다
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(host + '/robots.txt', headers={'User-Agent': rules.USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as r:
                rp.parse(r.read().decode('utf-8', 'ignore').splitlines())
        except urllib.error.HTTPError as e:
            # RFC 9309: robots.txt가 4xx면 '규칙 없음', 5xx면 '전부 금지'로 본다.
            # (이미지 CDN img.danuri.io는 robots.txt에 401을 준다 = 파일 없음)
            if e.code >= 500:
                raise PermissionError(f'{host}/robots.txt 서버 오류({e.code}) — 지금은 수집하지 않는다')
            rp = None
        except urllib.error.URLError:
            rp = None
        _robots[host] = rp
    rp = _robots[host]
    return rp is None or rp.can_fetch(rules.USER_AGENT, url)


def fetch(url, delay, binary=False):
    if not allowed(url):
        raise PermissionError('robots.txt disallows ' + url)
    host = urlparse(url).netloc
    wait = _last.get(host, 0) + delay - time.time()
    if wait > 0:
        time.sleep(wait)
    req = urllib.request.Request(url, headers={'User-Agent': rules.USER_AGENT})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read()
            _last[host] = time.time()
            return body if binary else body.decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            _last[host] = time.time()
            if e.code in (403, 418, 429) or attempt == 2:
                raise
            time.sleep(delay * (attempt + 2))
        except urllib.error.URLError:
            if attempt == 2:
                raise
            time.sleep(delay * (attempt + 2))


# ── 페이지 안의 Next.js 데이터 꺼내기 ─────────────────────────
def flight(html):
    chunks = re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html)
    return ''.join(json.loads(c) for c in chunks)


def queries(f):
    """React Query로 미리 채워 둔 데이터 {queryKey 두 번째 값: data}"""
    dec, out = json.JSONDecoder(), {}
    for m in re.finditer(r'\{"dehydratedAt":\d+,"state":', f):
        try:
            obj, _ = dec.raw_decode(f, m.start())
        except ValueError:
            continue
        key = obj.get('queryKey') or []
        name = key[1] if len(key) > 1 else key[0] if key else None
        out[name] = obj.get('state', {}).get('data')
    return out


def list_page(cate):
    html = fetch(f'{BASE}/list/?cate={cate}', rules.DELAY_SEC)
    f = flight(html)
    dec = json.JSONDecoder()
    m = re.search(r'\{"products":\[', f)
    data = dec.raw_decode(f, m.start())[0] if m else {'products': [], 'totalCount': 0}
    children = []
    m = re.search(r'"childCategories":\[', f)
    if m:
        children = dec.raw_decode(f, m.end() - 1)[0]
    title = (re.findall(r'<title>([^<:]*)', html) or [''])[0].strip()
    return data, children, title


def detail_page(pcode):
    html = fetch(f'{BASE}/info/?pcode={pcode}', rules.DELAY_SEC)
    q = queries(flight(html))
    ld = {}
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            o = json.loads(m.group(1))
        except ValueError:
            continue
        if o.get('@type') == 'Product':
            ld = o
    return {'basic': q.get('productBasicInfo') or {}, 'images': q.get('catalogImage') or {}, 'ld': ld}


# ── 정리 규칙 ────────────────────────────────────────────────
def parse_spec(simple):
    """'샴푸|기능성인증$탈모증상완화|약산성(pH4.5~6.5)|[주요성분]|성분$카페인' → 구조화"""
    spec = {'type': None, 'functional_certs': [], 'other_certs': [], 'attributes': [], 'key_ingredients': [],
            'ph': None, 'other': {}}
    section = None
    for i, tok in enumerate(t.strip() for t in (simple or '').split('|')):
        if not tok:
            continue
        if tok.startswith('['):
            section = tok.strip('[]')
            continue
        if '$' in tok:
            k, v = tok.split('$', 1)
            vals = [x.strip() for x in re.split(r'[,/^]', v) if x.strip()]
            if k in rules.FUNCTIONAL_CERT_KEYS:
                vals = [rules.CERT_ALIASES.get(x, x) for x in vals]
                spec['functional_certs'] += [x for x in vals if x not in spec['functional_certs']]
            elif '인증' in k:  # 비건 인증 등
                spec['other_certs'] += [x for x in vals if x not in spec['other_certs']]
            elif '성분' in k or section == '주요성분':  # 성분, 탈모완화성분 등
                spec['key_ingredients'] += [x for x in vals if x not in spec['key_ingredients']]
            else:
                spec['other'][(section + '.' if section else '') + k] = vals if len(vals) > 1 else v
            continue
        if re.fullmatch(r'[\d.]+\s*(ml|mL|g|kg|L|l)(\s*x\s*\d+)?', tok):
            continue  # 용량은 volume 필드로 따로 뺀다
        if i == 0:
            spec['type'] = tok
        elif section == '주요성분':
            spec['key_ingredients'].append(tok)
        else:
            spec['attributes'].append(tok)
        m = re.search(r'pH\s*([\d.]+\s*~\s*[\d.]+|[\d.]+)', tok)
        if m:
            spec['ph'] = m.group(1).replace(' ', '')
    return spec


def volume(name):
    m = re.search(r'(\d+(?:\.\d+)?)\s*(ml|mL|ML|g|kg|L|l)\b', name or '')
    if not m:
        return None, None
    v, u = float(m.group(1)), m.group(2).lower()
    if u == 'l':
        v, u = v * 1000, 'ml'
    if u == 'kg':
        v, u = v * 1000, 'g'
    return v, u


def concern_tags(text):
    tags = {}
    for key, words in rules.CONCERN_KEYWORDS.items():
        hit = [w for w in words if w in text]
        if hit:
            tags[key] = hit
    return tags


def segments_to_simple(segs):
    """목록의 descriptionSegments → '샴푸|기능성인증$탈모증상완화|...' (상세 페이지 simpleDescription과 같은 꼴)"""
    toks, key = [], None
    for s in segs or []:
        t = (s.get('text') or '').strip()
        if key is not None:
            toks.append(key + '$' + t)
            key = None
        elif s.get('separator') == ': ':
            key = t
        elif t:
            toks.append(t)
    return '|'.join(toks)


def num(v, cast=float):
    try:
        return cast(v)
    except (TypeError, ValueError):
        return None


def build(item, detail, cat, now):
    # 상세 페이지는 접속 환경에 따라 전체판(Next.js 데이터) 또는 간단판(JSON-LD만)으로 온다. 둘 다 처리한다.
    basic, ld = detail.get('basic', {}), detail.get('ld', {})
    simple = basic.get('simpleDescription') or segments_to_simple(item.get('descriptionSegments'))
    spec = parse_spec(simple)
    name = item.get('productName') or ld.get('name')
    vol, unit = volume(name)
    rating = ld.get('aggregateRating') or {}
    imgs = (detail.get('images') or {}).get('images') or basic.get('imageUrl') or []
    if not imgs and ld.get('image'):
        imgs = [{'url': u} for u in (ld['image'] if isinstance(ld['image'], list) else [ld['image']])]
    if not imgs and (item.get('image') or {}).get('url'):
        imgs = [{'url': item['image']['url']}]
    text = ' '.join([name or '', simple.replace('$', ' ').replace('|', ' ')])
    pcode = str(item['id'])
    return {
        'id': f'danawa:{pcode}',
        'schema_version': SCHEMA_VERSION,
        'source': 'danawa',
        'source_url': f'{BASE}/info/?pcode={pcode}',
        'collected_at': now,
        'name': name,
        'brand': item.get('brandName') or None,
        'maker': item.get('makerName') or None,
        'categories': [{
            'app_category': cat['app_category'], 'danawa_cate': cat['cate'], 'danawa_label': cat['label'],
            'rank': item.get('hitRank'),
        }],
        'volume': vol, 'volume_unit': unit,
        'price_min_krw': (item.get('price') or {}).get('min'),
        'price_avg_krw': (basic.get('price') or {}).get('avg'),
        'price_per_100_krw': (item.get('priceUnit') or {}).get('base'),
        'price_unit_text': (item.get('priceUnit') or {}).get('unitText'),
        'popularity': {
            'save_count': (item.get('stats') or {}).get('saveCount'),
            'shop_count': (item.get('stats') or {}).get('shopCount'),
            'rating': num(rating.get('ratingValue')),
            'review_count': num(rating.get('reviewCount'), int),
        },
        'product_type': spec['type'],
        'functional_certs': spec['functional_certs'],
        'other_certs': spec['other_certs'],
        'attributes': spec['attributes'],
        'key_ingredients': spec['key_ingredients'],
        'ph': spec['ph'],
        'spec_other': spec['other'],
        'spec_raw': simple,
        'concern_tags': concern_tags(text),
        'released': basic.get('makeDate') or item.get('registerDate'),
        'images': [{'url': i.get('url', '').split('?')[0], 'origin': i.get('source') or i.get('origin'), 'local': None}
                   for i in imgs if i.get('url')],
    }


def merge(old, new):
    seen = {c['danawa_cate'] for c in old['categories']}
    old['categories'] += [c for c in new['categories'] if c['danawa_cate'] not in seen]
    return old


def save_image(rec):
    os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)
    pcode = rec['id'].split(':')[1]
    for n, img in enumerate(rec['images'][:3]):
        rel = f'images/{pcode}_{n}.jpg'
        path = os.path.join(OUT, rel)
        if not os.path.exists(path):
            try:
                data = fetch(img['url'] + '?shrink=500:500', rules.IMAGE_DELAY_SEC, binary=True)
            except Exception as e:
                print('   image fail', pcode, e)
                continue
            open(path, 'wb').write(data)
        img['local'] = rel


CSV_COLS = ['id', 'name', 'brand', 'maker', 'app_categories', 'best_rank', 'functional_certs', 'other_certs', 'key_ingredients',
            'attributes', 'ph', 'concern_tags', 'volume', 'volume_unit', 'price_min_krw', 'price_per_100_krw',
            'rating', 'review_count', 'save_count', 'shop_count', 'image_local', 'image_url', 'source_url', 'collected_at']


def csv_row(r):
    return {
        'id': r['id'], 'name': r['name'], 'brand': r['brand'], 'maker': r['maker'],
        'app_categories': ';'.join(c['app_category'] for c in r['categories']),
        'best_rank': min((c['rank'] for c in r['categories'] if c['rank']), default=None),
        'functional_certs': ';'.join(r['functional_certs']), 'other_certs': ';'.join(r['other_certs']),
        'key_ingredients': ';'.join(r['key_ingredients']),
        'attributes': ';'.join(r['attributes']), 'ph': r['ph'], 'concern_tags': ';'.join(r['concern_tags']),
        'volume': r['volume'], 'volume_unit': r['volume_unit'], 'price_min_krw': r['price_min_krw'],
        'price_per_100_krw': r['price_per_100_krw'], 'rating': r['popularity']['rating'],
        'review_count': r['popularity']['review_count'], 'save_count': r['popularity']['save_count'],
        'shop_count': r['popularity']['shop_count'],
        'image_local': r['images'][0]['local'] if r['images'] else None,
        'image_url': r['images'][0]['url'] if r['images'] else None,
        'source_url': r['source_url'], 'collected_at': r['collected_at'],
    }


def reparse():
    """다시 받지 않고 out/raw/ 원본으로 정리만 새로 한다 (rules.py 태그·인증 규칙을 바꿨을 때)."""
    old = [json.loads(l) for l in open(os.path.join(OUT, 'products.jsonl'), encoding='utf-8')]
    rows = []
    for o in old:
        raw = json.load(open(os.path.join(OUT, 'raw', o['id'].split(':')[1] + '.json'), encoding='utf-8'))
        r = build(raw['list_item'], raw['detail'], raw['category'], o['collected_at'])
        r['categories'] = o['categories']
        for img, oi in zip(r['images'], o['images']):
            img['local'] = oi.get('local')
        rows.append(r)
    write_outputs(rows, None, None)
    print(f'reparsed {len(rows)} products')


def write_outputs(rows, cats, manifest):
    rows = sorted(rows, key=lambda r: (r['categories'][0]['app_category'], r['categories'][0]['rank'] or 999))
    with open(os.path.join(OUT, 'products.jsonl'), 'w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    with open(os.path.join(OUT, 'products.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=CSV_COLS)
        w.writeheader()
        for r in rows:
            w.writerow(csv_row(r))
    if cats is not None:
        json.dump(cats, open(os.path.join(OUT, 'categories.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if manifest is not None:
        json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=rules.TOP_N)
    ap.add_argument('--no-images', action='store_true')
    ap.add_argument('--reparse', action='store_true', help='다시 받지 않고 raw/로 정리만 새로')
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    if a.reparse:
        return reparse()
    now = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)

    # 1) 카테고리 목록 (하위 카테고리까지)
    todo = [dict(c) for c in rules.CATEGORIES]
    cats, items = [], []
    while todo:
        c = todo.pop(0)
        data, children, title = list_page(c['cate'])
        c['danawa_title'], c['total_count'] = title, data.get('totalCount')
        cats.append(c)
        print(f"[list] {c['label']} ({c['cate']}): {len(data['products'])}/{data.get('totalCount')} · 하위 {len(children)}")
        for p in data['products'][:a.limit]:
            items.append((p, c))
        for ch in children:
            code = '183' + str(ch['code']) if c['cate'].startswith('182') else None
            if code and not any(x['cate'] == code for x in cats + todo):
                todo.append({'cate': code, 'app_category': c['app_category'], 'label': c['label'] + ' > ' + ch['name'], 'parent': c['cate']})

    # 2) 상세 + 정리
    recs = {}
    for n, (p, c) in enumerate(items, 1):
        pcode = str(p['id'])
        raw_path = os.path.join(OUT, 'raw', pcode + '.json')
        if pcode in recs:
            recs[pcode] = merge(recs[pcode], build(p, {}, c, now))
            continue
        try:
            d = detail_page(pcode)
        except Exception as e:
            print('  detail fail', pcode, e)
            d = {}
        json.dump({'list_item': p, 'detail': d, 'category': c}, open(raw_path, 'w', encoding='utf-8'), ensure_ascii=False)
        recs[pcode] = build(p, d, c, now)
        print(f'  [{n}/{len(items)}] #{p.get("hitRank")} {recs[pcode]["name"]}')

    # 3) 이미지
    if not a.no_images:
        for r in recs.values():
            save_image(r)

    # 4) 저장
    write_outputs(list(recs.values()), cats, {
        'collected_at': now, 'schema_version': SCHEMA_VERSION, 'source': 'prod.danawa.com 인기상품순 첫 페이지',
        'top_n_per_category': a.limit, 'categories': len(cats), 'products': len(recs),
        'with_images': not a.no_images, 'user_agent': rules.USER_AGENT,
    })
    print(f'done: {len(cats)} categories, {len(recs)} products → {OUT}')


if __name__ == '__main__':
    main()
