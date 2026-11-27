# 30_ingredient_classification.csv 생성 + 31_gap_analysis.md 에 넣을 수치를 stats.json 으로 출력
# 실행: PYTHONIOENCODING=utf-8 py build_classification.py
import csv, json, re, collections, pathlib, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from rules import canonical, classify, SPELLING_NOTE  # noqa: E402

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent
ROOT = HERE.parents[3]
src = (ROOT / 'app' / 'src' / 'data' / 'products.ts').read_text(encoding='utf-8')
P, _ = json.JSONDecoder().raw_decode(src[src.index('= [') + 2:])

freq = []
for line in (OUT / '00_ingredient_frequency_72products.tsv').read_text(encoding='utf-8').splitlines():
    n, name = line.split('\t')
    freq.append((name, int(n)))
assert len(freq) == 662

# ── 사전 매칭 규칙 (31_gap_analysis.md 6장 표와 같은 내용) ─────────────
ALLERGEN_25 = (r'^(리날룰|리모넨|헥실신남알|제라니올|시트로넬올|시트론넬올|알파-아이소메틸아이오논|알파-아이소메틸이오논|'
               r'하이드록시시트로넬알|벤질살리실레이트|쿠마린|벤질벤조에이트|시트랄|부틸페닐메틸프로피오날|유제놀|아이소유제놀|'
               r'아밀신남알|아밀신나밀알코올|신남알|신나밀알코올|아니스알코올|벤질신나메이트|파네솔|'
               r'하이드록시아이소헥실3-사이클로헥센카복스알데하이드|메틸2-옥티노에이트|참나무이끼추출물|나무이끼추출물|벤질알코올)$')
DICT_RULES = [  # key, 정식 규칙(태그 부여), 느슨한 규칙(검토 대상)
    ('piroctone', r'^피(록)?톤올아민$', None),
    ('climbazole', r'^클림바졸$', None),
    ('zpt', r'^징크피리치온(액)?$', None),
    ('salicylic', r'^살리실릭애씨드$|^살리실산', r'^(?!벤질).*살리실'),
    ('panthenol', r'^(덱스|디엘-)?판테놀$', r'판테닐'),
    ('niacinamide', r'^나이아신아마이드$', None),
    ('teatree', r'^티트리잎오일$', r'^티트리'),
    ('caffeine', r'^카페인$', None),
    ('biotin', r'^(비오틴|바이오틴)$', None),
    ('menthol', r'^(엘-)?멘톨$', r'멘틸|민트.*오일'),
    ('ketoconazole', r'^케토코나졸$', None),
    ('minoxidil', r'^미녹시딜$', None),
    ('sls', r'^(소듐|암모늄|티이에이-|마그네슘)라우릴설페이트$', r'라우레스설페이트|알케스설페이트'),
    ('mit', r'^메[틸칠](클로로)?이소치아졸리논', r'이소치아졸리논'),
    ('fragrance', r'^(향료|향|퍼퓸)$', None),
    ('allergen_fragrance', ALLERGEN_25, None),
]
LOOK_KEYS = {'piroctone', 'climbazole', 'zpt', 'salicylic', 'panthenol', 'niacinamide', 'teatree', 'caffeine', 'biotin', 'menthol'}
PHARM_KEYS = {'ketoconazole', 'minoxidil'}


def clean(raw):
    s = raw.split('*')[0]
    return s.replace('※', '').replace('™', '').replace('／', '/').strip()


def dict_keys(raw, loose=False):
    s = clean(raw)
    out = []
    for key, strict, lz in DICT_RULES:
        if re.search(strict, s):
            out.append(key)
        elif loose and lz and re.search(lz, s):
            out.append(key + '?')
    return out


# 식물 그룹 키 (부분 문자열 → group_key). 표기 변형·부위 차이를 한 그룹으로
PLANT_GROUP = [
    ('동백나무', 'camellia'), ('병풀', 'centella'), ('티트리', 'teatree'), ('로즈마리', 'rosemary'),
    ('녹차', 'green_tea'), ('모란', 'paeonia'), ('작약', 'paeonia'), ('인도멀구슬', 'neem'), ('드럼스틱', 'moringa'),
    ('마트리카리아', 'chamomile'), ('캐모마일', 'chamomile'), ('유칼립투스', 'eucalyptus'), ('라벤더', 'lavender'),
    ('달맞이꽃', 'evening_primrose'), ('분홍바늘꽃', 'epilobium'), ('스타아니스', 'star_anise'), ('바질', 'basil'),
    ('레몬밤', 'lemon_balm'), ('뽕나무', 'mulberry'), ('구기자', 'goji'), ('석류', 'pomegranate'), ('측백', 'thuja'),
    ('대왕소나무', 'pine'), ('소나무', 'pine'), ('곰솔', 'pine'), ('솔잣나무', 'pine'), ('잣나무', 'pine'),
    ('인삼', 'ginseng'), ('로즈힙', 'rosehip'), ('잇꽃', 'safflower'), ('바닐라', 'vanilla'), ('프리지', 'freesia'),
    ('흑미', 'black_rice'), ('포도', 'grape'), ('자몽', 'grapefruit'), ('올리브', 'olive'), ('당귀', 'angelica'),
    ('자스민', 'jasmine'), ('돌콩', 'glycine_soja'), ('콩추출물', 'soybean'), ('녹두', 'mung_bean'), ('쌀추출물', 'rice'),
    ('민트', 'mint'), ('박하', 'mint'), ('장미', 'rose'), ('로즈', 'rose'), ('레몬', 'lemon'), ('감초', 'licorice'),
    ('귀리', 'oat'), ('맥문동', 'liriope'), ('쑥', 'artemisia'), ('사철쑥', 'artemisia'), ('비쑥', 'artemisia'),
    ('클로렐라', 'chlorella'), ('토탄', 'peat'), ('밤부사', 'bamboo'), ('왕대', 'bamboo'), ('코코넛', 'coconut'),
    ('해바라기', 'sunflower'), ('아르간', 'argan'), ('호호바', 'jojoba'), ('대추', 'jujube'), ('백합', 'lily'),
    ('연꽃', 'lotus'), ('서양송악', 'ivy'), ('아이비', 'ivy_gourd'),
]


def group_for(can, grp):
    if grp:
        return grp
    for sub, g in PLANT_GROUP:
        if sub in can:
            return g
    return can  # 단일 표기: 그룹 없음(영문 키 미부여)


# 표기 변형 묶음 정보
variants = collections.defaultdict(list)
for raw, n in freq:
    variants[canonical(raw)].append(raw)

rows = []
for raw, n in freq:
    can = canonical(raw)
    cls, grp, concern, note = classify(can)
    gk = group_for(can, grp)
    keys = dict_keys(raw)
    loose = [k for k in dict_keys(raw, loose=True) if k.endswith('?')]
    notes = [x for x in [note, SPELLING_NOTE.get(clean(raw), '')] if x]
    if clean(raw) != raw:
        notes.append('원문에 주석·기호 섞임(*·※·™) — 제거 후 매칭')
    if len(variants[can]) > 1:
        others = [v for v in variants[can] if v != raw]
        notes.append('같은 성분 다른 표기: ' + ', '.join(others))
    if loose:
        notes.append('느슨한 규칙에 걸림: ' + ', '.join(loose) + ' (사전 태그 안 붙임)')
    rows.append({
        'raw_name': raw, 'canonical': can, 'group_key': gk, 'function_class': cls, 'n_products': n,
        'in_dictionary': ';'.join(keys) if keys else 'N',
        'candidate_concern': concern, 'note': ' / '.join(notes),
    })

with open(OUT / '30_ingredient_classification.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

# ── 통계 ───────────────────────────────────────────────────────
stats = {}
stats['class_counts'] = collections.Counter(r['function_class'] for r in rows).most_common()
stats['n_canonical'] = len(variants)
stats['n_groups'] = len({r['group_key'] for r in rows})
stats['variant_sets'] = {c: v for c, v in variants.items() if len(v) > 1}

# 그룹별 제품 수 (제품 단위 중복 제거)
by_raw = {r['raw_name']: r for r in rows}
grp_products = collections.defaultdict(set)
grp_members = collections.defaultdict(set)
for i, p in enumerate(P):
    for raw in p['ingredients']:
        r = by_raw[raw]
        grp_products[r['group_key']].add(i)
        grp_members[r['group_key']].add(r['canonical'])
dict_groups = {r['group_key'] for r in rows if r['in_dictionary'] != 'N'}
cands = []
for g, prods in grp_products.items():
    rs = [r for r in rows if r['group_key'] == g]
    concern = sorted({c for r in rs for c in r['candidate_concern'].split(';') if c})
    if not concern or g in dict_groups:
        continue
    cands.append({'group_key': g, 'n_products': len(prods), 'members': sorted(grp_members[g]),
                  'class': sorted({r['function_class'] for r in rs}), 'concern': concern})
cands.sort(key=lambda x: (-x['n_products'], x['group_key']))
stats['candidates'] = cands
# 사전 그룹이지만 사전 규칙 밖 표기(티트리 추출물 등)
stats['dict_group_offrule'] = [
    {'raw': r['raw_name'], 'group': r['group_key'], 'n': r['n_products']}
    for r in rows if r['group_key'] in dict_groups and r['in_dictionary'] == 'N']

# 태그 감사
audit = []
for i, p in enumerate(P):
    found = collections.defaultdict(list)
    for raw in p['ingredients']:
        for k in dict_keys(raw):
            found[k].append(raw)
    tags = set(p['look']) | set(p['caution'])
    missing = sorted(set(found) - tags)
    extra = sorted(tags - set(found))
    loose = sorted({k for raw in p['ingredients'] for k in dict_keys(raw, loose=True) if k.endswith('?')})
    if missing or extra:
        audit.append({'i': i, 'name': p['name'], 'missing': {k: found[k] for k in missing}, 'extra': extra,
                      'loose': loose})
    p['_found'] = sorted(found)
    p['_loose'] = loose
stats['audit'] = audit
stats['loose_by_product'] = [(i, p['name'], p['_loose'], sorted({raw for raw in p['ingredients'] if any(k.endswith('?') for k in dict_keys(raw, loose=True))})) for i, p in enumerate(P) if p['_loose']]

# 태그 부여 방식 추정: 각 키가 어떤 원문에서 붙었는지
stats['tag_sources'] = {}
for k in LOOK_KEYS | {'sls', 'mit', 'fragrance', 'allergen_fragrance'}:
    tagged = [p for p in P if k in p['look'] + p['caution']]
    stats['tag_sources'][k] = len(tagged)

# 제품 통계
nonempty = [p for p in P if p['ingredients']]
stats['n_products'] = len(P)
stats['empty'] = [p['name'] for p in P if not p['ingredients']]
stats['no_active_by_tag'] = [p['name'] for p in P if p['ingredients'] and not (set(p['look']) & (LOOK_KEYS | PHARM_KEYS))]
stats['no_active_by_raw'] = [p['name'] for p in P if p['ingredients'] and not (set(p['_found']) & (LOOK_KEYS | PHARM_KEYS))]
stats['no_active_strict_dandruff'] = [p['name'] for p in nonempty if not (set(p['_found']) & {'piroctone', 'climbazole', 'zpt', 'salicylic', 'teatree'})]
stats['n_ing'] = sorted(len(p['ingredients']) for p in nonempty)
stats['in_product_dups'] = [(p['name'], [k for k, v in collections.Counter(p['ingredients']).items() if v > 1])
                            for p in P if len(set(p['ingredients'])) != len(p['ingredients'])]
# SLES 만 있고 SLS 없는 제품 수
sles = [p['name'] for p in P if any(re.search(r'라우레스설페이트|알케스설페이트|올레핀설포네이트', x) for x in p['ingredients'])
        and 'sls' not in p['_found']]
stats['sulfate_like_without_sls'] = sles
(HERE / 'stats.json').write_text(json.dumps(stats, ensure_ascii=False, indent=1), encoding='utf-8')
print('rows', len(rows), 'canonical', len(variants), 'groups', stats['n_groups'])
for c, n in stats['class_counts']:
    print(f'{n:4d} {c}')
