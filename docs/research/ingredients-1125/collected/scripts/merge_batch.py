"""batch 폴더의 agent*.csv를 합쳐 products JSON으로. 기존 제품·서로 간 중복을 지우고, 검수 표를 만든다.

사용: py -I merge_batch.py <batch 폴더> <existing_products.txt> <out.json> <review.md>
- 이름 비교: 브랜드·제품명에서 공백·괄호·용량 표기를 지우고 소문자로.
- 영문 INCI만 있는 행, 성분이 10개 미만인 행, '[?]'가 3개 넘는 행은 넣지 않고 검수 표에 남긴다.
"""
import csv
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from to_products import split_ingredients  # noqa: E402


def key(brand: str, name: str) -> str:
    s = f'{brand}{name}' if not name.startswith(brand) else name
    s = re.sub(r'\d+(\.\d+)?\s*(ml|g|mL|ML|L|kg)\b', '', s)
    s = re.sub(r'[\s()\[\]·,._/-]+', '', s)
    return s.lower()


def main(folder: str, existing: str, out: str, review: str) -> None:
    seen = {key(b, n) for b, n in (l.rstrip('\n').split('\t', 1) for l in open(existing, encoding='utf-8') if '\t' in l)}
    products, rejected, dup = [], [], 0
    for path in sorted(glob.glob(os.path.join(folder, 'agent*.csv'))):
        for r in csv.DictReader(open(path, encoding='utf-8-sig')):
            brand, name, raw = (r.get('brand') or '').strip(), (r.get('name') or '').strip(), r.get('full_ingredients_raw') or ''
            if not brand or not name or not raw.strip():
                rejected.append((path, brand, name, 'empty'))
                continue
            k = key(brand, name)
            if k in seen:
                dup += 1
                continue
            ings = split_ingredients(raw)
            hangul = len(re.findall(r'[가-힣]', raw))
            unsure = raw.count('[?]')
            # 판매처(G마켓 등) 이미지 서버에서 읽은 행은 공식몰 규칙에 맞추려고 뺀다
            market_img = any(h in (r.get('evidence_file') or '') + (r.get('source_url') or '') for h in ('esmplus.com', 'gmarket', 'coupang', 'oliveyoung', 'naver'))
            why = 'market_image' if market_img else 'english_only' if hangul < 20 else 'too_short' if len(ings) < 10 else 'unsure_ocr' if unsure > 3 else None
            if why:
                rejected.append((path, brand, name, why))
                continue
            seen.add(k)
            products.append({
                'brand': brand, 'name': name, 'ingredients': [i.replace('[?]', '').strip() for i in ings],
                'source_url': r.get('source_url', ''), 'source_type': r.get('source_type') or 'official_mall',
                'collected_at': r.get('collected_at') or '2026-11-26',
                'product_class': r.get('product_class') if r.get('product_class') in ('cosmetic', 'functional_cosmetic', 'quasi_drug', 'otc_drug') else 'cosmetic',
                'functional_types': [x.strip() for x in re.split(r'[;,/]', r.get('functional_types') or '') if x.strip()],
                'active_ingredients': r.get('active_ingredients') or None, 'danawa_pcode': r.get('danawa_pcode') or None,
                'notes': r.get('notes') or '', 'collector': r.get('collector') or os.path.basename(path), 'ocr': (r.get('notes') or '').startswith('ocr'),
                'unsure': unsure,
            })
    json.dump({'products': products}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    lines = [f'# 병합 검수 ({len(products)}개 넣음, 중복 {dup}개, 뺀 것 {len(rejected)}개)', '',
             f"- 이미지에서 옮긴 것(ocr): {sum(p['ocr'] for p in products)}개, '[?]' 있는 것: {sum(1 for p in products if p['unsure'])}개", '',
             '## 뺀 행', '', '| 파일 | 브랜드 | 제품 | 이유 |', '|---|---|---|---|']
    lines += [f'| {os.path.basename(a)} | {b} | {n} | {w} |' for a, b, n, w in rejected]
    lines += ['', '## 넣은 행 (수집원별 개수)', '']
    by = {}
    for p in products:
        by[p['collector']] = by.get(p['collector'], 0) + 1
    lines += [f'- {k}: {v}' for k, v in sorted(by.items())]
    open(review, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(len(products), dup, len(rejected))


if __name__ == '__main__':
    main(*sys.argv[1:5])
