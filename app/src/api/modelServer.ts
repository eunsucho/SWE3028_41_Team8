// 모델 서버 호출. 요청·응답 타입은 서버 OpenAPI에서 생성한다 (npm run gen:api).
import type { components } from './model-server.gen';

type AnalyzeRequest = components['schemas']['AnalyzeRequest'];
type AnalyzeAccepted = components['schemas']['AnalyzeAccepted'];

const BASE_URL = process.env.EXPO_PUBLIC_MODEL_SERVER_URL ?? 'http://localhost:8000';
const TIMEOUT_MS = 15000;

export class ModelServerError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** 분석을 맡긴다. 결과는 응답이 아니라 DB(observations)로 받는다 (T1). */
export async function requestAnalysis(body: AnalyzeRequest, accessToken: string): Promise<AnalyzeAccepted> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/v1/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (res.status !== 202) throw new ModelServerError(res.status, await res.text());
    return (await res.json()) as AnalyzeAccepted;
  } finally {
    clearTimeout(timer);
  }
}
