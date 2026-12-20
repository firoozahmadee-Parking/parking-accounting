import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Modal, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, ROW } from '../constants';
import { supabase } from '../auth/supabaseClient';

const fieldStyle = { borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: '#0F172A', textAlign: 'right', marginTop: 6, marginBottom: 11, minHeight: 44 };
const labelStyle = { color: '#475569', fontSize: 12, fontWeight: '800', textAlign: 'right' };

export function UserManagementScreen({ onBack, notify }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', expires_at: '', is_active: true });
  const [search, setSearch] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase.from('profiles')
      .select('id,email,full_name,role,is_active,expires_at,created_at')
      .order('created_at', { ascending: false });
    if (queryError) setError('دریافت فهرست کاربران انجام نشد. اتصال و دسترسی مدیر را بررسی کنید.');
    else setUsers(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const invokeAdmin = async (body) => {
    const { data, error: invokeError } = await supabase.functions.invoke('admin-users', { body });
    if (invokeError) throw new Error(invokeError.message || 'ارتباط با سرویس مدیریت کاربران انجام نشد.');
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const openCreate = () => {
    setForm({ full_name: '', email: '', password: '', expires_at: '', is_active: true });
    setModal({ mode: 'create' });
  };
  const openEdit = (user) => {
    setForm({
      full_name: user.full_name || '',
      email: user.email || '',
      password: '',
      expires_at: user.expires_at ? String(user.expires_at).slice(0, 10) : '',
      is_active: !!user.is_active,
    });
    setModal({ mode: 'edit', user });
  };
  const openPassword = (user) => {
    setForm({ full_name: '', email: '', password: '', expires_at: '', is_active: true });
    setModal({ mode: 'password', user });
  };
  const save = async () => {
    setError('');
    if (modal?.mode === 'create' && (!form.email.trim() || form.password.length < 8)) {
      setError('ایمیل را وارد کنید و رمز عبور باید حداقل ۸ نویسه داشته باشد.');
      return;
    }
    if (modal?.mode === 'password' && form.password.length < 8) {
      setError('رمز جدید باید حداقل ۸ نویسه داشته باشد.');
      return;
    }
    let expiresAt = null;
    if (modal?.mode !== 'password' && form.expires_at.trim()) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.expires_at.trim()) || Number.isNaN(Date.parse(form.expires_at.trim() + 'T23:59:59Z'))) {
        setError('تاریخ اعتبار را به شکل سال-ماه-روز بنویسید؛ مانند 2027-12-31.');
        return;
      }
      expiresAt = new Date(form.expires_at.trim() + 'T23:59:59Z').toISOString();
    }
    setBusy(true);
    try {
      if (modal.mode === 'create') {
        await invokeAdmin({ action: 'create_user', email: form.email.trim().toLowerCase(), password: form.password, full_name: form.full_name.trim(), expires_at: expiresAt });
        notify('حساب کاربر ساخته شد.');
      } else if (modal.mode === 'edit') {
        await invokeAdmin({ action: 'update_user', user_id: modal.user.id, full_name: form.full_name.trim(), is_active: !!form.is_active, expires_at: expiresAt });
        notify('اطلاعات کاربر به‌روز شد.');
      } else {
        await invokeAdmin({ action: 'update_password', user_id: modal.user.id, password: form.password });
        notify('رمز عبور کاربر تغییر کرد.');
      }
      setModal(null);
      await loadUsers();
    } catch (e) {
      setError(e.message || 'عملیات انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  const filtered = users.filter(u => (String(u.email || '') + ' ' + String(u.full_name || '')).toLowerCase().includes(search.toLowerCase()));
  const dateLabel = (value) => value ? new Date(value).toLocaleDateString() : 'بدون تاریخ انقضا';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingHorizontal: 13, paddingTop: 8 }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
        <TouchableOpacity onPress={onBack} style={{ padding: 8, flexDirection: ROW, alignItems: 'center', gap: 5 }}>
          <Ionicons name="arrow-forward" size={22} color={C.primary} />
          <Text style={{ color: C.primary, fontWeight: '800' }}>بازگشت</Text>
        </TouchableOpacity>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '900' }}>مدیریت کاربران</Text>
        <TouchableOpacity onPress={loadUsers} style={{ padding: 8 }}><Ionicons name="refresh" size={21} color={C.primary} /></TouchableOpacity>
      </View>
      <TouchableOpacity onPress={openCreate} style={{ backgroundColor: C.primary, borderRadius: 12, padding: 13, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 }}>
        <Ionicons name="person-add" size={19} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>ایجاد کاربر جدید</Text>
      </TouchableOpacity>
      <TextInput value={search} onChangeText={setSearch} placeholder="جست‌وجوی نام یا ایمیل" placeholderTextColor="#94A3B8" style={[fieldStyle, { marginTop: 0 }]} />
      {error && !modal ? <Text style={{ color: '#B91C1C', textAlign: 'right', marginBottom: 8, fontSize: 12 }}>{error}</Text> : null}
      {loading ? <View style={{ padding: 25, alignItems: 'center' }}><ActivityIndicator color={C.primary} /></View> : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 22 }}>
          {filtered.map(user => (
            <View key={user.id} style={{ backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 9 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, textAlign: 'right', fontWeight: '900', fontSize: 14 }}>{user.full_name || 'بدون نام'}</Text>
                  <Text style={{ color: C.muted, textAlign: 'right', fontSize: 11, marginTop: 3 }}>{user.email || 'بدون ایمیل'}</Text>
                </View>
                <View style={{ backgroundColor: user.is_active ? '#DCFCE7' : '#FEE2E2', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, marginLeft: 8 }}>
                  <Text style={{ color: user.is_active ? '#166534' : '#991B1B', fontSize: 10, fontWeight: '900' }}>{user.role === 'admin' ? 'مدیر اصلی' : user.is_active ? 'فعال' : 'غیرفعال'}</Text>
                </View>
              </View>
              <Text style={{ color: C.muted, textAlign: 'right', fontSize: 10, marginTop: 8 }}>اعتبار: {dateLabel(user.expires_at)}</Text>
              {user.role !== 'admin' ? (
                <View style={{ flexDirection: ROW, gap: 8, marginTop: 10 }}>
                  <TouchableOpacity onPress={() => openEdit(user)} style={{ flex: 1, borderRadius: 9, backgroundColor: C.primarySoft, padding: 9, alignItems: 'center' }}>
                    <Text style={{ color: C.primary, fontWeight: '800', fontSize: 11 }}>ویرایش و وضعیت</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => openPassword(user)} style={{ flex: 1, borderRadius: 9, backgroundColor: '#F1ECFC', padding: 9, alignItems: 'center' }}>
                    <Text style={{ color: '#7042C5', fontWeight: '800', fontSize: 11 }}>تغییر رمز</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))}
          {!filtered.length ? <Text style={{ color: C.muted, textAlign: 'center', padding: 25 }}>کاربری پیدا نشد.</Text> : null}
        </ScrollView>
      )}
      <Modal visible={!!modal} transparent animationType="fade" onRequestClose={() => !busy && setModal(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', padding: 18 }}>
          <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
            <Text style={{ color: C.text, fontSize: 17, fontWeight: '900', textAlign: 'right', marginBottom: 13 }}>
              {modal?.mode === 'create' ? 'ایجاد حساب کاربر' : modal?.mode === 'password' ? 'تغییر رمز کاربر' : 'ویرایش کاربر'}
            </Text>
            {modal?.mode !== 'password' ? <>
              <Text style={labelStyle}>نام کاربر</Text>
              <TextInput value={form.full_name} onChangeText={v => setForm(f => ({ ...f, full_name: v }))} placeholder="نام و نام خانوادگی" style={fieldStyle} />
            </> : null}
            {modal?.mode === 'create' ? <>
              <Text style={labelStyle}>ایمیل ورود</Text>
              <TextInput value={form.email} onChangeText={v => setForm(f => ({ ...f, email: v }))} autoCapitalize="none" keyboardType="email-address" placeholder="user@example.com" style={[fieldStyle, { textAlign: 'left' }]} />
            </> : null}
            {modal?.mode !== 'edit' ? <>
              <Text style={labelStyle}>{modal?.mode === 'password' ? 'رمز عبور جدید' : 'رمز عبور اولیه'}</Text>
              <TextInput value={form.password} onChangeText={v => setForm(f => ({ ...f, password: v }))} secureTextEntry placeholder="حداقل ۸ نویسه" style={fieldStyle} />
            </> : null}
            {modal?.mode !== 'password' ? <>
              <Text style={labelStyle}>تاریخ انقضا (اختیاری)</Text>
              <TextInput value={form.expires_at} onChangeText={v => setForm(f => ({ ...f, expires_at: v }))} placeholder="2027-12-31" autoCapitalize="none" style={fieldStyle} />
              <TouchableOpacity onPress={() => setForm(f => ({ ...f, is_active: !f.is_active }))} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
                <Text style={{ color: C.text, fontWeight: '800' }}>{form.is_active ? 'حساب فعال است' : 'حساب غیرفعال است'}</Text>
                <Ionicons name={form.is_active ? 'toggle' : 'toggle-outline'} size={29} color={form.is_active ? C.green : C.muted} />
              </TouchableOpacity>
            </> : null}
            {error ? <Text style={{ color: '#B91C1C', textAlign: 'right', fontSize: 12, marginBottom: 10 }}>{error}</Text> : null}
            <View style={{ flexDirection: ROW, gap: 9, marginTop: 12 }}>
              <TouchableOpacity disabled={busy} onPress={() => setModal(null)} style={{ flex: 1, padding: 12, borderRadius: 10, backgroundColor: C.border, alignItems: 'center' }}><Text style={{ color: C.text, fontWeight: '800' }}>انصراف</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy} onPress={save} style={{ flex: 1, padding: 12, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
                {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>ذخیره</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
