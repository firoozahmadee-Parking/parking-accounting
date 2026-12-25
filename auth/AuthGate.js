import React, { createContext, useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { PinScreen } from './PinLockScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabaseClient';
import { LoginScreen, PasswordRecoveryScreen } from './LoginScreen';

// Profile-based login: do not require the separately deployed device-sessions Edge Function.
export const AuthContext = createContext({ session: null, profile: null, signOut: async () => {}, openPinSettings: () => {} });

const cachedProfileKey = (userId) => `parking_accounting_verified_profile:${userId}`;

function LoadingScreen({ message = 'در حال بررسی حساب کاربری...' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F7FE', padding: 24 }}>
      <ActivityIndicator size="large" color="#1D4ED8" />
      <Text style={{ marginTop: 14, color: '#1E3A8A', fontSize: 14, textAlign: 'center' }}>{message}</Text>
    </View>
  );
}

function isLocallyAllowed(profile, userId) {
  if (!profile || profile.id !== userId || profile.is_active !== true) return false;
  return !profile.expires_at || new Date(profile.expires_at).getTime() > Date.now();
}

export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinLocked, setPinLocked] = useState(false);
  const [pinMode, setPinMode] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState('');
  const pinUserRef = React.useRef(null);
  const pinKey = (userId, suffix) => 'easy_accounting_pin:' + userId + ':' + suffix;
  const readPinEnabled = async (userId) => {
    if (Platform.OS === 'web') { setPinEnabled(false); setPinLocked(false); return false; }
    const enabled = await SecureStore.getItemAsync(pinKey(userId, 'enabled'));
    const hasPin = await SecureStore.getItemAsync(pinKey(userId, 'value'));
    const active = enabled === 'true' && !!hasPin;
    const isSameUser = pinUserRef.current === userId;
    setPinEnabled(active); if (!isSameUser) setPinLocked(active); pinUserRef.current = userId;
    return active;
  };
  const openPinSettings = () => { setPinError(''); setPinMode('manage'); };
  const verifyStoredPin = async (entered) => {
    const userId = pinUserRef.current; if (!userId) return false;
    const lockKey = pinKey(userId, 'lock'); const failKey = pinKey(userId, 'fails'); const now = Date.now();
    const lockUntil = Number(await SecureStore.getItemAsync(lockKey) || 0);
    if (lockUntil > now) { setPinError('به دلیل تلاش‌های ناموفق، ورود موقتاً قفل است. چند دقیقه دیگر تلاش کنید.'); return false; }
    const saved = await SecureStore.getItemAsync(pinKey(userId, 'value'));
    if (saved === entered) { await SecureStore.deleteItemAsync(failKey); await SecureStore.deleteItemAsync(lockKey); return true; }
    const fails = Number(await SecureStore.getItemAsync(failKey) || 0) + 1; await SecureStore.setItemAsync(failKey, String(fails));
    if (fails >= 5) { const duration = Math.min(30, 5 * Math.pow(2, Math.floor((fails - 5) / 5))) * 60 * 1000; await SecureStore.setItemAsync(lockKey, String(now + duration)); setPinError('۵ بار رمز نادرست بود؛ ورود موقتاً قفل شد.'); }
    else setPinError('رمز نادرست است. ' + (5 - fails) + ' فرصت دیگر باقی مانده.');
    return false;
  };
  const savePinSettings = async (current, next, repeated) => {
    const userId = pinUserRef.current; if (!userId) return;
    if (Platform.OS === 'web') { setPinError('تنظیم رمز چهاررقمی فقط در نسخه نصب‌شده موبایل امکان‌پذیر است.'); return; }
    setPinBusy(true); setPinError('');
    try {
      if (pinEnabled) { const ok = await verifyStoredPin(current); if (!ok) return; }
      if (!next) { await SecureStore.deleteItemAsync(pinKey(userId, 'value')); await SecureStore.setItemAsync(pinKey(userId, 'enabled'), 'false'); setPinEnabled(false); setPinLocked(false); setPinMode(''); return; }
      if (!/^\\d{4}$/.test(next)) { setPinError('رمز باید دقیقاً چهار رقم باشد.'); return; }
      if (next !== repeated) { setPinError('تکرار رمز یکسان نیست.'); return; }
      await SecureStore.setItemAsync(pinKey(userId, 'value'), next); await SecureStore.setItemAsync(pinKey(userId, 'enabled'), 'true');
      await SecureStore.deleteItemAsync(pinKey(userId, 'fails')); await SecureStore.deleteItemAsync(pinKey(userId, 'lock'));
      setPinEnabled(true); setPinLocked(false); setPinMode('');
    } catch (_) { setPinError('ذخیره امن رمز در این دستگاه انجام نشد. دوباره تلاش کنید.'); } finally { setPinBusy(false); }
  };

  const validateSession = async (nextSession) => {
    if (!nextSession) {
      setPinEnabled(false); setPinLocked(false); pinUserRef.current = null;
      setSession(null);
      setProfile(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    const userId = nextSession.user.id;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,full_name,role,is_active,expires_at,subscription_plan,subscription_expires_at')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        // A previously verified account may continue using its local ledger offline.
        // Cached profile is only a fallback; it never creates a new authenticated session.
        const cachedRaw = await AsyncStorage.getItem(cachedProfileKey(userId));
        const cached = cachedRaw ? JSON.parse(cachedRaw) : null;
        if (isLocallyAllowed(cached, userId)) {
          await readPinEnabled(userId);
          setSession(nextSession);
          setProfile(cached);
          setAuthError('');
          setChecking(false);
          return;
        }
        setSession(null);
        setProfile(null);
        setAuthError('برای ورود آفلاین، این حساب باید قبلاً روی همین دستگاه به‌صورت آنلاین تأیید شده باشد. اتصال اینترنت را برای ورود نخستین‌بار برقرار کنید.');
        setChecking(false);
        return;
      }

      if (!data) {
        setSession(null);
        setProfile(null);
        setAuthError('پروفایل این حساب در سامانه پیدا نشد. با مدیر برنامه تماس بگیرید.');
        setChecking(false);
        return;
      }
      const expired = data.expires_at && new Date(data.expires_at).getTime() <= Date.now();
      if (!data.is_active || expired) {
        await supabase.auth.signOut({ scope: 'local' });
        setSession(null);
        setProfile(null);
        setAuthError('دسترسی این حساب غیرفعال شده یا اعتبار آن پایان یافته است.');
        setChecking(false);
        return;
      }
      await AsyncStorage.setItem(cachedProfileKey(userId), JSON.stringify(data));
      await readPinEnabled(userId);
      setSession(nextSession);
      setProfile(data);
      setAuthError('');
      setChecking(false);
    } catch (e) {
      // Network exceptions follow the same safe offline fallback as query errors.
      try {
        const cachedRaw = await AsyncStorage.getItem(cachedProfileKey(userId));
        const cached = cachedRaw ? JSON.parse(cachedRaw) : null;
        if (isLocallyAllowed(cached, userId)) {
          await readPinEnabled(userId);
          setSession(nextSession);
          setProfile(cached);
          setAuthError('');
          setChecking(false);
          return;
        }
      } catch (_) {}
      setSession(null);
      setProfile(null);
      setAuthError('حساب قبلاً روی این دستگاه تأیید نشده است؛ برای ورود نخستین‌بار به اینترنت نیاز دارید.');
      setChecking(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (mounted) {
        // Defer Supabase queries until the auth callback has returned.
        Promise.resolve().then(() => mounted && validateSession(nextSession));
      }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setAuthError('خواندن نشست کاربری ناموفق بود. دوباره تلاش کنید.');
        setChecking(false);
      } else {
        validateSession(data.session);
      }
    }).catch(() => {
      if (mounted) {
        setAuthError('خواندن نشست ذخیره‌شده انجام نشد. یک‌بار با اینترنت وارد شوید.');
        setChecking(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    let prior = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (prior === 'active' && next !== 'active' && pinEnabled && session?.user?.id) setPinLocked(true);
      prior = next;
    });
    return () => sub.remove();
  }, [pinEnabled, session?.user?.id]);

  const signOut = async () => {
    setChecking(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError('خروج از حساب انجام نشد. دوباره تلاش کنید.');
      setChecking(false);
    } else {
      if (session?.user?.id && Platform.OS !== 'web') {
        await SecureStore.deleteItemAsync(pinKey(session.user.id, 'value')).catch(() => {});
        await SecureStore.deleteItemAsync(pinKey(session.user.id, 'enabled')).catch(() => {});
      }
      setSession(null);
      setProfile(null);
      setPinEnabled(false); setPinLocked(false); pinUserRef.current = null;
      setChecking(false);
    }
  };

  const value = useMemo(() => ({ session, profile, signOut, openPinSettings, pinEnabled }), [session, profile, pinEnabled]);
  if (checking) return <LoadingScreen />;
  if (recoveryMode) return <PasswordRecoveryScreen onDone={() => setRecoveryMode(false)} />;
  if (!session) {
    return (
      <AuthContext.Provider value={value}>
        <LoginScreen initialError={authError} />
      </AuthContext.Provider>
    );
  }
  return (
    <AuthContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        {(pinMode === 'manage' || pinLocked) ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, elevation: 30 }}>
            {pinMode === 'manage'
              ? <PinScreen mode="manage" enabled={pinEnabled} busy={pinBusy} error={pinError} onSave={savePinSettings} onCancel={() => setPinMode('')} />
              : <PinScreen mode="unlock" busy={pinBusy} error={pinError} onUnlock={async (entered) => { setPinBusy(true); try { const ok = await verifyStoredPin(entered); if (ok) { setPinLocked(false); setPinError(''); } } catch (_) { setPinError('بررسی رمز انجام نشد؛ دوباره تلاش کنید.'); } finally { setPinBusy(false); } }} />
            }
          </View>
        ) : null}
      </View>
    </AuthContext.Provider>
  );
}
