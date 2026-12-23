import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadows, spacing } from '../theme';
import { getClient } from '../lib/dataClient';
import { IS_SANDBOX, MODE } from '../lib/env';
import { deleteSecureItem, getSecureItem, setSecureItem } from '../lib/storage';
import { RegisterPayload, User } from '../types';
import { registerForPushNotificationsAsync } from '../lib/push';
import { DataClient } from '../lib/client';

const TOKEN_KEY = 'stayfinder.token';
const MODE_KEY = 'stayfinder.mode';

export type ActiveMode = 'customer' | 'host';
export type ToastKind = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
}

interface AppContextValue {
  client: DataClient;
  mode: 'live' | 'sandbox';
  isSandbox: boolean;
  token: string | null;
  user: User | null;
  guest: boolean;
  booting: boolean;
  activeMode: ActiveMode;
  canHost: boolean;
  badges: { notifications: number; messages: number };
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: RegisterPayload) => Promise<void>;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
  switchMode: (mode: ActiveMode) => Promise<void>;
  refreshBadges: () => Promise<void>;
  toast: (message: string, kind?: ToastKind) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

function Toast({ state }: { state: ToastState | null }) {
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!state) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [state, anim]);

  if (!state) return null;
  const icon = state.kind === 'success' ? 'checkmark-circle' : state.kind === 'error' ? 'alert-circle' : 'information-circle';
  const tone = state.kind === 'success' ? colors.success : state.kind === 'error' ? colors.error : colors.charcoal;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        { top: insets.top + spacing.sm },
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
        },
      ]}
    >
      <Ionicons name={icon} size={18} color={tone} />
      <Text style={styles.toastText} numberOfLines={3}>
        {state.message}
      </Text>
    </Animated.View>
  );
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => getClient(), []);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUserState] = useState<User | null>(null);
  const [guest, setGuest] = useState(false);
  const [booting, setBooting] = useState(true);
  const [activeMode, setActiveMode] = useState<ActiveMode>('customer');
  const [badges, setBadges] = useState({ notifications: 0, messages: 0 });
  const [toastState, setToastState] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((message: string, kind: ToastKind = 'info') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastState({ id: Date.now(), message, kind });
    toastTimer.current = setTimeout(() => setToastState(null), 3400);
  }, []);

  const refreshBadges = useCallback(async () => {
    if (!token) {
      setBadges({ notifications: 0, messages: 0 });
      return;
    }
    try {
      const [notifications, threads] = await Promise.all([client.listNotifications(token), client.listThreads(token)]);
      setBadges({
        notifications: notifications.filter((n) => !n.read).length,
        messages: threads.reduce((sum, t) => sum + t.unreadCount, 0),
      });
    } catch {
      /* badges are best-effort */
    }
  }, [client, token]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await getSecureItem(TOKEN_KEY);
        const storedMode = (await getSecureItem(MODE_KEY)) as ActiveMode | null;
        if (stored) {
          const me = await client.me(stored);
          if (!mounted) return;
          setToken(stored);
          setUserState(me);
          setActiveMode(storedMode === 'host' && me.hostProfile ? 'host' : 'customer');
        }
      } catch {
        await deleteSecureItem(TOKEN_KEY);
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [client]);

  useEffect(() => {
    void refreshBadges();
  }, [refreshBadges]);

  useEffect(() => {
    if (!token || IS_SANDBOX || Platform.OS === 'web') return;
    (async () => {
      const pushToken = await registerForPushNotificationsAsync();
      if (pushToken) {
        try {
          await client.registerPushToken(token, pushToken);
        } catch {
          /* non-fatal */
        }
      }
    })();
  }, [client, token]);

  const persistSession = useCallback(async (nextToken: string, nextUser: User) => {
    await setSecureItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
    setUserState(nextUser);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await client.login(email, password);
      await persistSession(res.token, res.user);
      setGuest(false);
      setActiveMode(res.user.role === 'host' && res.user.hostProfile ? 'host' : 'customer');
    },
    [client, persistSession],
  );

  const signUp = useCallback(
    async (payload: RegisterPayload) => {
      const res = await client.register(payload);
      await persistSession(res.token, res.user);
      setGuest(false);
      setActiveMode(payload.role === 'host' ? 'host' : 'customer');
    },
    [client, persistSession],
  );

  const continueAsGuest = useCallback(() => setGuest(true), []);

  const signOut = useCallback(async () => {
    await deleteSecureItem(TOKEN_KEY);
    await deleteSecureItem(MODE_KEY);
    setToken(null);
    setUserState(null);
    setGuest(false);
    setActiveMode('customer');
    setBadges({ notifications: 0, messages: 0 });
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const me = await client.me(token);
    setUserState(me);
  }, [client, token]);

  const switchMode = useCallback(
    async (mode: ActiveMode) => {
      if (mode === 'host' && !user?.hostProfile) return;
      setActiveMode(mode);
      await setSecureItem(MODE_KEY, mode);
    },
    [user],
  );

  const value: AppContextValue = {
    client,
    mode: MODE,
    isSandbox: IS_SANDBOX,
    token,
    user,
    guest,
    booting,
    activeMode,
    canHost: !!user?.hostProfile,
    badges,
    signIn,
    signUp,
    continueAsGuest,
    signOut,
    refreshUser,
    setUser: setUserState,
    switchMode,
    refreshBadges,
    toast,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <Toast state={toastState} />
    </AppContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 1000,
    ...shadows.lg,
  },
  toastText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.charcoal,
  },
});