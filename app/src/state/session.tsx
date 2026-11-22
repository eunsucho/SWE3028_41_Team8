import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { backend, type Profile, type Session } from '@/data';

type SessionState = {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const refreshProfile = useCallback(async () => {
    setProfile(await backend.getProfile().catch(() => null));
  }, []);

  useEffect(() => {
    let alive = true;
    backend.getSession().then(async (s) => {
      if (!alive) return;
      setSession(s);
      if (s) await refreshProfile();
      setLoading(false);
    });
    // 로그인 직후: 프로필(동의 여부)을 먼저 읽고 나서 세션을 바꾼다.
    // 순서가 반대면 "로그인은 됐는데 프로필은 아직 없음"인 순간에 동의 화면으로 잘못 보내진다.
    // ⚠ 이 콜백 안에서 Supabase 호출을 바로 await하면 안 된다. supabase-js가 로그인 처리 중 잠금을 쥔 채 콜백을 부르므로,
    // 그 안에서 DB를 읽으면 서로 기다리다 멈춘다(로그인 버튼이 계속 도는 증상). setTimeout으로 콜백이 끝난 뒤에 읽는다.
    const off = backend.onAuthChange((s) => {
      setTimeout(async () => {
        if (!alive) return;
        if (s) {
          const p = await backend.getProfile().catch(() => null);
          if (!alive) return;
          setProfile(p);
          setSession(s);
        } else {
          setSession(null);
          setProfile(null);
        }
      }, 0);
    });
    return () => {
      alive = false;
      off();
    };
  }, [refreshProfile]);

  return <Ctx.Provider value={{ loading, session, profile, refreshProfile }}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside SessionProvider');
  return v;
}

/** 필수 동의 4개를 모두 했는지 */
export function hasRequiredConsent(profile: Profile | null): boolean {
  const c = profile?.consent ?? {};
  return Boolean(c.terms && c.privacy && c.sensitive_image && c.non_medical);
}
