import React, { createContext, useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { supabase } from './supabaseClient';
import { LoginScreen, PasswordRecoveryScreen } from './LoginScreen';

export const AuthContext = createContext({ session: null, profile: null, signOut: async () => {} });

function LoadingScreen({ message = 'در حال بررسی حساب کاربری...' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F7FE', padding: 24 }}>
      <ActivityIndicator size="large" color="#1D4ED8" />
      <Text style={{ marginTop: 14, color: '#1E3A8A', fontSize: 14, textAlign: 'center' }}>{message}</Text>
    </View>
  );
}

export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);

  const validateSession = async (nextSession) => {
    if (!nextSession) {
      setSession(null);
      setProfile(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id,email,full_name,role,is_active,expires_at')
      .eq('id', nextSession.user.id)
      .maybeSingle();
    if (error || !data) {
      setSession(null);
      setProfile(null);
      setAuthError(error ? 'بررسی حساب در سرور انجام نشد. اتصال اینترنت و تنظیمات Supabase را بررسی کنید.' : 'پروفایل این حساب در سامانه پیدا نشد. با مدیر برنامه تماس بگیرید.');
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
    setSession(nextSession);
    setProfile(data);
    setAuthError('');
    setChecking(false);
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
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    setChecking(true);
    const { error } = await supabase.auth.signOut();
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
