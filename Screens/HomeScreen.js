import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, fmt, todayJ, longDate, useCur } from '../constants';
import { T, Card, Empty, SectionTitle, TxItem } from '../components';

function Home({ data, balances, sorted, onAdd, onEdit, onDelete, setTab, onMenuSelect, language, onLanguageChange }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const main = data.mainCurrency;
  const t = todayJ();
  const weekday = new Intl.DateTimeFormat('fa-AF', { weekday: 'long' }).format(new Date());
  const palette = darkMode
    ? { page: '#101827', card: '#1D293B', text: '#F1F5F9', muted: '#A8B4C5', border: '#334155' }
    : { page: '#F3F6FC', card: '#FFFFFF', text: '#172033', muted: '#64748B', border: '#E5EAF2' };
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
  const tile = (label, amount, icon, color, caption) => (
    <View style={{ width: '48.5%', minHeight: 112, borderRadius: 19, padding: 13, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, elevation: 2, shadowColor: '#1D3F8F', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={{ color: palette.text, fontSize: 13, fontWeight: '800' }}>{label}</T>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <T style={{ color, fontSize: 19, fontWeight: '900', marginTop: 9 }}>{fmt(amount)}</T>
      <T style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>{caption}</T>
    </View>
  );
  const action = (key, label, icon, color, onPress) => (
    <TouchableOpacity key={key} activeOpacity={0.82} onPress={onPress} style={{ width: '48.5%', minHeight: 76, borderRadius: 17, paddingHorizontal: 10, paddingVertical: 12, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: color, elevation: 3, shadowColor: color, shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } }}>
      <Ionicons name={icon} size={27} color="#fff" />
      <T style={{ color: '#fff', fontSize: 13, fontWeight: '900', flexShrink: 1 }}>{label}</T>
    </TouchableOpacity>
  );

  return (
    <>
      <ScrollView style={{ flex: 1, backgroundColor: palette.page }} contentContainerStyle={{ paddingTop: 10, paddingBottom: 18 }} showsVerticalScrollIndicator={false}>
        <View style={{ marginHorizontal: 10, marginTop: 4, borderRadius: 25, backgroundColor: '#0752B8', paddingHorizontal: 18, paddingTop: Math.max(insets.top, 8) + 8, paddingBottom: 20, elevation: 8, shadowColor: '#0B3478', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="منوی اصلی" style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="menu" size={29} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 6 }}>
              <T style={{ color: '#fff', fontSize: 20, fontWeight: '900', textAlign: 'center' }}>سیستم حسابداری پارکینگ</T>
              <T style={{ color: '#DCEAFF', fontSize: 12, marginTop: 4 }}>مدیریت هوشمند و مطمئن</T>
            </View>
            <TouchableOpacity onPress={() => setDarkMode((v) => !v)} accessibilityRole="button" accessibilityLabel={darkMode ? 'فعال‌کردن حالت روز' : 'فعال‌کردن حالت شب'} style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.17)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={darkMode ? 'sunny' : 'moon'} size={23} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ marginHorizontal: 17, marginTop: -1, marginBottom: 14, paddingVertical: 15, paddingHorizontal: 14, borderRadius: 17, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 10, elevation: 2 }}>
          <Ionicons name="calendar" size={21} color={C.primary} />
          <T style={{ color: palette.text, fontSize: 14, fontWeight: '800' }}>{weekday}، {longDate(t)}</T>
        </View>

        <View style={{ paddingHorizontal: 15 }}>
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
            {tile('موجودی صندوق', balances.cash[main] || 0, 'wallet', '#159447', 'افغانی')}
            {tile('موجودی صرافی', balances.exchange[main] || 0, 'swap-horizontal', '#1264CF', 'افغانی')}
            {tile('جمع درآمدها', sum.inc, 'download', '#079B8B', 'تمام درآمدها')}
            {tile('جمع مصارف', sum.exp, 'upload', '#D93445', 'تمام مصارف')}
          </View>

          <View style={{ marginTop: 18 }}>
            <SectionTitle title="عملیات اصلی" />
            <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
              {action('income', 'ثبت درآمد', 'wallet', '#13A34A', () => onAdd('income'))}
              {action('expense', 'ثبت مصارف', 'receipt', '#E3343F', () => onAdd('expense'))}
              {action('transfer', 'ثبت معامله صرافی', 'cash', '#6039C8', () => onAdd('transfer'))}
              {action('list', 'لیست معاملات', 'search', '#0875D1', () => go('tx'))}
            </View>
          </View>

          <View style={{ marginTop: 17, padding: 15, borderRadius: 19, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, elevation: 2 }}>
            <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
              <T style={{ color: palette.text, fontSize: 15, fontWeight: '900' }}>گزارشات سریع</T>
              <TouchableOpacity onPress={() => go('rep')} style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                <Ionicons name="bar-chart" size={17} color={C.primary} />
                <T style={{ color: C.primary, fontSize: 12, fontWeight: '800' }}>مشاهده همه</T>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: ROW, justifyContent: 'space-between' }}>
              {[
                ['calendar', 'گزارش روزانه'],
                ['stats-chart', 'گزارش شرکا'],
                ['people', 'گزارش ماهانه'],
                ['star', 'گزارش صرافی'],
              ].map(([icon, label], i) => (
                <TouchableOpacity key={label} onPress={() => go('rep')} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: i === 3 ? '#FFF5D9' : '#E6F0FF', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={icon} size={23} color={i === 3 ? '#E7A900' : C.primary} />
                  </View>
                  <T style={{ color: palette.text, fontSize: 10, fontWeight: '700', textAlign: 'center' }}>{label}</T>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <SectionTitle title="آخرین معاملات" action="مشاهده همه" onAction={() => go('tx')} />
          {sorted.length === 0 ? (
            <View style={{ backgroundColor: palette.card, borderRadius: 16, borderWidth: 1, borderColor: palette.border }}><Empty icon="receipt-outline" text={'هنوز معامله‌ای ثبت نشده است.\nاز دکمه‌های ثبت سریع شروع کنید.'} /></View>
          ) : sorted.slice(0, 5).map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} />)}
        </View>
      </ScrollView>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,20,45,0.55)', justifyContent: 'flex-start', paddingTop: insets.top + 48, paddingHorizontal: 14 }}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ backgroundColor: palette.card, borderRadius: 20, padding: 14, elevation: 18 }}>
            <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <T style={{ color: C.primaryDark, fontSize: 17, fontWeight: '900' }}>منوی مدیریت</T>
              <TouchableOpacity onPress={() => setMenuOpen(false)} style={{ padding: 5 }}><Ionicons name="close-circle" size={24} color={C.muted} /></TouchableOpacity>
            </View>
            {menuItems.map((item, index) => (
              <TouchableOpacity key={item.action} activeOpacity={0.7} onPress={() => go(item.action)} style={{ flexDirection: ROW, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 9, borderTopWidth: index === 0 ? 0 : 1, borderColor: palette.border, gap: 12 }}>
                <View style={{ width: 39, height: 39, borderRadius: 12, backgroundColor: '#E6F0FF', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.icon} size={20} color={C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }}>{item.title}</T>
                  <T style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>{item.sub}</T>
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
