import React, { useState, useEffect, useMemo, useRef, useContext } from 'react';
import { AuthGate, AuthContext } from './auth/AuthGate';
import { supabase } from './auth/supabaseClient';
import { View, StatusBar, ActivityIndicator, TouchableOpacity, StyleSheet, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LanguageContext } from './i18n';
import { C, ROW, TYPE_META, KEY, normalize, uid, sortTx, calcBalances, txInfo, faDate, CurCtx, applyNumberStyle } from './constants';
import { S, refreshStyles } from './styles';
import { T, ConfirmOverlay, TabBar } from './components';
import { Home } from './Screens/HomeScreen';
import { Transactions } from './Screens/TransactionsScreen';
import { TxForm } from './Screens/TransactionForm';
import { Reports } from './Screens/ReportsScreen';
import { PhotoArchive } from './Screens/PhotoArchiveScreen';
import { Settings, BackupScreen, PasswordSettings } from './Screens/SettingsScreen';
import { Loans } from './Screens/LoansScreen';
import { ManagerLedger } from './Screens/ManagerLedgerScreen';
import { GuideScreen } from './Screens/GuideScreen';
import { UserManagementScreen } from './Screens/UserManagementScreen';
import { PremiumScreen } from './Screens/PremiumScreen';

function Main() {
  const { session, profile: authProfile, signOut, openPinSettings, pinEnabled } = useContext(AuthContext);
  const [cloudBackupStatus, setCloudBackupStatus] = useState('');
  const [cloudSyncMode, setCloudSyncMode] = useState('checking');
  const cloudSyncUser = useRef(null);
  const [cloudBackupInterval, setCloudBackupInterval] = useState(-1);
  const latestDataRef = useRef(null);
  const backupBusyRef = useRef(false);
  const cloudSyncEstablishedRef = useRef(false);
  const [data, setData] = useState(null);
  const userStorageKey = session?.user?.id ? `${KEY}:${session.user.id}` : null;
  latestDataRef.current = data;
  const [language, setLanguage] = useState('fa');
  const [theme, setTheme] = useState('blue');
  const [isDark, setIsDark] = useState(false);
  const [numberStyle, setNumberStyle] = useState('fa');
  const [iconStyle, setIconStyle] = useState('classic');
  const [profile, setProfile] = useState({ name: 'مدیر پارکینگ', photo: '', note: '' });
  const [appTitle, setAppTitle] = useState('حسابداری پارکینگ');
  const [companyName, setCompanyName] = useState('پارکینگ');
  const [showBismillah, setShowBismillah] = useState(true);
  const [homeSubtitle, setHomeSubtitle] = useState('سامانه مدیریت حساب‌ها');
  const [homeBackground, setHomeBackground] = useState('');
  const [tab, setTab] = useState('home');
  const navigationStack = useRef([]);
  const [transactionFilter, setTransactionFilter] = useState('all');
  const [transactionListType, setTransactionListType] = useState(null);
  const [form, setForm] = useState(null);
  const [sessionRecords, setSessionRecords] = useState([]);
  const [sheet, setSheet] = useState(false);
  const [managementMenuSignal, setManagementMenuSignal] = useState(0);
  const [homeTabSignal, setHomeTabSignal] = useState(0);
  const [openBackupSection, setOpenBackupSection] = useState(false);
  const openBackup = () => { navigationStack.current.push({ tab, reopenMenu: false }); setTab('backup'); };
  const openManagementMenu = () => { setTab('home'); setManagementMenuSignal((n) => n + 1); };
  const backToPrevious = () => {
    const previous = navigationStack.current.pop();
    if (!previous) {
      setManagementMenuSignal(0);
      setTab('home');
      return;
    }
    setTab(previous.tab);
    if (previous.reopenMenu) setManagementMenuSignal((n) => n + 1);
    else if (previous.tab === 'home') setManagementMenuSignal(0);
  };
  const handleTabChange = (next) => {
    if (next === 'home') {
      navigationStack.current = [];
      setManagementMenuSignal(0);
      setHomeTabSignal((n) => n + 1);
    } else {
      if (next !== tab) navigationStack.current.push({ tab, reopenMenu: false });
    }
    setTab(next);
  };
  const handleMenuSelect = (next) => {
    navigationStack.current.push({ tab: 'home', reopenMenu: true });
    if (next === 'guide') { setTab('guide'); return; }
    if (['income','expense','transfer'].includes(next)) { setTransactionFilter(next); setTransactionListType(next); setTab('tx'); return; }
    if (next === 'tx') { setTransactionFilter('all'); setTransactionListType(null); setTab('tx'); return; }
    if (next === 'rep' || next === 'loans' || next === 'manager') { setTab(next); return; }
  };
  const [dlg, setDlg] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    if (!session?.user?.id) return undefined;
    let cancelled = false;
    setData(null);
    (async () => {
      try {
        const scopedKey = `${KEY}:${session.user.id}`;
        let raw = await AsyncStorage.getItem(scopedKey);
        // Migrate the existing local ledger only into the original administrator account.
        if (!raw && authProfile?.role === 'admin') {
          const legacyRaw = await AsyncStorage.getItem(KEY);
          if (legacyRaw) {
            raw = legacyRaw;
            await AsyncStorage.setItem(scopedKey, legacyRaw);
          }
        }
        const savedLanguage = await AsyncStorage.getItem('parking_accounting_language');
        const savedTheme = await AsyncStorage.getItem('parking_accounting_theme');
        const savedAppearance = await AsyncStorage.getItem('parking_accounting_appearance');
        const savedNumberStyle = await AsyncStorage.getItem('parking_accounting_number_style');
        const savedIcons = await AsyncStorage.getItem('parking_accounting_icons');
        const savedProfile = await AsyncStorage.getItem('parking_accounting_profile');
        const savedAppTitle = await AsyncStorage.getItem('parking_accounting_app_title');
        const savedCompanyName = await AsyncStorage.getItem('parking_accounting_company_name');
        const savedBismillah = await AsyncStorage.getItem('parking_accounting_show_bismillah');
        const savedHomeSubtitle = await AsyncStorage.getItem('parking_accounting_home_subtitle');
        const savedHomeBackground = await AsyncStorage.getItem('parking_accounting_home_background');
        const savedBackupInterval = await AsyncStorage.getItem('parking_accounting_cloud_backup_interval');
        const parsedBackupInterval = savedBackupInterval === null ? -1 : Number(savedBackupInterval);
        setCloudBackupInterval([-1,0,1,60,1440,10080,43200].includes(parsedBackupInterval) ? parsedBackupInterval : -1);
        setLanguage(savedLanguage && ['fa','en'].includes(savedLanguage) ? savedLanguage : 'fa');
        setAppTitle(savedAppTitle || 'حسابداری پارکینگ');
        setCompanyName(savedCompanyName === null ? 'پارکینگ' : savedCompanyName);
        setHomeSubtitle(savedHomeSubtitle === null ? 'سامانه مدیریت حساب‌ها' : savedHomeSubtitle);
        setHomeBackground(savedHomeBackground || '');
        setShowBismillah(savedBismillah !== 'false');
        if (savedTheme && ['blue','green','purple','amber','light'].includes(savedTheme)) setTheme(savedTheme);
        if (savedAppearance === 'dark') setIsDark(true);
        const initialNumberStyle = savedNumberStyle === 'en' ? 'en' : 'fa';
        setNumberStyle(initialNumberStyle);
        applyNumberStyle(initialNumberStyle);
        if (savedIcons && ['classic','outline','rounded','colorful','minimal'].includes(savedIcons)) setIconStyle(savedIcons);
        if (savedProfile) { try { const parsedProfile = JSON.parse(savedProfile); setProfile({ name: String(parsedProfile.name || 'مدیر پارکینگ'), photo: String(parsedProfile.photo || '').startsWith('blob:') ? '' : String(parsedProfile.photo || ''), note: String(parsedProfile.note || '') }); } catch (_) {} }
        if (!cancelled) setData(normalize(raw ? JSON.parse(raw) : null));
      } catch (e) {
        console.warn('خطا در خواندن اطلاعات ذخیره‌شده:', e);
        if (!cancelled) setData(normalize(null));
      }
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id]);
  const palettes = { blue: ['#1D4ED8','#1E3A8A','#EAF1FF','#F3F7FE','#FFFFFF','#0F172A','#64748B','#E2E8F0'], green: ['#07865B','#075B43','#E4F7EF','#F0FAF5','#FFFFFF','#123329','#5D756B','#D7E9DF'], purple: ['#7042C5','#48258C','#F0EAFE','#F7F4FD','#FFFFFF','#24183B','#716681','#E5DDF0'], amber: ['#C56A12','#85420C','#FFF0D9','#FFFAF1','#FFFFFF','#3B2818','#806B55','#F0DEC6'], light: ['#0F766E','#134E4A','#E6FFFB','#FAFFFE','#FFFFFF','#18312F','#647B78','#DDEBE8'], dark: ['#3B82F6','#172554','#1E293B','#0B1220','#172033','#F1F5F9','#A8B4C5','#334155'] };
  applyNumberStyle(numberStyle);
  const colors = isDark ? palettes.dark : (palettes[theme] || palettes.blue);
  C.primary=colors[0]; C.primaryDark=colors[1]; C.primarySoft=colors[2]; C.bg=colors[3]; C.card=colors[4]; C.text=colors[5]; C.muted=colors[6]; C.border=colors[7]; C.isDark=isDark;
  C.green = isDark ? '#34D399' : '#059669'; C.greenSoft = isDark ? '#123B32' : '#E7F8F1'; C.red = isDark ? '#F87171' : '#DC2626'; C.redSoft = isDark ? '#3B2028' : '#FDECEC'; C.violet = isDark ? '#B69CFF' : '#7C3AED'; C.violetSoft = isDark ? '#2A2142' : '#F1EAFE'; C.sky = isDark ? '#38BDF8' : '#0284C7'; C.skySoft = isDark ? '#123047' : '#E0F2FE';
  refreshStyles();

  const notify = (msg, kind = 'ok') => {
    setToast({ msg, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  const saveCloudBackup = async () => {
    if (!session?.user?.id || !data) {
      notify('ابتدا وارد حساب کاربری شوید.', 'error');
      return;
    }
    setCloudBackupStatus('در حال ذخیره پشتیبان ابری...');
    const { error } = await supabase
      .from('user_backups')
      .upsert({
        user_id: session.user.id,
        payload: data,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
    if (error) {
      setCloudBackupStatus('ذخیره پشتیبان ابری ناموفق بود.');
      notify('پشتیبان ابری ذخیره نشد. اتصال اینترنت را بررسی کنید.', 'error');
      return;
    }
    cloudSyncEstablishedRef.current = true;
    setCloudSyncMode('active');
    setCloudBackupStatus('آخرین پشتیبان ابری با موفقیت ذخیره شد؛ همگام‌سازی خودکار فعال است.');
    notify('نسخه پشتیبان در حساب ابری شما ذخیره شد.');
  };

  const restoreCloudBackup = async () => {
    if (!session?.user?.id) {
      notify('ابتدا وارد حساب کاربری شوید.', 'error');
      return;
    }
    setCloudBackupStatus('در حال بررسی پشتیبان ابری...');
    const { data: backupRecord, error } = await supabase
      .from('user_backups')
      .select('payload,updated_at')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (error) {
      setCloudBackupStatus('خواندن پشتیبان ابری ناموفق بود.');
      notify('دریافت پشتیبان ابری انجام نشد. اتصال اینترنت را بررسی کنید.', 'error');
      return;
    }
    if (!backupRecord?.payload || !Array.isArray(backupRecord.payload.transactions)) {
      setCloudBackupStatus('هنوز پشتیبان ابری برای این حساب ثبت نشده است.');
      notify('برای این حساب هنوز نسخه پشتیبان ابری وجود ندارد.', 'error');
      return;
    }
    setDlg({
      title: 'بازیابی پشتیبان ابری',
      message: 'با بازیابی، اطلاعات فعلی این دستگاه با نسخه پشتیبان ابری جایگزین می‌شود. پیش از ادامه، مطمئن شوید اطلاعات فعلی را جداگانه ذخیره کرده‌اید.',
      confirmText: 'بازیابی و جایگزینی',
      danger: true,
      onConfirm: () => {
        setData(normalize(backupRecord.payload));
        cloudSyncEstablishedRef.current = true;
        setCloudSyncMode('active');
        setCloudBackupStatus('پشتیبان ابری بازیابی شد؛ همگام‌سازی خودکار فعال است.');
        notify('اطلاعات پشتیبان ابری بازیابی شد.');
      },
    });
    setCloudBackupStatus('پشتیبان ابری پیدا شد؛ تأیید بازیابی لازم است.');
  };

  useEffect(() => {
    if (!data || !userStorageKey) return;
    AsyncStorage.setItem(userStorageKey, JSON.stringify(data)).catch((e) => {
      console.warn('خطا در ذخیره اطلاعات:', e);
      notify('ذخیره اطلاعات در حافظه گوشی ناموفق بود. لطفاً فوراً پشتیبان بگیرید.', 'error');
    });
  }, [data, userStorageKey]);

  // On first sign-in, never overwrite an existing cloud backup automatically.
  // If there is no cloud backup yet, create the first one and enable automatic sync.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!data || !userId || cloudSyncUser.current === userId) return;
    cloudSyncUser.current = userId;
    let cancelled = false;
    setCloudSyncMode('checking');
    setCloudBackupStatus('در حال بررسی پشتیبان حساب...');
    (async () => {
      const { data: existing, error } = await supabase
        .from('user_backups')
        .select('updated_at')
        .eq('user_id', userId)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setCloudSyncMode('paused');
        setCloudBackupStatus('بررسی پشتیبان ابری ناموفق بود؛ اطلاعات فقط روی دستگاه ذخیره می‌شود.');
        return;
      }
      if (existing) {
        setCloudSyncMode('conflict');
        const stamp = existing.updated_at ? new Date(existing.updated_at).toLocaleString() : '';
        setCloudBackupStatus('برای این حساب پشتیبان ابری موجود است' + (stamp ? '؛ آخرین ذخیره: ' + stamp : '') + '. برای جلوگیری از حذف اطلاعات، بازیابی یا ذخیره ابری را خودتان انتخاب کنید.');
        return;
      }
      const { error: firstSaveError } = await supabase
        .from('user_backups')
        .upsert({ user_id: userId, payload: data, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (cancelled) return;
      if (firstSaveError) {
        setCloudSyncMode('paused');
        setCloudBackupStatus('ساخت نخستین پشتیبان ابری انجام نشد؛ از دکمه ذخیره ابری استفاده کنید.');
      } else {
        cloudSyncEstablishedRef.current = true;
        setCloudSyncMode('active');
        setCloudBackupStatus('پشتیبان ابری فعال شد؛ تغییرات بعدی به‌صورت خودکار همگام می‌شود.');
      }
    })();
    return () => { cancelled = true; };
  }, [!!data, session?.user?.id]);

  // Once the first backup is established (or the user explicitly chooses restore/save),
  // keep the cloud copy current without sending a request for every keystroke.
  useEffect(() => {
    if (!data || !session?.user?.id || cloudSyncMode !== 'active' || cloudBackupInterval !== -1) return undefined;
    const timer = setTimeout(async () => {
      const { error } = await supabase
        .from('user_backups')
        .upsert({
          user_id: session.user.id,
          payload: data,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
      if (error) {
        setCloudSyncMode('paused');
        setCloudBackupStatus('همگام‌سازی ابری انجام نشد؛ اطلاعات محلی محفوظ است و پس از اتصال دوباره تلاش می‌شود.');
      } else {
        cloudSyncEstablishedRef.current = true;
        setCloudBackupStatus('پشتیبان ابری به‌روز است.');
      }
    }, 1400);
    return () => clearTimeout(timer);
  }, [data, session?.user?.id, cloudSyncMode, cloudBackupInterval]);

  useEffect(() => {
    if (!session?.user?.id || cloudSyncMode !== 'active' || cloudBackupInterval <= 0) return undefined;
    const userId = session.user.id;
    const timer = setInterval(async () => {
      if (backupBusyRef.current || !latestDataRef.current) return;
      backupBusyRef.current = true;
      try {
        const { error } = await supabase.from('user_backups').upsert({ user_id: userId, payload: latestDataRef.current, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (error) setCloudSyncMode('paused');
        else cloudSyncEstablishedRef.current = true;
        setCloudBackupStatus(error ? 'پشتیبان‌گیری دوره‌ای ناموفق بود؛ اطلاعات محلی محفوظ است و دوباره تلاش می‌شود.' : 'پشتیبان ابری طبق زمان‌بندی به‌روز شد.');
      } finally { backupBusyRef.current = false; }
    }, cloudBackupInterval * 60 * 1000);
    return () => clearInterval(timer);
  }, [session?.user?.id, cloudSyncMode, cloudBackupInterval]);

  // Retry cloud synchronization after connectivity returns. Local data remains the source of truth offline.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !data || cloudSyncMode !== 'paused' || cloudBackupInterval === 0) return undefined;
    let busy = false;
    const retrySync = async () => {
      if (busy || AppState.currentState !== 'active' || !latestDataRef.current) return;
      busy = true;
      try {
        if (!cloudSyncEstablishedRef.current) {
          const { data: existing, error: checkError } = await supabase
            .from('user_backups')
            .select('updated_at')
            .eq('user_id', userId)
            .maybeSingle();
          if (checkError) return;
          if (existing) {
            setCloudSyncMode('conflict');
            setCloudBackupStatus('برای این حساب پشتیبان ابری موجود است؛ برای جلوگیری از حذف اطلاعات، بازیابی یا ذخیره ابری را خودتان انتخاب کنید.');
            return;
          }
        }
        const { error } = await supabase.from('user_backups').upsert({
          user_id: userId,
          payload: latestDataRef.current,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
        if (error) {
          setCloudBackupStatus('اینترنت هنوز آماده همگام‌سازی نیست؛ اطلاعات روی گوشی محفوظ است و دوباره تلاش می‌شود.');
        } else {
          cloudSyncEstablishedRef.current = true;
          setCloudSyncMode('active');
          setCloudBackupStatus('اینترنت وصل شد؛ اطلاعات محلی با پشتیبان ابری همگام شد.');
        }
      } finally {
        busy = false;
      }
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') retrySync();
    });
    const timer = setInterval(retrySync, 20000);
    retrySync();
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [session?.user?.id, !!data, cloudSyncMode, cloudBackupInterval]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const cn = useMemo(() => {
    const map = {};
    (data ? data.currencies : []).forEach((c) => (map[c.code] = c.name));
    return (code) => map[code] || code;
  }, [data]);

  const sorted = useMemo(() => (data ? sortTx(data.transactions) : []), [data]);
  const balances = useMemo(() => calcBalances(data ? data.transactions : [], undefined, data ? data.loans : []), [data]);

  if (!data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  const saveTx = (tx) => {
    const exists = data.transactions.some((t) => t.id === tx.id);
    setSessionRecords((items) => {
      const prior = items.find((item) => item.id === tx.id);
      if (prior) return items.map((item) => item.id === tx.id ? { ...tx } : item);
      return exists ? items : [...items, { ...tx }];
    });
    setData((d) => ({
      ...d,
      transactions: exists ? d.transactions.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...d.transactions],
    }));
    // هنگام ثبت جدید، همان فرم باز می‌ماند؛ هنگام ویرایش، فرم به حالت ثبت جدید برمی‌گردد.
    if (exists) setForm({ type: tx.type, editing: null, key: uid() });
    notify(exists ? 'تغییرات ذخیره شد.' : `${TYPE_META[tx.type].label} با موفقیت ثبت شد.`);
  };
  const addPhoto = async (photo) => {
    const id = uid();
    let uri = photo.uri;
    let base64 = null;
    if (Platform.OS === 'web') {
      base64 = photo.base64 || null;
      if (base64) uri = 'data:image/jpeg;base64,' + base64;
    } else {
      try {
        const target = (FileSystem.documentDirectory || '') + 'accounting-photo-' + id + '.jpg';
        await FileSystem.copyAsync({ from: photo.uri, to: target });
        uri = target;
      } catch (error) {
        base64 = photo.base64 || null;
        if (base64) uri = 'data:image/jpeg;base64,' + base64;
        else throw error;
      }
    }
    setData((d) => ({ ...d, photos: [...(d.photos || []), { id, type: photo.type, title: photo.title, createdAt: photo.createdAt || Date.now(), uri, base64 }] }));
    notify('تصویر در دفترچهٔ تصاویر ذخیره شد.');
  };
  const deleteTx = (t) => {
    setSessionRecords((items) => items.filter((item) => item.id !== t.id));
    setData((d) => ({ ...d, transactions: d.transactions.filter((x) => x.id !== t.id) }));
    notify('معامله حذف شد.');
  };
  const askDelete = (t) => {
    const info = txInfo(t, cn);
    setDlg({
      title: 'حذف معامله',
      message: `«${info.title}» مورخ ${faDate(t.date)} حذف شود؟ این کار قابل بازگشت نیست.`,
      confirmText: 'حذف',
      danger: true,
      onConfirm: () => deleteTx(t),
    });
  };
  const openAdd = (type) => {
    setSheet(false);
    setSessionRecords([]);
    setForm({ type, editing: null, key: uid() });
  };
  const openEdit = (t) => { setSessionRecords([]); setForm({ type: t.type, editing: t, key: t.id }); };
  const closeForm = () => { setForm(null); setSessionRecords([]); };

  return (
    <LanguageContext.Provider value={language}>
    <CurCtx.Provider value={cn}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" backgroundColor={C.primaryDark} />
        <View style={{ flex: 1 }}>
          {tab === 'home' && <Home isAdmin={authProfile?.role === 'admin'} data={data} balances={balances} sorted={sorted} onAdd={openAdd} onEdit={openEdit} onDelete={askDelete} setTab={setTab} theme={theme} isDark={isDark} iconStyle={iconStyle} profile={profile} appTitle={appTitle} homeSubtitle={homeSubtitle} homeBackground={homeBackground} managementMenuSignal={managementMenuSignal} homeTabSignal={homeTabSignal} onMenuSelect={handleMenuSelect} onManagementMenuOpened={() => setManagementMenuSignal(0)} language={language} />}
          {tab === 'tx' && <Transactions showBismillah={showBismillah} companyName={companyName} data={data} sorted={sorted} onEdit={openEdit} onDelete={askDelete} initialFilter={transactionFilter} listType={transactionListType} onBack={backToPrevious} notify={notify} allTransactions={transactionFilter === "all"} balances={balances} />}
          {tab === 'rep' && <Reports showBismillah={showBismillah} companyName={companyName} data={data} setData={setData} balances={balances} notify={notify} onBack={backToPrevious} onOpenLoans={() => { navigationStack.current.push({ tab: 'rep', reopenMenu: false }); setTab('loans'); }} />}
          {tab === 'loans' && <Loans reportOnly={navigationStack.current.length > 0 && navigationStack.current[navigationStack.current.length - 1]?.tab === 'rep'} showBismillah={showBismillah} companyName={companyName} data={data} setData={setData} balances={balances} notify={notify} confirm={setDlg} onBack={backToPrevious} />}
          {tab === 'managerLoans' && <Loans personal managerTitle={'حساب شخصی ' + String((profile && profile.name) || 'مدیر').trim()} showBismillah={showBismillah} companyName={companyName} data={data} setData={setData} balances={balances} notify={notify} confirm={setDlg} onBack={backToPrevious} onOpenManagerLedger={() => { navigationStack.current.push({ tab: 'managerLoans', reopenMenu: false }); setTab('manager'); }} />}
          {tab === 'manager' && <ManagerLedger showBismillah={showBismillah} data={data} setData={setData} notify={notify} confirm={setDlg} onBack={backToPrevious} profile={profile} onOpenLoans={() => { navigationStack.current.push({ tab: 'manager', reopenMenu: false }); setTab('managerLoans'); }} />}
          {tab === 'backup' && <BackupScreen data={data} setData={setData} userEmail={authProfile?.email || session?.user?.email || ''} cloudBackupInterval={cloudBackupInterval} onCloudBackupIntervalChange={(next) => { const value = [-1,0,1,60,1440,10080,43200].includes(Number(next)) ? Number(next) : -1; setCloudBackupInterval(value); AsyncStorage.setItem('parking_accounting_cloud_backup_interval', String(value)).catch(() => notify('ذخیره زمان‌بندی پشتیبان انجام نشد.', 'error')); }} cloudBackupStatus={cloudBackupStatus} onCloudBackup={saveCloudBackup} onCloudRestore={restoreCloudBackup} notify={notify} confirm={setDlg} onBack={backToPrevious} />}
          {tab === 'guide' && <GuideScreen onBack={backToPrevious} />}
          {tab === 'users' && authProfile?.role === 'admin' && <UserManagementScreen onBack={backToPrevious} notify={notify} />}
          {tab === 'premium' && <PremiumScreen userId={session?.user?.id} isAdmin={authProfile?.role === 'admin'} onBack={backToPrevious} notify={notify} />}
          {tab === 'password' && <PasswordSettings mode='password' userEmail={authProfile?.email || session?.user?.email || ''} language={language} onBack={backToPrevious} />}
          {tab === 'email' && <PasswordSettings mode='email' userEmail={authProfile?.email || session?.user?.email || ''} language={language} onBack={backToPrevious} />}
          {tab === 'set' && <Settings pinEnabled={pinEnabled} onOpenPinSettings={openPinSettings} isAdmin={authProfile?.role === 'admin'} onOpenPremium={() => { navigationStack.current.push({ tab: 'set', reopenMenu: false }); setTab('premium'); }} onOpenUsers={() => { navigationStack.current.push({ tab: 'set', reopenMenu: false }); setTab('users'); }} onOpenPassword={() => { navigationStack.current.push({ tab: 'set', reopenMenu: false }); setTab('password'); }} onOpenEmail={() => { navigationStack.current.push({ tab: 'set', reopenMenu: false }); setTab('email'); }} onLogout={signOut} onOpenBackup={openBackup} openBackupSection={openBackupSection} onBackupSectionOpened={() => setOpenBackupSection(false)} data={data} userEmail={authProfile?.email || session?.user?.email || ''} cloudBackupInterval={cloudBackupInterval} onCloudBackupIntervalChange={(next) => { const value = [-1,0,1,60,1440,10080,43200].includes(Number(next)) ? Number(next) : -1; setCloudBackupInterval(value); AsyncStorage.setItem('parking_accounting_cloud_backup_interval', String(value)).catch(() => notify('ذخیره زمان‌بندی پشتیبان انجام نشد.', 'error')); }} cloudBackupStatus={cloudBackupStatus} onCloudBackup={saveCloudBackup} onCloudRestore={restoreCloudBackup} setData={setData} notify={notify} confirm={setDlg} onBack={backToPrevious} backLabel='بازگشت' showBismillah={showBismillah} onBismillahChange={(next) => { setShowBismillah(!!next); AsyncStorage.setItem('parking_accounting_show_bismillah', next ? 'true' : 'false').catch(() => {}); }} companyName={companyName} onCompanyNameChange={(next) => { const clean = String(next || '').slice(0, 60); setCompanyName(clean); AsyncStorage.setItem('parking_accounting_company_name', clean).catch(() => {}); }} appTitle={appTitle} onAppTitleChange={(next) => { const clean = String(next || '').slice(0, 40); setAppTitle(clean); AsyncStorage.setItem('parking_accounting_app_title', clean).catch(() => {}); }} homeSubtitle={homeSubtitle} onHomeSubtitleChange={(next) => { const clean = String(next || '').slice(0, 80); setHomeSubtitle(clean); if (clean) AsyncStorage.setItem('parking_accounting_home_subtitle', clean).catch(() => {}); else AsyncStorage.removeItem('parking_accounting_home_subtitle').catch(() => {}); }} homeBackground={homeBackground} onHomeBackgroundChange={(next) => { setHomeBackground(next || ''); if (next) AsyncStorage.setItem('parking_accounting_home_background', next).catch(() => notify('ذخیره تصویر پس‌زمینه انجام نشد.', 'error')); else AsyncStorage.removeItem('parking_accounting_home_background').catch(() => {}); }} language={language} onLanguageChange={(next) => { setLanguage(next); AsyncStorage.setItem('parking_accounting_language', next).catch(() => {}); }} theme={theme} onThemeChange={(next) => { setTheme(next); AsyncStorage.setItem('parking_accounting_theme', next).catch(() => {}); }} isDark={isDark} onAppearanceChange={(next) => { setIsDark(next); AsyncStorage.setItem('parking_accounting_appearance', next ? 'dark' : 'day').catch(() => {}); }} numberStyle={numberStyle} onNumberStyleChange={(next) => { const value = next === 'en' ? 'en' : 'fa'; setNumberStyle(value); applyNumberStyle(value); AsyncStorage.setItem('parking_accounting_number_style', value).catch(() => {}); }} iconStyle={iconStyle} onIconStyleChange={(next) => { setIconStyle(next); AsyncStorage.setItem('parking_accounting_icons', next).catch(() => {}); }} profile={profile} onProfileChange={(next) => { setProfile(next); AsyncStorage.setItem('parking_accounting_profile', JSON.stringify(next)).catch(() => {}); }} />}
        </View>
        <TabBar tab={tab} setTab={handleTabChange} onPlus={() => setSheet(true)} onManagement={openManagementMenu} onBackup={openBackup} />

        {sheet ? (
          <View style={[S.overlay, { justifyContent: 'flex-end', padding: 0 }]}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSheet(false)} />
            <View style={S.sheet}>
              <View style={{ alignSelf: 'center', width: 44, height: 4, borderRadius: 2, backgroundColor: C.border, marginBottom: 14 }} />
              <T style={{ fontSize: 16, fontWeight: '800', marginBottom: 14 }}>چه چیزی ثبت می‌کنید؟</T>
              <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 10 }}>
                {[
                  ['income', 'ثبت درآمد', 'عواید روزانه پارکینگ'],
                  ['expense', 'ثبت مصارف', 'مصارف و هزینه‌ها'],
                  ['transfer', 'انتقالات مالی', 'انتقال پول بین صندوق، بانک و صرافی'],
                ].map(([k, l, d]) => (
                  <TouchableOpacity key={k} activeOpacity={0.85} onPress={() => openAdd(k)} style={[S.sheetItem, { backgroundColor: TYPE_META[k].soft }]}>
                    <Ionicons name={TYPE_META[k].icon} size={28} color={TYPE_META[k].color} />
                    <T style={{ color: TYPE_META[k].color, fontWeight: '800', marginTop: 6 }}>{l}</T>
                    <T style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>{d}</T>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {form ? <TxForm key={form.key} initialType={form.type} editing={form.editing} data={data} sessionRecords={sessionRecords} onAddPhoto={addPhoto} onSave={saveTx} onClose={closeForm} onEdit={openEdit} onDelete={deleteTx} onSessionTypeChange={() => setSessionRecords([])} onAddCategory={(kind, name) => setData((d) => { const key = kind === "income" ? "incomeCats" : "expenseCats"; const current = d[key] || []; if (current.some((item) => String(item).trim().toLocaleLowerCase() === name.toLocaleLowerCase())) return d; return { ...d, [key]: [...current, name].sort((x, y) => x.localeCompare(y, "fa")) }; })} /> : null}

        <ConfirmOverlay dlg={dlg} onClose={() => setDlg(null)} />
        {toast ? (
          <View pointerEvents="none" style={[S.toast, { backgroundColor: toast.kind === 'error' ? C.red : C.primaryDark }]}>
            <Ionicons name={toast.kind === 'error' ? 'alert-circle' : 'checkmark-circle'} size={20} color="#fff" />
            <T style={{ color: '#fff', flex: 1, fontSize: 13 }}>{toast.msg}</T>
          </View>
        ) : null}
      </SafeAreaView>
    </CurCtx.Provider>
    </LanguageContext.Provider>
  );
}

class WebRuntimeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('Application render failed:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, padding: 22, justifyContent: 'center', backgroundColor: '#FFF7ED' }}>
          <T style={{ color: '#9A3412', fontSize: 20, fontWeight: '900', marginBottom: 12 }}>خطای اجرای برنامه</T>
          <T style={{ color: '#7C2D12', fontSize: 14, lineHeight: 22 }}>{String(this.state.error && this.state.error.message ? this.state.error.message : this.state.error)}</T>
          <T style={{ color: '#7C2D12', fontSize: 12, marginTop: 14 }}>این پیام برای شناسایی خطای نسخهٔ پیش‌نمایش است. اطلاعات ذخیره‌شده پاک نشده است.</T>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [iconsLoaded, iconsError] = useFonts(Ionicons.font);
  if (!iconsLoaded && !iconsError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F7FE' }}>
        <ActivityIndicator size="large" color="#1D4ED8" />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <WebRuntimeErrorBoundary>
        <AuthGate><Main /></AuthGate>
      </WebRuntimeErrorBoundary>
    </SafeAreaProvider>
  );
}

