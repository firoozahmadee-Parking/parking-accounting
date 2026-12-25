import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';

export function PinScreen({ mode = 'unlock', enabled = false, onUnlock, onSave, onCancel, busy = false, error = '' }) {
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [current, setCurrent] = useState('');
  const isSetup = mode === 'setup';
  const isManage = mode === 'manage';
  const submit = () => {
    if (isSetup) onSave && onSave(pin, confirm);
    else if (isManage) onSave && onSave(current, pin, confirm);
    else onUnlock && onUnlock(pin);
  };
  const title = isSetup ? 'تعیین رمز چهاررقمی' : isManage ? 'تنظیم ورود با رمز چهاررقمی' : 'قفل برنامه';
  const hint = isSetup ? 'یک رمز چهاررقمی انتخاب و دوباره وارد کنید.' : isManage ? 'برای تغییر یا غیرفعال‌کردن، رمز فعلی را وارد کنید. برای فعال‌سازی، رمز جدید را دوبار بنویسید.' : 'برای ورود به برنامه رمز چهاررقمی را وارد کنید.';
  const field = (value, setter, placeholder) => (
    <TextInput
      value={value}
      onChangeText={(v) => setter(v.replace(/[^0-9]/g, '').slice(0, 4))}
      placeholder={placeholder}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={4}
      textAlign="center"
      autoFocus
      style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 13, fontSize: 22, letterSpacing: 12, color: '#0F172A', backgroundColor: '#FFFFFF', marginTop: 10 }}
    />
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#F3F7FE', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 380, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, elevation: 4 }}>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#1E3A8A', textAlign: 'center' }}>{title}</Text>
        <Text style={{ fontSize: 13, color: '#475569', lineHeight: 22, textAlign: 'center', marginTop: 9 }}>{hint}</Text>
        {isManage && enabled ? field(current, setCurrent, 'رمز فعلی') : null}
        {isSetup || isManage ? field(pin, setPin, 'رمز جدید چهاررقمی') : field(pin, setPin, 'رمز چهاررقمی')}
        {isSetup || isManage ? field(confirm, setConfirm, 'تکرار رمز جدید') : null}
        {error ? <Text style={{ color: '#B91C1C', textAlign: 'center', marginTop: 10, lineHeight: 20 }}>{error}</Text> : null}
        <TouchableOpacity onPress={submit} disabled={busy} style={{ backgroundColor: '#1D4ED8', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 16 }}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>{isManage ? 'ذخیره تنظیم' : isSetup ? 'فعال‌سازی رمز' : 'ورود'}</Text>}
        </TouchableOpacity>
        {isManage && enabled ? <TouchableOpacity onPress={() => onSave && onSave(current, '', '')} disabled={busy} style={{ padding: 11, alignItems: 'center', marginTop: 5 }}><Text style={{ color: '#B91C1C', fontWeight: '800' }}>غیرفعال‌کردن رمز چهاررقمی</Text></TouchableOpacity> : null}\n        {onCancel ? <TouchableOpacity onPress={onCancel} disabled={busy} style={{ padding: 12, alignItems: 'center', marginTop: 5 }}><Text style={{ color: '#64748B', fontWeight: '700' }}>انصراف</Text></TouchableOpacity> : null}
        {Platform.OS === 'web' ? <Text style={{ color: '#B45309', fontSize: 11, textAlign: 'center', marginTop: 12 }}>قفل چهاررقمی فقط در نسخه نصب‌شده اندروید و iOS با حافظه امن دستگاه پشتیبانی می‌شود.</Text> : null}
      </View>
    </View>
  );
}
