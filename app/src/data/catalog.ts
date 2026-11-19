// 성분·제품·유형별 추천 = "카탈로그". 원본은 Supabase 표(ingredients, products, product_ingredients, recommendations,
// supabase/migrations/0005_catalog.sql). 앱은 켜질 때 한 번 읽어 온다.
// 읽기 전이거나 실패하면(오프라인, 표를 아직 안 만듦) 앱에 들어 있는 같은 자료(ingredients.ts, products.ts, 아래 BUNDLED_*)를 쓴다.
// 화면은 이 파일의 함수만 쓴다. 표가 바뀌면 화면이 다시 그려지도록 useCatalogVersion()을 부른다.
import { useSyncExternalStore } from 'react';

import { FOCUS_PRESET, SYMPTOMS, type SymptomKey } from '@/domain/symptoms';
import type { ScalpType } from '@/domain/scalpType';
import { ICONS, INGREDIENTS as BUNDLED_INGREDIENTS, type Grade, type Ingredient, type IngredientKind } from './ingredients';
import { PRODUCTS as BUNDLED_PRODUCTS, type Product } from './products';

// ───────────── 유형별 추천 ─────────────

/** 해보기 4단계 */
export type StepKey = 'habit' | 'ingredient' | 'pharmacy' | 'clinic';
export const STEP_KEYS: StepKey[] = ['habit', 'ingredient', 'pharmacy', 'clinic'];

export type Recommendation = {
  scalpType: ScalpType;
  /** 먼저 볼 증상 두 가지 (그래프·리포트 강조) */
  focus: [SymptomKey, SymptomKey];
  /** 추천 성분 (화장품 성분만). 표에서 비워 두면 주목 증상으로 자동으로 고른다 */
  ingredientKeys: string[];
  /** 처음 권하는 해보기 단계 */
  startStep: StepKey;
  /** 해보기 탭 단계 위에 보이는 한 줄 */
  message: string;
};

const SCALP_TYPES: ScalpType[] = ['normal', 'oily', 'dry', 'sensitive', 'dandruff', 'seborrheic', 'inflammatory', 'hair_loss'];

// 처음 값 (2026-11-19, 기획 확인 전 임시). Supabase recommendations 표에서 바꾸면 앱 업데이트 없이 바뀐다.
const START_STEP: Record<ScalpType, StepKey> = {
  normal: 'habit', oily: 'habit', dry: 'habit', sensitive: 'habit',
  dandruff: 'ingredient', seborrheic: 'ingredient',
  inflammatory: 'clinic', hair_loss: 'clinic',
};
const MESSAGE: Record<ScalpType, string> = {
  normal: '지금처럼 관리하면 돼요. 감는 습관부터 가볍게 해 봐요.',
  oily: '기름기가 많아요. 저녁에 감고 바로 말리는 습관부터 해 봐요.',
  dry: '각질이 보여요. 너무 뜨거운 물을 피하고 미온수로 헹궈 봐요.',
  sensitive: '붉은기가 보여요. 자극을 줄이는 습관부터 해 봐요.',
  dandruff: '비듬이 보여요. 비듬균을 줄이는 성분이 든 샴푸로 바꿔 봐요.',
  seborrheic: '기름기와 붉은기가 함께 보여요. 성분을 골라 샴푸를 바꿔 봐요.',
  inflammatory: '뾰루지가 보여요. 아프거나 고름이 있으면 피부과 상담을 먼저 권해요.',
  hair_loss: '머리카락이 갑자기 많이 빠진다면 피부과 상담을 먼저 권해요.',
};

function lookKeysFor(ingredients: Ingredient[], focus: SymptomKey[]): string[] {
  return ingredients.filter((i) => i.kind === 'look' && i.symptoms.some((s) => focus.includes(s))).map((i) => i.key);
}

export const BUNDLED_RECOMMENDATIONS: Record<ScalpType, Recommendation> = Object.fromEntries(
  SCALP_TYPES.map((t) => [t, {
    scalpType: t,
    focus: FOCUS_PRESET[t],
    ingredientKeys: lookKeysFor(BUNDLED_INGREDIENTS, FOCUS_PRESET[t]),
    startStep: START_STEP[t],
    message: MESSAGE[t],
  }]),
) as Record<ScalpType, Recommendation>;

// ───────────── DB 행 → 앱 자료 ─────────────

export type IngredientRow = {
  key: string; name: string; name_en: string; kind: string; symptoms: string[]; short: string; what: string;
  grade: string; evidence: string; caution: string | null; pharmacy: string | null; doi: string | null; sort: number;
};
export type ProductRow = {
  id: number; brand: string; name: string; full_ingredients: string[];
  product_ingredients: { ingredient_key: string }[];
};
export type RecommendationRow = {
  scalp_type: string; focus: string[]; ingredient_keys: string[]; start_step: string; message: string;
};
export type CatalogRows = { ingredients: IngredientRow[]; products: ProductRow[]; recommendations: RecommendationRow[] };

const SYMPTOM_KEYS = new Set<string>(SYMPTOMS.map((s) => s.key));
const KINDS = new Set<string>(['look', 'pharmacy', 'caution']);
const GRADES = new Set<string>(['A', 'B', 'C', '—']);

export function ingredientFromRow(r: IngredientRow): Ingredient | null {
  if (!r.key || !r.name || !KINDS.has(r.kind)) return null;
  return {
    key: r.key,
    name: r.name,
    en: r.name_en ?? '',
    kind: r.kind as IngredientKind,
    symptoms: (r.symptoms ?? []).filter((s): s is SymptomKey => SYMPTOM_KEYS.has(s)),
    short: r.short ?? '',
    what: r.what ?? '',
    grade: (GRADES.has(r.grade) ? r.grade : '—') as Grade,
    evidence: r.evidence ?? '',
    caution: r.caution ?? undefined,
    pharmacy: r.pharmacy ?? undefined,
    doi: r.doi ?? undefined,
    icon: ICONS[r.key], // 그림은 앱에 있다. 새 성분은 그림 없이 보인다
  };
}

export function productFromRow(r: ProductRow, kindOf: (key: string) => IngredientKind | undefined): Product {
  const keys = (r.product_ingredients ?? []).map((x) => x.ingredient_key);
  return {
    brand: r.brand,
    name: r.name,
    look: keys.filter((k) => kindOf(k) && kindOf(k) !== 'caution'),
    caution: keys.filter((k) => kindOf(k) === 'caution'),
    ingredients: r.full_ingredients ?? [],
  };
}

export function recommendationFromRow(r: RecommendationRow, ingredients: Ingredient[]): Recommendation | null {
  const t = r.scalp_type as ScalpType;
  if (!SCALP_TYPES.includes(t)) return null;
  const fallback = BUNDLED_RECOMMENDATIONS[t];
  const focus = (r.focus ?? []).filter((s) => SYMPTOM_KEYS.has(s)) as SymptomKey[];
  const okFocus: [SymptomKey, SymptomKey] = focus.length === 2 && focus[0] !== focus[1] ? [focus[0], focus[1]] : fallback.focus;
  const known = new Set(ingredients.map((i) => i.key));
  const keys = (r.ingredient_keys ?? []).filter((k) => known.has(k));
  return {
    scalpType: t,
    focus: okFocus,
    ingredientKeys: keys.length ? keys : lookKeysFor(ingredients, okFocus),
    startStep: (STEP_KEYS as string[]).includes(r.start_step) ? (r.start_step as StepKey) : fallback.startStep,
    message: r.message?.trim() || fallback.message,
  };
}

// ───────────── 저장소 ─────────────

type State = {
  source: 'bundled' | 'db';
  ingredients: Ingredient[];
  byKey: Map<string, Ingredient>;
  products: Product[];
  recs: Record<ScalpType, Recommendation>;
  version: number;
};

const bundledByKey = new Map(BUNDLED_INGREDIENTS.map((i) => [i.key as string, i]));
let state: State = {
  source: 'bundled', ingredients: BUNDLED_INGREDIENTS, byKey: bundledByKey, products: BUNDLED_PRODUCTS,
  recs: BUNDLED_RECOMMENDATIONS, version: 0,
};
const listeners = new Set<() => void>();

/** DB에서 읽은 행으로 바꾼다. 비어 있거나 잘못된 부분은 앱 자료를 그대로 둔다 */
export function setCatalogFromRows(rows: CatalogRows): void {
  const ingredients = rows.ingredients.map(ingredientFromRow).filter((i): i is Ingredient => i != null);
  const useIng = ingredients.length ? ingredients : state.ingredients;
  const byKey = new Map(useIng.map((i) => [i.key as string, i]));
  const kindOf = (k: string) => byKey.get(k)?.kind;
  const products = rows.products.length ? rows.products.map((p) => productFromRow(p, kindOf)) : state.products;
  const recs = { ...BUNDLED_RECOMMENDATIONS };
  for (const r of rows.recommendations) {
    const rec = recommendationFromRow(r, useIng);
    if (rec) recs[rec.scalpType] = rec;
  }
  state = { source: 'db', ingredients: useIng, byKey, products, recs, version: state.version + 1 };
  listeners.forEach((l) => l());
}

/** 테스트용: 앱 자료로 되돌린다 */
export function resetCatalog(): void {
  state = { source: 'bundled', ingredients: BUNDLED_INGREDIENTS, byKey: bundledByKey, products: BUNDLED_PRODUCTS,
    recs: BUNDLED_RECOMMENDATIONS, version: state.version + 1 };
  listeners.forEach((l) => l());
}

/** 카탈로그가 바뀌면 다시 그려지게. 반환값(버전)은 쓰지 않아도 된다 */
export function useCatalogVersion(): number {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => state.version,
    () => state.version,
  );
}

export const catalogSource = () => state.source;
export const allIngredients = () => state.ingredients;
export const allProducts = () => state.products;

/** 성분 하나. DB에서 지운 성분도 앱 자료에 있으면 보여준다 (약국 안내 화면 등) */
export function ingredient(key: string): Ingredient | undefined {
  return state.byKey.get(key) ?? bundledByKey.get(key);
}

/** 두피 유형 → 추천 묶음 (주목 증상·추천 성분·시작 단계·한 줄) */
export function recommendFor(type: ScalpType | null | undefined): Recommendation {
  return state.recs[type ?? 'normal'];
}

/** 이 증상들에 도움 되는 화장품 성분 */
export function ingredientsFor(symptoms: SymptomKey[]): Ingredient[] {
  return state.ingredients.filter((i) => i.kind === 'look' && i.symptoms.some((s) => symptoms.includes(s)));
}

/** 유형에 맞는 추천 성분 (표에 적힌 순서) */
export function recommendedIngredients(type: ScalpType | null | undefined): Ingredient[] {
  return recommendFor(type).ingredientKeys.map((k) => ingredient(k)).filter((i): i is Ingredient => i != null);
}

const compact = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 해보기에 적은 제품 이름으로 목록에서 찾기. 못 찾으면 null */
export function findProduct(query: string | null | undefined): Product | null {
  if (!query) return null;
  const q = compact(query);
  if (q.length < 3) return null;
  const list = state.products;
  return list.find((p) => compact(p.name).includes(q) || q.includes(compact(p.name)))
    ?? list.find((p) => q.includes(compact(p.brand)) && compact(p.name).includes(q.replace(compact(p.brand), '').slice(0, 4)))
    ?? null;
}

/** 이 성분이 든 제품 수 */
export function productCount(key: string): number {
  return state.products.filter((p) => p.look.includes(key) || p.caution.includes(key)).length;
}

/** 이 성분이 든 제품 목록 */
export function productsWith(key: string): Product[] {
  return state.products.filter((p) => p.look.includes(key) || p.caution.includes(key));
}
