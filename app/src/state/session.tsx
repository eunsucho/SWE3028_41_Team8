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
    const off = backend.onAuthChange(async (s) => {
      setSession(s);
      if (s) await refreshProfile();
      else setProfile(null);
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
