import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getEventSummary } from './api/alerts';
import {
  bumpAuthEpoch,
  setSessionExpiredHandler,
  setSessionRestoredHandler,
} from './api/client';
import type { CpeListQuery } from './api/cpes';
import { filtersFromPreset } from './api/cpes';
import type { CpePreset } from './data/mock';
import { navigationRef, resetToLogin } from './navigation/ref';
import { colors } from './theme';
import {
  clearAuthSession,
  clearSavedCredentials,
  getAccessInfo,
  getAuthSession,
  getServerUrl,
  saveAccessInfo,
  saveServerUrl,
  type AccessInfo,
  type AuthSession,
} from './utils/storage';

type BootRoute = 'Server' | 'Login' | 'Dashboard';

type AppState = {
  ready: boolean;
  bootRoute: BootRoute;
  toast: (message: string) => void;
  cpePreset: CpePreset;
  cpeFilters: Partial<CpeListQuery>;
  setCpePreset: (preset: CpePreset) => void;
  openCpeFilters: (
    filters: Partial<CpeListQuery>,
    preset?: CpePreset,
  ) => void;
  acsUrl: string;
  setAcsUrl: (url: string) => Promise<void>;
  auth: AuthSession | null;
  access: AccessInfo | null;
  setSession: (session: AuthSession, access: AccessInfo | null) => void;
  signOut: () => Promise<void>;
  openAlertCount: number;
  setOpenAlertCount: (count: number) => void;
  refreshOpenAlertCount: () => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);
  const [bootRoute, setBootRoute] = useState<BootRoute>('Server');
  const [message, setMessage] = useState<string | null>(null);
  const [cpePreset, setCpePresetState] = useState<CpePreset>('all');
  const [cpeFilters, setCpeFilters] = useState<Partial<CpeListQuery>>({});
  const [acsUrl, setAcsUrlState] = useState('');
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [access, setAccess] = useState<AccessInfo | null>(null);
  const [openAlertCount, setOpenAlertCount] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setCpePreset = useCallback((preset: CpePreset) => {
    setCpePresetState(preset);
    setCpeFilters(filtersFromPreset(preset));
  }, []);

  const openCpeFilters = useCallback(
    (filters: Partial<CpeListQuery>, preset: CpePreset = 'all') => {
      setCpePresetState(preset);
      setCpeFilters(filters);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [serverUrl, session, accessInfo] = await Promise.all([
        getServerUrl(),
        getAuthSession(),
        getAccessInfo(),
      ]);

      if (cancelled) {
        return;
      }

      if (serverUrl) {
        setAcsUrlState(serverUrl);
      }
      if (session) {
        setAuth(session);
      }
      if (accessInfo) {
        setAccess(accessInfo);
      }

      if (serverUrl && session?.token) {
        setBootRoute('Dashboard');
      } else if (serverUrl) {
        setBootRoute('Login');
      } else {
        setBootRoute('Server');
      }

      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const toast = useCallback((next: string) => {
    setMessage(next);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setMessage(null), 2600);
  }, []);

  const setAcsUrl = useCallback(async (url: string) => {
    const next = url.trim().replace(/\/$/, '');
    setAcsUrlState(next);
    if (next) {
      await saveServerUrl(next);
    }
  }, []);

  const setSession = useCallback(
    (session: AuthSession, nextAccess: AccessInfo | null) => {
      setAuth(session);
      setAccess(nextAccess);
      if (nextAccess) {
        saveAccessInfo(nextAccess).catch(error => {
          console.error('Error saving access info:', error);
        });
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    bumpAuthEpoch();
    await clearAuthSession();
    await clearSavedCredentials();
    setAuth(null);
    setAccess(null);
    setOpenAlertCount(0);
  }, []);

  const refreshOpenAlertCount = useCallback(async () => {
    try {
      const summary = await getEventSummary({ hours: 24 });
      setOpenAlertCount(Number(summary.counts?.open) || 0);
    } catch {
      // Keep last known count; badge is best-effort.
    }
  }, []);

  useEffect(() => {
    if (!auth?.token) {
      setOpenAlertCount(0);
      return;
    }
    refreshOpenAlertCount();
    const interval = setInterval(() => {
      refreshOpenAlertCount();
    }, 60_000);
    return () => clearInterval(interval);
  }, [auth?.token, refreshOpenAlertCount]);

  useEffect(() => {
    setSessionRestoredHandler(session => {
      setAuth({ username: session.username, token: session.token });
      setAccess(session.access);
      saveAccessInfo(session.access).catch(() => undefined);
      toast(`Welcome back, ${session.username}`);
    });
    setSessionExpiredHandler(() => {
      setAuth(null);
      setAccess(null);
      setOpenAlertCount(0);
      toast('Session expired, please log in again');
      const tryReset = (attempt = 0) => {
        if (navigationRef.isReady()) {
          resetToLogin();
          return;
        }
        if (attempt < 10) {
          setTimeout(() => tryReset(attempt + 1), 50);
        }
      };
      tryReset();
    });
    return () => {
      setSessionRestoredHandler(null);
      setSessionExpiredHandler(null);
    };
  }, [toast]);

  const value = useMemo(
    () => ({
      ready,
      bootRoute,
      toast,
      cpePreset,
      cpeFilters,
      setCpePreset,
      openCpeFilters,
      acsUrl,
      setAcsUrl,
      auth,
      access,
      setSession,
      signOut,
      openAlertCount,
      setOpenAlertCount,
      refreshOpenAlertCount,
    }),
    [
      ready,
      bootRoute,
      toast,
      cpePreset,
      cpeFilters,
      setCpePreset,
      openCpeFilters,
      acsUrl,
      setAcsUrl,
      auth,
      access,
      setSession,
      signOut,
      openAlertCount,
      refreshOpenAlertCount,
    ],
  );

  if (!ready) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      {message ? (
        <View style={[styles.toast, { top: insets.top + 10 }]}>
          <Text style={styles.toastText}>{message}</Text>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}

export function useAppState() {
  const value = useContext(Ctx);
  if (!value) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return value;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#1b1f1e',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    zIndex: 20,
  },
  toastText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});
