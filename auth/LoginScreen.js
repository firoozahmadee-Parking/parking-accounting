import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { supabase } from './supabaseClient';

function readableAuthError(error, mode) {
  const message = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '').toLowerCase();
  if (message.includes('already registered') || message.includes('already been registered') || message.includes('user already exists')) {
    return 'این ایمیل قبلاً ثبت شده است. وارد حساب شوید یا از بازیابی رمز استفاده کنید.';
  }
  if (message.includes('invalid login credentials')) return 'ایمیل یا رمز عبور نادرست است.';
  if (message.includes('email not confirmed')) return 'ایمیل شما هنوز تأیید نشده است. صندوق ایمیل و پوشه هرزنامه را بررسی کنید.';
  if (message.includes('signup is disabled') || message.includes('signups not allowed')) return 'ثبت‌نام جدید در تنظیمات سرور غیرفعال است؛ مدیر باید ثبت‌نام را فعال کند.';
  if (message.includes('password should be') || message.includes('password is too short')) return 'رمز عبور باید حداقل ۸ نویسه داشته باشد.';
  if (message.includes('rate limit')) return 'تعداد درخواست‌ها زیاد شده است. کمی بعد دوباره تلاش کنید.';
  if (message.includes('network request failed') || message.includes('failed to fetch')) return 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.';
  if (code === 'user_already_exists') return 'این ایمیل قبلاً ثبت شده است.';
  const original = String(error?.message || '').trim();
  if (original && original.length <= 150) return original;
  return mode === 'reset'
    ? 'ارسال لینک بازنشانی انجام نشد. ایمیل و اتصال اینترنت را بررسی کنید.'
    : 'عملیات انجام نشد. اتصال اینترنت و تنظیمات حساب را بررسی کنید.';
}

export function LoginScreen({ initialError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [signupMode, setSignupMode] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');

  const submit = async () => {
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || (!resetMode && !password)) {
      setError('ایمیل و رمز عبور را وارد کنید.');
      return;
    }
    if (signupMode && password.length < 8) {
      setError('رمز عبور باید حداقل ۸ نویسه داشته باشد.');
      return;
    }
    if (signupMode && password !== confirmPassword) {
      setError('تکرار رمز عبور یکسان نیست.');
      return;
    }
    setBusy(true);
    try {
      if (signupMode) {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: '' } },
        });
        if (signupError) throw signupError;
        if (data?.session) {
          setNotice('حساب ساخته شد؛ در حال ورود هستید.');
        } else {
          setNotice('درخواست ثبت‌نام پذیرفته شد. اگر تأیید ایمیل فعال باشد، ابتدا لینک ایمیل را باز کنید و سپس وارد شوید.');
          setSignupMode(false);
          setPassword('');
          setConfirmPassword('');
        }
      } else if (resetMode) {
        const redirectTo = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : 'https://firoozahmadee-parking.github.io/parking-accounting/';
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
        if (resetError) throw resetError;
        setNotice('اگر این ایمیل در سامانه ثبت شده باشد، لینک بازنشانی رمز ارسال می‌شود.');
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (loginError) throw loginError;
      }
    } catch (e) {
      setError(readableAuthError(e, resetMode ? 'reset' : signupMode ? 'signup' : 'login'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F3F7FE' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22, borderWidth: 1, borderColor: '#DCE6F5', shadowColor: '#173B76', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
          <View style={{ alignItems: 'center', marginBottom: 22 }}>
            <View style={{ width: 68, height: 68, borderRadius: 20, backgroundColor: '#EAF1FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Text style={{ color: '#1D4ED8', fontSize: 32, fontWeight: '900' }}>ح</Text>
            </View>
            <Text style={{ color: '#102A56', fontSize: 23, fontWeight: '900', textAlign: 'center' }}>حسابداری آسان</Text>
            <Text style={{ color: '#64748B', fontSize: 13, marginTop: 6, textAlign: 'center' }}>{resetMode ? 'بازیابی رمز عبور' : signupMode ? 'ایجاد حساب رایگان' : 'ورود به حساب کاربری'}</Text>
          </View>
          <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' }}>ایمیل</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="example@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'left', writingDirection: 'ltr', marginBottom: 15 }} />
          {!resetMode ? <>
            <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' }}>رمز عبور</Text>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, marginBottom: 14, paddingHorizontal: 11 }}>
              <TextInput value={password} onChangeText={setPassword} placeholder="رمز عبور" secureTextEntry={!showPassword} autoCapitalize="none" textContentType="password" onSubmitEditing={submit} style={{ flex: 1, paddingVertical: 12, color: '#0F172A', textAlign: 'right' }} />
              <TouchableOpacity onPress={() => setShowPassword(value => !value)} accessibilityRole="button" accessibilityLabel={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'} style={{ paddingVertical: 9, paddingHorizontal: 5 }}>
                <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: '800' }}>{showPassword ? 'پنهان' : 'نمایش'}</Text>
              </TouchableOpacity>
            </View>
            {signupMode ? <><Text style={{ color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' }}>تکرار رمز عبور</Text><TextInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder="تکرار رمز عبور" secureTextEntry={!showPassword} autoCapitalize="none" onSubmitEditing={submit} style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'right', marginBottom: 14 }} /></> : null}
          </> : null}
          {error ? <Text accessibilityRole="alert" style={{ color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{error}</Text> : null}
          {notice ? <Text style={{ color: '#047857', backgroundColor: '#ECFDF5', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{notice}</Text> : null}
          <TouchableOpacity disabled={busy} onPress={submit} style={{ minHeight: 48, borderRadius: 12, backgroundColor: '#1D4ED8', alignItems: 'center', justifyContent: 'center', marginTop: 3, opacity: busy ? 0.65 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>{resetMode ? 'ارسال لینک بازنشانی' : signupMode ? 'ثبت‌نام رایگان' : 'ورود'}</Text>}
          </TouchableOpacity>
          <TouchableOpacity disabled={busy} onPress={() => { setResetMode(!resetMode); setSignupMode(false); setError(''); setNotice(''); }} style={{ padding: 13, alignItems: 'center' }}>
            <Text style={{ color: '#1D4ED8', fontSize: 13, fontWeight: '700' }}>{resetMode ? 'بازگشت به ورود' : 'رمز عبور را فراموش کرده‌ام'}</Text>
          </TouchableOpacity>
          {!resetMode ? <TouchableOpacity disabled={busy} onPress={() => { setSignupMode(!signupMode); setError(''); setNotice(''); setPassword(''); setConfirmPassword(''); }} style={{ padding: 9, alignItems: 'center' }}>
            <Text style={{ color: '#047857', fontSize: 13, fontWeight: '800' }}>{signupMode ? 'قبلاً حساب دارم؛ ورود' : 'ایجاد حساب رایگان'}</Text>
          </TouchableOpacity> : null}
        </View>
        <Text style={{ color: '#94A3B8', fontSize: 11, textAlign: 'center', marginTop: 18 }}>دسترسی فقط برای حساب‌های فعال مجاز است.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function PasswordRecoveryScreen({ onDone }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const updatePassword = async () => {
    setError('');
    setNotice('');
    if (password.length < 8) {
      setError('رمز جدید باید حداقل ۸ نویسه داشته باشد.');
      return;
    }
    if (password !== confirmPassword) {
      setError('تکرار رمز با رمز جدید یکسان نیست.');
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(readableAuthError(updateError, 'reset'));
      return;
    }
    setNotice('رمز عبور با موفقیت تغییر کرد.');
    setPassword('');
    setConfirmPassword('');
    setTimeout(() => onDone && onDone(), 900);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F3F7FE' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22, borderWidth: 1, borderColor: '#DCE6F5' }}>
          <Text style={{ color: '#102A56', fontSize: 21, fontWeight: '900', textAlign: 'center', marginBottom: 9 }}>تعیین رمز عبور جدید</Text>
          <Text style={{ color: '#64748B', fontSize: 12, textAlign: 'center', lineHeight: 20, marginBottom: 20 }}>رمز جدید را وارد کنید و برای تأیید یک بار دیگر بنویسید.</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="رمز جدید (حداقل ۸ نویسه)" autoCapitalize="none" style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'right', marginBottom: 12 }} />
          <TextInput value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="تکرار رمز جدید" autoCapitalize="none" onSubmitEditing={updatePassword} style={{ borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#0F172A', textAlign: 'right', marginBottom: 12 }} />
          {error ? <Text accessibilityRole="alert" style={{ color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{error}</Text> : null}
          {notice ? <Text style={{ color: '#047857', backgroundColor: '#ECFDF5', padding: 10, borderRadius: 9, textAlign: 'right', lineHeight: 21, marginBottom: 12 }}>{notice}</Text> : null}
          <TouchableOpacity disabled={busy} onPress={updatePassword} style={{ minHeight: 48, borderRadius: 12, backgroundColor: '#1D4ED8', alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.65 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>ذخیره رمز جدید</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
