import React, { useMemo, useState } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { View, TextInput, TouchableOpacity, ScrollView, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, ACC_OPTS, toEn, toFa, txInfo, faDate, todayJ, longDate, fmt, esc, useCur } from '../constants';
import { S } from '../styles';
import { T, Empty, TxItem } from '../components';
import { useLanguage, translate } from '../i18n';

function Transactions({ data, sorted, onEdit, onDelete, initialFilter = 'all', onBack, notify }) {
  const cn = useCur();
  const language = useLanguage();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [typeF, setTypeF] = useState(initialFilter);
  const [accF, setAccF] = useState('all');
  const exportPdf = async () => {
    try {
      // خروجی PDF باید تمام سوابق بخش انتخاب‌شده را شامل شود؛ نه فقط نتایج جستجو یا حساب انتخاب‌شده.
      const exportRows = sorted.filter((tx) => typeF === 'all' || tx.type === typeF);
      const rows = exportRows.map((tx) => { const info = txInfo(tx, cn); const amountText = (info.lines || []).map((line) => line.t).join(' / ') || (tx.amount != null ? fmt(tx.amount) + ' افغانی' : '—'); return '<tr><td>' + faDate(tx.date) + '</td><td>' + esc(amountText) + '</td><td>' + esc(tx.category || info.title) + '</td><td class="details">' + esc(tx.note || '—') + '</td></tr>'; }).join('');
      const title = typeF === 'income' ? 'لیست کامل درآمد پارکینگ' : typeF === 'expense' ? 'لیست کامل مصارف پارکینگ' : typeF === 'transfer' ? 'لیست کامل صرافی پارکینگ' : typeF === 'exchange' ? 'لیست کامل تبدیل ارز' : 'لیست کامل معاملات پارکینگ';
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>' + title + '</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;padding:10px;color:#172033}header{background:#174b98;color:white;text-align:center;padding:22px;border-radius:12px}h2{margin:10px 0}table{width:100%;border-collapse:collapse;margin-top:20px;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{background:#1d4ed8;color:white}td,th{border:1px solid #ccd5e1;padding:9px;text-align:right;vertical-align:top;line-height:1.8;font-size:12px}.details{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;width:40%}tr:nth-child(even){background:#f1f6fc}.count{font-weight:bold;margin-top:16px}</style></head><body><header><div>بسم الله الرحمن الرحیم</div><h2>' + title + '</h2><div>تاریخ تهیه: ' + longDate(todayJ()) + '</div></header><p class="count">تعداد تمام رکاردهای خروجی: ' + toFa(exportRows.length) + '</p><table><thead><tr><th>تاریخ</th><th>مقدار پول</th><th>نوع مصرف / مصرف‌کننده</th><th>توضیحات</th></tr></thead><tbody>' + rows + '</tbody></table></body></html>';
      if (Platform.OS === 'web') {
        // پنجره را مستقیماً در کلیک کاربر باز می‌کنیم تا مسدودکنندهٔ popup مانع خروجی نشود.
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('مرورگر پنجرهٔ چاپ را مسدود کرد. اجازهٔ بازشدن پنجرهٔ جدید را فعال کنید.');
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
      } else {
        const file = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title });
        else if (notify) notify('فایل PDF ساخته شد، اما امکان اشتراک‌گذاری در این دستگاه فعال نیست.', 'error');
      }
    } catch (e) { if (notify) notify('ساخت PDF ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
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

  return (
    <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
          <TouchableOpacity onPress={onBack} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel="برگشت به صفحه اصلی" style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 38, paddingHorizontal: 13, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', shadowColor: '#102B55', shadowOpacity: 0.16, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
  <Ionicons name="arrow-forward" size={17} color={C.primary} />
  <T style={{ color: C.primary, fontWeight: '800', fontSize: 11.5 }}>برگشت به صفحه اصلی</T>
</TouchableOpacity>
        </View>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}><T style={S.pageTitle}>معاملات</T><TouchableOpacity onPress={exportPdf} style={{ padding: 9, backgroundColor: C.primary, borderRadius: 9 }}><T style={{ color: '#fff', fontWeight: '800' }}>دانلود PDF</T></TouchableOpacity></View>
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
