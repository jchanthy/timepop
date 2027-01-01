import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  COINS_STORAGE_KEY,
  CoinState,
  earnCoins,
  Kid,
  loadCoins,
  RoundCoins,
  saveCoins,
  Wallet,
  walletOf,
} from '../lib/coins';
import { CompletedRoundPayload, StudentProfile } from '../types';
import { useApp } from './AppContext';

interface CoinsContextValue {
  coinState: CoinState;
  /** The kid who is playing now, and their piggy bank. */
  kid: Kid;
  wallet: Wallet;
  /** How many kids are waiting for their parent's answer. */
  waitingRequests: number;
  /** True after this browser refused to save a change. That change was not made. */
  saveFailed: boolean;
  updateCoins: (change: (state: CoinState) => CoinState) => boolean;
  earnCoinsForRound: (round: CompletedRoundPayload) => RoundCoins | null;
}

const CoinsContext = createContext<CoinsContextValue | null>(null);

export function toKid(profile: StudentProfile): Kid {
  return {
    profileId: profile.profileId,
    name: profile.displayName,
    avatarId: profile.avatarId,
  };
}

export function CoinsProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile, kidsReady } = useApp();
  const [coinState, setCoinState] = useState<CoinState>(loadCoins);
  const [saveFailed, setSaveFailed] = useState(false);
  // Rounds from before `kidsReady`. Their coins come as soon as we know which kid played.
  const earlyRoundsRef = useRef<CompletedRoundPayload[]>([]);

  // Follow changes made in another tab
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COINS_STORAGE_KEY || e.key === null) setCoinState(loadCoins());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Always starts from what is saved now, so two open tabs cannot undo each other's coins
  const updateCoins = useCallback((change: (state: CoinState) => CoinState) => {
    const before = loadCoins();
    const next = change(before);
    if (next === before) return true;
    const saved = saveCoins(next);
    setSaveFailed(!saved);
    if (saved) setCoinState(next);
    return saved;
  }, []);

  const kid = useMemo(() => toKid(activeProfile), [activeProfile]);

  const earnCoinsForRound = useCallback(
    (round: CompletedRoundPayload) => {
      if (!kidsReady) {
        earlyRoundsRef.current.push(round);
        return null;
      }
      let earned: RoundCoins | null = null;
      const saved = updateCoins((state) => {
        const result = earnCoins(state, kid, round, new Date());
        earned = result.earned;
        return result.state;
      });
      return saved ? earned : null;
    },
    [kid, kidsReady, updateCoins]
  );

  useEffect(() => {
    if (!kidsReady) return;
    for (const round of earlyRoundsRef.current.splice(0)) earnCoinsForRound(round);
  }, [kidsReady, earnCoinsForRound]);

  const value = useMemo<CoinsContextValue>(
    () => ({
      coinState,
      kid,
      wallet: walletOf(coinState, kid.profileId),
      waitingRequests: coinState.on
        ? Object.values(coinState.wallets).filter((w) => w.request).length
        : 0,
      saveFailed,
      updateCoins,
      earnCoinsForRound,
    }),
    [coinState, kid, saveFailed, updateCoins, earnCoinsForRound]
  );

  return <CoinsContext.Provider value={value}>{children}</CoinsContext.Provider>;
}

export function useCoins() {
  const ctx = useContext(CoinsContext);
  if (!ctx) throw new Error('useCoins must be used inside CoinsProvider');
  return ctx;
}
