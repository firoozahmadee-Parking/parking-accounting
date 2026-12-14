import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, fmt, todayJ, longDate, useCur, toFa } from '../constants';
import { S } from '../styles';
import { T, Card, Empty, SectionTitle, TxItem } from '../components';

function BalanceCard({ title, icon, color, soft, bal, currencies }) {
  const rows = currencies.filter((c) => Math.abs(bal[c.code] || 0) > 0.004);
  const total = currencies.reduce((sum, c) => sum + (bal[c.code] || 0), 0);
  return (
    <Card style={{ flex: 1, minWidth: 0, padding: 13 }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <View style={[S.smallIcon, { backgroundColor: soft }]}>
          <Ionicons name={icon} size={19} color={color} />
        </View>
        <T style={{ flex: 1, fontWeight: '800', fontSize: 12.5 }}>{title}</T>
      </View>
      <T style={{ color: C.text, fontSize: 18, fontWeight: '900' }}>{fmt(total)}</T>
      <T style={{ color: C.muted, fontSize: 11, marginTop: 3 }}>افغانی</T>
      {rows.length > 1 ? rows.slice(1).map((c) => (
        <T key={c.code} style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>{c.name}: {fmt(bal[c.code] || 0)}</T>
      )) : null}
    </Card>
  );
}

function Home({ data, balances, sorted, onAdd, onEdit, onDelete, setTab, onMenuSelect, language, onLanguageChange }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const main = data.mainCurrency;
  const t = todayJ();
  const sum = useMemo(() => {
    let inc = 0, exp = 0, transfer = 0;
    data.transactions.forEach((x) => {
      if (x.currency && x.currency !== main) return;
      const amount = Number(x.amount) || 0;
      if (x.type === 'income') inc += amount;
      if (x.type === 'expense') exp += amount;
      if (x.type === 'transfer') transfer += amount;
    });
    return { inc, exp, transfer };
  }, [data.transactions, main]);
  const totalMain = (balances.cash[main] || 0) + (balances.exchange[main] || 0);
  const menuItems = [
    { title: 'تمام معاملات', sub: 'فهرست کامل درآمد، مصارف و صرافی', icon: 'list-outline', action: 'tx' },
    { title: 'لیست کامل درآمد', sub: 'مشاهده و ویرایش درآمدها', icon: 'trending-up-outline', action: 'income' },
    { title: 'لیست کامل مصارف', sub: 'مشاهده و ویرایش مصارف', icon: 'trending-down-outline', action: 'expense' },
    { title: 'لیست کامل صرافی', sub: 'پرداخت و دریافت از صرافی', icon: 'swap-horizontal-outline', action: 'transfer' },
    { title: 'گزارشات و جستجو', sub: 'گزارش‌گیری و جستجوی معاملات', icon: 'bar-chart-outline', action: 'rep' },
    { title: 'تنظیمات و پشتیبان', sub: 'زبان، دسته‌بندی و نسخه پشتیبان', icon: 'settings-outline', action: 'set' },
  ];
  const go = (action) => {
    setMenuOpen(false);
    if (onMenuSelect) onMenuSelect(action);
    else setTab(action === 'income' || action === 'expense' || action === 'transfer' ? 'tx' : action);
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingTop: 10, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={[S.hero, { marginHorizontal: 10, borderRadius: 26, paddingTop: Math.max(insets.top, 8) + 8, paddingBottom: 22 }]}>
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
            <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
              {[['fa','فا'],['en','EN'],['ar','ع']].map(([code,label]) => (
                <TouchableOpacity key={code} onPress={() => onLanguageChange(code)} style={{ paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9, backgroundColor: language === code ? '#FFFFFF' : 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }}>
                  <T style={{ color: language === code ? C.primary : '#fff', fontSize: 11, fontWeight: '800' }}>{label}</T>
                </TouchableOpacity>
              ))}
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="باز کردن منو" onPress={() => setMenuOpen(true)} style={{ marginLeft: 4, width: 36, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="menu" size={23} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 12, paddingVertical: 7 }}>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <View style={S.datePill}>
                <Ionicons name="calendar-outline" size={14} color="#EAF1FF" />
                <T style={{ color: '#EAF1FF', fontSize: 12, fontWeight: '700' }}>{longDate(t)}</T>
              </View>
              <T style={{ color: '#fff', fontSize: 23, fontWeight: '900', marginTop: 9 }}>حسابداری پارکینگ</T>
              <T style={{ color: '#D7E5FF', fontSize: 12, marginTop: 4 }}>سامانه مدیریت حساب‌ها</T>
            </View>
            <View style={{ width: 104, height: 96, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="car-sport" size={53} color="#fff" />
              <View style={{ position: 'absolute', bottom: 12, right: 15, left: 15, height: 5, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.25)' }} />
            </View>
          </View>

          <View style={{ marginTop: 15, padding: 16, borderRadius: 18, backgroundColor: 'rgba(5,24,72,0.23)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.17)' }}>
            <T style={{ color: '#D6E4FF', fontSize: 12, fontWeight: '700' }}>مجموع موجودی فعلی</T>
            <View style={{ flexDirection: ROW, alignItems: 'baseline', gap: 8, marginTop: 5 }}>
              <T style={{ color: '#fff', fontSize: 29, fontWeight: '900' }}>{fmt(totalMain)}</T>
              <T style={{ color: '#D6E4FF', fontSize: 13 }}>{cn(main)}</T>
            </View>
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 13, marginBottom: 10 }} />
            <View style={{ flexDirection: ROW, justifyContent: 'space-between' }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6 }}>
                <Ionicons name="wallet-outline" size={15} color="#D6E4FF" />
                <T style={{ color: '#D6E4FF', fontSize: 11 }}>صندوق: {fmt(balances.cash[main] || 0)}</T>
              </View>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6 }}>
                <Ionicons name="swap-horizontal" size={15} color="#D6E4FF" />
                <T style={{ color: '#D6E4FF', fontSize: 11 }}>صرافی: {fmt(balances.exchange[main] || 0)}</T>
              </View>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: 15, marginTop: 14 }}>
          <SectionTitle title="عملیات اصلی" />
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
            {[
              { k: 'income', label: 'ثبت درآمد', icon: 'wallet', color: '#16A34A' },
              { k: 'expense', label: 'ثبت مصارف', icon: 'receipt', color: '#DC2626' },
              { k: 'transfer', label: 'ثبت معامله صرافی', icon: 'cash', color: '#6D3CC8' },
              { k: 'list', label: 'لیست معاملات', icon: 'search', color: '#0875D1' },
            ].map((item) => (
              <TouchableOpacity
                key={item.k}
                activeOpacity={0.82}
                onPress={() => item.k === 'list' ? go('tx') : onAdd(item.k)}
                style={{ width: '48.5%', minHeight: 78, borderRadius: 17, paddingVertical: 12, paddingHorizontal: 10, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: item.color, elevation: 3, shadowColor: item.color, shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } }}
              >
                <Ionicons name={item.icon} size={27} color="#fff" />
                <T style={{ color: '#fff', fontSize: 13, fontWeight: '900', flexShrink: 1 }}>{item.label}</T>
              </TouchableOpacity>
            ))}
          </View>

          <SectionTitle title="موجودی فعلی" />
          <View style={{ flexDirection: ROW, gap: 10 }}>
            <BalanceCard title="صندوق نقدی" icon="wallet-outline" color={C.primary} soft={C.primarySoft} bal={balances.cash} currencies={data.currencies.filter((c) => c.code === 'AFN')} />
            <BalanceCard title="موجودی نزد صرافی" icon="swap-horizontal" color={C.violet} soft={C.violetSoft} bal={balances.exchange} currencies={data.currencies.filter((c) => c.code === 'AFN')} />
          </View>

          <SectionTitle title="عملکرد ها" />
          <View style={{ flexDirection: ROW, gap: 9 }}>
            <Card style={{ flex: 1, padding: 12 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                <Ionicons name="arrow-down-circle" size={17} color={C.green} />
                <T style={{ color: C.muted, fontSize: 11 }}>تمام درآمد</T>
              </View>
              <T style={{ color: C.green, fontWeight: '900', fontSize: 16, marginTop: 7 }}>{fmt(sum.inc)}</T>
              <T style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>از آغاز ثبت</T>
            </Card>
            <Card style={{ flex: 1, padding: 12 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                <Ionicons name="arrow-up-circle" size={17} color={C.red} />
                <T style={{ color: C.muted, fontSize: 11 }}>تمام مصارف</T>
              </View>
              <T style={{ color: C.red, fontWeight: '900', fontSize: 16, marginTop: 7 }}>{fmt(sum.exp)}</T>
              <T style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>از آغاز ثبت اطلاعات</T>
            </Card>
            <Card style={{ flex: 1, padding: 12 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                <Ionicons name="swap-horizontal" size={17} color={C.violet} />
                <T style={{ color: C.muted, fontSize: 11 }}>تمام صرافی</T>
              </View>
              <T style={{ color: C.violet, fontWeight: '900', fontSize: 16, marginTop: 7 }}>{fmt(sum.transfer)}</T>
              <T style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>مجموع انتقال‌ها</T>
            </Card>
          </View>

          <SectionTitle title="آخرین معاملات" action="مشاهده همه" onAction={() => go('tx')} />
          {sorted.length === 0 ? (
            <Card><Empty icon="receipt-outline" text={'هنوز معامله‌ای ثبت نشده است.\nاز دکمه‌های ثبت سریع شروع کنید.'} /></Card>
          ) : sorted.slice(0, 5).map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} />)}
        </View>
      </ScrollView>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,20,45,0.55)', justifyContent: 'flex-start', paddingTop: insets.top + 48, paddingHorizontal: 14 }}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 14, elevation: 18, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 15, shadowOffset: { width: 0, height: 8 } }}>
            <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <T style={{ color: C.primaryDark, fontSize: 17, fontWeight: '900' }}>منوی مدیریت</T>
              <TouchableOpacity onPress={() => setMenuOpen(false)} style={{ padding: 5 }}><Ionicons name="close-circle" size={24} color={C.muted} /></TouchableOpacity>
            </View>
            {menuItems.map((item, index) => (
              <TouchableOpacity key={item.action} activeOpacity={0.7} onPress={() => go(item.action)} style={{ flexDirection: ROW, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 9, borderTopWidth: index === 0 ? 0 : 1, borderColor: '#EEF2F7', gap: 12 }}>
                <View style={{ width: 39, height: 39, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.icon} size={20} color={C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '800', fontSize: 13.5 }}>{item.title}</T>
                  <T style={{ color: C.muted, fontSize: 11, marginTop: 3 }}>{item.sub}</T>
                </View>
                <Ionicons name="chevron-back" size={17} color="#94A3B8" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}

export { Home };
