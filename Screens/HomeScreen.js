import React, { useMemo, useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Modal, Image, ImageBackground } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, fmt, toFa, todayJ, longDate, useCur } from '../constants';
import { T, Card, Empty, SectionTitle, TxItem } from '../components';

function Home({ data, balances, sorted, onAdd, onEdit, onDelete, setTab, onMenuSelect, language, onLanguageChange, theme = 'blue', isDark = false, iconStyle = 'classic', profile = { name: 'مدیر پارکینگ', photo: '', note: '' }, managementMenuSignal = 0, homeTabSignal = 0, onManagementMenuOpened }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { if (managementMenuSignal > 0) { setMenuOpen(true); if (onManagementMenuOpened) onManagementMenuOpened(); } }, [managementMenuSignal]);
  useEffect(() => { if (homeTabSignal > 0) setMenuOpen(false); }, [homeTabSignal]);
  const main = data.mainCurrency;
  const t = todayJ();
  const locale = language === 'en' ? 'en-US' : language === 'ar' ? 'ar' : language === 'ps' ? 'ps-AF' : 'fa-AF';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date());
  const themePalettes = { blue: { page:'#F3F7FE',card:'#FFFFFF',text:'#0F172A',muted:'#64748B',border:'#E2E8F0',hero:'#0752B8' }, green:{page:'#F0FAF5',card:'#FFFFFF',text:'#123329',muted:'#5D756B',border:'#D7E9DF',hero:'#07865B'}, purple:{page:'#F7F4FD',card:'#FFFFFF',text:'#24183B',muted:'#716681',border:'#E5DDF0',hero:'#7042C5'}, dark:{page:'#0B1220',card:'#172033',text:'#F1F5F9',muted:'#A8B4C5',border:'#334155',hero:'#172554'}, light:{page:'#FAFFFE',card:'#FFFFFF',text:'#18312F',muted:'#647B78',border:'#DDEBE8',hero:'#0F766E'} };
  const palette = isDark ? themePalettes.dark : (themePalettes[theme] || themePalettes.blue);
  const iconName = (name) => iconStyle === 'outline' ? (name.endsWith('-outline') ? name : name + '-outline') : iconStyle === 'rounded' ? name.replace('-outline','') : iconStyle === 'minimal' || iconStyle === 'colorful' ? name.replace('-outline','') : name;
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
  const dailyRecords = sorted.filter((item) => item.date === t && (item.type === 'income' || item.type === 'expense'));
  const dailyIncome = dailyRecords.filter((item) => item.type === 'income').reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const dailyExpense = dailyRecords.filter((item) => item.type === 'expense').reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const menuItems = [
    { title: 'لیست کامل درآمد', sub: 'مشاهده و ویرایش تمام درآمدها', icon: 'trending-up-outline', color: '#16A36A', soft: '#E8F7EF', action: 'income' },
    { title: 'لیست کامل مصارف', sub: 'مشاهده و ویرایش تمام مصارف', icon: 'wallet-outline', color: '#E05A54', soft: '#FCEFED', action: 'expense' },
    { title: 'لیست معاملات صرافی', sub: 'مشاهده پرداخت‌ها و دریافت‌های صرافی', icon: 'swap-horizontal-outline', color: '#7042C5', soft: '#F1ECFC', action: 'transfer' },
    { title: 'لیست کامل معاملات', sub: 'فهرست یک‌جای تمام معاملات', icon: 'receipt-outline', color: '#2878C8', soft: '#EAF3FC', action: 'tx' },
    { title: 'گزارشات', sub: 'گزارش‌گیری و بررسی عملکرد حساب‌ها', icon: 'bar-chart-outline', color: '#0F8B8D', soft: '#E7F7F6', action: 'rep' },
    { title: 'تغییر رمز', sub: 'تغییر رمز ورود به برنامه', icon: 'lock-closed-outline', color: '#B7791F', soft: '#FFF5E5', action: 'password' },
    { title: 'تنظیمات', sub: 'تنظیم زبان، ظاهر و مشخصات کاربر', icon: 'settings-outline', color: '#536579', soft: '#EEF2F6', action: 'set' },
    { title: 'خروج از حساب کاربری', sub: 'خروج امن از حساب کاربری', icon: 'log-out-outline', color: '#C24141', soft: '#FCEEEF', action: 'logout' },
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
        <Ionicons name={iconName(icon)} size={iconStyle === 'minimal' ? 21 : 24} color={color} />
      </View>
      <T style={{ color, fontSize: 19, fontWeight: '900', marginTop: 9 }}>{fmt(amount)}</T>
      <T style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>{caption}</T>
    </View>
  );
  const action = (key, label, icon, color, onPress) => {
    const soft = { '#13A34A': '#E8F6EE', '#6039C8': '#F0EBFC', '#E3343F': '#FCECEE', '#0875D1': '#EAF3FC' }[color] || palette.card;
    return (
      <TouchableOpacity key={key} activeOpacity={0.82} onPress={onPress} style={{ width: '48.5%', minHeight: 88, borderRadius: 19, paddingHorizontal: 12, paddingVertical: 12, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 11, backgroundColor: soft, borderWidth: 1, borderColor: soft, borderRightWidth: 4, borderRightColor: color, elevation: 2, shadowColor: '#17365F', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={iconName(icon)} size={iconStyle === 'minimal' ? 23 : 26} color={color} />
        </View>
        <T style={{ color: palette.text, fontSize: 13, fontWeight: '900', flexShrink: 1 }}>{label}</T>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <ScrollView style={{ flex: 1, backgroundColor: palette.page }} contentContainerStyle={{ paddingTop: 10, paddingBottom: 18 }} showsVerticalScrollIndicator={false}>
        <ImageBackground source={require('../assets/parking-header-bg.jpg')} imageStyle={{ borderRadius: 25, opacity: 1 }} resizeMode="cover" style={{ marginHorizontal: 10, marginTop: 4, borderRadius: 25, overflow: 'hidden', backgroundColor: palette.hero, paddingHorizontal: 15, paddingTop: Math.max(insets.top, 8) + 7, paddingBottom: 15, elevation: 8, shadowColor: '#0B3478', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(255,255,255,0.24)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <TouchableOpacity onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="منوی مدیریت" style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.82)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={iconName('menu')} size={22} color="#17324D" />
            </TouchableOpacity>
            <T style={{ color: '#17324D', fontSize: 15, fontWeight: '900', textAlign: 'right' }}>بسم الله الرحمن الرحیم</T>
          </View>
          <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={{ color: '#17324D', fontSize: 18, fontWeight: '900', textAlign: 'center', width: '100%', marginBottom: 12 }}>سیستم حسابداری پارکینگ</T>
          <View style={{ alignSelf: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.78)', borderRadius: 16, paddingVertical: 7, paddingHorizontal: 10, minWidth: 66, maxWidth: '42%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' }}>
            {profile.photo ? <Image source={{ uri: profile.photo }} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#FFFFFF' }} /> : <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={20} color="#17324D" /></View>}
            <T numberOfLines={1} style={{ color: '#17324D', fontSize: 11.5, fontWeight: '800', marginTop: 4, maxWidth: 120, textAlign: 'center' }}>{profile.name || 'مدیر پارکینگ'}</T>
          </View>
        </ImageBackground>

        <View style={{ marginHorizontal: 17, marginTop: -1, marginBottom: 14, paddingVertical: 15, paddingHorizontal: 14, borderRadius: 17, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 10, elevation: 2 }}>
          <Ionicons name="calendar" size={21} color={C.primary} />
          <T style={{ color: palette.text, fontSize: 14, fontWeight: '800' }}>{weekday}، {longDate(t)}</T>
        </View>

        <View style={{ paddingHorizontal: 15 }}>
          <View style={{ marginTop: 4, marginBottom: 18 }}>
            <SectionTitle title="عملیات اصلی" />
            <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
              {action('income', 'ثبت درآمد', 'wallet', '#13A34A', () => onAdd('income'))}
              {action('transfer', 'ثبت صرافی', 'swap-horizontal', '#6039C8', () => onAdd('transfer'))}
              {action('expense', 'ثبت مصارف', 'receipt', '#E3343F', () => onAdd('expense'))}
              {action('list', 'لیست درآمدها', 'list', '#0875D1', () => go('income'))}
            </View>
          </View>
          <View style={{ marginBottom: 16 }}>
            <SectionTitle title="سوابق روزانه" />
            <View style={{ flexDirection: ROW, gap: 8, marginBottom: 9 }}>
              <View style={{ flex: 1, backgroundColor: '#E8F6EE', borderRadius: 11, padding: 10 }}>
                <T style={{ color: '#16834B', fontSize: 11 }}>درآمد امروز ({fmt(dailyIncome)})</T>
                <T style={{ color: '#16834B', fontSize: 12, fontWeight: '800' }}>{toFa(dailyRecords.filter((item) => item.type === 'income').length)} رکارد</T>
              </View>
              <View style={{ flex: 1, backgroundColor: '#FCECEE', borderRadius: 11, padding: 10 }}>
                <T style={{ color: '#D33D48', fontSize: 11 }}>مصارف امروز ({fmt(dailyExpense)})</T>
                <T style={{ color: '#D33D48', fontSize: 12, fontWeight: '800' }}>{toFa(dailyRecords.filter((item) => item.type === 'expense').length)} رکارد</T>
              </View>
            </View>
            {dailyRecords.length ? dailyRecords.map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} />) : <View style={{ backgroundColor: palette.card, borderRadius: 14, borderWidth: 1, borderColor: palette.border }}><Empty icon="calendar-outline" text="امروز هنوز درآمد یا مصرفی ثبت نشده است." /></View>}
          </View>
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
            {tile('موجودی صندوق', balances.cash[main] || 0, 'wallet', '#13A34A', cn(main))}
            {tile('موجودی صرافی', balances.exchange[main] || 0, 'swap-horizontal', '#6039C8', cn(main))}
            {tile('تمام درآمدها', sum.inc, 'download', '#0875D1', 'از آغاز ثبت اطلاعات')}
            {tile('تمام مصارف', sum.exp, 'receipt', '#E3343F', 'از آغاز ثبت اطلاعات')}
          </View>
          {profile.note ? (
            <View style={{ marginTop: 17, marginBottom: 16, padding: 16, borderRadius: 19, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, borderRightWidth: 4, borderRightColor: palette.hero, elevation: 3, shadowColor: '#12345A', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
              <T style={{ color: palette.text, fontSize: 13.5, lineHeight: 23, textAlign: 'center' }}>{profile.note}</T>
            </View>
          ) : null}
          <SectionTitle title="آخرین معاملات" action="مشاهده همه" onAction={() => go('tx')} />
          {sorted.length === 0 ? (
            <View style={{ backgroundColor: palette.card, borderRadius: 16, borderWidth: 1, borderColor: palette.border }}><Empty icon="receipt-outline" text={'هنوز معامله‌ای ثبت نشده است.\nاز دکمه‌های ثبت سریع شروع کنید.'} /></View>
          ) : sorted.slice(0, 5).map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} />)}

        </View>
      </ScrollView>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,20,45,0.55)', justifyContent: 'flex-start', paddingTop: insets.top + 48, paddingHorizontal: 14 }}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ backgroundColor: palette.card, borderRadius: 18, padding: 11, elevation: 18 }}>
            <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <T style={{ color: C.primaryDark, fontSize: 17, fontWeight: '900' }}>منوی مدیریت</T>
              <TouchableOpacity onPress={() => setMenuOpen(false)} style={{ padding: 5 }}><Ionicons name="close-circle" size={24} color={C.muted} /></TouchableOpacity>
            </View>
            {menuItems.map((item, index) => (
              <TouchableOpacity key={item.action} activeOpacity={0.7} onPress={() => go(item.action)} style={{ flexDirection: ROW, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 7, borderTopWidth: index === 0 ? 0 : 1, borderColor: palette.border, gap: 12 }}>
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: item.soft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }}>{item.title}</T>
                  <T style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>{item.sub}</T>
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
