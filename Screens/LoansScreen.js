import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, uid, todayJ, displayJ, parseJ, toFa, toEn, parseNum, fmt, faDate, longDate, ACC_OPTS, PERIODS, rangeFor, esc } from '../constants';
import { S } from '../styles';
import { BackButton, T, Card, Btn, Chips, Field, Input, Empty, SectionTitle } from '../components';

const accountLabel = (v) => v === 'exchange' ? 'موجودی نزد صرافی' : 'صندوق نقدی';
const remaining = (loan) => Math.max(0, (Number(loan.amount) || 0) - (loan.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0));

function Loans({ data, setData, balances, notify, onBack, personal = false, personalName = '' }) {
  const loanKey = personal ? 'managerLoans' : 'loans';
  const loanData = data[loanKey] || [];
  const displayAccountLabel = (value) => personal ? 'حساب شخصی' : accountLabel(value);
  const insets = useSafeAreaInsets();
  const [kindFilter, setKindFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('list');
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(displayJ(todayJ()));
  const [account, setAccount] = useState(personal ? 'personal' : 'cash');
  const [note, setNote] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(displayJ(todayJ()));
  const [payAccount, setPayAccount] = useState(personal ? 'personal' : 'cash');
  const [payNote, setPayNote] = useState('');
  const [period, setPeriod] = useState('all');
  const [cf, setCf] = useState(displayJ(todayJ().slice(0,7) + '/01'));
  const [ct, setCt] = useState(displayJ(todayJ()));
  const [busy, setBusy] = useState(false);
  const currency = data.mainCurrency || 'AFN';
  const cn = (code) => (data.currencies.find((x) => x.code === code) || {}).name || code;
  const records = useMemo(() => {
    const q = toEn(query).trim().toLowerCase();
    return [...loanData].sort((a,b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0))).filter((x) => (kindFilter === 'all' || x.kind === kindFilter) && (!q || [x.name,x.note,x.date,faDate(x.date)].join(' ').toLowerCase().includes(q)));
  }, [loanData, kindFilter, query]);
  const totals = useMemo(() => {
    const all = loanData;
    return all.reduce((s,x) => {
      if ((x.currency || 'AFN') !== currency) return s;
      const left = remaining(x);
      if (x.kind === 'given') { s.given += x.amount; s.givenLeft += left; s.givenPaid += x.amount-left; }
      else { s.taken += x.amount; s.takenLeft += left; s.takenPaid += x.amount-left; }
      return s;
    }, {given:0,taken:0,givenLeft:0,takenPaid:0,givenPaid:0,takenLeft:0});
  }, [loanData, currency]);
  const resetForm = () => { setName(''); setAmount(''); setDate(displayJ(todayJ())); setAccount(personal ? 'personal' : 'cash'); setNote(''); setEditing(null); };
  const startAdd = (kind) => { resetForm(); setEditing({ kind }); setMode('form'); };
  const startEdit = (loan) => { setName(loan.name); setAmount(String(loan.amount)); setDate(displayJ(loan.date)); setAccount(loan.account || 'cash'); setNote(loan.note || ''); setEditing(loan); setMode('form'); };
  const saveLoan = () => {
    const n = name.trim(); const a = parseNum(amount); const d = parseJ(date);
    if (!n) { notify('نام شخص را وارد کنید.', 'error'); return; }
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مبلغ معتبر و بدون اعشار وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ را به قالب روز/ماه/سال وارد کنید.', 'error'); return; }
    const old = editing && editing.id ? editing : null;
    if (old && a < (old.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0)) { notify('مبلغ قرض نمی‌تواند از مجموع بازپرداخت‌های قبلی کمتر باشد.', 'error'); return; }
    if (!personal && old && (old.payments || []).length && (a !== Number(old.amount) || account !== old.account)) { notify('پس از ثبت بازپرداخت، مبلغ و حساب اصلی قرض قابل تغییر نیست؛ فقط نام، تاریخ و توضیحات را ویرایش کنید.', 'error'); return; }
    if (!personal && editing.kind === 'given') {
      const current = (balances[account] && balances[account][currency]) || 0;
      const available = old && old.kind === 'given' && old.account === account && old.currency === currency ? current + Number(old.amount) : current;
      if (a > available) { notify('موجودی حساب برای پرداخت این قرض کافی نیست.', 'error'); return; }
    }
    const item = { id: old ? old.id : uid(), kind: editing.kind || old.kind, name:n, amount:a, date:d, account: personal ? 'personal' : account, note:note.trim(), currency:old ? old.currency : currency, payments:old ? (old.payments || []) : [], createdAt:old ? old.createdAt : Date.now() };
    setData((prev) => ({...prev, [loanKey]: old ? (prev[loanKey] || []).map((x) => x.id === old.id ? item : x) : [item, ...(prev[loanKey] || [])]}));
    notify(old ? 'اطلاعات قرض ویرایش شد.' : (item.kind === 'given' ? 'قرض پرداخت‌شده ثبت شد.' : 'قرض دریافت‌شده ثبت شد.'));
    setMode('list'); resetForm();
  };
  const startPayment = (loan) => { setPaying(loan); setPayAmount(''); setPayDate(displayJ(todayJ())); setPayAccount(personal ? 'personal' : 'cash'); setPayNote(''); setMode('payment'); };
  const savePayment = () => {
    const a = parseNum(payAmount); const d = parseJ(payDate);
    if (!paying) return;
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مبلغ پرداخت معتبر وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ پرداخت را به قالب روز/ماه/سال وارد کنید.', 'error'); return; }
    if (a > remaining(paying)) { notify('مبلغ پرداخت از باقی‌مانده قرض بیشتر است.', 'error'); return; }
    if (!personal && paying.kind === 'taken' && a > ((balances[payAccount] && balances[payAccount][paying.currency || currency]) || 0)) { notify('موجودی حساب برای بازپرداخت این قرض کافی نیست.', 'error'); return; }
    const payment = { id:uid(), amount:a, date:d, account: personal ? 'personal' : payAccount, note:payNote.trim(), createdAt:Date.now() };
    setData((prev) => ({...prev, [loanKey]:(prev[loanKey] || []).map((x) => x.id === paying.id ? {...x, payments:[...(x.payments || []), payment]} : x)}));
    notify('بازپرداخت ثبت شد.');
    setMode('list'); setPaying(null);
  };
  const removeLoan = (loan) => Alert.alert('حذف قرض', 'این قرض و تاریخچه بازپرداخت‌های آن حذف شود؟', [{text:'لغو',style:'cancel'},{text:'حذف',style:'destructive',onPress:()=>setData((prev)=>({...prev,[loanKey]:(prev[loanKey]||[]).filter((x)=>x.id!==loan.id)}))}]);
  const [from,to] = rangeFor(period,cf,ct);
  const customErr = period === 'custom' && (!parseJ(cf) || !parseJ(ct) || parseJ(cf)>parseJ(ct));
  const reportRows = loanData.filter((x) => (x.date >= from && x.date <= to) || (x.payments || []).some((p) => p.date >= from && p.date <= to));
  const reportStats = reportRows.reduce((s,x) => {
    const paid = (x.payments || []).filter((p) => p.date >= from && p.date <= to).reduce((a,p)=>a+p.amount,0);
    if (x.date >= from && x.date <= to) { if (x.kind === 'given') s.given += x.amount; else s.taken += x.amount; }
    if (x.kind === 'given') s.givenPaid += paid; else s.takenPaid += paid;
    return s;
  }, {given:0,taken:0,givenPaid:0,takenPaid:0});
  const exportPdf = async () => {
    setBusy(true);
    try {
      const rows = loanData.filter((x) => (x.date >= from && x.date <= to) || (x.payments || []).some((p) => p.date >= from && p.date <= to)).map((x) => {
        const paid = (x.payments || []).filter((p) => p.date >= from && p.date <= to).reduce((s,p)=>s+p.amount,0);
        return '<tr><td>'+esc(x.name)+'</td><td>'+(x.kind==='given'?'قرض داده‌شده':'قرض گرفته‌شده')+'</td><td>'+faDate(x.date)+'</td><td>'+fmt(x.amount)+' '+esc(cn(x.currency||'AFN'))+'</td><td>'+fmt(paid)+'</td><td>'+fmt(remaining(x))+'</td><td>'+esc(displayAccountLabel(x.account))+'</td><td>'+esc(x.note||'—')+'</td></tr>';
      }).join('');
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>body{font-family:Tahoma,Arial;padding:18px;color:#172033}header{background:#174b98;color:#fff;text-align:center;padding:18px;border-radius:12px}h2{margin:8px 0}table{width:100%;border-collapse:collapse;margin-top:18px}td,th{border:1px solid #cbd5e1;padding:8px;text-align:right;font-size:11px;line-height:1.7}th{background:#1d4ed8;color:#fff}tr:nth-child(even){background:#f1f6fc}.sum{font-weight:bold;margin:14px 0}</style></head><body><header>بسم الله الرحمن الرحیم<h2>'+(personal ? 'گزارش قرض و طلب شخصی' : 'گزارش قرض و طلب')+'</h2><div>از '+faDate(from)+' تا '+faDate(to)+'</div></header><p class="sum">قرض داده‌شده: '+fmt(reportStats.given)+' | بازپرداخت دریافتی: '+fmt(reportStats.givenPaid)+' | قرض گرفته‌شده: '+fmt(reportStats.taken)+' | بازپرداخت پرداختی: '+fmt(reportStats.takenPaid)+'</p><table><thead><tr><th>نام شخص</th><th>نوع</th><th>تاریخ</th><th>اصل مبلغ</th><th>بازپرداخت</th><th>مانده فعلی</th><th>حساب</th><th>توضیحات</th></tr></thead><tbody>'+ (rows || '<tr><td colspan="8">در این بازه موردی ثبت نشده است.</td></tr>') +'</tbody></table></body></html>';
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank'); if (!w) throw new Error('مرورگر پنجره چاپ را مسدود کرد.');
        w.onload = () => { w.focus(); w.print(); }; w.document.open(); w.document.write(html); w.document.close();
      } else {
        const f = await Print.printToFileAsync({html});
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri,{mimeType:'application/pdf',dialogTitle: personal ? 'گزارش قرض و طلب شخصی' : 'گزارش قرض و طلب'});
        else notify('پرونده گزارش چاپی ساخته شد، اما اشتراک‌گذاری در دسترس نیست.', 'error');
      }
    } catch(e) { notify('ساخت گزارش ناموفق بود: '+(e.message||'خطا'),'error'); }
    setBusy(false);
  };
  const header = (title, right) => (
    <View style={[S.pageHead,{paddingTop:insets.top+10}]}>
      <View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
        <BackButton onPress={mode === 'list' ? onBack : () => setMode('list')} />
        {right || <View/>}
      </View>
      <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
      <T style={S.pageTitle}>{title}</T>
    </View>
  );
  if (mode === 'form') return <View style={{flex:1}}>{header(editing && editing.id ? 'ویرایش قرض و طلب' : editing.kind === 'given' ? 'ثبت قرض دادن' : 'ثبت قرض گرفتن')}<View style={{marginHorizontal:16,marginTop:12,marginBottom:2,padding:12,borderRadius:16,backgroundColor:C.card,borderWidth:1,borderColor:(editing.kind === 'given' ? C.greenSoft : C.primarySoft),flexDirection:ROW,alignItems:'center',gap:11,shadowColor:'#14213D',shadowOpacity:0.07,shadowRadius:9,shadowOffset:{width:0,height:3},elevation:2}}><View style={{width:42,height:42,borderRadius:14,backgroundColor:editing.kind === 'given' ? C.greenSoft : C.primarySoft,alignItems:'center',justifyContent:'center'}}><Ionicons name={editing.kind === 'given' ? 'arrow-up-right' : 'arrow-down-left'} size={22} color={editing.kind === 'given' ? C.green : C.primary}/></View><View style={{flex:1}}><T style={{color:C.text,fontSize:14,fontWeight:'900',textAlign:'right'}}>{editing.id ? 'ویرایش قرض و طلب' : editing.kind === 'given' ? 'ثبت قرض دادن' : 'ثبت قرض گرفتن'}</T><T style={{color:C.muted,fontSize:11,marginTop:3,textAlign:'right'}}>فرم ثبت اطلاعات قرض و طلب</T></View><View style={{backgroundColor:editing.kind === 'given' ? C.greenSoft : C.primarySoft,paddingHorizontal:9,paddingVertical:5,borderRadius:20}}><T style={{color:editing.kind === 'given' ? C.green : C.primary,fontSize:10,fontWeight:'900'}}>{editing.id ? 'ویرایش' : 'ثبت جدید'}</T></View></View><ScrollView contentContainerStyle={{padding:16,paddingBottom:30}} keyboardShouldPersistTaps="handled"><Card style={{padding:14}}>
    <Field label="نام شخص"><Input value={name} onChangeText={setName} placeholder="نام شخص را بنویسید"/></Field>
    <Field label="مبلغ به پول اصلی برنامه"><Input value={toFa(amount)} onChangeText={(v)=>setAmount(toEn(v))} keyboardType="number-pad" placeholder="مثلاً ۵۰۰۰"/></Field>
    <Field label="تاریخ ثبت (روز/ماه/سال)"><Input value={toFa(date)} onChangeText={(v)=>setDate(toEn(v))} keyboardType="numbers-and-punctuation" placeholder="روز/ماه/سال"/></Field>
    {!personal ? <Field label={editing.kind === 'given' ? 'حسابی که پول از آن پرداخت شد' : 'حسابی که پول به آن دریافت شد'}><Chips options={ACC_OPTS} value={account} onChange={setAccount}/></Field> : null}
    <Field label="توضیحات (اختیاری)"><Input value={note} onChangeText={setNote} multiline placeholder="توضیحات معامله"/></Field>
  </Card><Btn label="ذخیره قرض" icon="checkmark-circle" onPress={saveLoan} style={{marginTop:14,paddingVertical:14}}/></ScrollView></View>;
  if (mode === 'payment') return <View style={{flex:1}}>{header('ثبت بازپرداخت')}<View style={{marginHorizontal:16,marginTop:12,marginBottom:2,padding:12,borderRadius:16,backgroundColor:C.card,borderWidth:1,borderColor:C.greenSoft,flexDirection:ROW,alignItems:'center',gap:11,shadowColor:'#14213D',shadowOpacity:0.07,shadowRadius:9,shadowOffset:{width:0,height:3},elevation:2}}><View style={{width:42,height:42,borderRadius:14,backgroundColor:C.greenSoft,alignItems:'center',justifyContent:'center'}}><Ionicons name="cash-outline" size={22} color={C.green}/></View><View style={{flex:1}}><T style={{color:C.text,fontSize:14,fontWeight:'900',textAlign:'right'}}>ثبت بازپرداخت قرض</T><T style={{color:C.muted,fontSize:11,marginTop:3,textAlign:'right'}}>فرم ثبت مبلغ بازپرداخت</T></View><View style={{backgroundColor:C.greenSoft,paddingHorizontal:9,paddingVertical:5,borderRadius:20}}><T style={{color:C.green,fontSize:10,fontWeight:'900'}}>ثبت جدید</T></View></View><ScrollView contentContainerStyle={{padding:16,paddingBottom:30}} keyboardShouldPersistTaps="handled"><Card style={{padding:14}}>
    <T style={{fontWeight:'900',fontSize:16}}>{paying && paying.name}</T><T style={{color:C.muted,marginTop:4,marginBottom:14}}>باقی‌مانده: {fmt(remaining(paying||{}))} {cn(currency)}</T>
    <Field label="مبلغ بازپرداخت"><Input value={toFa(payAmount)} onChangeText={(v)=>setPayAmount(toEn(v))} keyboardType="number-pad" placeholder="مبلغ"/></Field>
    <Field label="تاریخ بازپرداخت (روز/ماه/سال)"><Input value={toFa(payDate)} onChangeText={(v)=>setPayDate(toEn(v))} keyboardType="numbers-and-punctuation"/></Field>
    {!personal ? <Field label={paying && paying.kind === 'given' ? 'حساب دریافت پول' : 'حساب پرداخت پول'}><Chips options={ACC_OPTS} value={payAccount} onChange={setPayAccount}/></Field> : null}
    <Field label="توضیحات (اختیاری)"><Input value={payNote} onChangeText={setPayNote} multiline placeholder="توضیحات بازپرداخت"/></Field>
  </Card><Btn label="ثبت بازپرداخت" icon="checkmark-circle" onPress={savePayment} style={{marginTop:14,paddingVertical:14}}/></ScrollView></View>;
  if (mode === 'report') return <View style={{flex:1}}>{header(personal ? 'گزارش قرض و طلب شخصی' : 'گزارش قرض و طلب',<TouchableOpacity onPress={exportPdf} disabled={busy||customErr} style={{backgroundColor:C.card,borderRadius:11,padding:10,opacity:busy||customErr?0.5:1}}><T style={{color:C.primary,fontWeight:'900',fontSize:12}}>{busy?'در حال آماده‌سازی':'دریافت گزارش چاپی'}</T></TouchableOpacity>)}<ScrollView contentContainerStyle={{padding:16,paddingBottom:30}}><Card style={{padding:14}}><Field label="بازه زمانی"><Chips options={PERIODS} value={period} onChange={setPeriod}/></Field>{period==='custom'?<View style={{flexDirection:ROW,gap:10}}><View style={{flex:1}}><Field label="از تاریخ"><Input value={toFa(cf)} onChangeText={(v)=>setCf(toEn(v))} placeholder="روز/ماه/سال"/></Field></View><View style={{flex:1}}><Field label="تا تاریخ"><Input value={toFa(ct)} onChangeText={(v)=>setCt(toEn(v))} placeholder="روز/ماه/سال"/></Field></View></View>:null}{customErr?<T style={{color:C.red}}>بازه تاریخ درست نیست.</T>:null}</Card>
    <View style={{flexDirection:ROW,gap:9,marginTop:12}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>قرض داده‌شده</T><T style={{color:C.green,fontWeight:'900',fontSize:16}}>{fmt(reportStats.given)}</T><T style={{color:C.muted,fontSize:10}}>مانده: {fmt(totals.givenLeft)}</T></Card><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>قرض گرفته‌شده</T><T style={{color:C.red,fontWeight:'900',fontSize:16}}>{fmt(reportStats.taken)}</T><T style={{color:C.muted,fontSize:10}}>مانده: {fmt(totals.takenLeft)}</T></Card></View>
    <SectionTitle title="خلاصه بازپرداخت‌ها در بازه انتخاب‌شده"/><Card style={{padding:14}}><T>بازپرداخت‌های دریافت‌شده: {fmt(reportStats.givenPaid)} {cn(currency)}</T><T style={{marginTop:8}}>بازپرداخت‌های پرداخت‌شده: {fmt(reportStats.takenPaid)} {cn(currency)}</T></Card>
    <Btn label="گرفتن گزارش قرض و طلب" icon="document-text" onPress={exportPdf} disabled={busy||customErr} style={{marginTop:16}}/>
  </ScrollView></View>;
  return <View style={{flex:1}}>{header(personal ? ('قرض و طلب شخصی' + (personalName ? ' — ' + personalName : '')) : 'قرض و طلب',<TouchableOpacity onPress={()=>setMode('report')} style={{backgroundColor:C.card,borderRadius:11,padding:10,flexDirection:ROW,alignItems:'center',gap:5}}><Ionicons name="bar-chart-outline" color={C.primary} size={17}/><T style={{color:C.primary,fontWeight:'800',fontSize:11}}>گزارش</T></TouchableOpacity>)}
    <ScrollView contentContainerStyle={{padding:16,paddingBottom:30}} keyboardShouldPersistTaps="handled">
      <View style={{flexDirection:ROW,gap:10}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>طلب باقی‌مانده</T><T style={{color:C.green,fontWeight:'900',fontSize:17}}>{fmt(totals.givenLeft)}</T><T style={{color:C.muted,fontSize:10}}>{cn(currency)}</T></Card><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>بدهی باقی‌مانده</T><T style={{color:C.red,fontWeight:'900',fontSize:17}}>{fmt(totals.takenLeft)}</T><T style={{color:C.muted,fontSize:10}}>{cn(currency)}</T></Card></View>
      <View style={{flexDirection:ROW,gap:9,marginTop:12}}><Btn label="قرض دادن" icon="arrow-up-right" color={C.green} onPress={()=>startAdd('given')} style={{flex:1}}/><Btn label="قرض گرفتن" icon="arrow-down-left" color={C.primary} onPress={()=>startAdd('taken')} style={{flex:1}}/></View>
      <View style={[S.searchBox,{marginTop:14}]}><Ionicons name="search" size={18} color={C.muted}/><TextInput value={toFa(query)} onChangeText={(v)=>setQuery(toEn(v))} placeholder="جستجو بر اساس نام شخص" placeholderTextColor="#94A3B8" style={{flex:1,textAlign:'right',color:C.text,paddingVertical:8}}/></View>
      <View style={{marginTop:12}}><Chips options={[{v:'all',l:'همه'},{v:'given',l:'قرض‌های داده‌شده'},{v:'taken',l:'قرض‌های گرفته‌شده'}]} value={kindFilter} onChange={setKindFilter}/></View>
      <SectionTitle title="فهرست قرض‌ها و طلب‌ها"/>
      {!records.length?<Empty icon="hand-left-outline" text="هنوز قرض یا طلبی ثبت نشده است."/>:records.map((loan)=>{const paid=loan.amount-remaining(loan);return <Card key={loan.id} style={{padding:13,marginBottom:10}}>
        <View style={{flexDirection:ROW,justifyContent:'space-between',alignItems:'center'}}><View style={{flex:1}}><T style={{fontWeight:'900',fontSize:15}}>{loan.name}</T><T style={{color:C.muted,fontSize:11,marginTop:3}}>{loan.kind==='given'?'قرض داده‌شده':'قرض گرفته‌شده'} • {faDate(loan.date)}{!personal ? ' • ' + accountLabel(loan.account) : ''}</T></View><T style={{fontWeight:'900',fontSize:14,color:loan.kind==='given'?C.green:C.red}}>{fmt(loan.amount)} {cn(loan.currency||currency)}</T></View>
        <View style={{flexDirection:ROW,justifyContent:'space-between',marginTop:10}}><T style={{color:C.muted,fontSize:12}}>بازپرداخت: {fmt(paid)}</T><T style={{fontWeight:'900',fontSize:13}}>مانده: {fmt(remaining(loan))}</T></View>
        {loan.note?<T style={{color:C.muted,fontSize:12,marginTop:5}}>{loan.note}</T>:null}
        {(loan.payments||[]).length? <View style={{borderTopWidth:1,borderColor:C.border,marginTop:10,paddingTop:7}}><T style={{fontWeight:'800',fontSize:12,marginBottom:5}}>تاریخچه بازپرداخت‌ها</T>{loan.payments.map((p)=><T key={p.id} style={{fontSize:11.5,color:C.muted,marginTop:3}}>{faDate(p.date)} • {fmt(p.amount)} {cn(loan.currency||currency)}{!personal ? ' • ' + accountLabel(p.account) : ''}{p.note?' • '+p.note:''}</T>)}</View>:null}
        <View style={{flexDirection:ROW,flexWrap:'wrap',gap:8,marginTop:10}}>{remaining(loan)>0?<Btn small label="ثبت بازپرداخت" icon="cash-outline" color={C.green} onPress={()=>startPayment(loan)}/>:<T style={{color:C.green,fontWeight:'800',fontSize:12}}>تسویه شده</T>}<Btn small label="ویرایش" icon="create-outline" outline onPress={()=>startEdit(loan)}/><Btn small label="حذف" icon="trash-outline" color={C.red} onPress={()=>removeLoan(loan)}/></View>
      </Card>;})}
    </ScrollView>
  </View>;
}
export { Loans };
