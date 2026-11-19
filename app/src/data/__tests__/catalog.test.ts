// 카탈로그: (1) DB 시드 SQL이 앱 예비본과 같은지, (2) DB 행 → 앱 자료 변환, (3) 유형별 추천
// 시드를 다시 만들려면: WRITE_SEED=1 npx jest catalog

import {
  allIngredients, BUNDLED_RECOMMENDATIONS, findProduct, ingredient, productCount, recommendedIngredients, recommendFor,
  resetCatalog, setCatalogFromRows, type CatalogRows,
} from '../catalog';
import { INGREDIENTS } from '../ingredients';
import { PRODUCTS } from '../products';

// 노드 모듈 타입은 앱 tsconfig에 없어서 필요한 것만 적는다 (테스트는 노드에서 돈다)
declare const __dirname: string;
declare function require(name: 'fs'): { readFileSync(p: string, enc: 'utf8'): string; writeFileSync(p: string, d: string): void };
declare function require(name: 'path'): { resolve(...p: string[]): string };
const fs = require('fs');
const path = require('path');

const SEED = path.resolve(__dirname, '../../../../supabase/migrations/0006_catalog_seed.sql');

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);
const arr = (a: readonly string[]) => (a.length ? `array[${a.map(q).join(', ')}]::text[]` : `'{}'::text[]`);

function seedSql(): string {
  const out: string[] = [
    '-- 카탈로그 처음 데이터. 앱 예비본(app/src/data/ingredients.ts, products.ts, catalog.ts)에서 자동으로 만든 파일이다.',
    '-- 다시 만들기: cd app && WRITE_SEED=1 npx jest catalog',
    '-- 이미 있는 행은 건드리지 않는다(on conflict do nothing). 대시보드에서 고친 내용이 지워지지 않는다.',
    '',
    '-- 성분 사전',
  ];
  INGREDIENTS.forEach((i, n) => {
    out.push(`insert into public.ingredients (key, name, name_en, kind, symptoms, short, what, grade, evidence, caution, pharmacy, doi, sort) values (${[
      q(i.key), q(i.name), q(i.en), q(i.kind), arr(i.symptoms), q(i.short), q(i.what), q(i.grade), q(i.evidence),
      q(i.caution), q(i.pharmacy), q(i.doi), String((n + 1) * 10),
    ].join(', ')}) on conflict (key) do nothing;`);
  });
  out.push('', '-- 제품 (2026-11 판매처 상세페이지 기준)');
  PRODUCTS.forEach((p, n) => {
    out.push(`insert into public.products (id, brand, name, full_ingredients, source) values (${n + 1}, ${q(p.brand)}, ${q(p.name)}, ${arr(p.ingredients)}, '판매처 상세페이지 2026-11') on conflict do nothing;`);
  });
  out.push(`select setval(pg_get_serial_sequence('public.products', 'id'), greatest((select max(id) from public.products), 1));`);
  out.push('', '-- 제품에 든 사전 성분');
  PRODUCTS.forEach((p, n) => {
    for (const k of [...p.look, ...p.caution]) {
      out.push(`insert into public.product_ingredients (product_id, ingredient_key) values (${n + 1}, ${q(k)}) on conflict do nothing;`);
    }
  });
  out.push('', '-- 두피 유형별 추천 (start_step·message는 2026-11-19 임시값, 기획 확인 필요)');
  for (const r of Object.values(BUNDLED_RECOMMENDATIONS)) {
    out.push(`insert into public.recommendations (scalp_type, focus, ingredient_keys, start_step, message) values (${[
      q(r.scalpType), arr(r.focus), arr(r.ingredientKeys), q(r.startStep), q(r.message),
    ].join(', ')}) on conflict (scalp_type) do nothing;`);
  }
  return out.join('\n') + '\n';
}

/** 시드 SQL에 들어간 자료를 DB가 돌려줄 모양(행)으로 */
function rowsFromBundled(): CatalogRows {
  return {
    ingredients: INGREDIENTS.map((i, n) => ({
      key: i.key, name: i.name, name_en: i.en, kind: i.kind, symptoms: i.symptoms, short: i.short, what: i.what, grade: i.grade,
      evidence: i.evidence, caution: i.caution ?? null, pharmacy: i.pharmacy ?? null, doi: i.doi ?? null, sort: (n + 1) * 10,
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
  expect(fs.readFileSync(SEED, 'utf8')).toBe(sql);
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

test('추천 시작 단계 (임시값)', () => {
  expect(Object.fromEntries(Object.values(BUNDLED_RECOMMENDATIONS).map((r) => [r.scalpType, r.startStep]))).toEqual({
    normal: 'habit', oily: 'habit', dry: 'habit', sensitive: 'habit',
    dandruff: 'ingredient', seborrheic: 'ingredient', inflammatory: 'clinic', hair_loss: 'clinic',
  });
});
