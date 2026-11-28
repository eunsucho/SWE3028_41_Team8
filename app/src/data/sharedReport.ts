// 손님 웹 리포트(미용실 모드 S3, ADR 0014)가 읽는 자료.
// Edge Function `shared-report`가 토큰을 확인하고 리포트 하나에 필요한 것만 돌려준다 (로그인 없음).
// 전화번호·이름·계정 id·저장 경로는 오지 않는다. 사진은 1시간짜리 서명 주소.
import type { AnalysisResult } from '@/domain/items';

import { SUPABASE_KEY, SUPABASE_URL } from './config';

export type SharedVisit = {
  id: string;
  created_at: string;
  washed_hours_ago: number | null;
  result: AnalysisResult;
  image_url: string | null;
};

export type SharedReport = {
  salon_name: string;
  designer_name: string | null;
  designer_note: string | null;
  next_visit_on: string | null; // YYYY-MM-DD
  booking_url: string | null;
  expires_at: string;
  visits: SharedVisit[]; // 오래된 것 → 이번 순
};

export type SharedReportResult = { ok: true; report: SharedReport } | { ok: false; reason: 'not_found' | 'error' };

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

export async function fetchSharedReport(token: string, fetcher: typeof fetch = fetch): Promise<SharedReportResult> {
  if (!TOKEN_RE.test(token)) return { ok: false, reason: 'not_found' };
  try {
    const res = await fetcher(`${SUPABASE_URL}/functions/v1/shared-report?t=${encodeURIComponent(token)}`, {
      headers: { apikey: SUPABASE_KEY },
    });
    if (res.status === 404) return { ok: false, reason: 'not_found' };
    if (!res.ok) return { ok: false, reason: 'error' };
    const report = (await res.json()) as SharedReport;
    if (!report || !Array.isArray(report.visits) || !report.visits.length) return { ok: false, reason: 'not_found' };
    return { ok: true, report };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
