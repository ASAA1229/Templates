import type { LoginInput, OwnerView } from "@asaa/contracts";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, api, isWakingError, onUnauthenticated } from "./api";

/** Delays between session checks while the server wakes (about 90 s in total, the worst free-tier cold start). */
export const WAKE_RETRY_DELAYS_MS = [3_000, 5_000, 7_000, 10_000, 15_000, 20_000, 30_000];

interface AuthState {
  /** "waking": the server has not answered yet (cold start); the check is retried instead of signing the user out. */
  status: "checking" | "waking" | "signed-out" | "signed-in";
  owner: OwnerView | null;
  signIn(input: LoginInput): Promise<void>;
  signOut(): Promise<void>;
  /** Called after the server ended this session (expiry, revocation, password change). */
  expired: boolean;
  /** While waking: true once the automatic retries are used up and only a manual retry is left. */
  wakeGaveUp: boolean;
  /** Checks the session again now (the "Try again" button while waking). */
  retry(): void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [owner, setOwner] = useState<OwnerView | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("checking");
  const [expired, setExpired] = useState(false);
  const [wakeGaveUp, setWakeGaveUp] = useState(false);
  const [checkRound, setCheckRound] = useState(0);
  // Bumped by sign-in and sign-out so a session check still in flight cannot overwrite their result.
  const generation = useRef(0);

  // A signed-in phone or desktop must not be sent to the sign-in page just because the server was asleep:
  // only a real answer (401) means signed out; gateway errors and network failures are retried.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = generation.current;
    const stale = () => cancelled || generation.current !== started;
    const check = (attempt: number) => {
      api<{ owner: OwnerView }>("/auth/session")
        .then(({ owner: current }) => {
          if (stale()) return;
          setOwner(current);
          setWakeGaveUp(false);
          setStatus("signed-in");
        })
        .catch((error: unknown) => {
          if (stale()) return;
          if (!isWakingError(error)) {
            setStatus("signed-out");
            return;
          }
          setStatus("waking");
          if (attempt >= WAKE_RETRY_DELAYS_MS.length) {
            setWakeGaveUp(true);
            return;
          }
          timer = setTimeout(() => check(attempt + 1), WAKE_RETRY_DELAYS_MS[attempt]);
        });
    };
    check(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [checkRound]);

  const retry = useCallback(() => {
    setWakeGaveUp(false);
    setCheckRound((round) => round + 1);
  }, []);

  useEffect(
    () =>
      onUnauthenticated(() => {
        setOwner((current) => {
          if (current) setExpired(true);
          return null;
        });
        setStatus("signed-out");
      }),
    [],
  );

  const signIn = useCallback(async (input: LoginInput) => {
    const result = await api<{ owner: OwnerView }>("/auth/login", { method: "POST", body: input });
    generation.current += 1;
    setWakeGaveUp(false);
    setExpired(false);
    setOwner(result.owner);
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
    }
    generation.current += 1;
    setOwner(null);
    setStatus("signed-out");
  }, []);

  const value = useMemo(
    () => ({ status, owner, signIn, signOut, expired, wakeGaveUp, retry }),
    [status, owner, signIn, signOut, expired, wakeGaveUp, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
