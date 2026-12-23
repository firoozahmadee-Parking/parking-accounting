import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, ROW } from '../constants';
import { supabase } from '../auth/supabaseClient';

const inputStyle = { borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: '#0F172A', textAlign: 'right', marginTop: 6, marginBottom: 10, minHeight: 44 };
const monthsLabel = (m) => Number(m) === 9999 ? 'دائمی' : Number(m) === 1 ? 'یک‌ماهه' : Number(m) === 3 ? 'سه‌ماهه' : 'یک‌ساله';

export function PremiumScreen({ userId, isAdmin, onBack, notify }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [months, setMonths] = useState(12);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('AFN');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [adminNotes, setAdminNotes] = useState({});

  const call = async (body) => {
    const { data, error: invokeError } = await supabase.functions.invoke('premium-requests', { body });
    if (invokeError) throw new Error(invokeError.message || 'ارتباط با سرویس اشتراک برقرار نشد.');
    if (data?.error) throw new Error(data.error);
    return data;
  };
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await call({ action: 'list' }); setRequests(result.requests || []); }
    catch (e) { setError(e.message || 'خواندن درخواست‌ها انجام نشد.'); }
    finally { setLoading(false); }
  }, [userId, isAdmin]);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    setError('');
    if (!amount.trim() || !reference.trim()) { setError('مبلغ و شماره پیگیری پرداخت را وارد کنید.'); return; }
    setBusyId('submit');
    try {
      await call({ action: 'submit', requested_months: months, amount: Number(amount.replace(/,/g, '')), currency, payment_reference: reference.trim(), payment_note: note.trim() });
      setAmount(''); setReference(''); setNote('');
      await load(); notify && notify('درخواست ارتقای حساب برای مدیر ارسال شد.');
    } catch (e) { setError(e.message || 'ارسال درخواست انجام نشد.'); }
    finally { setBusyId(''); }
  };

  const review = async (request, action) => {
    setError('');
    setBusyId(request.id);
    try {
      await call({ action, request_id: request.id, approved_months: request.requested_months, admin_note: adminNotes[request.id] || '' });
      await load();
      notify && notify(action === 'approve' ? 'پرداخت تأیید و طرح ویژه فعال شد.' : 'درخواست رد شد.');
    } catch (e) { setError(e.message || 'بررسی درخواست انجام نشد.'); }
    finally { setBusyId(''); }
  };

  const statusText = (status) => status === 'approved' ? 'تأیید و فعال شد' : status === 'rejected' ? 'رد شده' : 'در انتظار بررسی';
  const statusColor = (status) => status === 'approved' ? '#15803D' : status === 'rejected' ? '#B91C1C' : '#B45309';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingHorizontal: 13, paddingTop: 8 }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
        <TouchableOpacity onPress={onBack} style={{ padding: 8, flexDirection: ROW, alignItems: 'center', gap: 5 }}>
          <Ionicons name="arrow-forward" size={22} color={C.primary} /><Text style={{ color: C.primary, fontWeight: '800' }}>بازگشت</Text>
        </TouchableOpacity>
        <Text style={{ color: C.text, fontSize: 17, fontWeight: '900' }}>{isAdmin ? 'درخواست‌های ارتقای حساب' : 'ارتقای حساب به طرح نامحدود'}</Text>
        <TouchableOpacity onPress={load} style={{ padding: 8 }}><Ionicons name="refresh" size={21} color={C.primary} /></TouchableOpacity>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
        {!isAdmin ? <View style={{ backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 13, marginBottom: 12 }}>
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '900', fontSize: 14, marginBottom: 7 }}>روش درخواست فعال‌سازی</Text>
          <Text style={{ color: C.muted, textAlign: 'right', lineHeight: 23, fontSize: 12 }}>ابتدا هزینه اشتراک را طبق اطلاعات پرداختی که مدیریت در اختیارتان گذاشته پرداخت کنید. سپس مبلغ و شماره پیگیری را وارد کنید. تا زمان بررسی و تأیید مدیر، محدودیت‌های حساب رایگان باقی می‌ماند. ارسال درخواست به‌تنهایی به معنی تأیید پرداخت نیست.</Text>
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '800', marginTop: 12 }}>مدت اشتراک درخواستی</Text>
          <View style={{ flexDirection: ROW, gap: 7, marginTop: 8 }}>
            {[{v:1,l:'۱ ماه'},{v:3,l:'۳ ماه'},{v:12,l:'۱ سال'},{v:9999,l:'دائمی'}].map(x => <TouchableOpacity key={x.v} onPress={() => setMonths(x.v)} style={{ flex:1, padding:9, borderRadius:9, alignItems:'center', backgroundColor: months===x.v ? C.primarySoft : C.bg, borderWidth:1, borderColor:months===x.v ? C.primary : C.border }}><Text style={{ color:months===x.v ? C.primary : C.text, fontSize:11, fontWeight:'800' }}>{x.l}</Text></TouchableOpacity>)}
          </View>
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '800', marginTop: 12 }}>مبلغ پرداخت‌شده</Text>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="مثلاً ۵۰۰" style={inputStyle} />
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '800' }}>واحد پول</Text>
          <TextInput value={currency} onChangeText={v => setCurrency(v.toUpperCase().slice(0,8))} autoCapitalize="characters" placeholder="AFN" style={inputStyle} />
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '800' }}>شماره پیگیری یا شناسه پرداخت</Text>
          <TextInput value={reference} onChangeText={setReference} placeholder="شماره رسید یا تراکنش" style={inputStyle} />
          <Text style={{ color: C.text, textAlign: 'right', fontWeight: '800' }}>توضیحات (اختیاری)</Text>
          <TextInput value={note} onChangeText={setNote} placeholder="نام صاحب حساب یا توضیح پرداخت" multiline style={[inputStyle,{minHeight:68,textAlignVertical:'top'}]} />
          {error ? <Text style={{ color:'#B91C1C', textAlign:'right', marginBottom:10 }}>{error}</Text> : null}
          <TouchableOpacity disabled={!!busyId} onPress={submit} style={{ backgroundColor:C.primary, padding:13, borderRadius:10, alignItems:'center', opacity:busyId ? .6 : 1 }}>
            {busyId==='submit' ? <ActivityIndicator color="#fff" /> : <Text style={{ color:'#fff', fontWeight:'900' }}>ارسال درخواست برای مدیر</Text>}
          </TouchableOpacity>
        </View> : null}
        {isAdmin ? <Text style={{ color:C.muted, textAlign:'right', fontSize:12, lineHeight:22, marginBottom:10 }}>پیش از تأیید، دریافت واقعی وجه را در حساب یا رسید بانکی بررسی کنید. تصویر یا شماره پیگیری به‌تنهایی اثبات قطعی پرداخت نیست.</Text> : null}
        <Text style={{ color:C.text, fontWeight:'900', textAlign:'right', fontSize:14, marginVertical:8 }}>{isAdmin ? 'فهرست درخواست‌ها' : 'وضعیت درخواست‌های من'}</Text>
        {loading ? <ActivityIndicator color={C.primary} style={{ padding:22 }} /> : requests.map(request => (
          <View key={request.id} style={{ backgroundColor:C.card, borderWidth:1, borderColor:C.border, borderRadius:13, padding:12, marginBottom:9 }}>
            <View style={{ flexDirection:ROW, justifyContent:'space-between', alignItems:'center' }}>
              <Text style={{ color:statusColor(request.status), fontWeight:'900', fontSize:11 }}>{statusText(request.status)}</Text>
              <Text style={{ color:C.text, fontWeight:'900', fontSize:13 }}>{monthsLabel(request.requested_months)}</Text>
            </View>
            {isAdmin ? <Text style={{ color:C.text, textAlign:'right', marginTop:8, fontWeight:'800' }}>{request.profiles?.full_name || request.profiles?.email || request.user_id}</Text> : null}
            {isAdmin && request.profiles?.email ? <Text style={{ color:C.muted, textAlign:'right', fontSize:11, marginTop:3 }}>{request.profiles.email}</Text> : null}
            <Text style={{ color:C.muted, textAlign:'right', fontSize:11, marginTop:7 }}>مبلغ: {request.amount} {request.currency} • پیگیری: {request.payment_reference}</Text>
            {request.payment_note ? <Text style={{ color:C.muted, textAlign:'right', fontSize:11, marginTop:4 }}>توضیح: {request.payment_note}</Text> : null}
            {request.admin_note ? <Text style={{ color:C.muted, textAlign:'right', fontSize:11, marginTop:4 }}>یادداشت مدیر: {request.admin_note}</Text> : null}
            {isAdmin && request.status==='pending' ? <>
              <TextInput value={adminNotes[request.id] || ''} onChangeText={v => setAdminNotes(s => ({...s,[request.id]:v}))} placeholder="یادداشت مدیر (اختیاری)" style={inputStyle} />
              <View style={{ flexDirection:ROW, gap:8 }}>
                <TouchableOpacity disabled={!!busyId} onPress={() => review(request,'approve')} style={{ flex:1, backgroundColor:'#15803D', padding:11, borderRadius:9, alignItems:'center', opacity:busyId ? .6 : 1 }}><Text style={{ color:'#fff', fontWeight:'900' }}>{busyId===request.id ? '...' : 'تأیید پرداخت و فعال‌سازی'}</Text></TouchableOpacity>
                <TouchableOpacity disabled={!!busyId} onPress={() => review(request,'reject')} style={{ flex:1, backgroundColor:'#FEE2E2', padding:11, borderRadius:9, alignItems:'center', opacity:busyId ? .6 : 1 }}><Text style={{ color:'#991B1B', fontWeight:'900' }}>رد درخواست</Text></TouchableOpacity>
              </View>
            </> : null}
          </View>
        ))}
        {!loading && !requests.length ? <Text style={{ color:C.muted, textAlign:'center', padding:20 }}>درخواستی ثبت نشده است.</Text> : null}
        {error && isAdmin ? <Text style={{ color:'#B91C1C', textAlign:'right', marginTop:8 }}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}
