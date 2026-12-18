import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, PERIODS, rangeFor, parseJ, todayJ, addDaysJ, displayJ, toFa, toEn, fmt, faDate, longDate, txInfo, TYPE_META, buildReport, buildHtml, useCur } from '../constants';
import { S } from '../styles';
import { BackButton, T, Card, Btn, Chips, Field, Input, SectionTitle } from '../components';

function Bars({ obj, color, total }) {
  const entries = Object.entries(obj).sort((a, b) => b[1] - a[1]);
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

function Reports({ data, balances, notify, onBack }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const t = todayJ();
  const [period, setPeriod] = useState('month');
  const [cf, setCf] = useState(displayJ(`${t.slice(0, 7)}/01`));
  const [ct, setCt] = useState(displayJ(t));
  const [searchText, setSearchText] = useState('');
  const cur = 'AFN';
  const [busy, setBusy] = useState(false);

  const curValid = data.mainCurrency || 'AFN';
  const [from, to] = rangeFor(period, cf, ct);
  const customErr = period === 'custom' && (!parseJ(cf) || !parseJ(ct) || parseJ(cf) > parseJ(ct));
  // جستجو در تمام متن‌های ثبت‌شده: جزئیات، دسته، نوع معامله، تاریخ و حساب.
  const reportTransactions = useMemo(() => {
    const q = toEn(searchText).trim().toLowerCase();
    const inPeriod = data.transactions.filter((tx) => tx.date >= from && tx.date <= to);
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
  }, [data.transactions, from, to, searchText, cn]);
  const report = useMemo(() => buildReport(reportTransactions, from, to, curValid), [reportTransactions, from, to, curValid]);
  const periodLabel =
    customErr ? 'بازه تاریخ نادرست' : period === 'all' ? 'همه معاملات' : from === to ? longDate(from) : `${from === '0000/00/00' ? 'ابتدا' : faDate(from)} تا ${to === '9999/99/99' ? 'اکنون' : faDate(to)}`;
  const label = searchText.trim() ? `${periodLabel} | جستجو: ${searchText.trim()}` : periodLabel;

  const exportPdf = async () => {
    setBusy(true);
    try {
      const html = buildHtml({ data, report, label, cur: curValid, balances, cn });
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('مرورگر پنجرهٔ چاپ را مسدود کرد؛ اجازهٔ بازشدن پنجرهٔ جدید را فعال کنید.');
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'گزارش حسابداری پارکینگ', UTI: 'com.adobe.pdf' });
        } else notify('اشتراک‌گذاری روی این دستگاه ممکن نیست. پرونده: ' + uri, 'error');
      }
    } catch (err) {
      notify('خطا در ساخت گزارش چاپی: ' + (err && err.message ? err.message : 'نامشخص'), 'error');
    }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 7, paddingBottom: 13, gap: 0 }]}>
        <T style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900', textAlign: 'center', alignSelf: 'center', marginBottom: 9, textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>بسم الله الرحمن الرحیم</T>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', minHeight: 76 }}>
          <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 8, paddingLeft: 12 }}>
            <T style={{ color: '#FFFFFF', fontSize: 19, lineHeight: 27, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>گزارش‌گیری</T>
            <T numberOfLines={2} style={{ color: '#FFFFFF', fontSize: 11, marginTop: 3, textAlign: 'right', writingDirection: 'rtl', alignSelf: 'stretch', textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 4 }}>{label}</T>
          </View>
          <View style={{ alignItems: 'flex-start', justifyContent: 'center', gap: 3, minWidth: 132, paddingLeft: 5 }}>
            <TouchableOpacity onPress={exportPdf} disabled={busy || customErr} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 126, paddingVertical: 7, paddingHorizontal: 9, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.13)', opacity: busy || customErr ? 0.55 : 1 }}>
              <Ionicons name="document-text-outline" size={18} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
              <T style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>{busy ? 'در حال آماده‌سازی...' : 'دریافت گزارش PDF'}</T>
            </TouchableOpacity>
            <TouchableOpacity onPress={onBack} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 126, paddingVertical: 7, paddingHorizontal: 9, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.13)' }}>
              <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
              <T style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>بازگشت</T>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <Card style={{ padding: 14 }}>
          <Field label="بازه زمانی">
            <Chips options={PERIODS} value={period} onChange={setPeriod} />
          </Field>
          {period === 'custom' ? (
            <View style={{ flexDirection: ROW, gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="از تاریخ">
                  <Input value={toFa(cf)} onChangeText={(x) => setCf(toEn(x))} placeholder="۱۴۰۵/۰۱/۰۱" keyboardType="numbers-and-punctuation" style={{ textAlign: 'center' }} />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="تا تاریخ">
                  <Input value={toFa(ct)} onChangeText={(x) => setCt(toEn(x))} placeholder="۲۹/۱۲/۱۴۰۵" keyboardType="numbers-and-punctuation" style={{ textAlign: 'center' }} />
                </Field>
              </View>
            </View>
          ) : null}
          {customErr ? <T style={{ color: C.red, fontSize: 12, marginBottom: 8 }}>تاریخ‌ها را به قالب سال/ماه/روز وارد کنید و تاریخ شروع نباید بعد از تاریخ پایان باشد.</T> : null}
          <Field label="جستجو در گزارش (نام مصرف‌کننده یا هر متن ذخیره‌شده)">
            <View style={S.searchBox}>
              <Ionicons name="search" size={18} color={C.muted} />
              <TextInput
                value={toFa(searchText)}
                onChangeText={(v) => setSearchText(toEn(v))}
                placeholder="مثلاً گلاب شاه برنا"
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

        <SectionTitle title="درآمد به تفکیک بخش" />
        <Card style={{ padding: 14 }}>
          <Bars obj={report.income.cats} color={C.green} total={report.income.total} />
        </Card>
        <SectionTitle title="مصارف به تفکیک بخش" />
        <Card style={{ padding: 14 }}>
          <Bars obj={report.expense.cats} color={C.red} total={report.expense.total} />
        </Card>

        <SectionTitle title="گردش صندوق و انتقالات مالی" />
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

        <SectionTitle title="موجودی فعلی" />
        <Card style={{ padding: 14 }}>
          <View style={{ flexDirection: ROW, paddingBottom: 6, borderBottomWidth: 1, borderColor: C.border }}>
            <T style={{ flex: 1, color: C.muted, fontSize: 12 }}>ارز</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>صندوق</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>صرافی</T>
            <T style={{ flex: 1.2, color: C.muted, fontSize: 12 }}>بانک</T>
          </View>
          {data.currencies.filter((c) => c.code === 'AFN').map((c) => (
            <View key={c.code} style={{ flexDirection: ROW, paddingVertical: 7 }}>
              <T style={{ flex: 1, fontSize: 13 }}>{c.name}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.cash[c.code] || 0)}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.exchange[c.code] || 0)}</T>
              <T style={{ flex: 1.2, fontWeight: '700', fontSize: 13 }}>{fmt(balances.bank[c.code] || 0)}</T>
            </View>
          ))}
        </Card>

        <View style={{ marginTop: 18 }}>
          {busy ? (
            <ActivityIndicator color={C.primary} size="large" />
          ) : (
            <Btn label={`گرفتن گزارش چاپی (${toFa(report.list.length)} معامله)`} icon="document-text" onPress={exportPdf} disabled={customErr} style={{ paddingVertical: 14 }} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}


export { Reports };
