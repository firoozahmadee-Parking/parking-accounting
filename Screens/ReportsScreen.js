import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, PERIODS, rangeFor, parseJ, todayJ, displayJ, toFa, toEn, fmt, faDate, longDate, txInfo, TYPE_META, buildReport, buildHtml, useCur, MONTHS, j2g } from '../constants';
import { S } from '../styles';
import { BackButton, T, Card, Btn, Chips, Field, Input, SectionTitle, PdfNameDialog } from '../components';
import { PhotoArchive } from './PhotoArchiveScreen';

function Bars({ obj, color, total }) {
  const entries = Object.entries(obj).filter(([, value]) => Number(value) > 0).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return <T style={{ color: C.muted, fontSize: 12.5 }}>در این بازه موردی ثبت نشده است.</T>;
  return entries.map(([k, v]) => (
    <View key={k} style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: ROW, justifyContent: 'space-between' }}>
        <T style={{ fontSize: 13 }}>{k}</T>
        <T style={{ fontWeight: '800', fontSize: 13 }}>
          {fmt(v)} <T style={{ color: C.muted, fontSize: 11 }}>({toFa(Math.round((v / (total || 1)) * 100))}٪)</T>
        </T>
      </View>
      <View style={S.barBg}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: color, width: `${Math.max(3, (v / (total || 1)) * 100)}%`, alignSelf: ROW === 'row' ? 'flex-start' : 'flex-end' }} />
      </View>
    </View>
  ));
}

function Reports({ showBismillah = true, companyName = 'پارکینگ', data, setData, balances, notify, onBack, onOpenLoans }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const t = todayJ();
  const [period, setPeriod] = useState('month');
  const [cf, setCf] = useState(displayJ(`${t.slice(0, 7)}/01`));
  const [ct, setCt] = useState(displayJ(t));
  const [rangePicking, setRangePicking] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(t.slice(0, 7));
  const [searchText, setSearchText] = useState('');
  const [categoryType, setCategoryType] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [from, to] = rangeFor(period, cf, ct);
  const categoryTypeOptions = [
    { v: 'all', l: 'همه معاملات' },
    { v: 'income', l: 'درآمد' },
    { v: 'expense', l: 'مصارف' },
    { v: 'transfer', l: 'انتقالات مالی' },
    { v: 'loans', l: 'قرض و طلب' },
  ];
  const categoryOptions = useMemo(() => {
    if (categoryType === 'all') return [];
    const names = new Set();
    // دسته‌های درآمد و مصارف مستقل از بازه انتخاب‌شده هستند؛
    // تا حتی در روزی که معامله‌ای ثبت نشده، امکان انتخاب دسته وجود داشته باشد.
    if (categoryType === 'income') {
      (data.incomeCats || []).forEach((name) => { if (name) names.add(name); });
      data.transactions.forEach((tx) => {
        if (tx.type === 'income' && Number(tx.amount) > 0) names.add(tx.category || 'بدون دسته');
      });
    } else if (categoryType === 'expense') {
      (data.expenseCats || []).forEach((name) => { if (name) names.add(name); });
      data.transactions.forEach((tx) => {
        if (tx.type === 'expense' && Number(tx.amount) > 0) names.add(tx.category || 'بدون دسته');
      });
    } else {
      data.transactions.forEach((tx) => {
        if (tx.date < from || tx.date > to || !(Number(tx.amount) > 0)) return;
        if (tx.type === 'transfer') names.add(txInfo(tx, cn).title || 'انتقال مالی');
      });
    }
    return [{ v: 'all', l: 'همه دسته‌ها' }, ...Array.from(names).sort((a, b) => a.localeCompare(b, 'fa')).map((name) => ({ v: name, l: name }))];
  }, [data.transactions, data.incomeCats, data.expenseCats, categoryType, cn, from, to]);
  const cur = 'AFN';
  const [busy, setBusy] = useState(false);
  const [pdfNameOpen, setPdfNameOpen] = useState(false);
  const [pdfName, setPdfName] = useState('');
  const [pendingPdf, setPendingPdf] = useState(null);
  const [showPhotoArchive, setShowPhotoArchive] = useState(false);

  const curValid = data.mainCurrency || 'AFN';
  const customErr = period === 'custom' && (!parseJ(cf) || !parseJ(ct) || parseJ(cf) > parseJ(ct));
  // جستجو در تمام متن‌های ثبت‌شده: جزئیات، دسته، نوع معامله، تاریخ و حساب.
  const reportTransactions = useMemo(() => {
    const q = toEn(searchText).trim().toLowerCase();
    const inPeriod = data.transactions.filter((tx) => {
      if (tx.date < from || tx.date > to) return false;
      if ((categoryType === 'income' || categoryType === 'expense') && !(Number(tx.amount) > 0)) return false;
      if (categoryType === 'income' && tx.type !== 'income') return false;
      if (categoryType === 'expense' && tx.type !== 'expense') return false;
      if (categoryType === 'transfer' && tx.type !== 'transfer') return false;
      if (categoryFilter !== 'all') {
        const selectedValue = categoryType === 'transfer'
          ? (tx.type === 'transfer' ? (txInfo(tx, cn).title || 'انتقال مالی') : '')
          : (tx.category || 'بدون دسته');
        if (selectedValue !== categoryFilter) return false;
      }
      return true;
    });
    if (!q) return inPeriod;
    return inPeriod.filter((tx) => {
      const info = txInfo(tx, cn);
      const text = [tx.note, tx.category, tx.date, faDate(tx.date), info.title, info.acc,
        TYPE_META[tx.type] ? TYPE_META[tx.type].label : 'معامله', tx.amount, tx.giveAmount,
        tx.getAmount, tx.currency, tx.giveCurrency, tx.getCurrency]
        .filter((v) => v !== null && v !== undefined && v !== '')
        .join(' ').toLowerCase();
      return toEn(text).includes(q);
    });
  }, [data.transactions, from, to, searchText, categoryType, categoryFilter, cn]);
  const report = useMemo(() => buildReport(reportTransactions, from, to, curValid), [reportTransactions, from, to, curValid]);
  const reportCurrencies = data.currencies.filter((item) => reportTransactions.some((tx) =>
    tx.type === 'exchange'
      ? tx.giveCurrency === item.code || tx.getCurrency === item.code
      : (tx.currency || 'AFN') === item.code
  ));
  const periodLabel =
    customErr ? 'بازه تاریخ نادرست' :
    period === 'all' ? 'همه معاملات' :
    period === 'custom' ? `از تاریخ ${faDate(from)} تا تاریخ ${faDate(to)}` :
    from === to ? longDate(from) :
    `${from === '0000/00/00' ? 'ابتدا' : faDate(from)} تا ${to === '9999/99/99' ? 'اکنون' : faDate(to)}`;
  const categoryLabel = categoryType === 'all'
    ? ''
    : ` | ${categoryTypeOptions.find((x) => x.v === categoryType)?.l || ''}${categoryFilter !== 'all' ? ': ' + categoryFilter : ': همه دسته‌ها'}`;
  const label = `${periodLabel}${categoryLabel}${searchText.trim() ? ' | جستجو: ' + searchText.trim() : ''}`;

  const exportPdf = async () => {
    setBusy(true);
    try {
      const focusedCategory = (categoryType === 'income' || categoryType === 'expense') && categoryFilter !== 'all' ? { type: categoryType, name: categoryFilter } : null;
      const html = buildHtml({ data, report, label, searchTerm: searchText.trim(), cur: curValid, balances, cn, companyName, showBismillah, focusedCategory });
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('مرورگر پنجرهٔ چاپ را مسدود کرد؛ اجازهٔ بازشدن پنجرهٔ جدید را فعال کنید.');
        // Navigate to a real HTML document so Android Chrome applies the mobile viewport
        // meta tag from the first parse (document.write into about:blank can retain a
        // desktop-sized viewport and shrink the entire report on phones).
        const reportBlob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const reportUrl = URL.createObjectURL(reportBlob);
        printWindow.location.replace(reportUrl);
        // صفحه گزارش ابتدا با عرض واقعی گوشی نمایش داده می‌شود؛ چاپ PDF از همان نوار بالایی آغاز می‌گردد.
      } else {
        setPendingPdf({ html, title: 'گزارش حسابداری پارکینگ' });
        setPdfName(label === 'همه معاملات' ? 'گزارش تمام معاملات' : 'گزارش تمام معاملات ' + label);
        setPdfNameOpen(true);
        setBusy(false);
        return;
      }
    } catch (err) {
      notify('خطا در ساخت گزارش چاپی: ' + (err && err.message ? err.message : 'نامشخص'), 'error');
    }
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
      // On Android, create the PDF first and write it through the system folder picker
      // so the exact filename entered by the user is preserved.
      if (Platform.OS === 'android') {
        const file = await Print.printToFileAsync({ html: namedHtml });
        const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
        const fileName = (cleanName.replace(/\.pdf$/i, '') || 'گزارش') + '.pdf';
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) { setBusy(false); return; }
        const targetUri = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, fileName, 'application/pdf');
        await FileSystem.writeAsStringAsync(targetUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        notify('گزارش با نام «' + fileName + '» ذخیره شد.', 'success');
      } else {
        await Print.printAsync({ html: namedHtml });
      }
    } catch (e) {
      notify('ذخیره گزارش ناموفق بود: ' + (e.message || 'خطا'), 'error');
    }
    setPendingPdf(null);
    setBusy(false);
  };

  if (showPhotoArchive) return <PhotoArchive data={data} setData={setData} notify={notify} onBack={() => setShowPhotoArchive(false)} />;

  return (
    <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 7, paddingBottom: 13, gap: 0 }]}>
        {showBismillah ? <T style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900', textAlign: 'center', alignSelf: 'center', marginBottom: 9, textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>بسم الله الرحمن الرحیم</T> : null}
        <View style={{ width: '100%', gap: 10 }}>
          <View style={{ width: '100%', alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 8 }}>
            <T style={{ color: '#FFFFFF', fontSize: 19, lineHeight: 27, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>گزارش‌گیری</T>
            <T numberOfLines={2} style={{ color: '#FFFFFF', fontSize: 11, marginTop: 3, textAlign: 'right', writingDirection: 'rtl', alignSelf: 'stretch', textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 4 }}>{label}</T>
          </View>
          <View style={{ flexDirection: ROW, width: '100%', gap: 9, paddingHorizontal: 4 }}>
            <TouchableOpacity onPress={exportPdf} disabled={busy || customErr} activeOpacity={0.75} style={{ flex: 1, minWidth: 0, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.18)', opacity: busy || customErr ? 0.55 : 1 }}>
              <Ionicons name="document-text-outline" size={20} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
              <T style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>{busy ? 'در حال آماده‌سازی...' : 'دریافت گزارش PDF'}</T>
            </TouchableOpacity>
            <TouchableOpacity onPress={onBack} activeOpacity={0.75} style={{ flex: 0.72, minWidth: 0, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.13)' }}>
              <Ionicons name="arrow-forward-circle-outline" size={20} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
              <T style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>بازگشت</T>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}>
        <TouchableOpacity onPress={() => setShowPhotoArchive(true)} activeOpacity={0.82} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 12, backgroundColor: C.primarySoft, borderWidth: 1, borderColor: C.border, marginBottom: 12 }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 9 }}><Ionicons name="images-outline" size={23} color={C.primary}/><View><T style={{ color: C.text, fontWeight: '900' }}>دفترچهٔ تصاویر روزانه</T><T style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>{toFa((data.photos || []).length)} تصویر ذخیره‌شده</T></View></View>
          <Ionicons name="chevron-back" size={20} color={C.primary}/>
        </TouchableOpacity>
        <Card style={{ padding: 14 }}>
          <Field label="بازه زمانی">
            <Chips options={PERIODS} value={period} onChange={(v) => { setPeriod(v); setRangePicking(v === 'custom' ? 'from' : null); if (v === 'custom') setCalendarMonth((parseJ(cf) || t).slice(0, 7)); }} />
          </Field>
          {period === 'custom' ? (() => {
            const [jy, jm] = calendarMonth.split('/').map(Number);
            const [gy, gm, gd] = j2g(jy, jm, 1);
            const offset = (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
            const monthStart = j2g(jy, jm, 1);
            const nextMonth = j2g(jm === 12 ? jy + 1 : jy, jm === 12 ? 1 : jm + 1, 1);
            const daysInMonth = Math.round((Date.UTC(nextMonth[0], nextMonth[1] - 1, nextMonth[2]) - Date.UTC(monthStart[0], monthStart[1] - 1, monthStart[2])) / 86400000);
            const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
            const startDate = parseJ(cf);
            const endDate = parseJ(ct);
            const changeMonth = (delta) => {
              let y = jy, m = jm + delta;
              if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
              setCalendarMonth(y + '/' + String(m).padStart(2, '0'));
            };
            const chooseDay = (day) => {
              const value = jy + '/' + String(jm).padStart(2, '0') + '/' + String(day).padStart(2, '0');
              if (rangePicking === 'from') {
                setCf(displayJ(value));
                setRangePicking('to');
                return;
              }
              if (rangePicking === 'to') {
                if (value < startDate) { notify('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', 'error'); return; }
                setCt(displayJ(value));
                setRangePicking(null);
              }
            };
            return <View style={{ marginTop: 8 }}>
              <View style={{ flexDirection: ROW, gap: 8 }}>
                <TouchableOpacity onPress={() => { setRangePicking('from'); setCalendarMonth((parseJ(cf) || t).slice(0, 7)); }} activeOpacity={0.75} style={{ flex: 1, backgroundColor: rangePicking === 'from' ? C.primary : C.bg, borderRadius: 10, borderWidth: 1, borderColor: rangePicking === 'from' ? C.primary : C.border, padding: 10 }}>
                  <T style={{ fontSize: 10, color: rangePicking === 'from' ? '#FFFFFF' : C.muted, textAlign: 'right' }}>تاریخ شروع</T>
                  <T style={{ fontWeight: '900', fontSize: 13, color: rangePicking === 'from' ? '#FFFFFF' : C.text, textAlign: 'right', marginTop: 3 }}>{cf}</T>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setRangePicking('to'); setCalendarMonth((parseJ(ct) || t).slice(0, 7)); }} activeOpacity={0.75} style={{ flex: 1, backgroundColor: rangePicking === 'to' ? C.primary : C.bg, borderRadius: 10, borderWidth: 1, borderColor: rangePicking === 'to' ? C.primary : C.border, padding: 10 }}>
                  <T style={{ fontSize: 10, color: rangePicking === 'to' ? '#FFFFFF' : C.muted, textAlign: 'right' }}>تاریخ پایان</T>
                  <T style={{ fontWeight: '900', fontSize: 13, color: rangePicking === 'to' ? '#FFFFFF' : C.text, textAlign: 'right', marginTop: 3 }}>{ct}</T>
                </TouchableOpacity>
              </View>
              {rangePicking ? <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
                  <TouchableOpacity onPress={() => changeMonth(-1)} activeOpacity={0.7} style={{ width: 34, height: 32, borderRadius: 9, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-forward" size={20} color={C.primary} /></TouchableOpacity>
                  <T style={{ fontWeight: '900', fontSize: 14, textAlign: 'center' }}>{MONTHS[jm - 1]} {toFa(jy)}</T>
                  <TouchableOpacity onPress={() => changeMonth(1)} activeOpacity={0.7} style={{ width: 34, height: 32, borderRadius: 9, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={20} color={C.primary} /></TouchableOpacity>
                </View>
                <View style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 6 }}>
                  {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((d, i) => <View key={i} style={{ width: '13.5%', alignItems: 'center' }}><T style={{ fontSize: 10, color: C.muted, fontWeight: '800' }}>{d}</T></View>)}
                </View>
                <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'flex-start', gap: 5 }}>
                  {cells.map((day, i) => {
                    if (!day) return <View key={'blank' + i} style={{ width: '13%', height: 38 }} />;
                    const value = jy + '/' + String(jm).padStart(2, '0') + '/' + String(day).padStart(2, '0');
                    const selected = startDate && endDate && value >= startDate && value <= endDate;
                    const edge = value === startDate || value === endDate;
                    return <TouchableOpacity key={day} onPress={() => chooseDay(day)} activeOpacity={0.75} style={{ width: '13%', height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: edge ? C.primary : selected ? 'rgba(37,99,235,0.13)' : C.bg, borderWidth: edge ? 1 : 0, borderColor: C.primary }}>
                      <T style={{ fontSize: 12, fontWeight: edge ? '900' : '700', color: edge ? '#FFFFFF' : C.text }}>{toFa(day)}</T>
                    </TouchableOpacity>;
                  })}
                </View>
                <T style={{ fontSize: 10, color: C.muted, marginTop: 8, textAlign: 'center' }}>{rangePicking === 'from' ? 'روز شروع را انتخاب کنید.' : 'روز پایان را انتخاب کنید.'}</T>
              </View> : null}
            </View>;
          })() : null}
          {customErr ? <T style={{ color: C.red, fontSize: 12, marginBottom: 8 }}>تاریخ‌ها را به قالب سال/ماه/روز وارد کنید و تاریخ شروع نباید بعد از تاریخ پایان باشد.</T> : null}
          <Field label="نوع گزارش">
            <Chips options={categoryTypeOptions} value={categoryType} onChange={(value) => { if (value === 'loans') { onOpenLoans?.(); return; } setCategoryType(value); setCategoryFilter('all'); }} />
          </Field>
          {categoryType !== 'all' && categoryOptions.length > 1 ? (
            <Field label={categoryType === 'income' ? 'انتخاب دسته درآمد' : categoryType === 'expense' ? 'انتخاب دسته مصارف' : 'انتخاب نوع انتقال'}>
              <Chips options={categoryOptions} value={categoryFilter} onChange={setCategoryFilter} />
            </Field>
          ) : null}
          <Field label="جستجو در گزارش (نام مصرف‌کننده یا هر متن ذخیره‌شده)">
            <View style={S.searchBox}>
              <Ionicons name="search" size={18} color={C.muted} />
              <TextInput
                value={toFa(searchText)}
                onChangeText={(v) => setSearchText(toEn(v))}
                placeholder="مثلاً فیروز احمد"
                placeholderTextColor="#94A3B8"
                style={{ flex: 1, textAlign: 'right', color: C.text, paddingVertical: 8, fontSize: 13.5 }}
              />
              {searchText ? <TouchableOpacity onPress={() => setSearchText('')}><Ionicons name="close-circle" size={18} color={C.muted} /></TouchableOpacity> : null}
            </View>
            <T style={{ color: C.muted, fontSize: 11, marginTop: 5 }}>نام مصرف‌کننده باید در بخش «جزئیات» همان معامله ثبت شده باشد تا در جستجو پیدا شود.</T>
          </Field>
          <Field label="پول گزارش">
            <T style={{ color: C.primary, fontWeight: '800' }}>{cn(curValid)}</T>
          </Field>
        </Card>

        <View style={{ flexDirection: ROW, gap: 10, marginTop: 12 }}>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>مجموع درآمد</T>
            <T style={{ color: C.green, fontWeight: '800', fontSize: 15, marginTop: 4 }}>{fmt(report.income.total)}</T>
          </Card>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>مجموع مصارف</T>
            <T style={{ color: C.red, fontWeight: '800', fontSize: 15, marginTop: 4 }}>{fmt(report.expense.total)}</T>
          </Card>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>فایده خالص</T>
            <T style={{ color: report.net < 0 ? C.red : C.primary, fontWeight: '800', fontSize: 15, marginTop: 4 }}>{fmt(report.net)}</T>
          </Card>
        </View>

        <SectionTitle title="درآمد به تفکیک بخش" color={C.green} />
        <Card style={{ padding: 14 }}>
          <Bars obj={report.income.cats} color={C.green} total={report.income.total} />
        </Card>
        <SectionTitle title="مصارف به تفکیک بخش" color={C.red} />
        <Card style={{ padding: 14 }}>
          <Bars obj={report.expense.cats} color={C.red} total={report.expense.total} />
        </Card>

        <SectionTitle title="گردش صندوق و انتقالات مالی" color="#2563EB" />
        <Card style={{ padding: 14 }}>
          <View style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 8 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>پرداخت از صندوق به صرافی</T>
            <T style={{ color: C.red, fontWeight: '800' }}>{fmt(report.transfers.toSarafi)} {cn(curValid)}</T>
          </View>
          <View style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 8 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>دریافت از صرافی به صندوق</T>
            <T style={{ color: C.green, fontWeight: '800' }}>{fmt(report.transfers.fromSarafi)} {cn(curValid)}</T>
          </View>
          <View style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 8 }}><T style={{ color: C.muted, fontSize: 12 }}>واریز از صندوق به بانک</T><T style={{ color: C.red, fontWeight: '800' }}>{fmt(report.transfers.toBank)} {cn(curValid)}</T></View>
          <View style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 8 }}><T style={{ color: C.muted, fontSize: 12 }}>برداشت از بانک به صندوق</T><T style={{ color: C.green, fontWeight: '800' }}>{fmt(report.transfers.fromBank)} {cn(curValid)}</T></View>
          <T style={{ color: C.muted, fontSize: 11.5 }}>تعداد انتقال‌ها: {toFa(report.transfers.count)}</T>
          <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: C.border }}>
            <T style={{ fontWeight: '800', marginBottom: 8 }}>انتقالات مالی به تفکیک نوع معامله</T>
            <Bars obj={report.transfers.cats} color={C.violet} total={report.transfers.toSarafi + report.transfers.fromSarafi + report.transfers.toBank + report.transfers.fromBank} />
          </View>
        </Card>
        {report.exchanges.length ? (
          <>
            <SectionTitle title="ثبت‌های پیشین تبدیل ارز در نسخه قبلی" />
            <Card style={{ padding: 14 }}>
              {report.exchanges.map((x, i) => (
                <View key={i} style={{ paddingVertical: 8, borderBottomWidth: i < report.exchanges.length - 1 ? 1 : 0, borderColor: C.border }}>
                  <T style={{ fontWeight: '800', color: C.violet }}>{cn(x.give)} ← {cn(x.get)} ({toFa(x.count)} معامله)</T>
                  <T style={{ fontSize: 12.5, marginTop: 3 }}>پرداخت: {fmt(x.giveSum)} {cn(x.give)} • دریافت: {fmt(x.getSum)} {cn(x.get)}</T>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {!searchText.trim() ? <>
        <SectionTitle title="موجودی فعلی" />
        <Card style={{ padding: 14 }}>
          <View style={{ flexDirection: ROW, paddingBottom: 6, borderBottomWidth: 1, borderColor: C.border }}>
            <T style={{ flex: 1, color: C.muted, fontSize: 12 }}>ارز</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>صندوق</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>صرافی</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>بانک</T>
          </View>
          {reportCurrencies.map((c) => (
            <View key={c.code} style={{ flexDirection: ROW, paddingVertical: 7 }}>
              <T style={{ flex: 1, fontSize: 13 }}>{c.name}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.cash[c.code] || 0)}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.exchange[c.code] || 0)}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.bank[c.code] || 0)}</T>
            </View>
          ))}
        </Card>

        </> : null}

        <View style={{ marginTop: 18 }}>
          {busy ? (
            <ActivityIndicator color={C.primary} size="large" />
          ) : (
            <Btn label={`گرفتن گزارش چاپی (${toFa(report.list.length)} معامله)`} icon="document-text" onPress={exportPdf} disabled={customErr} style={{ paddingVertical: 14 }} />
          )}
        </View>
      </ScrollView>
      <PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} />
    </View>
  );
}


export { Reports };
