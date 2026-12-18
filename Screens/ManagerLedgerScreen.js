import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, uid, todayJ, displayJ, parseJ, toFa, toEn, parseNum, fmt, faDate, PERIODS, rangeFor, esc } from '../constants';
import { S } from '../styles';
import { BackButton, T, Card, Btn, Chips, Field, Input, Empty, SectionTitle } from '../components';

function ManagerLedger({ data, setData, notify, confirm, onBack, profile, onOpenLoans }) {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState('list');
  const [filter, setFilter] = useState('all');
  const [kind, setKind] = useState('income');
  const [editing, setEditing] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(displayJ(todayJ()));
  const [period, setPeriod] = useState('all');
  const [cf, setCf] = useState(displayJ(todayJ().slice(0,7) + '/01'));
  const [ct, setCt] = useState(displayJ(todayJ()));
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const managerName = String((profile && profile.name) || 'مدیر').trim();
  const title = 'حساب شخصی ' + managerName;
  const currency = data.mainCurrency || 'AFN';
  const cn = (code) => (data.currencies.find((item) => item.code === code) || {}).name || code;
  const entries = useMemo(() => [...(data.managerEntries || [])].sort((a,b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0))), [data.managerEntries]);
  const totals = useMemo(() => entries.filter((x) => (x.currency || 'AFN') === currency).reduce((s,x) => { s[x.type] += Number(x.amount) || 0; return s; }, {income:0,expense:0}), [entries, currency]);
  const net = totals.income - totals.expense;
  const resetForm = () => { setAmount(''); setNote(''); setDate(displayJ(todayJ())); setEditing(null); };
  const startAdd = (type) => { resetForm(); setKind(type); setView('form'); };
  const startEdit = (item) => { setEditing(item); setKind(item.type); setAmount(String(item.amount)); setNote(item.note || ''); setDate(displayJ(item.date)); setView('form'); };
  const save = () => {
    const a = parseNum(amount), d = parseJ(date);
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مقدار پول را به‌صورت عدد صحیح و معتبر وارد کنید.', 'error'); return; }
    if (!note.trim()) { notify(kind === 'income' ? 'توضیحات درآمد را وارد کنید.' : 'توضیحات مصرف را وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ را به قالب سال/ماه/روز وارد کنید.', 'error'); return; }
    const item = { id: editing ? editing.id : uid(), type: kind, amount: a, note: note.trim(), date: d, currency: editing ? (editing.currency || 'AFN') : currency, createdAt: editing ? (editing.createdAt || Date.now()) : Date.now() };
    setData(prev => ({...prev, managerEntries: editing ? (prev.managerEntries || []).map(x => x.id === editing.id ? item : x) : [item, ...(prev.managerEntries || [])]}));
    notify(editing ? 'ثبت شخصی ویرایش شد.' : (kind === 'income' ? 'درآمد شخصی ثبت شد.' : 'مصرف شخصی ثبت شد.'));
    resetForm(); setView('list');
  };
  const remove = (item) => confirm({ title:'حذف ثبت شخصی', message:`ثبت «${item.note || (item.type === 'income' ? 'درآمد' : 'مصرف')}» به تاریخ ${faDate(item.date)} حذف شود؟ این کار قابل بازگشت نیست.`, confirmText:'حذف', danger:true, onConfirm:()=>{ setData(prev=>({...prev,managerEntries:(prev.managerEntries||[]).filter(x=>x.id!==item.id)})); notify('ثبت شخصی حذف شد.'); } });
  const [from,to] = rangeFor(period, cf, ct);
  const customErr = period === 'custom' && (!parseJ(cf) || !parseJ(ct) || parseJ(cf)>parseJ(ct));
  const reportRows = useMemo(() => {
    const q = toEn(query).trim().toLowerCase();
    return entries.filter(x => (x.currency || 'AFN') === currency && x.date >= from && x.date <= to && (filter === 'all' || x.type === filter) && (!q || toEn([x.note,x.date,faDate(x.date),x.amount].join(' ')).toLowerCase().includes(q)));
  }, [entries, from, to, filter, query, currency]);
  const reportTotals = useMemo(() => reportRows.reduce((s,x) => { s[x.type] += Number(x.amount)||0; return s; }, {income:0,expense:0}), [reportRows]);
  const reportNet = reportTotals.income - reportTotals.expense;
  const reportLabel = period === 'all' ? 'همه ثبت‌ها' : (faDate(from) + ' تا ' + faDate(to));
  const installManagerPdfToolbar = (printWindow, defaultTitle) => {
    const install = () => {
      if (!printWindow || !printWindow.document.body || printWindow.document.getElementById('pdf-save-toolbar')) return;
      const style = printWindow.document.createElement('style');
      style.textContent = '#pdf-save-toolbar{position:fixed;top:10px;left:10px;right:10px;z-index:2147483647;display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px;border-radius:12px;background:rgba(15,35,65,.96);font-family:Tahoma,Arial,sans-serif}#pdf-save-toolbar button{border:0;border-radius:8px;padding:11px 22px;color:#fff;background:#1769d2;font-size:15px;font-weight:700}#pdf-save-toolbar span{color:#fff;font-size:12px;text-align:center}@media print{#pdf-save-toolbar{display:none!important}}';
      printWindow.document.head.appendChild(style);
      const toolbar=printWindow.document.createElement('div'); toolbar.id='pdf-save-toolbar';
      const button=printWindow.document.createElement('button'); button.type='button'; button.textContent='چاپ / ذخیره PDF';
      button.addEventListener('click',()=>{
        if(printWindow.document.getElementById('pdf-name-dialog')) return;
        const overlay=printWindow.document.createElement('div'); overlay.id='pdf-name-dialog';
        overlay.style.cssText='position:fixed;inset:0;z-index:2147483648;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Tahoma,Arial,sans-serif;direction:rtl';
        const panel=printWindow.document.createElement('div'); panel.style.cssText='width:min(420px,100%);background:#fff;border-radius:12px;padding:18px;box-shadow:0 12px 36px rgba(0,0,0,.25);color:#172033';
        const label=printWindow.document.createElement('label'); label.textContent='نام فایل PDF'; label.style.cssText='display:block;font-size:15px;font-weight:700;margin-bottom:10px';
        const input=printWindow.document.createElement('input'); input.type='text'; input.value=printWindow.document.title||defaultTitle||'گزارش'; input.dir='auto'; input.style.cssText='width:100%;box-sizing:border-box;padding:11px;border:1px solid #aebdcd;border-radius:7px;font:14px Tahoma;margin-bottom:14px';
        const actions=printWindow.document.createElement('div'); actions.style.cssText='display:flex;gap:8px;justify-content:flex-start';
        const save=printWindow.document.createElement('button'); save.type='button'; save.textContent='ادامه و ذخیره'; save.style.cssText='background:#1769d2;color:#fff;border:0;border-radius:7px;padding:10px 16px;font-weight:700';
        const cancel=printWindow.document.createElement('button'); cancel.type='button'; cancel.textContent='انصراف'; cancel.style.cssText='background:#e8edf3;color:#172033;border:0;border-radius:7px;padding:10px 16px';
        save.addEventListener('click',()=>{const name=input.value.trim().replace(/[\\/:*?"<>|]/g,'-');if(!name){input.focus();return;}printWindow.document.title=name.toLowerCase().endsWith('.pdf')?name.slice(0,-4):name;overlay.remove();printWindow.focus();printWindow.print();});
        cancel.addEventListener('click',()=>overlay.remove());
        label.appendChild(input);actions.appendChild(save);actions.appendChild(cancel);panel.appendChild(label);panel.appendChild(actions);overlay.appendChild(panel);printWindow.document.body.appendChild(overlay);input.focus();input.select();
      });
      const note=printWindow.document.createElement('span');note.textContent='برای دریافت فایل، دکمه را بزنید و گزینه «ذخیره به‌صورت PDF» را انتخاب کنید.';
      toolbar.appendChild(button);toolbar.appendChild(note);printWindow.document.body.insertBefore(toolbar,printWindow.document.body.firstChild);
    };
    if(printWindow.document.readyState==='complete') install(); else {printWindow.addEventListener('load',install,{once:true});setTimeout(install,300);}
  };
  const exportPdf = async () => {
    if (customErr) return;
    setBusy(true);
    try {
      const rows = reportRows.map((x,i) => '<tr><td>'+toFa(i+1)+'</td><td class="date-cell">'+faDate(x.date)+'</td><td>'+(x.type==='income'?'درآمد':'مصرف')+'</td><td>'+fmt(x.amount)+' '+esc(cn(x.currency || currency))+'</td><td>'+esc(x.note)+'</td></tr>').join('');
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>body{font-family:Tahoma,Arial;padding:20px;color:#172033}h1{text-align:center;color:#174b98;font-size:20px}p{text-align:center;color:#64748b}.sum{display:flex;gap:12px;margin:18px 0}.sum div{flex:1;border:1px solid #dbe4f0;border-radius:8px;padding:10px;text-align:center}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #dbe4f0;padding:8px;text-align:right;font-size:12px}td.date-cell{direction:rtl!important;text-align:right!important;unicode-bidi:isolate!important;white-space:nowrap}th{background:#edf4ff}</style></head><body><h1>'+esc(title)+'</h1><p>گزارش درآمد و مصارف شخصی — '+esc(reportLabel)+'</p><div class="sum"><div>مجموع درآمد<br><b>'+fmt(reportTotals.income)+' '+esc(cn(currency))+'</b></div><div>مجموع مصارف<br><b>'+fmt(reportTotals.expense)+' '+esc(cn(currency))+'</b></div><div>تفاوت / موجودی خالص<br><b>'+fmt(reportNet)+' '+esc(cn(currency))+'</b></div></div><table><thead><tr><th>شماره</th><th>تاریخ</th><th>نوع</th><th>مقدار پول</th><th>توضیحات</th></tr></thead><tbody>'+(rows || '<tr><td colspan="5">در این گزارش هیچ موردی ثبت نشده است.</td></tr>')+'</tbody></table></body></html>';
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank');
        if (!w) throw new Error('اجازه بازشدن پنجره گزارش را در مرورگر فعال کنید.');
        w.document.open(); w.document.write(html); w.document.close();
        installManagerPdfToolbar(w, title);
      } else {
        const file = await Print.printToFileAsync({html});
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, {mimeType:'application/pdf', dialogTitle:'گزارش حساب شخصی مدیر', UTI:'com.adobe.pdf'});
        else notify('اشتراک‌گذاری پرونده گزارش چاپی در این دستگاه ممکن نیست.', 'error');
      }
    } catch (e) { notify('خطا در ساخت گزارش: ' + (e && e.message ? e.message : 'نامشخص'), 'error'); }
    setBusy(false);
  };

  return (
    <View style={{flex:1, backgroundColor:C.bg}}>
      <View style={[S.pageHead,{paddingTop:insets.top+5,paddingBottom:10,gap:2}]}>
        <View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',marginBottom:2}}>
          <BackButton onPress={view === 'list' ? onBack : () => { resetForm(); setView('list'); }} />
          <View style={{flexDirection:ROW,alignItems:'center',gap:9}}>
            {view === 'report' ? <TouchableOpacity onPress={exportPdf} disabled={busy||customErr} activeOpacity={0.75} style={{flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:6,paddingVertical:7,paddingHorizontal:10,borderRadius:9,backgroundColor:'rgba(255,255,255,0.13)',opacity:busy||customErr?0.55:1}}><Ionicons name="document-text-outline" size={17} color="#FFFFFF"/><T style={{color:'#FFFFFF',fontSize:11,fontWeight:'900'}}>{busy?'در حال آماده‌سازی':'گزارش PDF'}</T></TouchableOpacity> : null}
            <Ionicons name="person-circle-outline" size={27} color="#fff"/>
          </View>
        </View>
        <T style={[S.bismillah,{fontSize:11,marginBottom:1}]}>بسم الله الرحمن الرحیم</T>
        <T style={[S.pageTitle,{fontSize:17,lineHeight:22}]} numberOfLines={1}>{title}</T>
        <T style={{color:'#E2E8F0',fontSize:10.5,marginTop:1}}>ثبت و گزارش مستقل درآمدها و مصارف شخصی</T>
      </View>
      <ScrollView contentContainerStyle={{padding:15,paddingBottom:30}} keyboardShouldPersistTaps="handled">
        {view === 'form' ? (
          <Card style={{padding:15}}>
            <T style={{fontSize:17,fontWeight:'900',marginBottom:14,color:kind==='income'?C.green:C.red}}>{kind==='income'?'ثبت درآمد شخصی':'ثبت مصرف شخصی'}</T>
            <Field label="مقدار پول"><Input value={toFa(amount)} onChangeText={v=>setAmount(toEn(v).replace(/[^0-9]/g,''))} keyboardType="numeric" placeholder="مقدار پول را وارد کنید"/></Field>
            <Field label={kind==='income'?'توضیحات (درآمد از بابت)':'توضیحات (مصرف بابت)'}><Input value={note} onChangeText={setNote} placeholder={kind==='income'?'درآمد از بابت چه چیزی است؟':'مصرف بابت چه چیزی است؟'} multiline/></Field>
            <Field label="تاریخ"><Input value={toFa(date)} onChangeText={v=>setDate(toEn(v))} placeholder="سال/ماه/روز" keyboardType="numbers-and-punctuation" style={{textAlign:'center'}}/></Field>
            <View style={{flexDirection:ROW,gap:10,marginTop:4}}>
              <Btn label={editing?'ذخیره تغییرات':'ثبت'} icon="checkmark" onPress={save} style={{flex:1}}/>
              <Btn label="انصراف" outline color={C.muted} onPress={()=>{resetForm();setView('list');}} style={{flex:1}}/>
            </View>
          </Card>
        ) : view === 'report' ? (
          <>
            <Card style={{padding:14}}>
              <Field label="بازه گزارش"><Chips options={PERIODS} value={period} onChange={setPeriod}/></Field>
              {period==='custom' ? <View style={{flexDirection:ROW,gap:10}}><View style={{flex:1}}><Field label="از تاریخ"><Input value={toFa(cf)} onChangeText={v=>setCf(toEn(v))} placeholder="سال/ماه/روز" style={{textAlign:'center'}}/></Field></View><View style={{flex:1}}><Field label="تا تاریخ"><Input value={toFa(ct)} onChangeText={v=>setCt(toEn(v))} placeholder="سال/ماه/روز" style={{textAlign:'center'}}/></Field></View></View> : null}
              {customErr ? <T style={{color:C.red,fontSize:12,marginBottom:8}}>تاریخ شروع و پایان را درست وارد کنید.</T> : null}
              <Field label="جستجو در توضیحات"><View style={S.searchBox}><Ionicons name="search" size={18} color={C.muted}/><TextInput value={toFa(query)} onChangeText={v=>setQuery(toEn(v))} placeholder="جستجو..." placeholderTextColor="#94A3B8" style={{flex:1,textAlign:'right',color:C.text,paddingVertical:8}}/>{query?<TouchableOpacity onPress={()=>setQuery('')}><Ionicons name="close-circle" size={18} color={C.muted}/></TouchableOpacity>:null}</View></Field>
              <Field label="نوع ثبت"><Chips options={[{v:'all',l:'همه'},{v:'income',l:'درآمدها'},{v:'expense',l:'مصارف'}]} value={filter} onChange={setFilter}/></Field>
            </Card>
            <View style={{flexDirection:ROW,gap:8,marginTop:12}}>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>مجموع درآمد</T><T style={{fontSize:16,fontWeight:'900',color:C.green,marginTop:5}}>{fmt(reportTotals.income)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>مجموع مصارف</T><T style={{fontSize:16,fontWeight:'900',color:C.red,marginTop:5}}>{fmt(reportTotals.expense)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>تفاوت</T><T style={{fontSize:16,fontWeight:'900',color:reportNet<0?C.red:C.primary,marginTop:5}}>{fmt(reportNet)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
            </View>
            <SectionTitle title={'فهرست گزارش ('+toFa(reportRows.length)+' مورد)'}/>
            {reportRows.length ? reportRows.map(x=><LedgerRow key={x.id} item={x} cn={cn} onEdit={startEdit} onDelete={remove}/>) : <Empty icon="document-text-outline" text="در این بازه چیزی ثبت نشده است."/>}

          </>
        ) : (
          <>
            <View style={{flexDirection:ROW,gap:9}}>
              <Card style={{flex:1,padding:12}}><T style={{fontSize:11,color:C.muted}}>مجموع درآمدها</T><T style={{fontSize:17,fontWeight:'900',color:C.green,marginTop:5}}>{fmt(totals.income)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
              <Card style={{flex:1,padding:12}}><T style={{fontSize:11,color:C.muted}}>مجموع مصارف</T><T style={{fontSize:17,fontWeight:'900',color:C.red,marginTop:5}}>{fmt(totals.expense)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
            </View>
            <Card style={{padding:13,marginTop:10}}><T style={{fontSize:12,color:C.muted}}>تفاوت درآمد و مصارف (موجودی خالص شخصی)</T><T style={{fontSize:22,fontWeight:'900',color:net<0?C.red:C.primary,marginTop:5}}>{fmt(net)}</T></Card>
            <View style={{flexDirection:ROW,gap:10,marginTop:13}}>
              <Btn label="ثبت درآمد" icon="add-circle-outline" color={C.green} onPress={()=>startAdd('income')} style={{flex:1}}/>
              <Btn label="ثبت مصرف" icon="remove-circle-outline" color={C.red} onPress={()=>startAdd('expense')} style={{flex:1}}/>
            </View>
            <TouchableOpacity onPress={onOpenLoans} activeOpacity={0.82} style={{marginTop:11,padding:13,borderRadius:15,backgroundColor:C.primarySoft,borderWidth:1,borderColor:C.border,flexDirection:ROW,alignItems:'center',gap:11}}>
              <View style={{width:40,height:40,borderRadius:12,backgroundColor:C.card,alignItems:'center',justifyContent:'center'}}><Ionicons name="hand-left-outline" size={22} color={C.primary}/></View>
              <View style={{flex:1}}>
                <T style={{color:C.text,fontSize:13,fontWeight:'900'}}>قرض و طلب شخصی</T>
                <T style={{color:C.muted,fontSize:10.5,marginTop:3}}>ثبت قرض دادن، قرض گرفتن، بازپرداخت و گزارش مستقل</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={C.primary}/>
            </TouchableOpacity>
            <View style={{flexDirection:ROW,justifyContent:'space-between',alignItems:'center',marginTop:18,marginBottom:8}}>
              <T style={{fontSize:16,fontWeight:'900'}}>ثبت‌های شخصی</T>
              <TouchableOpacity onPress={()=>setView('report')} style={{flexDirection:ROW,alignItems:'center',gap:5}}><Ionicons name="bar-chart-outline" size={18} color={C.primary}/><T style={{color:C.primary,fontWeight:'800',fontSize:12}}>گزارش‌گیری</T></TouchableOpacity>
            </View>
            <View style={{marginBottom:10}}><Chips options={[{v:'all',l:'همه'},{v:'income',l:'درآمدها'},{v:'expense',l:'مصارف'}]} value={filter} onChange={setFilter}/></View>
            {entries.filter(x=>filter==='all'||x.type===filter).length ? entries.filter(x=>filter==='all'||x.type===filter).map(x=><LedgerRow key={x.id} item={x} cn={cn} onEdit={startEdit} onDelete={remove}/>) : <Empty icon="wallet-outline" text="هنوز درآمد یا مصرف شخصی ثبت نشده است."/>}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function LedgerRow({item,onEdit,onDelete,cn}) {
  const income = item.type === 'income';
  return <Card style={{padding:12,marginBottom:9}}>
    <View style={{flexDirection:ROW,alignItems:'center',gap:9}}>
      <View style={{width:38,height:38,borderRadius:12,backgroundColor:income?C.greenSoft:C.redSoft,alignItems:'center',justifyContent:'center'}}><Ionicons name={income?'arrow-down-circle-outline':'arrow-up-circle-outline'} size={23} color={income?C.green:C.red}/></View>
      <View style={{flex:1}}>
        <T style={{fontWeight:'800',fontSize:13}}>{income?'درآمد شخصی':'مصرف شخصی'}</T>
        <T style={{fontSize:11,color:C.muted,marginTop:2}}>{faDate(item.date)}</T>
        <T style={{fontSize:12,color:C.text,marginTop:4}}>{item.note}</T>
      </View>
      <T style={{fontWeight:'900',fontSize:14,color:income?C.green:C.red,textAlign:'left'}}>{fmt(item.amount)} <T style={{fontSize:10,color:C.muted}}>{cn(item.currency || 'AFN')}</T></T>
    </View>
    <View style={S.txActions}>
      <TouchableOpacity style={S.miniBtn} onPress={()=>onEdit(item)}><Ionicons name="create-outline" size={16} color={C.primary}/><T style={{color:C.primary,fontSize:12,fontWeight:'700'}}>ویرایش</T></TouchableOpacity>
      <TouchableOpacity style={S.miniBtn} onPress={()=>onDelete(item)}><Ionicons name="trash-outline" size={16} color={C.red}/><T style={{color:C.red,fontSize:12,fontWeight:'700'}}>حذف</T></TouchableOpacity>
    </View>
  </Card>;
}

export { ManagerLedger };
