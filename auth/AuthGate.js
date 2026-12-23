import React, { createContext, useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabaseClient';
import { LoginScreen, PasswordRecoveryScreen } from './LoginScreen';

export const AuthContext = createContext({ session: null, profile: null, signOut: async () => {} });

const cachedProfileKey = (userId) => `parking_accounting_verified_profile:${userId}`;
const deviceSessionKey = (userId) => `parking_accounting_active_device_session:${userId}`;
const newDeviceSessionId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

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
  const [deviceSessionId, setDeviceSessionId] = useState('');

  const validateSession = async (nextSession, isFreshLogin = false) => {
    if (!nextSession) {
      setSession(null);
      setProfile(null);
      setDeviceSessionId('');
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
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        setAuthError('دسترسی این حساب غیرفعال شده یا اعتبار آن پایان یافته است.');
        setChecking(false);
        return;
      }
      let activeSessionId = '';
      if (isFreshLogin) {
        activeSessionId = newDeviceSessionId();
        const { data: claimData, error: claimError } = await supabase.functions.invoke('device-sessions', {
          body: { action: 'claim', session_id: activeSessionId },
        });
        if (claimError || claimData?.error || !claimData?.active) {
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null); setProfile(null); setDeviceSessionId('');
          setAuthError(claimData?.error || 'ثبت ورود روی این موبایل انجام نشد. اتصال اینترنت و سرویس نشست را بررسی کنید.');
          setChecking(false);
          return;
        }
        await AsyncStorage.setItem(deviceSessionKey(userId), activeSessionId);
      } else {
        activeSessionId = await AsyncStorage.getItem(deviceSessionKey(userId)) || '';
        if (!activeSessionId) {
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null); setProfile(null); setDeviceSessionId('');
          setAuthError('برای امنیت حساب، دوباره با ایمیل و رمز عبور وارد شوید.');
          setChecking(false);
          return;
        }
        const { data: validation, error: validationError } = await supabase.functions.invoke('device-sessions', {
          body: { action: 'validate', session_id: activeSessionId },
        });
        if (validationError) throw validationError;
        if (!validation?.active) {
          await AsyncStorage.removeItem(deviceSessionKey(userId));
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null); setProfile(null); setDeviceSessionId('');
          setAuthError('این حساب در موبایل دیگری وارد شده است؛ نشست این موبایل بسته شد.');
          setChecking(false);
          return;
        }
      }
      await AsyncStorage.setItem(cachedProfileKey(userId), JSON.stringify(data));
      setSession(nextSession);
      setProfile(data);
      setDeviceSessionId(activeSessionId);
      setAuthError('');
      setChecking(false);
    } catch (e) {
      // Network exceptions follow the same safe offline fallback as query errors.
      try {
        const cachedRaw = await AsyncStorage.getItem(cachedProfileKey(userId));
        const cached = cachedRaw ? JSON.parse(cachedRaw) : null;
        if (isLocallyAllowed(cached, userId)) {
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
        // A fresh SIGNED_IN event claims this phone as the sole active app session.
        // INITIAL_SESSION only validates the previously claimed session; it never steals it.
        Promise.resolve().then(() => mounted && validateSession(nextSession, event === 'SIGNED_IN'));
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id || !deviceSessionId) return undefined;
    let checkingRemote = false;
    const timer = setInterval(async () => {
      if (checkingRemote) return;
      checkingRemote = true;
      try {
        const { data, error } = await supabase.functions.invoke('device-sessions', {
          body: { action: 'validate', session_id: deviceSessionId },
        });
        if (!error && data && data.active === false) {
          await AsyncStorage.removeItem(deviceSessionKey(session.user.id));
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null); setProfile(null); setDeviceSessionId('');
          setAuthError('این حساب در موبایل دیگری وارد شده است؛ برای ادامه دوباره وارد شوید.');
          setChecking(false);
        }
      } catch (_) {
        // A temporary network outage does not erase the locally verified account.
      } finally {
        checkingRemote = false;
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [session?.user?.id, deviceSessionId]);

  const signOut = async () => {
    setChecking(true);
    const userId = session?.user?.id;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (userId) await AsyncStorage.removeItem(deviceSessionKey(userId)).catch(() => {});
    if (error) {
      setAuthError('خروج از حساب انجام نشد. دوباره تلاش کنید.');
      setChecking(false);
    } else {
      setSession(null);
      setProfile(null);
      setChecking(false);
    }
  };

  const value = useMemo(() => ({ session, profile, signOut }), [session, profile]);
  if (checking) return <LoadingScreen />;
  if (recoveryMode) return <PasswordRecoveryScreen onDone={() => setRecoveryMode(false)} />;
  if (!session) {
    return (
      <AuthContext.Provider value={value}>
        <LoginScreen initialError={authError} />
      </AuthContext.Provider>
    );
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
