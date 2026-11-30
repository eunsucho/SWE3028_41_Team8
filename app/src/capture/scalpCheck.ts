// 촬영 직후 두피 판정(capture/check)에서 사용자가 "이 사진으로 선택"한 사진을 기억한다.
// 이 사진은 본 분석에서 두피 판정으로 다시 막지 않는다 (같은 질문을 두 번 하지 않으려고).
const kept = new Set<string>();

export const markKeptAnyway = (uri: string) => void kept.add(uri);
export const wasKeptAnyway = (uri: string | undefined | null) => (uri ? kept.has(uri) : false);
