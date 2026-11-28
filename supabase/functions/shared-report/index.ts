// 손님 웹 리포트 (ADR 0014, 화면 S3)
// GET /functions/v1/shared-report?t=<토큰>  → 리포트 JSON (사진은 1시간짜리 서명 주소)
// 로그인 없이 부른다(verify_jwt=false). 토큰 확인은 DB 함수 shared_report()가 하고,
// 이 함수는 service role(Supabase가 Edge Function에 자동으로 넣어 주는 환경 변수)로만 그 함수를 부를 수 있다.
// 비밀 키는 앱·저장소 어디에도 두지 않는다.
// 배포: supabase functions deploy shared-report --no-verify-jwt  (2026-11-28 배포본 v1을 저장소로 옮김)
import { createClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'scalp';
const SIGNED_SECONDS = 60 * 60;
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

type Visit = { id: string; created_at: string; image_path: string | null; washed_hours_ago: number | null; result: unknown };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET') return json({ error: 'method' }, 405);

  const token = new URL(req.url).searchParams.get('t') ?? '';
  // 모양이 틀린 토큰은 DB까지 가지 않는다. 없음·만료·취소는 모두 같은 404 (어느 쪽인지 알려 주지 않음)
  if (!TOKEN_RE.test(token)) return json({ error: 'not_found' }, 404);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await admin.rpc('shared_report', { p_token: token });
  if (error) {
    console.error('shared_report', error.message);
    return json({ error: 'server' }, 500);
  }
  if (!data) return json({ error: 'not_found' }, 404);

  const visits = (data.visits ?? []) as Visit[];
  const paths = visits.map((v) => v.image_path).filter((p): p is string => Boolean(p));
  const urlOf = new Map<string, string>();
  if (paths.length) {
    const { data: signed, error: signErr } = await admin.storage.from(BUCKET).createSignedUrls(paths, SIGNED_SECONDS);
    if (signErr) console.error('sign', signErr.message);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urlOf.set(s.path, s.signedUrl);
  }

  // 저장 경로(계정 id가 들어 있음)는 내보내지 않고 서명 주소만. 히트맵 경로도 같은 이유로 뺀다
  data.visits = visits.map(({ image_path, result, ...v }) => {
    const { heatmaps: _heatmaps, ...rest } = (result ?? {}) as Record<string, unknown>;
    return { ...v, result: rest, image_url: image_path ? urlOf.get(image_path) ?? null : null };
  });
  return json(data, 200);
});
