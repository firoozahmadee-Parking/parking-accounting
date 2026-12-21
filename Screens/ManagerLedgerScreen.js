import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, uid, todayJ, displayJ, parseJ, toFa, toEn, parseNum, fmt, faDate, PERIODS, rangeFor, esc, j2g, MONTHS } from '../constants';
import { S } from '../styles';
import { T, Card, Btn, Chips, Field, Input, CurrencyPicker, Empty, SectionTitle, PdfNameDialog } from '../components';

function ManagerLedger({ data, setData, notify, confirm, onBack, profile, onOpenLoans, showBismillah = true }) {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState('list');
  const [activePersonalSection, setActivePersonalSection] = useState('ledger');
  const [filter, setFilter] = useState('all');
  const [kind, setKind] = useState('income');
  const [editing, setEditing] = useState(null);
  const [amount, setAmount] = useState('');
  const [entryCurrency, setEntryCurrency] = useState('AFN');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(displayJ(todayJ()));
  const [period, setPeriod] = useState('all');
  const [rangePicking, setRangePicking] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => todayJ().slice(0, 7));
  const [cf, setCf] = useState(displayJ(todayJ().slice(0,7) + '/01'));
  const [ct, setCt] = useState(displayJ(todayJ()));
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [pdfNameOpen, setPdfNameOpen] = useState(false);
  const [pdfName, setPdfName] = useState('');
  const [pendingPdf, setPendingPdf] = useState(null);
  const managerName = String((profile && profile.name) || 'مدیر').trim();
  const title = 'حساب شخصی ' + managerName;
  const currency = data.mainCurrency || 'AFN';
  const cn = (code) => (data.currencies.find((item) => item.code === code) || {}).name || code;
  const entries = useMemo(() => [...(data.managerEntries || [])].sort((a,b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0))), [data.managerEntries]);
  const totals = useMemo(() => entries.filter((x) => (x.currency || 'AFN') === currency).reduce((s,x) => { s[x.type] += Number(x.amount) || 0; return s; }, {income:0,expense:0}), [entries, currency]);
  const net = totals.income - totals.expense;
  const resetForm = () => { setAmount(''); setNote(''); setDate(displayJ(todayJ())); setEditing(null); setEntryCurrency('AFN'); };
  const startAdd = (type) => { resetForm(); setKind(type); setView('form'); };
  const startEdit = (item) => { setEditing(item); setKind(item.type); setEntryCurrency(item.currency || 'AFN'); setAmount(String(item.amount)); setNote(item.note || ''); setDate(displayJ(item.date)); setView('form'); };
  const save = () => {
    const a = parseNum(amount), d = parseJ(date);
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مقدار پول را به‌صورت عدد صحیح و معتبر وارد کنید.', 'error'); return; }
    if (!note.trim()) { notify(kind === 'income' ? 'توضیحات درآمد را وارد کنید.' : 'توضیحات مصرف را وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ را به قالب سال/ماه/روز وارد کنید.', 'error'); return; }
    const item = { id: editing ? editing.id : uid(), type: kind, amount: a, note: note.trim(), date: d, currency: entryCurrency, createdAt: editing ? (editing.createdAt || Date.now()) : Date.now() };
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
  const reportBreakdown = useMemo(() => {
    const groups = { income: new Map(), expense: new Map() };
    reportRows.forEach((item) => {
      const type = item.type === 'income' ? 'income' : 'expense';
      const label = String(item.note || '').normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ').trim() || 'بدون توضیحات';
      const key = label.toLocaleLowerCase();
      const current = groups[type].get(key) || { label, total: 0, count: 0 };
      current.total += Number(item.amount) || 0;
      current.count += 1;
      groups[type].set(key, current);
    });
    return {
      income: [...groups.income.values()].sort((a,b) => b.total-a.total).slice(0,5),
      expense: [...groups.expense.values()].sort((a,b) => b.total-a.total).slice(0,5)
    };
  }, [reportRows]);
  const reportLabel = period === 'all' ? 'همه ثبت‌ها' : (faDate(from) + ' تا ' + faDate(to));
  const installManagerPdfToolbar = (printWindow, defaultTitle) => {
    const install = () => {
      if (!printWindow || !printWindow.document.body || printWindow.document.getElementById('pdf-save-toolbar')) return;
      const style = printWindow.document.createElement('style');
      style.textContent = '#pdf-save-toolbar{position:fixed;top:10px;left:10px;right:10px;z-index:2147483647;display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px;border-radius:12px;background:rgba(15,35,65,.96);font-family:Tahoma,Arial,sans-serif}#pdf-save-toolbar button{border:0;border-radius:8px;padding:11px 22px;color:#fff;background:#1769d2;font-size:15px;font-weight:700}#pdf-save-toolbar span{color:#fff;font-size:12px;text-align:center}@media screen{html,body{width:100%;max-width:100%;margin:0;overflow-x:hidden}body{box-shadow:0 2px 18px rgba(15,23,42,.16);padding:10px!important}.head{margin-top:38px}}@media print{html,body{max-width:none;box-shadow:none}#pdf-save-toolbar{display:none!important}}';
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
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><style>@page{size:A4 portrait;margin:10mm 10mm 14mm;@bottom-center{content:"صفحه " counter(page) " از " counter(pages);font-family:"B Nazanin","BNazanin",Tahoma,serif;font-size:9pt;color:#334155;direction:rtl}}*{box-sizing:border-box}html{background:#e8edf4}body{margin:0 auto;padding:0;width:100%;max-width:none;min-height:100vh;background:#fff;font-family:"B Nazanin","BNazanin",Tahoma,serif;color:#172033;direction:rtl;font-size:14px}body{padding:0}.head{text-align:center;padding:7px 8px 9px;margin-bottom:7px;border-bottom:2px solid #244b78}.bism{font-size:15px;font-weight:bold;margin-bottom:3px;color:#244b78}h1{text-align:center;color:#173b63;font-size:20px;line-height:1.35;margin:0 0 3px}p{text-align:center;color:#475569;font-size:12px;margin:4px 0 8px}.sum{display:flex;gap:5px;margin:8px 0}.sum div{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:4px;padding:6px;text-align:center;font-size:11px;background:#f8fafc}.sum b{display:block;font-size:13px;margin-top:3px;white-space:nowrap}table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}th,td{border:1px solid #aebdcd;padding:3px 4px;text-align:right;vertical-align:middle;font-size:11px;line-height:1.4;overflow-wrap:anywhere}th{background:#e6edf5;color:#173b63;font-weight:900}td.date-cell{direction:rtl!important;text-align:right!important;unicode-bidi:isolate!important;white-space:nowrap}td:nth-child(1){width:8%;white-space:nowrap}td:nth-child(2){width:17%;white-space:nowrap}td:nth-child(3){width:15%}td:nth-child(4){width:60%;white-space:pre-wrap;overflow-wrap:anywhere}.empty{text-align:center;color:#64748b;padding:8px}.total td{background:#e6edf5!important;font-weight:bold}.breakdown{margin:10px 0}.breakdown h2{font-size:15px;color:#173b63;margin:8px 0 4px}.breakdown table{margin:4px 0 9px}.breakdown th,.breakdown td{font-size:10px;padding:3px}@media print{body{width:auto!important;max-width:none!important;min-height:0!important;margin:0!important;padding:0!important}th,td{font-size:12px!important;line-height:1.5!important;padding:4px 5px!important}.breakdown th,.breakdown td{font-size:11px!important}#pdf-save-toolbar{display:none!important}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><div class="head">'+(showBismillah ? '<div class="bism">بسم الله الرحمن الرحیم</div>' : '')+'<h1>'+esc(title)+'</h1><p>گزارش درآمد و مصارف شخصی — '+esc(reportLabel)+' | تاریخ گزارش: '+faDate(todayJ())+'</p></div><div class="sum"><div>مجموع درآمد<br><b>'+fmt(reportTotals.income)+' '+esc(cn(currency))+'</b></div><div>مجموع مصارف<br><b>'+fmt(reportTotals.expense)+' '+esc(cn(currency))+'</b></div><div>تفاوت / موجودی خالص<br><b>'+fmt(reportNet)+' '+esc(cn(currency))+'</b></div></div><div class="breakdown"><h2>بیشترین درآمد بر اساس توضیحات</h2><table><thead><tr><th>توضیحات</th><th>مجموع</th><th>تعداد</th></tr></thead><tbody>'+ (reportBreakdown.income.map(x=>'<tr><td>'+esc(x.label)+'</td><td>'+fmt(x.total)+' '+esc(cn(currency))+'</td><td>'+toFa(x.count)+'</td></tr>').join('') || '<tr><td colspan="3">درآمدی ثبت نشده است.</td></tr>') + '</tbody></table><h2>بیشترین مصرف بر اساس توضیحات</h2><table><thead><tr><th>توضیحات</th><th>مجموع</th><th>تعداد</th></tr></thead><tbody>'+ (reportBreakdown.expense.map(x=>'<tr><td>'+esc(x.label)+'</td><td>'+fmt(x.total)+' '+esc(cn(currency))+'</td><td>'+toFa(x.count)+'</td></tr>').join('') || '<tr><td colspan="3">مصرفی ثبت نشده است.</td></tr>') + '</tbody></table></div><table><thead><tr><th>شماره</th><th>تاریخ</th><th>نوع</th><th>مقدار پول</th><th>توضیحات</th></tr></thead><tbody>'+(rows || '<tr><td colspan="5">در این گزارش هیچ موردی ثبت نشده است.</td></tr>')+'</tbody></table></body></html>';
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank', 'width=420,height=850,resizable=yes,scrollbars=yes');
        if (!w) throw new Error('اجازه بازشدن پنجره گزارش را در مرورگر فعال کنید.');
        w.document.open(); w.document.write(html); w.document.close();
        installManagerPdfToolbar(w, title);
      } else {
        setPendingPdf({ html, title });
        setPdfName(title);
      setPdfNameOpen(true);
      }
    } catch (e) { notify('خطا در ساخت گزارش: ' + (e && e.message ? e.message : 'نامشخص'), 'error'); }
    setBusy(false);
  };


  const savePendingPdf = async () => {
    const cleanName = String(pdfName || '').trim().replace(/[\\/:*?"<>|]/g, '-');
    if (!cleanName || !pendingPdf) { notify('نام فایل را وارد کنید.', 'error'); return; }
    setPdfNameOpen(false);
    setBusy(true);
    try {
      let namedHtml = pendingPdf.html;
      const titleStart = namedHtml.indexOf('<title>');
      const titleEnd = namedHtml.indexOf('</title>');
      if (titleStart >= 0 && titleEnd > titleStart) {
        namedHtml = namedHtml.slice(0, titleStart) + '<title>' + cleanName.replace(/\.pdf$/i, '') + '</title>' + namedHtml.slice(titleEnd + 8);
      }
      await Print.printAsync({ html: namedHtml });
    } catch (e) {
      notify('ذخیره گزارش ناموفق بود: ' + (e.message || 'خطا'), 'error');
    }
    setPendingPdf(null);
    setBusy(false);
  };

  return (
    <View style={{flex:1, backgroundColor:C.bg}}>
      <View style={[S.pageHead,{paddingTop:insets.top+7,paddingBottom:13,gap:0}]}>
        {showBismillah ? <T style={{color:'#FFFFFF',fontSize:15,fontWeight:'900',textAlign:'center',alignSelf:'center',marginBottom:9,textShadowColor:'rgba(0,0,0,0.8)',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بسم الله الرحمن الرحیم</T> : null}
        <View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',minHeight:76}}>
          <View style={{flex:1,alignItems:'flex-end',justifyContent:'center',paddingRight:8,paddingLeft:12}}>
            <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82} style={{color:'#FFFFFF',fontSize:17,lineHeight:23,fontWeight:'900',textShadowColor:'rgba(0,0,0,0.85)',textShadowOffset:{width:1,height:2},textShadowRadius:4}}>{view === 'report' ? 'گزارش‌گیری' : title}</T>
            <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={{color:'#FFFFFF',fontSize:10,marginTop:3,textAlign:'right',writingDirection:'rtl',alignSelf:'stretch',textShadowColor:'rgba(0,0,0,0.9)',textShadowOffset:{width:1,height:1},textShadowRadius:4}}>{view === 'report' ? ('گزارش درآمد و مصارف شخصی | ' + reportLabel) : 'ثبت و گزارش مستقل درآمدها و مصارف شخصی'}</T>
          </View>
          <View style={{alignItems:'stretch',justifyContent:'center',gap:4,width:126,paddingLeft:4}}>
            {view==='list'?<TouchableOpacity onPress={()=>{setFilter('all');setPeriod('all');setQuery('');setView('report');}} activeOpacity={0.75} style={{width:126,height:34,flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:6,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)'}}><Ionicons name="bar-chart-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/><T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900',textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>گزارش‌گیری</T></TouchableOpacity>:null}
            {view==='report'?<TouchableOpacity onPress={exportPdf} disabled={busy||customErr} activeOpacity={0.75} style={{flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,minWidth:126,paddingVertical:7,paddingHorizontal:9,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)',opacity:busy||customErr?0.55:1}}><Ionicons name="document-text-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/><T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900'}}>{busy?'در حال آماده‌سازی...':'دریافت گزارش PDF'}</T></TouchableOpacity>:null}
            <TouchableOpacity onPress={view==='list'?onBack:()=>{resetForm();setView('list');}} activeOpacity={0.75} style={{width:126,height:34,flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:6,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)'}}>
              <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/><T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900',textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بازگشت</T>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{padding:12,paddingBottom:30}} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}>
        {view !== 'form' ? <View style={{flexDirection:ROW,gap:8,marginBottom:12}}>
          <TouchableOpacity onPress={()=>{setActivePersonalSection('ledger');if(view==='report')setView('list');}} activeOpacity={0.82} style={{flex:1,minHeight:44,borderRadius:12,backgroundColor:activePersonalSection==='ledger'?C.primary:C.card,borderWidth:1,borderColor:activePersonalSection==='ledger'?C.primary:C.border,alignItems:'center',justifyContent:'center',paddingHorizontal:6}}><T numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'900',color:activePersonalSection==='ledger'?'#FFFFFF':C.text}}>مصرف و درآمد</T></TouchableOpacity>
          <TouchableOpacity onPress={()=>{setActivePersonalSection('loans');onOpenLoans();}} activeOpacity={0.82} style={{flex:1,minHeight:44,borderRadius:12,backgroundColor:activePersonalSection==='loans'?C.primary:C.card,borderWidth:1,borderColor:activePersonalSection==='loans'?C.primary:C.border,alignItems:'center',justifyContent:'center',paddingHorizontal:6}}><T numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'900',color:activePersonalSection==='loans'?'#FFFFFF':C.text}}>قرض‌ها و بدهی‌ها</T></TouchableOpacity>
        </View> : null}
        {view === 'form' ? (
          <Card style={{padding:15}}>
            <T style={{fontSize:17,fontWeight:'900',marginBottom:14,color:kind==='income'?C.green:C.red}}>{kind==='income'?'ثبت درآمد شخصی':'ثبت مصرف شخصی'}</T>
            <Field label="مقدار پول"><View style={{flexDirection:ROW,alignItems:'center',gap:9}}><View style={{flex:1}}><Input value={toFa(amount)} onChangeText={v=>setAmount(toEn(v).replace(/[^0-9]/g,''))} onFocus={()=>{if(amount==='0'||amount==='.')setAmount('');}} keyboardType="number-pad" placeholder=""/></View><CurrencyPicker currencies={data.currencies} value={entryCurrency} onChange={setEntryCurrency}/></View></Field>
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
              <Field label="بازه زمانی"><Chips options={PERIODS} value={period} onChange={(v)=>{setPeriod(v);setRangePicking(v==='custom'?'from':null);if(v==='custom')setCalendarMonth((parseJ(cf)||todayJ()).slice(0,7));}}/></Field>
              {period==='custom'?(()=>{const [jy,jm]=calendarMonth.split('/').map(Number);const [gy,gm,gd]=j2g(jy,jm,1);const offset=(new Date(gy,gm-1,gd).getDay()+1)%7;const monthStart=j2g(jy,jm,1);const nextMonth=j2g(jm===12?jy+1:jy,jm===12?1:jm+1,1);const daysInMonth=Math.round((Date.UTC(nextMonth[0],nextMonth[1]-1,nextMonth[2])-Date.UTC(monthStart[0],monthStart[1]-1,monthStart[2]))/86400000);const cells=[...Array(offset).fill(null),...Array.from({length:daysInMonth},(_,i)=>i+1)];const startDate=parseJ(cf),endDate=parseJ(ct);const changeMonth=(delta)=>{let y=jy,m=jm+delta;if(m<1){m=12;y--;}else if(m>12){m=1;y++;}setCalendarMonth(y+'/'+String(m).padStart(2,'0'));};const chooseDay=(day)=>{const value=jy+'/'+String(jm).padStart(2,'0')+'/'+String(day).padStart(2,'0');if(rangePicking==='from'){setCf(displayJ(value));setRangePicking('to');return;}if(rangePicking==='to'){if(value<startDate){notify('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.','error');return;}setCt(displayJ(value));setRangePicking(null);}};return <View style={{marginTop:8}}><View style={{flexDirection:ROW,gap:8}}><TouchableOpacity onPress={()=>{setRangePicking('from');setCalendarMonth((parseJ(cf)||todayJ()).slice(0,7));}} activeOpacity={0.75} style={{flex:1,backgroundColor:rangePicking==='from'?C.primary:C.bg,borderRadius:10,borderWidth:1,borderColor:rangePicking==='from'?C.primary:C.border,padding:10}}><T style={{fontSize:10,color:rangePicking==='from'?'#FFFFFF':C.muted,textAlign:'right'}}>تاریخ شروع</T><T style={{fontWeight:'900',fontSize:13,color:rangePicking==='from'?'#FFFFFF':C.text,textAlign:'right',marginTop:3}}>{cf}</T></TouchableOpacity><TouchableOpacity onPress={()=>{setRangePicking('to');setCalendarMonth((parseJ(ct)||todayJ()).slice(0,7));}} activeOpacity={0.75} style={{flex:1,backgroundColor:rangePicking==='to'?C.primary:C.bg,borderRadius:10,borderWidth:1,borderColor:rangePicking==='to'?C.primary:C.border,padding:10}}><T style={{fontSize:10,color:rangePicking==='to'?'#FFFFFF':C.muted,textAlign:'right'}}>تاریخ پایان</T><T style={{fontWeight:'900',fontSize:13,color:rangePicking==='to'?'#FFFFFF':C.text,textAlign:'right',marginTop:3}}>{ct}</T></TouchableOpacity></View>{rangePicking?<View style={{marginTop:12}}><View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',marginBottom:9}}><TouchableOpacity onPress={()=>changeMonth(-1)} activeOpacity={0.7} style={{width:34,height:32,borderRadius:9,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}><Ionicons name="chevron-forward" size={20} color={C.primary}/></TouchableOpacity><T style={{fontWeight:'900',fontSize:14,textAlign:'center'}}>{MONTHS[jm-1]} {toFa(jy)}</T><TouchableOpacity onPress={()=>changeMonth(1)} activeOpacity={0.7} style={{width:34,height:32,borderRadius:9,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}><Ionicons name="chevron-back" size={20} color={C.primary}/></TouchableOpacity></View><View style={{flexDirection:ROW,justifyContent:'space-between',marginBottom:6}}>{['ش','ی','د','س','چ','پ','ج'].map((d,i)=><View key={i} style={{width:'13.5%',alignItems:'center'}}><T style={{fontSize:10,color:C.muted,fontWeight:'800'}}>{d}</T></View>)}</View><View style={{flexDirection:ROW,flexWrap:'wrap',justifyContent:'flex-start',gap:5}}>{cells.map((day,i)=>{if(!day)return <View key={'blank'+i} style={{width:'13%',height:38}}/>;const value=jy+'/'+String(jm).padStart(2,'0')+'/'+String(day).padStart(2,'0');const selected=startDate&&endDate&&value>=startDate&&value<=endDate;const edge=value===startDate||value===endDate;return <TouchableOpacity key={day} onPress={()=>chooseDay(day)} activeOpacity={0.75} style={{width:'13%',height:38,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:edge?C.primary:selected?'rgba(37,99,235,0.13)':C.bg,borderWidth:edge?1:0,borderColor:C.primary}}><T style={{fontSize:12,fontWeight:edge?'900':'700',color:edge?'#FFFFFF':C.text}}>{toFa(day)}</T></TouchableOpacity>;})}</View><T style={{fontSize:10,color:C.muted,marginTop:8,textAlign:'center'}}>{rangePicking==='from'?'روز شروع را انتخاب کنید.':'روز پایان را انتخاب کنید.'}</T></View>:null}</View>;})():null}
              {customErr ? <T style={{color:C.red,fontSize:12,marginBottom:8}}>تاریخ شروع و پایان را درست وارد کنید.</T> : null}
              <Field label="جستجو در توضیحات"><View style={S.searchBox}><Ionicons name="search" size={18} color={C.muted}/><TextInput value={toFa(query)} onChangeText={v=>setQuery(toEn(v))} placeholder="جستجو..." placeholderTextColor="#94A3B8" style={{flex:1,textAlign:'right',color:C.text,paddingVertical:8}}/>{query?<TouchableOpacity onPress={()=>setQuery('')}><Ionicons name="close-circle" size={18} color={C.muted}/></TouchableOpacity>:null}</View></Field>
              <Field label="نوع ثبت"><Chips options={[{v:'all',l:'همه'},{v:'income',l:'درآمدها'},{v:'expense',l:'مصارف'}]} value={filter} onChange={setFilter}/></Field>
            </Card>
            <View style={{flexDirection:ROW,gap:8,marginTop:12}}>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>مجموع درآمد</T><T style={{fontSize:16,fontWeight:'900',color:C.green,marginTop:5}}>{fmt(reportTotals.income)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>مجموع مصارف</T><T style={{fontSize:16,fontWeight:'900',color:C.red,marginTop:5}}>{fmt(reportTotals.expense)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
              <Card style={{flex:1,padding:11}}><T style={{fontSize:11,color:C.muted}}>تفاوت</T><T style={{fontSize:16,fontWeight:'900',color:reportNet<0?C.red:C.primary,marginTop:5}}>{fmt(reportNet)}</T><T style={{fontSize:10,color:C.muted}}>{cn(currency)}</T></Card>
            </View>
            <SectionTitle title="بیشترین درآمد و مصارف بر اساس توضیحات"/>
            <View style={{flexDirection:ROW,gap:8,marginTop:8}}>
              <Card style={{flex:1,padding:11}}>
                <T style={{fontSize:12,fontWeight:'900',color:C.green,marginBottom:7}}>بیشترین درآمد بابت</T>
                {reportBreakdown.income.length ? reportBreakdown.income.map((item,i)=><View key={'income-'+i} style={{paddingVertical:6,borderBottomWidth:i===reportBreakdown.income.length-1?0:1,borderBottomColor:C.border}}>
                  <T style={{fontSize:11,color:C.text}}>{toFa(i+1)+'. '+item.label}</T>
                  <T style={{fontSize:12,fontWeight:'900',color:C.green,marginTop:3}}>{fmt(item.total)} {cn(currency)}</T>
                  <T style={{fontSize:10,color:C.muted}}>{toFa(item.count)} ثبت</T>
                </View>) : <T style={{fontSize:11,color:C.muted}}>در این بازه درآمدی ثبت نشده است.</T>}
              </Card>
              <Card style={{flex:1,padding:11}}>
                <T style={{fontSize:12,fontWeight:'900',color:C.red,marginBottom:7}}>بیشترین مصرف بابت</T>
                {reportBreakdown.expense.length ? reportBreakdown.expense.map((item,i)=><View key={'expense-'+i} style={{paddingVertical:6,borderBottomWidth:i===reportBreakdown.expense.length-1?0:1,borderBottomColor:C.border}}>
                  <T style={{fontSize:11,color:C.text}}>{toFa(i+1)+'. '+item.label}</T>
                  <T style={{fontSize:12,fontWeight:'900',color:C.red,marginTop:3}}>{fmt(item.total)} {cn(currency)}</T>
                  <T style={{fontSize:10,color:C.muted}}>{toFa(item.count)} ثبت</T>
                </View>) : <T style={{fontSize:11,color:C.muted}}>در این بازه مصرفی ثبت نشده است.</T>}
              </Card>
            </View>
            <SectionTitle title={'فهرست گزارش ('+toFa(reportRows.length)+' مورد)'}/>
            {reportRows.length ? reportRows.map(x=><Card key={x.id} style={{padding:12,marginBottom:8}}><View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',gap:8}}><T style={{fontSize:11,color:C.muted}}>{faDate(x.date)}</T><T style={{fontSize:12,fontWeight:'900',color:x.type==='income'?C.green:C.red}}>{x.type==='income'?'درآمد شخصی':'مصرف شخصی'}</T><T style={{fontSize:13,fontWeight:'900',color:x.type==='income'?C.green:C.red}}>{fmt(x.amount)} {cn(x.currency||currency)}</T></View><T style={{fontSize:12,color:C.text,marginTop:7,textAlign:'right'}}>{x.note}</T></Card>) : <Empty icon="document-text-outline" text="در این بازه چیزی ثبت نشده است."/>}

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
            <View style={{flexDirection:ROW,justifyContent:'flex-start',alignItems:'center',marginTop:18,marginBottom:8}}>
              <T style={{fontSize:16,fontWeight:'900'}}>ثبت‌های شخصی</T>
            </View>
            <View style={{marginBottom:10}}><Chips options={[{v:'all',l:'همه'},{v:'income',l:'درآمدها'},{v:'expense',l:'مصارف'}]} value={filter} onChange={setFilter}/></View>
            {entries.filter(x=>filter==='all'||x.type===filter).length ? entries.filter(x=>filter==='all'||x.type===filter).map(x=><LedgerRow key={x.id} item={x} cn={cn} onEdit={startEdit} onDelete={remove}/>) : <Empty icon="wallet-outline" text="هنوز درآمد یا مصرف شخصی ثبت نشده است."/>}
          </>
        )}
      </ScrollView>
      <PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} />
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
