import React, { useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, fmt, todayJ, longDate, useCur } from '../constants';
import { S } from '../styles';
import { T, Card, Empty, SectionTitle, TxItem } from '../components';

function BalanceCard({ title, icon, color, soft, bal, currencies }) {
  const rows = currencies.filter((c) => Math.abs(bal[c.code] || 0) > 0.004);
  return (
    <Card style={{ flex: 1, padding: 12 }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <View style={[S.smallIcon, { backgroundColor: soft }]}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <T style={{ fontWeight: '800' }}>{title}</T>
      </View>
      {rows.length === 0 ? (
        <T style={{ color: C.muted, fontSize: 12 }}>موجودی موجود نیست</T>
      ) : (
        rows.map((c) => {
          const v = bal[c.code];
          return (
            <View key={c.code} style={{ flexDirection: ROW, justifyContent: 'space-between', marginBottom: 6 }}>
              <T style={{ color: C.muted, fontSize: 12 }}>{c.name}</T>
              <T style={{ fontWeight: '800', fontSize: 13, color: v < 0 ? C.red : C.text }}>{fmt(v)}</T>
            </View>
          );
        })
      )}
    </Card>
  );
}

function Home({ data, balances, sorted, onAdd, onEdit, onDelete, setTab, language, onLanguageChange }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const t = todayJ();
  const [y, m] = t.split('/');
  const from = `${y}/${m}/01`;
  const to = `${y}/${m}/31`;
  const main = data.mainCurrency;
  const sum = useMemo(() => {
    let inc = 0,
      exp = 0;
    data.transactions.forEach((x) => {
      if (x.date < from || x.date > to || x.currency !== main) return;
      if (x.type === 'income') inc += x.amount;
      if (x.type === 'expense') exp += x.amount;
    });
    return { inc, exp };
  }, [data.transactions, main, from, to]);
  const totalMain = (balances.cash[main] || 0) + (balances.exchange[main] || 0);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
      <View style={[S.hero, { paddingTop: insets.top + 16 }]}>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {[['fa','فا'],['en','EN'],['ar','ع']].map(([code,label]) => (
              <TouchableOpacity key={code} onPress={() => onLanguageChange(code)} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: language === code ? '#FFFFFF' : 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }}>
                <T style={{ color: language === code ? C.primary : '#fff', fontSize: 11, fontWeight: '800' }}>{label}</T>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={S.heroIdentity}>
          <View style={S.heroTitleWrap}>
            <View style={S.datePill}><Ionicons name="calendar-outline" size={14} color="#EAF1FF" /><T style={{ color: '#EAF1FF', fontSize: 12, fontWeight: '700' }}>{longDate(t)}</T></View>
            <T style={{ color: '#fff', fontSize: 23, fontWeight: '900', marginTop: 8 }}>حسابداری پارکینگ</T>
            <T style={{ color: '#D7E5FF', fontSize: 12, marginTop: 4 }}>مدیریت درآمد، مصارف و موجودی</T>
          </View>
          <View style={S.logo}>
            <Ionicons name="calculator" size={72} color="#fff" />
            <View style={S.logoGlow} />
          </View>
        </View>
        <View style={S.totalBox}>
          <T style={{ color: '#BFD3FF', fontSize: 12 }}>مجموع موجودی ({cn(main)})</T>
          <T style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4 }}>
            {fmt(totalMain)} <T style={{ color: '#BFD3FF', fontSize: 14 }}>{cn(main)}</T>
          </T>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: -8 }}>
        <View style={{ flexDirection: ROW, gap: 10 }}>
          <BalanceCard title="صندوق نقدی" icon="wallet" color={C.primary} soft={C.primarySoft} bal={balances.cash} currencies={data.currencies.filter((c) => c.code === 'AFN')} />
          <BalanceCard title="موجودی نزد صرافی" icon="swap-horizontal" color={C.violet} soft={C.violetSoft} bal={balances.exchange} currencies={data.currencies.filter((c) => c.code === 'AFN')} />
        </View>

        <SectionTitle title="ثبت فوری" />
        <View style={{ flexDirection: ROW, gap: 10 }}>
          {['income', 'expense', 'transfer'].map((k) => (
            <TouchableOpacity key={k} activeOpacity={0.8} onPress={() => onAdd(k)} style={[S.quick, { backgroundColor: TYPE_META[k].soft }]}>
              <Ionicons name={TYPE_META[k].icon} size={26} color={TYPE_META[k].color} />
              <T style={{ color: TYPE_META[k].color, fontWeight: '800', fontSize: 12.5, textAlign: 'center' }}>{TYPE_META[k].label}</T>
            </TouchableOpacity>
          ))}
        </View>

        <SectionTitle title="مجموع معاملات (افغانی)" />
        <Card style={{ padding: 15, marginBottom: 10, backgroundColor: '#EEF4FF', borderColor: '#BFD2FF' }}>
          <T style={{ color: C.primaryDark, fontSize: 12, fontWeight: '700' }}>مجموع درآمد و مصارف این ماه</T>
          <T style={{ color: C.primaryDark, fontSize: 23, fontWeight: '900', marginTop: 5 }}>{fmt(sum.inc + sum.exp)} افغانی</T>
        </Card>
        <View style={{ flexDirection: ROW, gap: 10 }}>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>مجموع درآمد</T>
            <T style={{ color: C.green, fontWeight: '800', fontSize: 16, marginTop: 4 }}>{fmt(sum.inc)}</T>
          </Card>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>مجموع مصارف</T>
            <T style={{ color: C.red, fontWeight: '800', fontSize: 16, marginTop: 4 }}>{fmt(sum.exp)}</T>
          </Card>
          <Card style={{ flex: 1, padding: 12 }}>
            <T style={{ color: C.muted, fontSize: 12 }}>فایده خالص</T>
            <T style={{ color: sum.inc - sum.exp < 0 ? C.red : C.primary, fontWeight: '800', fontSize: 16, marginTop: 4 }}>
              {fmt(sum.inc - sum.exp)}
            </T>
          </Card>
        </View>

        <SectionTitle title="آخرین معاملات" action="دیدن همه" onAction={() => setTab('tx')} />
        {sorted.length === 0 ? (
          <Card>
            <Empty icon="receipt-outline" text={'هنوز معامله‌ای ثبت نشده است.\nاز دکمه‌های «ثبت فوری» شروع کنید.'} />
          </Card>
        ) : (
          sorted.slice(0, 5).map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} />)
        )}
      </View>
    </ScrollView>
  );
}


export { Home };
