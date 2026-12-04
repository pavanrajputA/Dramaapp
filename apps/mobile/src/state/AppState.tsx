import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Lang, Localized, Progress, User } from '@/data/types';
import { STRINGS, type Strings } from '@/i18n/strings';
import * as api from '@/services/api';

const PREFS_KEY = 'prefs-v1';

const EMPTY_WALLET: api.Wallet = {
  balance: 0, vipPlan: null, vipRenewsAt: null, unlocked: [], adsToday: 0, today: new Date().toISOString().slice(0, 10),
  checkInStreak: 0, lastCheckIn: null, tasks: { welcome: false, notifications: false, follow: false },
};

type Prefs = { lang: Lang; largeText: boolean; seenTracking: boolean; welcomed: boolean };
const defaultPrefs: Prefs = { lang: 'en', largeText: false, seenTracking: false, welcomed: false };

/** First launch only: Hindi if the phone's preferred language is Hindi, otherwise English. */
export function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

type Ctx = {
  ready: boolean;
  prefs: Prefs;
  t: Strings;
  /** Pick the right language from a Localized value. */
  L: (v: Localized) => string;
  /** Scale a font size by the user's text-size preference. */
  fs: (size: number) => number;
  setLang: (l: Lang) => void;
  setLargeText: (v: boolean) => void;
  markTrackingSeen: () => void;
  markWelcomed: () => void;
  /** Dev: forget welcome/tracking flags so first launch shows again (keeps language). */
  resetFlags: () => void;

  wallet: api.Wallet | null;
  user: User | null;
  progress: Record<string, Progress>;
  following: string[];
  /** Run an API call that returns a new wallet and store it. */
  setWallet: (w: api.Wallet) => void;
  setUser: (u: User | null) => void;
  setProgress: (p: Record<string, Progress>) => void;
  setFollowing: (f: string[]) => void;
  reload: () => Promise<void>;
  /** True when the last API call could not reach the server. */
  offline: boolean;
};

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);
  const [wallet, setWalletState] = useState<api.Wallet | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [following, setFollowing] = useState<string[]>([]);

  const [offline, setOffline] = useState(false);

  /** Pull wallet/user/progress from the API. Never throws: offline shows a banner and retries. */
  const reload = useCallback(async () => {
    try {
      const s = await api.getState();
      setWalletState({ ...s.wallet });
      setUser(s.user);
      setProgress({ ...s.progress });
      setFollowing([...s.following]);
      setOffline(false);
    } catch {
      setOffline(true);
      setWalletState((w) => w ?? EMPTY_WALLET);
    }
  }, []);

  // While offline, try again every 10 s.
  useEffect(() => {
    if (!offline) return;
    const id = setInterval(reload, 10_000);
    return () => clearInterval(id);
  }, [offline, reload]);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      // A saved choice always wins; otherwise start in the phone's language.
      if (raw) setPrefs({ ...defaultPrefs, ...JSON.parse(raw) });
      else setPrefs({ ...defaultPrefs, lang: deviceLang() });
      await reload();
      setReady(true);
    })();
  }, [reload]);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<Ctx>(() => {
    const scale = prefs.largeText ? 1.18 : 1;
    return {
      ready,
      prefs,
      t: STRINGS[prefs.lang],
      L: (v) => v[prefs.lang],
      fs: (n) => Math.round(n * scale),
      setLang: (lang) => updatePrefs({ lang }),
      setLargeText: (largeText) => updatePrefs({ largeText }),
      markTrackingSeen: () => updatePrefs({ seenTracking: true }),
      markWelcomed: () => updatePrefs({ welcomed: true }),
      resetFlags: () => updatePrefs({ welcomed: false, seenTracking: false }),
      wallet,
      user,
      progress,
      following,
      setWallet: (w) => setWalletState({ ...w }),
      setUser,
      setProgress: (p) => setProgress({ ...p }),
      setFollowing: (f) => setFollowing([...f]),
      reload,
      offline,
    };
  }, [ready, prefs, wallet, user, progress, following, updatePrefs, reload, offline]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
