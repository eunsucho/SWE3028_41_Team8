// 카탈로그: (1) DB 시드 SQL이 앱 예비본과 같은지, (2) DB 행 → 앱 자료 변환, (3) 유형별 추천, (4) 표기 규칙·고민
// 시드를 다시 만들려면: WRITE_SEED=1 npx jest catalog
// 0006_catalog_seed.sql(v0.2 처음 데이터)은 이미 적용된 기록이라 그대로 두고, 지금 예비본은 0008_dictionary_v03_seed.sql로 맞춘다.

import { ALIASES, tagIngredients } from '../aliases';
import {
  allIngredients, BUNDLED_RECOMMENDATIONS, concernsFor, findProduct, ingredient, ingredientsFor, productCount, recommendedIngredients, recommendFor,
  resetCatalog, setCatalogFromRows, type CatalogRows,
} from '../catalog';
import { CONCERNS } from '../concerns';
import { INGREDIENTS } from '../ingredients';
import { PRODUCTS } from '../products';

// 노드 모듈 타입은 앱 tsconfig에 없어서 필요한 것만 적는다 (테스트는 노드에서 돈다)
declare const __dirname: string;
declare function require(name: 'fs'): { readFileSync(p: string, enc: 'utf8'): string; writeFileSync(p: string, d: string): void };
declare function require(name: 'path'): { resolve(...p: string[]): string };
const fs = require('fs');
const path = require('path');

const SEED = path.resolve(__dirname, '../../../../supabase/migrations/0008_dictionary_v03_seed.sql');

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);
const arr = (a: readonly string[]) => (a.length ? `array[${a.map(q).join(', ')}]::text[]` : `'{}'::text[]`);

function seedSql(): string {
  const out: string[] = [
    '-- 성분 사전 v0.3 데이터 (2026-11-25). 앱 예비본(app/src/data/ingredients.ts, products.ts, concerns.ts, aliases.ts, catalog.ts)에서 자동으로 만든 파일이다.',
    '-- 다시 만들기: cd app && WRITE_SEED=1 npx jest catalog',
    '-- 성분·고민·표기 규칙은 예비본 값으로 덮어쓴다(v0.2 이후 대시보드에서 고친 적 없음, 11/25 확인). 제품 행은 건드리지 않고 사전 성분 연결만 더한다.',
    '-- 근거·결정: docs/research/ingredients-1125/README.md. 표 구조는 0007_dictionary_v03.sql.',
    '',
    '-- 성분 사전',
  ];
  INGREDIENTS.forEach((i, n) => {
    out.push(`insert into public.ingredients (key, name, name_en, kind, symptoms, short, what, grade, evidence, caution, pharmacy, doi, sort, verdict, strength) values (${[
      q(i.key), q(i.name), q(i.en), q(i.kind), arr(i.symptoms), q(i.short), q(i.what), q(i.grade), q(i.evidence),
      q(i.caution), q(i.pharmacy), q(i.doi), String((n + 1) * 10), q(i.verdict ?? 'use'), q(i.strength),
    ].join(', ')}) on conflict (key) do update set name = excluded.name, name_en = excluded.name_en, kind = excluded.kind, symptoms = excluded.symptoms, `
      + 'short = excluded.short, what = excluded.what, grade = excluded.grade, evidence = excluded.evidence, caution = excluded.caution, '
      + 'pharmacy = excluded.pharmacy, doi = excluded.doi, sort = excluded.sort, verdict = excluded.verdict, strength = excluded.strength;');
  });
  out.push('', '-- 제품에 든 사전 성분 (id는 0006에서 넣은 순서와 같다)');
  PRODUCTS.slice(0, 72).forEach((p, n) => { // 73번부터는 0009(공식몰 수집)에서 넣고 tag_product로 붙인다
    for (const k of [...p.look, ...p.caution]) {
      out.push(`insert into public.product_ingredients (product_id, ingredient_key) values (${n + 1}, ${q(k)}) on conflict do nothing;`);
    }
  });
  out.push('', '-- 유형별 추천 성분 (판테놀·우레아가 각질에 연결되며 바뀜. 시작 단계·문구는 그대로)');
  for (const r of Object.values(BUNDLED_RECOMMENDATIONS)) {
    out.push(`update public.recommendations set ingredient_keys = ${arr(r.ingredientKeys)} where scalp_type = ${q(r.scalpType)};`);
  }
  out.push('', '-- 두피 고민', 'delete from public.concern_ingredients;');
  CONCERNS.forEach((c, n) => {
    out.push(`insert into public.concerns (key, label, scalp_types, judge, fallback, needs_dandruff, sort) values (${[
      q(c.key), q(c.label), arr(c.scalpTypes), q(c.judge), q(c.fallback), String(!!c.needsDandruff), String((n + 1) * 10),
    ].join(', ')}) on conflict (key) do update set label = excluded.label, scalp_types = excluded.scalp_types, judge = excluded.judge, `
      + 'fallback = excluded.fallback, needs_dandruff = excluded.needs_dandruff, sort = excluded.sort;');
  });
  out.push(`delete from public.concerns where key not in (${CONCERNS.map((c) => q(c.key)).join(', ')});`);
  for (const c of CONCERNS) {
    for (const i of c.ingredients) {
      out.push(`insert into public.concern_ingredients (concern_key, ingredient_key, role) values (${q(c.key)}, ${q(i.key)}, ${q(i.role)});`);
    }
  }
  out.push('', '-- 표기 규칙', 'delete from public.ingredient_aliases;');
  for (const a of ALIASES) {
    out.push(`insert into public.ingredient_aliases (ingredient_key, pattern, note) values (${q(a.key)}, ${q(a.pattern)}, ${q(a.note)});`);
  }
  return out.join('\n') + '\n';
}

/** 시드 SQL에 들어간 자료를 DB가 돌려줄 모양(행)으로 */
function rowsFromBundled(): CatalogRows {
  return {
    ingredients: INGREDIENTS.map((i, n) => ({
      key: i.key, name: i.name, name_en: i.en, kind: i.kind, symptoms: i.symptoms, short: i.short, what: i.what, grade: i.grade,
      evidence: i.evidence, caution: i.caution ?? null, pharmacy: i.pharmacy ?? null, doi: i.doi ?? null, sort: (n + 1) * 10,
      verdict: i.verdict ?? 'use', strength: i.strength ?? null,
    })),
    products: PRODUCTS.map((p, n) => ({
      id: n + 1, brand: p.brand, name: p.name, full_ingredients: p.ingredients,
      product_ingredients: [...p.look, ...p.caution].map((k) => ({ ingredient_key: k })),
    })),
    recommendations: Object.values(BUNDLED_RECOMMENDATIONS).map((r) => ({
      scalp_type: r.scalpType, focus: r.focus, ingredient_keys: r.ingredientKeys, start_step: r.startStep, message: r.message,
    })),
  };
}

afterEach(() => resetCatalog());

test('시드 SQL이 앱 예비본과 같다 (다르면 WRITE_SEED=1로 다시 만들기)', () => {
  const sql = seedSql();
  if (process.env.WRITE_SEED === '1') fs.writeFileSync(SEED, sql);
  expect(fs.readFileSync(SEED, 'utf8').replace(/\r\n/g, '\n')).toBe(sql); // 윈도우에서 받으면 줄바꿈이 CRLF다
});

test('제품의 사전 성분 중 약국 성분은 없다 (찾아볼/조심할 구분을 ingredients.kind로 다시 만들 수 있어야 함)', () => {
  const kind = new Map(INGREDIENTS.map((i) => [i.key, i.kind]));
  for (const p of PRODUCTS) {
    expect(p.look.every((k) => kind.get(k) === 'look')).toBe(true);
    expect(p.caution.every((k) => kind.get(k) === 'caution')).toBe(true);
  }
});

test('DB 행으로 바꿔도 화면 값이 예비본과 같다', () => {
  const before = { n: allIngredients().length, sls: productCount('sls'), p: findProduct(PRODUCTS[3].name)?.look,
    rec: recommendFor('seborrheic'), ings: recommendedIngredients('dandruff').map((i) => i.key) };
  setCatalogFromRows(rowsFromBundled());
  expect(allIngredients().length).toBe(before.n);
  expect(productCount('sls')).toBe(before.sls);
  expect(findProduct(PRODUCTS[3].name)?.look).toEqual(before.p);
  expect(recommendFor('seborrheic')).toEqual(before.rec);
  expect(recommendedIngredients('dandruff').map((i) => i.key)).toEqual(before.ings);
  expect(ingredient('piroctone')?.icon).toBeTruthy(); // 그림은 앱에서 키로 붙는다
});

test('DB에서 추천을 바꾸면 앱이 따라간다, 잘못된 값은 예비본으로', () => {
  const rows = rowsFromBundled();
  rows.recommendations = [
    { scalp_type: 'oily', focus: ['oil', 'flake'], ingredient_keys: ['salicylic', 'nope'], start_step: 'ingredient', message: '바꾼 문구' },
    { scalp_type: 'dry', focus: ['oil'], ingredient_keys: [], start_step: 'spa', message: '' },
  ];
  setCatalogFromRows(rows);
  expect(recommendFor('oily')).toEqual({ scalpType: 'oily', focus: ['oil', 'flake'], ingredientKeys: ['salicylic'], startStep: 'ingredient', message: '바꾼 문구' });
  const dry = recommendFor('dry');
  expect(dry.focus).toEqual(BUNDLED_RECOMMENDATIONS.dry.focus);
  expect(dry.startStep).toBe(BUNDLED_RECOMMENDATIONS.dry.startStep);
  expect(dry.message).toBe(BUNDLED_RECOMMENDATIONS.dry.message);
  expect(recommendFor('dandruff')).toEqual(BUNDLED_RECOMMENDATIONS.dandruff); // 표에 없는 유형은 예비본
});

test('DB에서 새 성분을 추가하면 그림 없이 보이고, 제품에도 연결된다', () => {
  const rows = rowsFromBundled();
  rows.ingredients.push({ key: 'rosemary', name: '로즈메리', name_en: 'Rosemary', kind: 'look', symptoms: ['oil', 'nope'], short: '테스트',
    what: '', grade: 'Z', evidence: '', caution: null, pharmacy: null, doi: null, sort: 999 });
  rows.products[0].product_ingredients.push({ ingredient_key: 'rosemary' });
  setCatalogFromRows(rows);
  expect(ingredient('rosemary')).toMatchObject({ name: '로즈메리', symptoms: ['oil'], grade: '—', icon: undefined });
  expect(productCount('rosemary')).toBe(1);
});

test('제품 태그는 표기 규칙(aliases)으로 다시 만들 수 있다', () => {
  for (const p of PRODUCTS) {
    expect(tagIngredients(p.ingredients).sort()).toEqual([...p.look, ...p.caution].sort());
  }
});

test('표기 규칙: 이름만 비슷한 성분은 잡지 않는다', () => {
  expect(tagIngredients(['소듐살리실레이트', '벤질살리실레이트'])).toEqual(['allergen_fragrance']);
  expect(tagIngredients(['소듐라우레스설페이트', '하이드록시에틸우레아', '티트리잎추출물', '하이드록시프로필트라이모늄하이알루로네이트', '포타슘코코일글리시네이트'])).toEqual([]);
  expect(tagIngredients(['메칠이소치아졸리논', '바이오틴', '피톤올아민', '살리실산(살리실릭애씨드)', '페퍼민트오일*※'])).toEqual(
    ['piroctone', 'salicylic', 'biotin', 'menthol', 'mit']);
});

test('고민이 가리키는 성분은 모두 사전에 있고, 주의 성분은 세기가 있다', () => {
  const keys = new Set(INGREDIENTS.map((i) => i.key as string));
  for (const c of CONCERNS) for (const i of c.ingredients) expect(keys.has(i.key)).toBe(true);
  for (const a of ALIASES) expect(keys.has(a.key)).toBe(true);
  for (const i of INGREDIENTS.filter((x) => x.kind === 'caution')) expect(i.strength).toBeDefined();
});

test('유형별 고민: 모든 유형에 2개 이상, 딱히 없어요는 맨 끝', () => {
  for (const t of ['normal', 'oily', 'dry', 'sensitive', 'dandruff', 'seborrheic', 'inflammatory', 'hair_loss'] as const) {
    const list = concernsFor(t);
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list[list.length - 1].key).toBe('nothing');
  }
});

test('정보용 성분은 증상별 추천에 나오지 않는다', () => {
  expect(ingredientsFor(['flake']).map((i) => i.key)).toEqual(['salicylic', 'panthenol', 'urea']);
});

test('DB 고민 표를 읽으면 따라가고, 비어 있으면 예비본', () => {
  const rows = rowsFromBundled();
  rows.concerns = [{ key: 'x', label: '테스트 고민', scalp_types: ['oily', 'nope'], judge: 'avoid', fallback: null, needs_dandruff: false, sort: 1,
    concern_ingredients: [{ ingredient_key: 'sls', role: 'avoid' }, { ingredient_key: 'sls', role: 'bad' }] }];
  setCatalogFromRows(rows);
  expect(concernsFor('oily')).toEqual([{ key: 'x', label: '테스트 고민', scalpTypes: ['oily'], judge: 'avoid', fallback: undefined, needsDandruff: false,
    ingredients: [{ key: 'sls', role: 'avoid' }] }]);
  resetCatalog();
  setCatalogFromRows({ ...rowsFromBundled(), concerns: [] });
  expect(concernsFor('oily').map((c) => c.key)).toEqual(['greasy', 'oil_fast', 'odor', 'bump', 'itch', 'nothing']);
});

test('예전 저장본(세기 칸 없음)은 예비본 세기를 쓴다', () => {
  const rows = rowsFromBundled();
  rows.ingredients = rows.ingredients.map(({ verdict: _v, strength: _s, ...rest }) => rest);
  setCatalogFromRows(rows);
  expect(ingredient('sls')?.strength).toBe('strong');
  expect(ingredient('fragrance')?.strength).toBe('weak');
  expect(ingredient('ceramide')?.verdict).toBe('info');
});

test('추천 시작 단계 (임시값)', () => {
  expect(Object.fromEntries(Object.values(BUNDLED_RECOMMENDATIONS).map((r) => [r.scalpType, r.startStep]))).toEqual({
    normal: 'habit', oily: 'habit', dry: 'habit', sensitive: 'habit',
    dandruff: 'ingredient', seborrheic: 'ingredient', inflammatory: 'clinic', hair_loss: 'clinic',
  });
});
