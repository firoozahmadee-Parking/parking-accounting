import React, { useMemo, useState } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { View, TextInput, TouchableOpacity, ScrollView, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, ACC_OPTS, toEn, toFa, txInfo, faDate, todayJ, longDate, fmt, esc, useCur, addDaysJ, MONTHS, parseJ } from '../constants';
import { S } from '../styles';
import { T, Empty, TxItem, BackButton } from '../components';
import { useLanguage, translate } from '../i18n';

function Transactions({ data, sorted, onEdit, onDelete, initialFilter = 'all', onBack, notify, allTransactions = false, balances }) {
  const cn = useCur();
  const language = useLanguage();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [typeF, setTypeF] = useState(initialFilter);
  const [accF, setAccF] = useState('all');
  const [page, setPage] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rangeMode, setRangeMode] = useState('all');
  const [showDateCalendar, setShowDateCalendar] = useState(false);
  const pageSize = 15;
  const exportPdf = async () => {
    try {
      const exportRows = reportRowsFiltered;
      const rows = exportRows.map((tx) => {
        const type = tx.type === 'income' ? 'درآمد' : tx.type === 'expense' ? 'مصارف' : (tx.account === 'cash' ? 'پرداخت به صرافی' : 'دریافت از صرافی');
        const topic = tx.type === 'transfer' ? 'انتقال بین صندوق و صرافی' : (tx.category || (tx.type === 'income' ? 'درآمد' : 'مصرف'));
        return '<tr><td>' + faDate(tx.date) + '</td><td>' + esc(fmt(tx.amount) + ' ' + cn(tx.currency || 'AFN')) + '</td><td>' + esc(type) + '</td><td>' + esc(topic) + '</td><td class="details">' + esc(tx.note || '—') + '</td></tr>';
      }).join('');
      const title = reportPeriodTitle;
      const cur = cn(data.mainCurrency);
      const summaryItems = [
        ['مجموع درآمد', reportTotals.income, '#eaf7ef'],
        ['مجموع مصارف', reportTotals.expense, '#fff0ef'],
        ['دریافت از صرافی', reportTotals.received, '#f1edff'],
        ['پرداخت به صرافی', reportTotals.paid, '#fff6e8'],
        ['موجودی صرافی', reportTotals.exchangeBalance, '#eaf3ff'],
      ];
      const totals = '<tr>' + summaryItems.map((item) => '<td style="background:' + item[2] + ';font-weight:700;text-align:center">' + item[0] + '</td>').join('') + '</tr><tr>' + summaryItems.map((item) => '<td style="background:' + item[2] + ';font-size:14px;font-weight:900;text-align:center;white-space:nowrap">' + fmt(item[1]) + ' ' + cur + '</td>').join('') + '</tr>';
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>' + title + '</title><style>@page{size:A4 landscape;margin:12mm 9mm 18mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#172033;font-size:14px}header{background:#174b98;color:white;text-align:center;padding:18px;border-radius:10px}h2{margin:8px 0;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px;table-layout:auto}thead{display:table-header-group}tr{break-inside:avoid}th{background:#1d4ed8;color:white;font-size:14px}td,th{border:1px solid #ccd5e1;padding:9px 10px;text-align:right;vertical-align:top;line-height:1.85;font-size:14px}th:nth-child(1),td:nth-child(1){width:12%}th:nth-child(2),td:nth-child(2){width:14%}th:nth-child(3),td:nth-child(3){width:17%}th:nth-child(4),td:nth-child(4){width:19%}th:nth-child(5),td.details{width:38%;min-width:38%;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal}td:not(.details){overflow-wrap:anywhere}tr:nth-child(even){background:#f1f6fc}.summary{margin-top:18px;table-layout:fixed;width:100%;border-collapse:separate;border-spacing:3px}.summary th{background:#e8eef7;color:#24344d;text-align:center;font-size:14px;padding:10px 5px}.summary td{width:20%!important;padding:12px 5px!important;text-align:center!important;vertical-align:middle!important;border:1px solid #dce4ef!important;border-radius:5px;font-size:14px!important;line-height:1.7!important}.report-date{text-align:center;margin-top:16px;color:#526078;font-size:14px}.page-footer{position:fixed;bottom:-12mm;left:0;right:0;text-align:center;color:#526078;font-size:14px}.page-footer:after{content:"صفحه " counter(page) " از " counter(pages)}</style></head><body><header><div>بسم الله الرحمن الرحیم</div><h2>' + title + '</h2></header><p>تعداد معاملات: ' + toFa(exportRows.length) + '</p><table><thead><tr><th>تاریخ</th><th>مقدار پول</th><th>نوع انتقال</th><th>موضوع انتقال</th><th>توضیحات</th></tr></thead><tbody>' + rows + '</tbody></table><table class="summary"><thead><tr><th colspan="5">خلاصه مجموع معاملات</th></tr></thead><tbody>' + totals + '</tbody></table><div class="report-date">تاریخ گزارش‌گیری: ' + longDate(todayJ()) + '</div><div class="page-footer"></div></body></html>';
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('مرورگر پنجرهٔ چاپ را مسدود کرد.');
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
        printWindow.document.open(); printWindow.document.write(html); printWindow.document.close();
      } else {
        const file = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title });
        else if (notify) notify('فایل گزارش ساخته شد، اما امکان اشتراک‌گذاری فعال نیست.', 'error');
      }
    } catch (e) { if (notify) notify('ساخت گزارش PDF ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
  };


  const filtered = useMemo(() => {
    const s = toEn(q).trim().toLowerCase();
    return sorted.filter((t) => {
      if (typeF !== 'all' && t.type !== typeF) return false;
      if (accF !== 'all' && t.account !== accF && t.toAccount !== accF) return false;
      if (!s) return true;
      const info = txInfo(t, cn);
      const amounts = [t.amount, t.giveAmount, t.getAmount].filter((x) => x != null).map(String);
      const hay = [t.note, t.category, t.date, faDate(t.date), info.title, info.acc, (TYPE_META[t.type] ? TYPE_META[t.type].label : 'معامله'), ...amounts, t.currency, t.giveCurrency, t.getCurrency]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return toEn(hay).includes(s);
    });
  }, [sorted, q, typeF, accF, cn]);
  const reportRows = useMemo(() => sorted.filter((tx) => ['income', 'expense', 'transfer'].includes(tx.type) && (!fromDate || tx.date >= toEn(fromDate).replace(/-/g,'/')) && (!toDate || tx.date <= toEn(toDate).replace(/-/g,'/'))), [sorted, fromDate, toDate]);
  const reportRowsFiltered = useMemo(() => reportRows.filter((tx) => { if (!q.trim()) return true; const info=txInfo(tx,cn); return toEn([tx.note,tx.category,tx.date,faDate(tx.date),tx.amount,tx.currency,info.title].join(' ')).toLowerCase().includes(toEn(q).trim().toLowerCase()); }), [reportRows,q,cn]);
  const pageCount = Math.max(1, Math.ceil(reportRowsFiltered.length / pageSize));
  const pageRows = reportRowsFiltered.slice(page * pageSize, (page + 1) * pageSize);
  const visiblePageRows = pageRows;
  const reportDateBounds = reportRows.map((tx) => toEn(tx.date).replace(/-/g, '/')).filter(Boolean).sort();
  const periodFrom = fromDate || reportDateBounds[0] || todayJ();
  const periodTo = toDate || reportDateBounds[reportDateBounds.length - 1] || todayJ();
  const reportPeriodTitle = (rangeMode === 'week' ? 'گزارش هفتگی معاملات' : rangeMode === 'month' ? 'گزارش ماهانه معاملات' : rangeMode === 'custom' ? 'گزارش معاملات' : 'گزارش کامل معاملات') + ' از تاریخ ' + faDate(periodFrom) + ' تا تاریخ ' + faDate(periodTo);
  const reportTotals = useMemo(() => { const cur=data.mainCurrency; let income=0,expense=0,paid=0,received=0; reportRows.forEach((tx)=>{ if((tx.currency||'AFN')!==cur)return; const amount=Number(tx.amount)||0; if(tx.type==='income')income+=amount; if(tx.type==='expense')expense+=amount; if(tx.type==='transfer'&&tx.account==='cash')paid+=amount; if(tx.type==='transfer'&&tx.account==='exchange')received+=amount; }); return {income,expense,paid,received,exchangeBalance:balances?.exchange?.[cur]||0,currency:cn(cur)}; },[reportRows,data.mainCurrency,balances,cn]);


  const setQuickRange = (mode) => { setRangeMode(mode); setShowDateCalendar(mode === 'custom'); setPage(0); if (mode === 'all') { setFromDate(''); setToDate(''); } if (mode === 'week') { setFromDate(addDaysJ(todayJ(), -6)); setToDate(todayJ()); } if (mode === 'month') { const p=todayJ().split('/'); setFromDate(p[0]+'/'+p[1]+'/01'); setToDate(todayJ()); } if (mode === 'custom') { setFromDate(''); setToDate(''); } };
  const currentMonthParts = todayJ().split('/').map(Number);
  const calendarYear = currentMonthParts[0], calendarMonth = currentMonthParts[1];
  const calendarMonthTitle = MONTHS[calendarMonth - 1] + ' ' + toFa(calendarYear);
  const calendarDays = calendarMonth <= 6 ? 31 : calendarMonth <= 11 ? 30 : (parseJ(calendarYear + '/12/30') ? 30 : 29);
  const chooseCalendarDay = (day) => {
    const selected = calendarYear + '/' + String(calendarMonth).padStart(2, '0') + '/' + String(day).padStart(2, '0');
    if (!fromDate || (fromDate && toDate)) {
      setFromDate(selected); setToDate('');
    } else if (selected < fromDate) {
      setFromDate(selected); setToDate('');
    } else {
      setToDate(selected);
    }
    setPage(0);
  };

  if (allTransactions) {
    const widths = [112, 130, 125, 165, 220];
    const cell = (value, width, extra = {}) => <View style={{ width, minHeight: 48, paddingHorizontal: 9, paddingVertical: 8, justifyContent: 'center', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: C.border }}><T style={{ color: extra.color || C.text, fontSize: 11.5, lineHeight: 19, fontWeight: extra.fontWeight || '500' }}>{value || '—'}</T></View>;
    const headerCell = (label, width) => <View style={{ width, minHeight: 43, paddingHorizontal: 9, justifyContent: 'center', backgroundColor: C.primary, borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}><T style={{ color: '#fff', fontSize: 11.5, fontWeight: '900', textAlign: 'center' }}>{label}</T></View>;
    const typeLabel = (tx) => tx.type === 'income' ? 'درآمد' : tx.type === 'expense' ? 'مصارف' : (tx.account === 'cash' ? 'پرداخت به صرافی' : 'دریافت از صرافی');
    const topicLabel = (tx) => tx.type === 'transfer' ? 'انتقال بین صندوق و صرافی' : (tx.category || (tx.type === 'income' ? 'درآمد' : 'مصرف'));
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={[S.pageHead, { paddingTop: insets.top + 10 }]}>
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <BackButton onPress={onBack} label="بازگشت به مدیریت" />
            <T style={[S.bismillah, { textAlign: 'center', flex: 1, marginHorizontal: 8 }]}>بسم الله الرحمن الرحیم</T>
          </View>
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T style={[S.pageTitle, { fontSize: 19 }]}>لیست کامل معاملات</T>
              <T style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>درآمد، مصارف و انتقالات صرافی</T>
            </View>
            <TouchableOpacity onPress={exportPdf} activeOpacity={0.82} style={{ minHeight: 44, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13, backgroundColor: C.primary, borderRadius: 12, shadowColor: C.primary, shadowOpacity: 0.18, shadowRadius: 6, elevation: 2 }}>
              <Ionicons name="document-text-outline" size={19} color="#fff" />
              <T style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>گزارش PDF</T>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: ROW, gap: 7, marginTop: 10, flexWrap: 'wrap' }}>{[['all','تمام دوره'],['week','هفتگی'],['month','ماه جاری'],['custom','بازه دلخواه']].map(([v,label]) => <TouchableOpacity key={v} onPress={() => setQuickRange(v)} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 18, backgroundColor: rangeMode===v ? C.primary : C.card, borderWidth: 1, borderColor: rangeMode===v ? C.primary : C.border }}><T style={{ color: rangeMode===v ? '#fff' : C.text, fontSize: 11, fontWeight: '800' }}>{label}</T></TouchableOpacity>)}</View>
          {rangeMode === 'custom' && showDateCalendar ? <View style={{ marginTop: 9, padding: 11, backgroundColor: C.card, borderRadius: 13, borderWidth: 1, borderColor: C.border }}><T style={{ color: C.text, fontSize: 13, fontWeight: '900', textAlign: 'center' }}>انتخاب بازه زمانی</T><T style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 4 }}>ابتدا تاریخ شروع و سپس تاریخ پایان را از جدول انتخاب کن.</T><View style={{ flexDirection: ROW, justifyContent: 'space-between', marginTop: 10, gap: 8 }}><View style={{ flex: 1, padding: 8, borderRadius: 9, backgroundColor: '#eaf3ff', alignItems: 'center' }}><T style={{ color: C.primary, fontSize: 10, fontWeight: '800' }}>از تاریخ</T><T style={{ color: C.text, fontSize: 13, fontWeight: '900', marginTop: 3 }}>{fromDate ? faDate(fromDate) : 'انتخاب نشده'}</T></View><View style={{ flex: 1, padding: 8, borderRadius: 9, backgroundColor: '#eaf7ef', alignItems: 'center' }}><T style={{ color: C.green, fontSize: 10, fontWeight: '800' }}>تا تاریخ</T><T style={{ color: C.text, fontSize: 13, fontWeight: '900', marginTop: 3 }}>{toDate ? faDate(toDate) : 'انتخاب نشده'}</T></View></View><View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 9 }}><T style={{ color: C.text, fontSize: 14, fontWeight: '900' }}>{calendarMonthTitle}</T><TouchableOpacity onPress={() => { setFromDate(''); setToDate(''); setPage(0); }}><T style={{ color: C.red, fontSize: 11, fontWeight: '800' }}>پاک‌کردن انتخاب</T></TouchableOpacity></View><View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap' }}>{Array.from({ length: calendarDays }, (_, i) => i + 1).map((day) => { const value = calendarYear + '/' + String(calendarMonth).padStart(2, '0') + '/' + String(day).padStart(2, '0'); const isStart = value === fromDate; const isEnd = value === toDate; const inRange = fromDate && toDate && value >= fromDate && value <= toDate; return <TouchableOpacity key={day} onPress={() => chooseCalendarDay(day)} style={{ width: '14.285%', padding: 3 }}><View style={{ minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: isStart || isEnd ? C.primary : inRange ? '#dcecff' : C.bg, borderWidth: 1, borderColor: isStart || isEnd ? C.primary : C.border }}><T style={{ color: isStart || isEnd ? '#fff' : C.text, fontSize: 13, fontWeight: isStart || isEnd ? '900' : '700' }}>{toFa(day)}</T></View></TouchableOpacity>; })}</View><TouchableOpacity onPress={() => { if (fromDate && toDate) setShowDateCalendar(false); else if (notify) notify('لطفاً تاریخ شروع و پایان را انتخاب کن.', 'error'); }} style={{ marginTop: 10, padding: 11, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center' }}><T style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>تأیید بازه انتخاب‌شده</T></TouchableOpacity></View> : null}
          <View style={S.searchBox}><Ionicons name="search" size={18} color={C.muted} /><TextInput value={toFa(q)} onChangeText={(v) => { setQ(toEn(v)); setPage(0); }} placeholder="جستجو در معاملات..." placeholderTextColor="#94A3B8" style={{ flex: 1, textAlign: 'right', color: C.text, paddingVertical: 8, fontSize: 13.5 }} />{q ? <TouchableOpacity onPress={() => { setQ(''); setPage(0); }}><Ionicons name="close-circle" size={18} color={C.muted} /></TouchableOpacity> : null}</View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 10, paddingBottom: 20 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ minWidth: widths.reduce((a,b) => a+b, 0) }}>
            <View style={{ borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: 'hidden', borderTopWidth: 1, borderRightWidth: 1, borderColor: C.border }}>
              <View style={{ flexDirection: 'row-reverse' }}>{['تاریخ','مقدار پول','نوع انتقال','موضوع انتقال','توضیحات'].map((x,i) => headerCell(x,widths[i]))}</View>
              {visiblePageRows.map((tx) => { const meta=TYPE_META[tx.type]||TYPE_META.transfer; const amount=fmt(tx.amount)+' '+cn(tx.currency||'AFN'); return <View key={tx.id} style={{ flexDirection:'row-reverse',backgroundColor:C.card }}>{cell(faDate(tx.date),widths[0])}{cell(amount,widths[1],{color:meta.color,fontWeight:'800'})}{cell(typeLabel(tx),widths[2],{color:meta.color,fontWeight:'800'})}{cell(topicLabel(tx),widths[3])}<View style={{width:widths[4],minHeight:48,padding:8,borderLeftWidth:1,borderBottomWidth:1,borderColor:C.border,justifyContent:'center'}}><T style={{color:C.text,fontSize:11.5,lineHeight:18}}>{tx.note||'—'}</T><View style={{flexDirection:'column',alignItems:'flex-start',alignSelf:'flex-start',gap:7,marginTop:10,paddingTop:8,borderTopWidth:1,borderTopColor:C.border,width:92}}><TouchableOpacity onPress={()=>onEdit(tx)} style={{flexDirection:ROW,alignItems:'center',gap:5,paddingVertical:3}}><Ionicons name="create-outline" size={16} color={C.primary}/><T style={{fontSize:11,color:C.primary,fontWeight:'800'}}>ویرایش</T></TouchableOpacity><TouchableOpacity onPress={()=>onDelete(tx)} style={{flexDirection:ROW,alignItems:'center',gap:5,paddingVertical:3}}><Ionicons name="trash-outline" size={16} color={C.red}/><T style={{fontSize:11,color:C.red,fontWeight:'800'}}>حذف</T></TouchableOpacity></View></View></View>; })}
            </View>
          </ScrollView>
          {visiblePageRows.length===0 ? <Empty icon="search-outline" text="در این صفحه معامله‌ای پیدا نشد." /> : null}
          <View style={{ flexDirection:ROW,alignItems:'center',justifyContent:'space-between',padding:11,marginTop:9,backgroundColor:C.card,borderRadius:12,borderWidth:1,borderColor:C.border }}>
            <TouchableOpacity disabled={page===0} onPress={()=>setPage((p)=>Math.max(0,p-1))} style={{padding:8,opacity:page===0?0.35:1}}><T style={{color:C.primary,fontWeight:'800'}}>صفحه قبل</T></TouchableOpacity>
            <T style={{color:C.text,fontWeight:'900'}}>صفحه {toFa(page+1)} از {toFa(pageCount)}</T>
            <TouchableOpacity disabled={page>=pageCount-1} onPress={()=>setPage((p)=>Math.min(pageCount-1,p+1))} style={{padding:8,opacity:page>=pageCount-1?0.35:1}}><T style={{color:C.primary,fontWeight:'800'}}>صفحه بعد</T></TouchableOpacity>
          </View>
          <T style={{color:C.muted,fontSize:11,marginTop:5,textAlign:'center'}}>تعداد معاملات: {toFa(reportRowsFiltered.length)}</T>
          <View style={{marginTop:14,padding:13,borderRadius:15,backgroundColor:C.card,borderWidth:1,borderColor:C.border}}>
            <T style={{fontSize:15,fontWeight:'900',marginBottom:10}}>خلاصه مجموع معاملات</T>
            {[['مجموع درآمد',reportTotals.income,C.green],['مجموع مصارف',reportTotals.expense,C.red],['مجموع دریافت از صرافی',reportTotals.received,C.violet],['مجموع پرداخت به صرافی',reportTotals.paid,C.violet],['موجودی فعلی صرافی',reportTotals.exchangeBalance,C.primary]].map(([label,value,color])=><View key={label} style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.text,fontSize:12,fontWeight:'700'}}>{label}</T><T style={{color,fontSize:13,fontWeight:'900'}}>{fmt(value)} {reportTotals.currency}</T></View>)}
          </View>
          <T style={{color:C.muted,fontSize:11,textAlign:'center',marginTop:12}}>بازه گزارش: {reportPeriodTitle} • تاریخ گزارش‌گیری: {longDate(todayJ())}</T>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
          <BackButton onPress={onBack} />
        </View>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}><T style={S.pageTitle}>معاملات</T><TouchableOpacity onPress={exportPdf} style={{ padding: 9, backgroundColor: C.primary, borderRadius: 9 }}><T style={{ color: '#fff', fontWeight: '800' }}>دریافت گزارش چاپی</T></TouchableOpacity></View>
        <View style={S.searchBox}>
          <Ionicons name="search" size={18} color={C.muted} />
          <TextInput
            value={toFa(q)}
            onChangeText={(v) => setQ(toEn(v))}
            placeholder={translate("جستجو در جزئیات، دسته، مبلغ، تاریخ...", language)}
            placeholderTextColor="#94A3B8"
            style={{ flex: 1, textAlign: 'right', color: C.text, paddingVertical: 8, fontSize: 13.5 }}
          />
          {q ? (
            <TouchableOpacity onPress={() => setQ('')}>
              <Ionicons name="close-circle" size={18} color={C.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: ROW, gap: 8 }}>
          {[{ v: 'all', l: 'همه' }, ...['income', 'expense', 'transfer', ...(sorted.some((t) => t.type === 'exchange') ? ['exchange'] : [])].map((k) => ({ v: k, l: TYPE_META[k].label }))].map((o) => (
            <TouchableOpacity key={o.v} onPress={() => setTypeF(o.v)} style={[S.chip, typeF === o.v && { backgroundColor: C.primary, borderColor: C.primary }]}>
              <T style={{ color: typeF === o.v ? '#fff' : C.text, fontSize: 13, fontWeight: typeF === o.v ? '700' : '500' }}>{o.l}</T>
            </TouchableOpacity>
          ))}
          <View style={{ width: 1, backgroundColor: C.border, marginHorizontal: 4 }} />
          {[{ v: 'all', l: 'هر دو حساب' }, ...ACC_OPTS].map((o) => (
            <TouchableOpacity key={'a' + o.v} onPress={() => setAccF(o.v)} style={[S.chip, accF === o.v && { backgroundColor: C.violet, borderColor: C.violet }]}>
              <T style={{ color: accF === o.v ? '#fff' : C.text, fontSize: 13, fontWeight: accF === o.v ? '700' : '500' }}>{o.l}</T>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <T style={{ color: C.muted, fontSize: 12 }}>{toFa(filtered.length)} معامله پیدا شد</T>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <TxItem t={item} onEdit={onEdit} onDelete={onDelete} />}
        contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: 30 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Empty icon="search-outline" text={sorted.length ? 'نتیجه‌ای برای این جستجو پیدا نشد.' : 'هنوز معامله‌ای ثبت نشده است.'} />}
      />
    </View>
  );
}


export { Transactions };
