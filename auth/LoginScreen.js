import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { supabase } from './supabaseClient';

export function LoginScreen({ initialError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  const [resetMode, setResetMode] = useState(false);

  const submit = async () => {
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || (!resetMode && !password)) {
      setError('ایمیل و رمز عبور را وارد کنید.');
      return;
    }
    setBusy(true);
    try {
      if (resetMode) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
        if (resetError) throw resetError;
        setNotice('اگر این ایمیل در سامانه ثبت شده باشد، لینک بازنشانی رمز ارسال می‌شود.');
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (loginError) throw loginError;
      }
    } catch (e) {
      setError(resetMode ? 'ارسال لینک بازنشانی انجام نشد. ایمیل و اتصال اینترنت را بررسی کنید.' : 'ایمیل یا رمز عبور درست نیست، یا ورود به حساب ممکن نیست.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F3F7FE' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22, borderWidth: 1, borderColor: '#DCE6F5', shadowColor: '#173B76', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
          <View style={{ alignItems: 'center', marginBottom: 22 }}>
            <View style={{ width: 68, height: 68, borderRadius: 20, backgroundColor: '#EAF1FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Text style={{ color: '#1D4ED8', fontSize: 32, fontWeight: '900' }}>ح</Text>
            </View>
            <Text style={{ color: '#102A56', fontSize: 23, fontWeight: '900', textAlign: 'center' }}>حسابداری آسان</Text>
            <Text style={{ color: '#64748B', fontSize: 13, marginTop: 6, textAlign: 'center' }}>{resetMode ? 'بازیابی رمز عبور' : 'ورود به حساب کاربری'}</Text>
          </View>
          <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' }}>ایمیل</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="example@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'left', writingDirection: 'ltr', marginBottom: 15 }} />
          {!resetMode ? <>
            <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' }}>رمز عبور</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="رمز عبور" secureTextEntry autoCapitalize="none" textContentType="password" onSubmitEditing={submit} style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'right', marginBottom: 14 }} />
          </> : null}
          {error ? <Text style={{ color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{error}</Text> : null}
          {notice ? <Text style={{ color: '#047857', backgroundColor: '#ECFDF5', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{notice}</Text> : null}
          <TouchableOpacity disabled={busy} onPress={submit} style={{ minHeight: 48, borderRadius: 12, backgroundColor: '#1D4ED8', alignItems: 'center', justifyContent: 'center', marginTop: 3, opacity: busy ? 0.65 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>{resetMode ? 'ارسال لینک بازنشانی' : 'ورود'}</Text>}
          </TouchableOpacity>
          <TouchableOpacity disabled={busy} onPress={() => { setResetMode(!resetMode); setError(''); setNotice(''); }} style={{ padding: 13, alignItems: 'center' }}>
            <Text style={{ color: '#1D4ED8', fontSize: 13, fontWeight: '700' }}>{resetMode ? 'بازگشت به ورود' : 'رمز عبور را فراموش کرده‌ام'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={{ color: '#94A3B8', fontSize: 11, textAlign: 'center', marginTop: 18 }}>دسترسی فقط برای حساب‌های فعال مجاز است.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
