import React, { useMemo, useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Modal, Image, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, fmt, toFa, todayJ, longDate, useCur } from '../constants';
import { T, Card, Empty, SectionTitle, TxItem } from '../components';

function Home({ isAdmin = false, data, balances, sorted, onAdd, onEdit, onDelete, setTab, onMenuSelect, language, onLanguageChange, appTitle = 'حسابداری پارکینگ', homeSubtitle = 'سامانه مدیریت حساب‌ها', homeBackground = '', theme = 'blue', isDark = false, iconStyle = 'classic', profile = { name: 'مدیر پارکینگ', photo: '', note: '' }, managementMenuSignal = 0, homeTabSignal = 0, onManagementMenuOpened }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { if (managementMenuSignal > 0) { setMenuOpen(true); if (onManagementMenuOpened) onManagementMenuOpened(); } }, [managementMenuSignal]);
  useEffect(() => { if (homeTabSignal > 0) setMenuOpen(false); }, [homeTabSignal]);
  const main = data.mainCurrency;
  const t = todayJ();
  const locale = language === 'en' ? 'en-US' : language === 'ar' ? 'ar' : language === 'ps' ? 'ps-AF' : 'fa-AF';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date());
  const themePalettes = { blue: { page:'#F3F7FE',card:'#FFFFFF',text:'#0F172A',muted:'#64748B',border:'#E2E8F0',hero:'#0752B8' }, green:{page:'#F0FAF5',card:'#FFFFFF',text:'#123329',muted:'#5D756B',border:'#D7E9DF',hero:'#07865B'}, purple:{page:'#F7F4FD',card:'#FFFFFF',text:'#24183B',muted:'#716681',border:'#E5DDF0',hero:'#7042C5'}, amber:{page:'#FFFAF1',card:'#FFFFFF',text:'#3B2818',muted:'#806B55',border:'#F0DEC6',hero:'#C56A12'}, dark:{page:'#0B1220',card:'#172033',text:'#F1F5F9',muted:'#A8B4C5',border:'#334155',hero:'#172554'}, light:{page:'#FAFFFE',card:'#FFFFFF',text:'#18312F',muted:'#647B78',border:'#DDEBE8',hero:'#0F766E'} };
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
  const totalMain = (balances.cash[main] || 0) + (balances.exchange[main] || 0) + (balances.bank[main] || 0);
  const homeTransactions = useMemo(() => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const recent = sorted.filter((tx) => Number(tx.createdAt) >= cutoff);
    return recent.length > 0 ? recent : sorted.slice(0, 5);
  }, [sorted]);
  const menuItems = [
    { title: 'لیست کامل درآمد', sub: 'مشاهده و ویرایش تمام درآمدها', icon: 'trending-up-outline', color: '#16A36A', soft: '#E8F7EF', action: 'income' },
    { title: 'لیست کامل مصارف', sub: 'مشاهده و ویرایش تمام مصارف', icon: 'wallet-outline', color: '#E05A54', soft: '#FCEFED', action: 'expense' },
    { title: 'لیست انتقالات مالی', sub: 'مشاهده انتقال‌های بانکی و صرافی', icon: 'swap-horizontal-outline', color: '#7042C5', soft: '#F1ECFC', action: 'transfer' },
    { title: 'لیست کامل معاملات', sub: 'فهرست یک‌جای تمام معاملات', icon: 'receipt-outline', color: '#2878C8', soft: '#EAF3FC', action: 'tx' },
    { title: 'گزارشات', sub: 'گزارش‌گیری و بررسی عملکرد حساب‌ها', icon: 'bar-chart-outline', color: '#0F8B8D', soft: '#E7F7F6', action: 'rep' },
    { title: 'قرض و طلب', sub: 'ثبت قرض دادن، قرض گرفتن و بازپرداخت‌ها', icon: 'hand-left-outline', color: '#0875D1', soft: '#EAF3FC', action: 'loans' },
    { title: 'حساب شخصی ' + (profile.name || 'مدیر'), sub: 'ثبت جداگانه درآمد و مصارف شخصی مدیر', icon: 'person-circle-outline', color: '#0F8B8D', soft: '#E7F7F6', action: 'manager' },
    { title: 'امنیت حساب کاربری', sub: 'تغییر رمز عبور و ایمیل مدیر', icon: 'shield-checkmark-outline', color: '#0875D1', soft: '#EAF3FC', action: 'changePassword' },
    { title: 'اطلاعات و راهنمای استفاده', sub: 'آموزش مفصل همه بخش‌ها و نحوه استفاده کاربران', icon: 'book-outline', color: '#0F8B8D', soft: '#E7F7F6', action: 'guide' },
    { title: 'تنظیمات', sub: 'تنظیم ظاهر و نمایه استفاده‌کننده', icon: 'settings-outline', color: '#536579', soft: '#EEF2F6', action: 'set' },
    ...(isAdmin ? [{ title: 'مدیریت کاربران', sub: 'ایجاد حساب، تغییر رمز و تعیین اعتبار کاربران', icon: 'people-outline', color: '#0875D1', soft: '#EAF3FC', action: 'users' }] : []),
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
    const soft = isDark ? ({ '#13A34A': '#123B32', '#6039C8': '#2A2142', '#E3343F': '#3B2028', '#0875D1': '#123047' }[color] || palette.card) : ({ '#13A34A': '#E8F6EE', '#6039C8': '#F0EBFC', '#E3343F': '#FCECEE', '#0875D1': '#EAF3FC' }[color] || palette.card);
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
      <ScrollView style={{ flex: 1, backgroundColor: palette.page }} contentContainerStyle={{ paddingTop: 10, paddingBottom: 104 }} showsVerticalScrollIndicator={false} decelerationRate="fast" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={true}>
        <View style={{ marginHorizontal: 10, marginTop: 4, aspectRatio: 16 / 9, borderRadius: 27, overflow: 'hidden', backgroundColor: '#123B70', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, justifyContent: 'space-between', elevation: 9, shadowColor: '#0B3478', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}>
          {homeBackground ? <Image source={{ uri: homeBackground }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} /> : null}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: homeBackground ? 'rgba(0,20,45,0.42)' : 'transparent' }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: -78, right: -42, width: 220, height: 220, borderRadius: 110, backgroundColor: '#2676B9', opacity: homeBackground ? 0.12 : 0.58 }} />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: -115, left: -38, width: 260, height: 260, borderRadius: 130, backgroundColor: '#0B2851', opacity: homeBackground ? 0.12 : 0.78 }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 68, left: 92, width: 92, height: 92, borderRadius: 46, backgroundColor: '#4B9ACB', opacity: homeBackground ? 0.05 : 0.16 }} />
          <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 30 }}>
            <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={{ color: '#FFE8A3', fontSize: 20, fontWeight: '900', textAlign: 'center', letterSpacing: 0.2, textShadowColor: 'rgba(0,0,0,0.88)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 7 }}>بسم الله الرحمن الرحیم</T>
          </View>
          <View style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 1, paddingBottom: 1 }}>
            <View style={{ width: 46, height: 3, borderRadius: 3, backgroundColor: '#E7C46F', marginBottom: 9 }} />
            <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={{ color: '#FFFFFF', fontSize: 23, fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.88)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 7 }}>{appTitle || 'حسابداری پارکینگ'}</T>
            {homeSubtitle ? <T numberOfLines={2} style={{ color: '#D9EAF8', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 6, lineHeight: 20, textShadowColor: 'rgba(0,0,0,0.88)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }}>{homeSubtitle}</T> : null}
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <TouchableOpacity onPress={() => setTab('set')} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="نمایه استفاده‌کننده" style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, maxWidth: '58%', backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 2, paddingHorizontal: 0, elevation: 0 }}>
              {profile.photo && !profile.photo.startsWith('blob:') ? <Image source={{ uri: profile.photo }} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 0, backgroundColor: 'transparent' }} /> : <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={25} color="#FFFFFF" /></View>}
              <T numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900', maxWidth: 112, textShadowColor: 'rgba(0,0,0,0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}>{profile.name || 'مدیر پارکینگ'}</T>
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'flex-start', paddingLeft: 8 }}>
              <T numberOfLines={1} style={{ color: '#D9EAF8', fontSize: 11, fontWeight: '700' }}>{weekday}</T>
              <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: '#FFE8A3', fontSize: 12, fontWeight: '900', marginTop: 3 }}>{longDate(t)}</T>
            </View>
          </View>
        </View>


        <View style={{ paddingHorizontal: 15 }}>
          <View style={{ marginTop: 4, marginBottom: 18 }}>
            <SectionTitle title="عملیات اصلی" />
            <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
              {action('income', 'ثبت درآمد', 'wallet', '#13A34A', () => onAdd('income'))}
              {action('expense', 'ثبت مصارف', 'receipt', '#E3343F', () => onAdd('expense'))}
              {action('transfer', 'انتقالات مالی', 'swap-horizontal', '#6039C8', () => onAdd('transfer'))}
              {action('loans', 'قرض و طلب', 'hand-left', '#0875D1', () => go('loans'))}
            </View>
          </View>
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
            {tile('تمام درآمدها', sum.inc, 'download', '#0875D1', 'از آغاز ثبت اطلاعات')}
            {tile('تمام مصارف', sum.exp, 'receipt', '#E3343F', 'از آغاز ثبت اطلاعات')}
            {tile('موجودی صندوق', balances.cash[main] || 0, 'wallet', '#13A34A', cn(main))}
            {tile('موجودی صرافی', balances.exchange[main] || 0, 'swap-horizontal', '#6039C8', cn(main))}
            {tile('موجودی بانک', balances.bank[main] || 0, 'business', '#0875D1', cn(main))}
          </View>
          {profile.note ? (
            <View style={{ marginTop: 17, marginBottom: 16, padding: 16, borderRadius: 19, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, borderRightWidth: 4, borderRightColor: palette.hero, elevation: 3, shadowColor: '#12345A', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
              <T style={{ color: palette.text, fontSize: 13.5, lineHeight: 23, textAlign: 'center' }}>{profile.note}</T>
            </View>
          ) : null}
          <SectionTitle title="آخرین معاملات" action="مشاهده همه" onAction={() => go('tx')} />
          {sorted.length === 0 ? (
            <View style={{ backgroundColor: palette.card, borderRadius: 16, borderWidth: 1, borderColor: palette.border }}><Empty icon="receipt-outline" text={'هنوز معامله‌ای ثبت نشده است.\nاز دکمه‌های ثبت سریع شروع کنید.'} /></View>
          ) : homeTransactions.map((tx) => <TxItem key={tx.id} t={tx} onEdit={onEdit} onDelete={onDelete} hideSigns />)}

        </View>
      </ScrollView>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,20,45,0.55)', justifyContent: 'flex-start', paddingTop: Math.max(insets.top, 12) + 12, paddingBottom: Math.max(insets.bottom, 12) + 12, paddingHorizontal: 14 }}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ backgroundColor: palette.card, borderRadius: 18, padding: 11, elevation: 18, maxHeight: Dimensions.get('window').height - Math.max(insets.top, 12) - Math.max(insets.bottom, 12) - 48, flexShrink: 1 }}>
            <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <T style={{ color: palette.text, fontSize: 17, fontWeight: '900' }}>فهرست مدیریت</T>
              <TouchableOpacity onPress={() => setMenuOpen(false)} style={{ padding: 5 }}><Ionicons name="close-circle" size={24} color={C.muted} /></TouchableOpacity>
            </View>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 4 }} showsVerticalScrollIndicator={true} keyboardShouldPersistTaps="handled" nestedScrollEnabled decelerationRate="fast" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={true}>
              {menuItems.map((item, index) => (
                <TouchableOpacity key={item.action} activeOpacity={0.7} onPress={() => go(item.action)} style={{ flexDirection: ROW, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 7, borderTopWidth: index === 0 ? 0 : 1, borderColor: palette.border, gap: 12, minHeight: item.action === 'transfer' ? 70 : 57 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: isDark ? ({ income: '#123B32', expense: '#3B2028', transfer: '#2A2142', tx: '#123047', rep: '#123B3B', password: '#3A2D18', changePassword: '#123047', set: '#263244', logout: '#3B2028' }[item.action] || '#263244') : item.soft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={item.icon} size={20} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T numberOfLines={item.action === 'transfer' ? 2 : 1} style={{ color: palette.text, fontWeight: '800', fontSize: 12.5, lineHeight: 18 }}>{item.title}</T>
                    <T style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>{item.sub}</T>
                  </View>
                  <Ionicons name="chevron-back" size={17} color="#94A3B8" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export { Home };