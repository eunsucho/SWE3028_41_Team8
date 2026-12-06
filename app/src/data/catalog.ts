// 성분·제품·유형별 추천 = "카탈로그". 원본은 Supabase 표(ingredients, products, product_ingredients, recommendations,
// supabase/migrations/0005_catalog.sql). 앱은 켜질 때 한 번 읽어 온다.
// 읽기 전이거나 실패하면(오프라인, 표를 아직 안 만듦) 앱에 들어 있는 같은 자료(ingredients.ts, products.ts, 아래 BUNDLED_*)를 쓴다.
// 화면은 이 파일의 함수만 쓴다. 표가 바뀌면 화면이 다시 그려지도록 useCatalogVersion()을 부른다.
import { useSyncExternalStore } from 'react';

import { FOCUS_PRESET, SYMPTOMS, type SymptomKey } from '@/domain/symptoms';
import { TYPE_NAME } from '@/domain/scalpDegree';
import type { ScalpType } from '@/domain/scalpType';
import { goodKeysFor, rankShampoos, type ShampooHit } from '@/domain/shampooFinder';
import { CONCERNS as BUNDLED_CONCERNS, concernsForType, type Concern, type ConcernFallback, type ConcernJudge, type ConcernRole } from './concerns';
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

/** 판정에 쓰는 성분인지 (정보용 'info'는 들었다는 것만 보여 준다) */
export const usedInVerdict = (i: Ingredient) => (i.verdict ?? 'use') === 'use';

function lookKeysFor(ingredients: Ingredient[], focus: SymptomKey[]): string[] {
  return ingredients.filter((i) => i.kind === 'look' && usedInVerdict(i) && i.symptoms.some((s) => focus.includes(s))).map((i) => i.key);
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
  /** 0007부터. 예전 저장본에는 없다 */
  verdict?: string | null; strength?: string | null;
};
export type ConcernRow = {
  key: string; label: string; scalp_types: string[]; judge: string; fallback: string | null; needs_dandruff: boolean; sort: number;
  concern_ingredients: { ingredient_key: string; role: string }[];
};
export type ProductRow = {
  id: number; brand: string; name: string; full_ingredients: string[];
  product_ingredients: { ingredient_key: string }[];
};
export type RecommendationRow = {
  scalp_type: string; focus: string[]; ingredient_keys: string[]; start_step: string; message: string;
};
export type CatalogRows = {
  ingredients: IngredientRow[]; products: ProductRow[]; recommendations: RecommendationRow[];
  /** 0007부터. 없거나 비면 예비본 고민 목록을 쓴다 */
  concerns?: ConcernRow[];
};

const SYMPTOM_KEYS = new Set<string>(SYMPTOMS.map((s) => s.key));
const KINDS = new Set<string>(['look', 'pharmacy', 'caution']);
const GRADES = new Set<string>(['A', 'B', 'C', '—']);
const JUDGES = new Set<string>(['help', 'avoid', 'none']);
const FALLBACKS = new Set<string>(['habit', 'pharmacy', 'clinic', 'record']);
const ROLES = new Set<string>(['help', 'avoid', 'info']);
const BUNDLED_BY_KEY = new Map(BUNDLED_INGREDIENTS.map((i) => [i.key as string, i]));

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
    // 예전 저장본(칸 없음)은 예비본 값을 따른다
    verdict: r.verdict === 'info' || r.verdict === 'use' ? r.verdict : (BUNDLED_BY_KEY.get(r.key)?.verdict ?? 'use'),
    strength: r.kind !== 'caution' ? undefined
      : r.strength === 'strong' || r.strength === 'weak' ? r.strength : (BUNDLED_BY_KEY.get(r.key)?.strength ?? 'weak'),
  };
}

export function concernFromRow(r: ConcernRow): Concern | null {
  if (!r.key || !r.label || !JUDGES.has(r.judge)) return null;
  const scalpTypes = (r.scalp_types ?? []).filter((t): t is ScalpType => (SCALP_TYPES as string[]).includes(t));
  if (!scalpTypes.length) return null;
  return {
    key: r.key,
    label: r.label,
    scalpTypes,
    judge: r.judge as ConcernJudge,
    fallback: r.fallback && FALLBACKS.has(r.fallback) ? (r.fallback as ConcernFallback) : undefined,
    needsDandruff: !!r.needs_dandruff,
    ingredients: (r.concern_ingredients ?? []).filter((x) => ROLES.has(x.role)).map((x) => ({ key: x.ingredient_key, role: x.role as ConcernRole })),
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
  concerns: Concern[];
  version: number;
};

const bundledByKey = new Map(BUNDLED_INGREDIENTS.map((i) => [i.key as string, i]));
let state: State = {
  source: 'bundled', ingredients: BUNDLED_INGREDIENTS, byKey: bundledByKey, products: BUNDLED_PRODUCTS,
  recs: BUNDLED_RECOMMENDATIONS, concerns: BUNDLED_CONCERNS, version: 0,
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
  const concernRows = (rows.concerns ?? []).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const concerns = concernRows.map(concernFromRow).filter((c): c is Concern => c != null);
  state = { source: 'db', ingredients: useIng, byKey, products, recs, concerns: concerns.length ? concerns : state.concerns, version: state.version + 1 };
  listeners.forEach((l) => l());
}

/** 테스트용: 앱 자료로 되돌린다 */
export function resetCatalog(): void {
  state = { source: 'bundled', ingredients: BUNDLED_INGREDIENTS, byKey: bundledByKey, products: BUNDLED_PRODUCTS,
    recs: BUNDLED_RECOMMENDATIONS, concerns: BUNDLED_CONCERNS, version: state.version + 1 };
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

/** 이 증상들에 도움 되는 화장품 성분 (정보용 성분은 빼고) */
export function ingredientsFor(symptoms: SymptomKey[]): Ingredient[] {
  return state.ingredients.filter((i) => i.kind === 'look' && usedInVerdict(i) && i.symptoms.some((s) => symptoms.includes(s)));
}

/** 고민 전체 (표 순서) */
export const allConcerns = () => state.concerns;

/** 이 유형의 고민 목록 ('딱히 없어요'는 맨 끝) */
export function concernsFor(type: ScalpType | null | undefined): Concern[] {
  return concernsForType(state.concerns, type ?? 'normal');
}

/**
 * 샴푸 궁합의 기준 (12/7 UT 뒤): 고른 고민이 아니라 두피 유형. 고민은 기록용 태그로만 남긴다.
 * 도움 성분 = 유형의 추천 성분, 조심 성분 = 그 유형 고민들의 조심 성분. 둘 다 없으면 판단하지 않는다.
 */
export function typeConcern(type: ScalpType | null | undefined): Concern {
  const t = type ?? 'normal';
  const help = recommendFor(t).ingredientKeys;
  const avoid = [...new Set(state.concerns.filter((c) => c.scalpTypes.includes(t))
    .flatMap((c) => c.ingredients.filter((i) => i.role === 'avoid').map((i) => i.key)))].filter((k) => !help.includes(k));
  return {
    key: `type:${t}`,
    label: `${TYPE_NAME[t]} 두피`,
    scalpTypes: [t],
    judge: help.length ? 'help' : avoid.length ? 'avoid' : 'none',
    fallback: 'record',
    ingredients: [...help.map((key) => ({ key, role: 'help' as const })), ...avoid.map((key) => ({ key, role: 'avoid' as const }))],
  };
}

/** 고민 하나 */
export function concernByKey(key: string | null | undefined): Concern | undefined {
  return key ? state.concerns.find((c) => c.key === key) : undefined;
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

// ───────────── 성분으로 샴푸 찾기 (성분 → 샴푸, domain/shampooFinder.ts) ─────────────

/** 샴푸 찾기에서 고를 수 있는 성분: 찾아볼 성분 중 판정에 쓰는 것 (약국 성분·조심할 성분·정보용은 빼고) */
export function isFinderIngredient(key: string): boolean {
  const i = ingredient(key);
  return i != null && i.kind === 'look' && usedInVerdict(i);
}

/** 샴푸 찾기에서 고를 수 있는 성분 전체 (사전 순서) */
export const finderIngredients = () => state.ingredients.filter((i) => isFinderIngredient(i.key));

/** 나에게 좋은 성분: 첫 체험에서 고른 고민의 도움 성분 → 최근 유형의 추천 성분 */
export function goodForMe(type: ScalpType | null | undefined, concernKey: string | null | undefined): string[] {
  return goodKeysFor(concernByKey(concernKey), type ? recommendFor(type).ingredientKeys : [], isFinderIngredient);
}

/** 고른 성분이 든 샴푸 (많이 든 순, 약국 성분이 든 제품은 빼고) */
export function findShampoos(selected: string[]): ShampooHit<Product>[] {
  return rankShampoos(state.products, selected, {
    strength: (k) => ingredient(k)?.strength,
    isPharmacy: (k) => ingredient(k)?.kind === 'pharmacy',
  });
}

/** 이 성분이 든 제품 목록 */
export function productsWith(key: string): Product[] {
  return state.products.filter((p) => p.look.includes(key) || p.caution.includes(key));
}
