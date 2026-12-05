// 정밀 촬영(두피 다섯 곳) 종합 판정. 간편 촬영(정수리 한 곳)은 그 사진의 결과 그대로라서 아무것도 바뀌지 않는다.
//
// 종합 정도 = (가장 심한 곳 + 찍은 곳 평균) ÷ 2, 증상마다 따로.
// - 평균만 쓰면 한 곳만 심한 것이 묻히고, 가장 심한 곳만 쓰면 사진 한 장이 잘못 나와도 전체가 흔들린다.
// - 두피 임상 점수도 '얼마나 심한가'와 '얼마나 넓은가'를 같이 본다: PSSI(증상 점수 × 넓이 점수), ASFS(여덟 구역 점수의 합).
//   반반으로 섞는 비율은 우리가 정한 값이고 임상 점수가 아니다.
import { placesWord, SPOTS, type SpotKey } from '@/capture/spots';
import type { Observation } from '@/data/types';
import { groupMeasurements, siteOf, SPOT_ORDER, type Measurement } from './detail';
import { josa, NOUN } from './firstTrial';
import type { AnalysisResult, ItemKey } from './items';
import { judgeChange } from './judge';
import { degreeLevel, RECORD_THRESHOLD } from './scalpDegree';
import { isPresent, scalpTypeOf } from './scalpType';
import { displayDegrees, isNoticeable, symptomDegrees, symptomScore, topSymptom, type DisplayKey, type Symptom } from './symptoms';

type Spots = Partial<Record<SpotKey, Observation>>;

export const SPOT_NAME = Object.fromEntries(SPOTS.map((x) => [x.key, x.name])) as Record<SpotKey, string>;
const round = (v: number) => Math.round(v * 1e6) / 1e6;

export const shotSpots = (spots: Spots): SpotKey[] => SPOT_ORDER.filter((k) => spots[k]);
export const spotsOf = (o: Observation): Spots => o.spots ?? { [siteOf(o)]: o };

export function overallDegree(values: number[]): number {
  if (!values.length) return 0;
  return round((Math.max(...values) + values.reduce((a, b) => a + b, 0) / values.length) / 2);
}

/** 여러 자리 결과 → 결과 하나. keys를 주면 그 자리만. 한 곳이면 그 결과 그대로 */
export function combineSpots(spots: Spots, keys: SpotKey[] = shotSpots(spots)): AnalysisResult | null {
  const list = keys.map((k) => spots[k]?.result).filter((r): r is AnalysisResult => Boolean(r?.items));
  if (list.length < 2) return list[0] ?? null;
  const items: NonNullable<AnalysisResult['items']> = {};
  for (const k of new Set(list.flatMap((r) => Object.keys(r.items!)))) {
    const all = list.map((r) => r.items![k]).filter(Boolean);
    const expected = overallDegree(all.map((x) => x.expected));
    items[k] = { ...all[0], expected, grade: degreeLevel(expected), probs: all[0].probs.map((_, i) => round(all.reduce((a, x) => a + x.probs[i], 0) / all.length)) };
  }
  return { ...list[0], items, scalp_type: typeOf(items, list) };
}

/** 지루성은 기름기와 붉은기가 같은 자리에 함께 있어야 한다. 서로 다른 자리에 있으면 더 심한 쪽 유형 */
function typeOf(items: NonNullable<AnalysisResult['items']>, list: AnalysisResult[]): AnalysisResult['scalp_type'] {
  const type = scalpTypeOf(items);
  const at = (r: AnalysisResult, k: ItemKey) => isPresent(r.items?.[k]?.expected);
  if (type !== 'seborrheic' || list.some((r) => at(r, 'excess_sebum') && at(r, 'inter_follicular_erythema'))) return type;
  return items.excess_sebum.expected >= items.inter_follicular_erythema.expected ? 'oily' : 'sensitive';
}

/** 측정 하나 → 기록 하나. 홈·기록·성분 추천처럼 "한 번 찍은 것"을 하나로 보는 화면이 쓴다 */
function toRecord(m: Measurement): Observation {
  const shot = shotSpots(m.spots);
  const main = m.spots[shot.find((k) => m.spots[k]!.id === m.id) ?? shot[0]]!;
  return shot.length < 2 ? main : { ...main, result: combineSpots(m.spots), spots: m.spots };
}

/** 자리마다 한 행인 기록 → 촬영마다 하나 (최근 순). 분석 중이거나 모두 실패한 촬영도 하나로 남긴다 */
export function captures(rows: Observation[]): Observation[] {
  const ms = groupMeasurements(rows);
  const used = new Set(ms.flatMap((m) => [...Object.values(m.spots).map((o) => o!.id), ...m.rest]));
  const left = rows.filter((o) => !used.has(o.id));
  const pending = groupMeasurements(left, () => true).map((m) => Object.values(m.spots).find((o) => o!.id === m.id)!);
  return [...ms.map(toRecord), ...pending].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** 두 기록에서 둘 다 찍은 자리끼리만 비교할 결과. 겹치는 자리가 없으면 null */
export function samePlaces(prev: Observation, now: Observation): { keys: SpotKey[]; before: AnalysisResult | null; now: AnalysisResult | null } | null {
  const a = spotsOf(prev);
  const b = spotsOf(now);
  const keys = shotSpots(b).filter((k) => a[k]);
  return keys.length ? { keys, before: combineSpots(a, keys), now: combineSpots(b, keys) } : null;
}

/** 모든 촬영에 다 있는 자리 */
export const commonSpots = (list: Observation[]): SpotKey[] => SPOT_ORDER.filter((k) => list.every((o) => o.status !== 'done' || !o.result || spotsOf(o)[k]));

/** 시간에 따른 그래프용: 모든 촬영에 다 있는 자리로만 다시 계산한다 (간편과 정밀이 섞이면 정수리) */
export function alignSpots(list: Observation[]): Observation[] {
  const done = list.filter((o) => o.status === 'done' && o.result);
  const keys = commonSpots(list);
  if (!keys.length || !done.some((o) => o.spots)) return list;
  return list.map((o) => (o.spots && o.result ? { ...o, result: combineSpots(o.spots, keys) } : o));
}

/** 사진을 보여 줄 때 쓰는 자리 하나의 기록 (정수리, 없으면 처음 찍은 자리) */
export const mainSpot = (o: Observation): Observation => Object.values(o.spots ?? {}).find((x) => x!.id === o.id) ?? o;

/** 자리마다 가장 눈에 띄는 증상과 점수. 눈에 띄는 것이 없으면 symptom = null. 탈모는 참고 지표라서 넣지 않는다 */
export function spotSummary(spots: Spots): { key: SpotKey; symptom: Symptom | null; degree: number; score: number }[] {
  return shotSpots(spots).map((key) => {
    const deg = symptomDegrees(spots[key]!.result);
    const symptom = topSymptom(deg);
    const degree = symptom ? deg[symptom.key]! : Math.max(0, ...Object.values(deg));
    return { key, symptom, degree, score: symptomScore(degree) };
  });
}

/** 가장 신경 쓸 증상: 종합에서 가장 눈에 띄는 것, 종합은 양호해도 어느 한 곳에 보이면 그것 */
function mainSymptom(spots: Spots): Symptom | null {
  const top = topSymptom(symptomDegrees(combineSpots(spots)));
  if (top) return top;
  return [...spotSummary(spots)].sort((a, b) => b.degree - a.degree).find((x) => x.symptom)?.symptom ?? null;
}

/** 그 증상이 가장 심한 자리 */
export function worstSpot(spots: Spots, keys: SpotKey[] = shotSpots(spots)): SpotKey {
  const sy = mainSymptom(Object.fromEntries(keys.map((k) => [k, spots[k]])));
  const at = (k: SpotKey) => (sy ? symptomDegrees(spots[k]?.result)[sy.key] ?? 0 : 0);
  return keys.reduce((a, b) => (at(b) > at(a) ? b : a), keys[0]);
}

/**
 * 어디가 어떤지 한 줄. 흔들림 기준(0.3)보다 차이가 작은 자리는 똑같이 심한 것으로 본다.
 * 한 곳만 심함 → "앞머리에 기름기가 가장 많아요", 거기에만 보임 → "앞머리에만 …", 두 곳 → "앞머리와 왼쪽에 …", 그 이상은 몇 곳인지, 전부면 "다섯 곳 모두 …"
 */
export function placeLine(spots: Spots): string {
  const shot = shotSpots(spots);
  const sy = mainSymptom(spots);
  if (!sy) return `${placesWord(shot.length)} 모두 양호해요`;
  const noun = josa(NOUN[sy.key], '이', '가');
  const at = (k: SpotKey) => symptomDegrees(spots[k]!.result)[sy.key] ?? 0;
  const hi = Math.max(...shot.map(at));
  const seen = shot.filter((k) => isNoticeable(at(k)));
  const worst = seen.filter((k) => judgeChange(hi, at(k), RECORD_THRESHOLD) === 'same');
  if (worst.length === shot.length) return `${placesWord(shot.length)} 모두 ${noun} 보여요`;
  if (seen.length === 1) return `${SPOT_NAME[seen[0]]}에만 ${noun} 보여요`;
  if (worst.length === 1) return `${SPOT_NAME[worst[0]]}에 ${noun} 가장 많아요`;
  if (worst.length === 2) return `${josa(SPOT_NAME[worst[0]], '과', '와')} ${SPOT_NAME[worst[1]]}에\n${noun} 많아요`;
  return `${placesWord(shot.length)} 중 ${placesWord(worst.length)}에\n${noun} 많아요`;
}

/** 그 자리들이 모두 있는 기록만 골라 증상 하나의 흐름 (오래된 순, 최근 max번) */
export function spotTrend(measurements: Measurement[], keys: SpotKey[], symptom: DisplayKey, max = 5) {
  return measurements.filter((m) => keys.every((k) => m.spots[k])).slice(0, max).flatMap((m) => {
    const v = displayDegrees(combineSpots(m.spots, keys))[symptom];
    return v == null ? [] : [{ id: m.id, date: new Date(m.at), score: symptomScore(v) }];
  }).reverse();
}
