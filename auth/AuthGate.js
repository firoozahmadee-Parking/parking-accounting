import React, { createContext, useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { supabase } from './supabaseClient';
import { LoginScreen, PasswordRecoveryScreen } from './LoginScreen';

// One shared email login may remain active on several phones at the same time.
// No profile role, expiry, subscription, or device-session checks are used here.
export const AuthContext = createContext({ session: null, profile: null, signOut: async () => {} });

function LoadingScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F7FE', padding: 24 }}>
      <ActivityIndicator size="large" color="#1D4ED8" />
      <Text style={{ marginTop: 14, color: '#1E3A8A', fontSize: 14, textAlign: 'center' }}>در حال آماده‌سازی حساب...</Text>
    </View>
  );
}

export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      setSession(nextSession || null);
      setAuthError('');
      setChecking(false);
    });
    // Also resolve the initial session explicitly; this avoids waiting indefinitely
    // if the auth event is delayed by a platform/network issue.
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setAuthError('وضعیت ورود دریافت نشد. اتصال اینترنت را بررسی کنید.');
      setSession(data?.session || null);
      setChecking(false);
    }).catch(() => {
      if (mounted) {
        setSession(null);
        setAuthError('ارتباط با سامانه ورود برقرار نشد. اینترنت را بررسی کنید.');
        setChecking(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    setChecking(true);
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      setAuthError('خروج از حساب انجام نشد. دوباره تلاش کنید.');
      setChecking(false);
      return;
    }
    setSession(null);
    setChecking(false);
  };

  const profile = useMemo(() => session?.user ? ({
    id: session.user.id,
    email: session.user.email || '',
    full_name: session.user.user_metadata?.full_name || '',
  }) : null, [session]);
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
