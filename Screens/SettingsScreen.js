import React, { useState, useRef, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ScrollView, Modal, TouchableOpacity, Share, Image, Platform, BackHandler, Linking } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, ROW, toFa, normalize, parseJ } from '../constants';
import { S } from '../styles';
import { supabase } from '../auth/supabaseClient';
import { BackButton, T, Card, Btn, Chips, Input } from '../components';

function ListEditor({ title, items, onAdd, onRemove, placeholder, language = 'fa', onInputFocus }) {
  const [v, setV] = useState('');
  const inputRef = useRef(null);
  return (
    <Card style={{ padding: 14, marginBottom: 12 }}>
      <T style={{ fontWeight: '800', marginBottom: 10 }}>{title}</T>
      <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {items.map((it) => (
          <View key={it} style={S.tag}>
            <T style={{ fontSize: 12.5 }}>{it}</T>
            <TouchableOpacity onPress={() => onRemove(it)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={17} color={C.red} />
            </TouchableOpacity>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: ROW, gap: 8 }}>
        <Input ref={inputRef} value={v} onChangeText={setV} onFocus={onInputFocus} placeholder={placeholder} style={{ flex: 1 }} />
        <Btn
          label={language === 'en' ? "Add" : "اضافه کردن"}
          small
          onPress={() => {
            if (onAdd(v.trim())) {
              setV('');
              setTimeout(() => inputRef.current && inputRef.current.focus(), 120);
            }
          }}
        />
      </View>
    </Card>
  );
}


function ImageCropEditor({ request, onCancel, onSave, language = 'fa' }) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [metrics, setMetrics] = useState(null);
  const drag = useRef(null);
  if (Platform.OS !== 'web' || !request) return null;
  const frameWidth = request.aspect === 1 ? 280 : 340;
  const frameHeight = frameWidth / request.aspect;
  const clampOffset = (x, y, z = zoom) => {
    if (!metrics) return { x, y };
    const w = metrics.baseW * z, h = metrics.baseH * z;
    return { x: Math.max(-(w-frameWidth)/2, Math.min((w-frameWidth)/2, x)), y: Math.max(-(h-frameHeight)/2, Math.min((h-frameHeight)/2, y)) };
  };
  const saveCrop = () => {
    const img = new window.Image();
    img.onload = () => {
      const shownW = metrics.baseW * zoom, shownH = metrics.baseH * zoom;
      const left = (frameWidth - shownW) / 2 + offset.x;
      const top = (frameHeight - shownH) / 2 + offset.y;
      const sx = Math.max(0, -left / shownW * img.naturalWidth);
      const sy = Math.max(0, -top / shownH * img.naturalHeight);
      const sw = Math.min(img.naturalWidth - sx, frameWidth / shownW * img.naturalWidth);
      const sh = Math.min(img.naturalHeight - sy, frameHeight / shownH * img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = request.aspect === 1 ? 900 : 1200;
      canvas.height = Math.round(canvas.width / request.aspect);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      onSave(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => onCancel();
    img.src = request.uri;
  };
  return (
    <div style={{ position:'fixed', inset:0, zIndex:99999, background:'rgba(5,12,25,.92)', display:'flex', alignItems:'center', justifyContent:'center', padding:14, direction: language === 'en' ? 'ltr' : 'rtl' }}>
      <div style={{ width:'100%', maxWidth:390, color:'#fff', fontFamily:'sans-serif', textAlign:'center' }}>
        <div style={{ fontSize:18, fontWeight:800, marginBottom:8 }}>{request.kind === 'background' ? (language === 'en' ? 'Adjust Background Image' : 'تنظیم کادر تصویر پس‌زمینه') : (language === 'en' ? 'Adjust Profile Photo' : 'تنظیم کادر عکس مدیر')}</div>
        <div style={{ fontSize:12, opacity:.82, marginBottom:14 }}>{language === 'en' ? 'Drag the image to reposition it and use the slider below to zoom.' : 'با کشیدن تصویر جابه‌جا کنید و با نوار زیر آن بزرگ‌نمایی را تنظیم کنید.'}</div>
        <div
          onPointerDown={(e) => { drag.current = { x:e.clientX, y:e.clientY, ox:offset.x, oy:offset.y }; }}
          onPointerMove={(e) => { if(!drag.current) return; setOffset(clampOffset(drag.current.ox + e.clientX-drag.current.x, drag.current.oy + e.clientY-drag.current.y)); }}
          onPointerUp={() => { drag.current=null; }}
          onPointerCancel={() => { drag.current=null; }}
          onTouchStart={(e) => { const p=e.touches && e.touches[0]; if(p) drag.current={x:p.clientX,y:p.clientY,ox:offset.x,oy:offset.y}; }}
          onTouchMove={(e) => { const p=e.touches && e.touches[0]; if(!p || !drag.current) return; if(e.cancelable) e.preventDefault(); setOffset(clampOffset(drag.current.ox+p.clientX-drag.current.x,drag.current.oy+p.clientY-drag.current.y)); }}
          onTouchEnd={() => { drag.current=null; }}
          onMouseDown={(e) => { drag.current={x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y}; }}
          onMouseMove={(e) => { if(!drag.current || (e.buttons !== undefined && e.buttons === 0)) return; setOffset(clampOffset(drag.current.ox+e.clientX-drag.current.x,drag.current.oy+e.clientY-drag.current.y)); }}
          onMouseUp={() => { drag.current=null; }}
          onMouseLeave={(e) => { if(e.buttons === 0) drag.current=null; }}
          style={{ position:'relative', width:frameWidth, height:frameHeight, maxWidth:'100%', margin:'0 auto', overflow:'hidden', border:'2px solid #fff', borderRadius:request.aspect===1?'50%':12, background:'#263449', touchAction:'none', cursor:'grab', userSelect:'none', WebkitUserSelect:'none' }}>
          <img src={request.uri} draggable="false" onLoad={(e) => { const im=e.currentTarget; const scale=Math.max(frameWidth/im.naturalWidth,frameHeight/im.naturalHeight); setMetrics({ naturalW:im.naturalWidth,naturalH:im.naturalHeight,baseW:im.naturalWidth*scale,baseH:im.naturalHeight*scale }); setOffset({x:0,y:0}); setZoom(1); }} style={{ position:'absolute', left:'50%', top:'50%', width:metrics?metrics.baseW*zoom:'100%', height:metrics?metrics.baseH*zoom:'100%', maxWidth:'none', transform:'translate(-50%,-50%)', pointerEvents:'none', userSelect:'none' }} />
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10, margin:'18px 0' }}>
          <span style={{fontSize:12}}>−</span>
          <input aria-label={language === 'en' ? 'Zoom' : 'بزرگ‌نمایی'} type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e)=>{ const z=Number(e.target.value); setZoom(z); setOffset(o=>clampOffset(o.x,o.y,z)); }} style={{flex:1,accentColor:'#60A5FA'}} />
          <span style={{fontSize:12}}>＋</span>
        </div>
        <div style={{ display:'flex', gap:10 }}>
          <button onClick={saveCrop} disabled={!metrics} style={{flex:1,padding:12,border:0,borderRadius:10,background:'#1976D2',color:'#fff',fontWeight:800}} >{language === 'en' ? 'Confirm & Save' : 'تأیید و ذخیره'}</button>
          <button onClick={onCancel} style={{flex:1,padding:12,border:'1px solid #94A3B8',borderRadius:10,background:'transparent',color:'#fff',fontWeight:700}}>{language === 'en' ? "Cancel" : "انصراف"}</button>
        </div>
      </div>
    </div>
  );
}

function Settings(props) {
  const { notify, confirm, onBack, backLabel = 'Back' } = props;
  const [data, setData] = useState(props.data);
  const [companyName, setCompanyName] = useState(props.companyName || 'پارکینگ');
  const [showBismillah, setShowBismillah] = useState(props.showBismillah !== false);
  const [appTitle, setAppTitle] = useState(props.appTitle || 'حسابداری پارکینگ');
  const [homeSubtitle, setHomeSubtitle] = useState(props.homeSubtitle || 'سامانه مدیریت حساب‌ها');
  const [language, setLanguage] = useState(props.language || 'fa');
  const [theme, setTheme] = useState(props.theme || 'blue');
  const [isDark, setIsDark] = useState(!!props.isDark);
  const [numberStyle, setNumberStyle] = useState(props.numberStyle === 'en' ? 'en' : 'fa');
  const [iconStyle, setIconStyle] = useState(props.iconStyle || 'classic');
  const [profile, setProfile] = useState(props.profile || { name: 'مدیر پارکینگ', photo: '', note: '' });
  const [homeBackground, setHomeBackground] = useState(props.homeBackground || '');
  const [exitPrompt, setExitPrompt] = useState(false);
  const [activeSection, setActiveSection] = useState('menu');
  const [showWhatsAppContact, setShowWhatsAppContact] = useState(true);
  const [showTelegramContact, setShowTelegramContact] = useState(true);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [whatsapp, telegram] = await Promise.all([
          AsyncStorage.getItem('easy_accounting_show_whatsapp_contact'),
          AsyncStorage.getItem('easy_accounting_show_telegram_contact'),
        ]);
        if (!mounted) return;
        setShowWhatsAppContact(whatsapp !== 'false');
        setShowTelegramContact(telegram !== 'false');
      } catch (_) {}
    })();
    return () => { mounted = false; };
  }, []);
  const updateContactVisibility = (channel, visible) => {
    if (channel === 'whatsapp') {
      setShowWhatsAppContact(visible);
      AsyncStorage.setItem('easy_accounting_show_whatsapp_contact', String(visible)).catch(() => notify(language === 'en' ? 'Could not save this setting.' : 'ذخیره تنظیم انجام نشد.', 'error'));
    } else {
      setShowTelegramContact(visible);
      AsyncStorage.setItem('easy_accounting_show_telegram_contact', String(visible)).catch(() => notify(language === 'en' ? 'Could not save this setting.' : 'ذخیره تنظیم انجام نشد.', 'error'));
    }
  };
  const settingsScrollRef = useRef(null);
  const settingsScrollY = useRef(0);
  const handleCategoryInputFocus = () => {
    // On Android, move the focused category field above the soft keyboard.
    setTimeout(() => {
      if (settingsScrollRef.current) {
        settingsScrollRef.current.scrollTo({ y: settingsScrollY.current + 280, animated: true });
      }
    }, 350);
  };
  const backupSectionY = useRef(0);
  const backupScrollPending = useRef(false);
  const scrollToBackupSection = () => {
    if (!backupScrollPending.current || !settingsScrollRef.current || backupSectionY.current <= 0) return;
    settingsScrollRef.current.scrollTo({ y: Math.max(0, backupSectionY.current - 8), animated: true });
    backupScrollPending.current = false;
    if (props.onBackupSectionOpened) props.onBackupSectionOpened();
  };
  useEffect(() => {
    if (!props.openBackupSection) return;
    if (props.onBackupSectionOpened) props.onBackupSectionOpened();
    if (props.onOpenBackup) props.onOpenBackup();
  }, [props.openBackupSection]);
  const initialSnapshot = useRef(JSON.stringify({
    data: props.data, companyName: props.companyName || 'پارکینگ', showBismillah: props.showBismillah !== false, appTitle: props.appTitle || 'حسابداری پارکینگ',
    homeSubtitle: props.homeSubtitle || 'سامانه مدیریت حساب‌ها', language: props.language || 'fa',
    theme: props.theme || 'blue', isDark: !!props.isDark, numberStyle: props.numberStyle === 'en' ? 'en' : 'fa', iconStyle: props.iconStyle || 'classic',
    profile: props.profile || { name: 'مدیر پارکینگ', photo: '', note: '' }, homeBackground: props.homeBackground || ''
  }));
  const currentSnapshot = JSON.stringify({ data, companyName, showBismillah, appTitle, homeSubtitle, language, theme, isDark, numberStyle, iconStyle, profile, homeBackground });
  const hasChanges = currentSnapshot !== initialSnapshot.current;
  const onCompanyNameChange = setCompanyName;
  const onAppTitleChange = setAppTitle;
  const onHomeSubtitleChange = setHomeSubtitle;
  const onLanguageChange = setLanguage;
  const onThemeChange = setTheme;
  const onAppearanceChange = (next) => {
    const value = !!next;
    setIsDark(value);
    if (props.onAppearanceChange) props.onAppearanceChange(value);
  };
  const onNumberStyleChange = (next) => { const value = next === 'en' ? 'en' : 'fa'; setNumberStyle(value); if (props.onNumberStyleChange) props.onNumberStyleChange(value); };
  const onIconStyleChange = setIconStyle;
  const onProfileChange = setProfile;
  const onHomeBackgroundChange = setHomeBackground;
  const saveSettings = () => {
    props.setData(data);
    if (props.onCompanyNameChange) props.onCompanyNameChange(companyName);
    if (props.onBismillahChange) props.onBismillahChange(showBismillah);
    if (props.onAppTitleChange) props.onAppTitleChange(appTitle);
    if (props.onHomeSubtitleChange) props.onHomeSubtitleChange(homeSubtitle);
    if (props.onLanguageChange) props.onLanguageChange(language);
    if (props.onThemeChange) props.onThemeChange(theme);
    if (props.onAppearanceChange) props.onAppearanceChange(isDark);
    if (props.onNumberStyleChange) props.onNumberStyleChange(numberStyle);
    if (props.onIconStyleChange) props.onIconStyleChange(iconStyle);
    if (props.onProfileChange) props.onProfileChange(profile);
    if (props.onHomeBackgroundChange) props.onHomeBackgroundChange(homeBackground);
    initialSnapshot.current = currentSnapshot;
    notify((language === 'en' ? "All settings changes have been saved." : (language === 'en' ? "All settings changes have been saved." : "همه تغییرات تنظیمات ذخیره شد.")));
  };
  const requestExit = () => { if (hasChanges) setExitPrompt(true); else onBack(); };
  const discardAndExit = () => { setExitPrompt(false); onBack(); };
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestExit();
      return true;
    });
    return () => subscription.remove();
  }, [hasChanges]);

  // مرورگر: بازگشت با دکمه Chrome و بستن/بارگذاری دوباره صفحه را نیز محافظت می‌کنیم.
  useEffect(() => {
    if (Platform.OS !== 'web' || !hasChanges || typeof window === 'undefined') return undefined;
    const armHistoryGuard = () => window.history.pushState({ settingsUnsavedGuard: true }, '');
    armHistoryGuard();
    const handlePopState = () => {
      armHistoryGuard();
      requestExit();
    };
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasChanges]);

  const insets = useSafeAreaInsets();
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [deleteGuard, setDeleteGuard] = useState('');
  const [pinModal, setPinModal] = useState(false);
  const [pinMode, setPinMode] = useState('set');
  const [pinValue, setPinValue] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [cropRequest, setCropRequest] = useState(null);
  const [currencyEditor, setCurrencyEditor] = useState(null);
  const [currencyCode, setCurrencyCode] = useState('');
  const [currencyName, setCurrencyName] = useState('');
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');

  useEffect(() => { AsyncStorage.getItem('parking_accounting_delete_guard').then((value) => setDeleteGuard(value || '')).catch(() => {}); }, []);
  const updateProfile = (patch) => onProfileChange && onProfileChange({ ...profile, ...patch });
  // Android image-picker URIs point to cache storage; copy selected images into
  // the app's persistent documents directory before saving their URI in settings.
  const persistPickedImage = async (uri, prefix, mimeType) => {
    if (Platform.OS === 'web') return uri;
    if (!uri) throw new Error('تصویر انتخاب‌شده مسیر معتبری ندارد.');
    const sourcePath = String(uri).split('?')[0];
    const extensionMatch = sourcePath.match(/\.(jpe?g|png|webp|heic)$/i);
    const mimeExtension = ({ 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heic' })[String(mimeType || '').toLowerCase()];
    const extension = mimeExtension || (extensionMatch ? '.' + extensionMatch[1].toLowerCase() : '.jpg');
    const targetUri = FileSystem.documentDirectory + prefix + '-' + Date.now() + extension;
    await FileSystem.copyAsync({ from: uri, to: targetUri });
    const savedFile = await FileSystem.getInfoAsync(targetUri);
    if (!savedFile.exists || !savedFile.size) throw new Error('ذخیره فایل تصویر کامل نشد.');
    return targetUri;
  };
  const chooseHomeBackground = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { notify((language === 'en' ? "Please allow access to your photo library to choose an image." : (language === 'en' ? "Please allow access to your photo library to choose an image." : "برای انتخاب تصویر، اجازه دسترسی به گالری را فعال کنید.")), 'error'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: Platform.OS !== 'web', aspect: [16, 9], quality: 0.9 });
      if (!result.canceled && result.assets && result.assets[0]) {
        const imageAsset = result.assets[0];
        const imageUri = imageAsset.uri;
        if (Platform.OS === 'web') setCropRequest({ uri: imageUri, aspect: 16 / 9, kind: 'background' });
        else {
          const persistentUri = await persistPickedImage(imageUri, 'home-background', imageAsset.mimeType);
          setHomeBackground(persistentUri);
          notify(language === 'en' ? "Image selected. Press Save to apply it." : "تصویر انتخاب شد؛ برای ثبت نهایی دکمه ذخیره را بزنید.");
        }
      }
    } catch (e) { notify((language === 'en' ? "Could not select the background image." : (language === 'en' ? "Could not select the background image." : "انتخاب تصویر پس‌زمینه انجام نشد.")), 'error'); }
  };
  const chooseProfilePhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { notify((language === 'en' ? "Please allow access to your photo library to choose a photo." : (language === 'en' ? "Please allow access to your photo library to choose a photo." : "برای انتخاب عکس، اجازه دسترسی به گالری را فعال کنید.")), 'error'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: Platform.OS !== 'web', aspect: [1, 1], quality: 0.9 });
      if (!result.canceled && result.assets && result.assets[0]) {
        const photoUri = result.assets[0].uri;
        if (Platform.OS === 'web') setCropRequest({ uri: photoUri, aspect: 1, kind: 'profile' });
        else updateProfile({ photo: await persistPickedImage(photoUri, 'manager-profile', result.assets[0].mimeType) });
      }
    } catch (e) { notify((language === 'en' ? "Could not select the image." : (language === 'en' ? "Could not select the image." : "انتخاب تصویر انجام نشد.")), 'error'); }
  };
  const updateNote = (value) => {
    const raw = String(value || '').slice(0, 90);
    const words = raw.trim().split(/\\s+/).filter(Boolean);
    // فاصلهٔ انتهای متن را هنگام تایپ حفظ می‌کنیم تا کاربر بتواند کلمهٔ بعدی را بنویسد.
    if (words.length > 10) {
      updateProfile({ note: words.slice(0, 10).join(' ') });
      return;
    }
    updateProfile({ note: raw });
  };


  const addCat = (key) => (val) => {
    const clean = String(val || '').trim();
    if (!clean) return false;
    if (data[key].includes(clean)) {
      notify((language === 'en' ? "This category already exists." : (language === 'en' ? "This category already exists." : "این دسته قبلاً وجود دارد.")), 'error');
      return false;
    }
    setData((d) => ({ ...d, [key]: [...d[key], clean].sort((a, b) => a.localeCompare(b, 'fa')) }));
    return true;
  };
  const removeCat = (key) => (val) => confirm({ title:(language === 'en' ? "Delete Category" : (language === 'en' ? "Delete Category" : "حذف دسته‌بندی")), message: language === 'en' ? `Remove category “${val}” from the list? Previous transactions will not be deleted.` : `دسته «${val}» از فهرست حذف شود؟ معاملات قبلی حذف نمی‌شوند.`, confirmText:(language === 'en' ? "Delete" : "حذف"), danger:true, onConfirm:()=>{ setData((d) => ({ ...d, [key]: d[key].filter((x) => x !== val) })); notify((language === 'en' ? "Category deleted." : (language === 'en' ? "Category deleted." : "دسته‌بندی حذف شد."))); } });
  const openCurrencyEditor = (item = null) => {
    setCurrencyEditor(item ? { originalCode: item.code } : { originalCode: '' });
    setCurrencyCode(item ? item.code : '');
    setCurrencyName(item ? item.name : '');
  };
  const saveCurrency = () => {
    const code = String(currencyCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const name = String(currencyName || '').trim();
    if (!code || !name) { notify((language === 'en' ? "Enter the currency code and name." : (language === 'en' ? "Enter the currency code and name." : "کد و نام واحد پول را وارد کنید.")), 'error'); return; }
    if (data.currencies.some((item) => item.code === code && item.code !== currencyEditor?.originalCode)) {
      notify((language === 'en' ? "This currency code is already in use." : (language === 'en' ? "This currency code is already in use." : "این کد واحد پول قبلاً ثبت شده است.")), 'error'); return;
    }
    if (data.currencies.some((item) => item.name.trim().toLowerCase() === name.toLowerCase() && item.code !== currencyEditor?.originalCode)) {
      notify((language === 'en' ? "This currency name is already in use." : (language === 'en' ? "This currency name is already in use." : "این نام واحد پول قبلاً ثبت شده است.")), 'error'); return;
    }
    const oldCode = currencyEditor?.originalCode || '';
    setData((d) => {
      const currencies = oldCode
        ? d.currencies.map((item) => item.code === oldCode ? { code, name } : item)
        : [...d.currencies, { code, name }];
      const migrate = (item) => {
        if (!oldCode || oldCode === code) return item;
        const next = { ...item };
        if (next.currency === oldCode) next.currency = code;
        if (next.giveCurrency === oldCode) next.giveCurrency = code;
        if (next.getCurrency === oldCode) next.getCurrency = code;
        return next;
      };
      return {
        ...d,
        currencies,
        transactions: d.transactions.map(migrate),
        loans: d.loans.map((item) => item.currency === oldCode && oldCode ? { ...item, currency: code } : item),
        managerLoans: d.managerLoans.map((item) => item.currency === oldCode && oldCode ? { ...item, currency: code } : item),
        managerEntries: (d.managerEntries || []).map((item) => item.currency === oldCode && oldCode ? { ...item, currency: code } : item),
        mainCurrency: d.mainCurrency === oldCode && oldCode ? code : d.mainCurrency,
      };
    });
    setCurrencyEditor(null);
    notify(oldCode ? (language === 'en' ? "Currency and related records updated." : (language === 'en' ? "Currency and related records updated." : "واحد پول و ثبت‌های مربوط به آن ویرایش شد.")) : (language === 'en' ? "New currency added." : (language === 'en' ? "New currency added." : "واحد پول جدید اضافه شد.")));
  };
  const removeCurrency = (item) => {
    if (data.currencies.length <= 1) { notify((language === 'en' ? "At least one currency must remain." : (language === 'en' ? "At least one currency must remain." : "حداقل یک واحد پول باید باقی بماند.")), 'error'); return; }
    const used = data.transactions.some((tx) => (tx.currency || 'AFN') === item.code || tx.giveCurrency === item.code || tx.getCurrency === item.code)
      || data.loans.some((loan) => (loan.currency || 'AFN') === item.code)
      || data.managerLoans.some((loan) => (loan.currency || 'AFN') === item.code)
      || (data.managerEntries || []).some((entry) => (entry.currency || 'AFN') === item.code);
    if (used) { notify((language === 'en' ? "This currency is used in transactions or loans. Update the related records first to preserve your history." : (language === 'en' ? "This currency is used in transactions or loans. Update the related records first to preserve your history." : "این واحد پول در معاملات یا قرض و طلب ثبت شده است؛ برای حفظ سوابق، ابتدا ثبت‌های مربوط را اصلاح کنید.")), 'error'); return; }
    confirm({
      title: (language === 'en' ? "Delete Currency" : (language === 'en' ? "Delete Currency" : "حذف واحد پول")),
      message: language === 'en' ? `Delete currency “${item.name}”?` : `واحد پول «${item.name}» حذف شود؟`,
      confirmText: (language === 'en' ? "Delete" : "حذف"),
      danger: true,
      onConfirm: () => {
        setData((d) => {
          const currencies = d.currencies.filter((x) => x.code !== item.code);
          return { ...d, currencies, mainCurrency: d.mainCurrency === item.code ? currencies[0].code : d.mainCurrency };
        });
        notify((language === 'en' ? "Currency deleted." : (language === 'en' ? "Currency deleted." : "واحد پول حذف شد.")));
      },
    });
  };


  const backup = async () => {
    try {
      const payload = { app: 'ParkingG', version: 2, exportedAt: new Date().toISOString(), ...data };
      await Share.share({ message: JSON.stringify(payload), title: (language === 'en' ? "Parking Accounting Backup" : (language === 'en' ? "Parking Accounting Backup" : "پشتیبان حسابداری پارکینگ")) });
      notify((language === 'en' ? "The backup text is ready to share. Save it to a file or email." : (language === 'en' ? "The backup text is ready to share. Save it to a file or email." : "متن پشتیبان آماده اشتراک‌گذاری شد. آن را در پرونده یا رایانامه خود ذخیره کنید.")));
    } catch (e) {
      notify((language === 'en' ? "Backup error: " : (language === 'en' ? "Backup error: " : "خطا در پشتیبان‌گیری: ")) + (e && e.message ? e.message : (language === 'en' ? "Unknown" : (language === 'en' ? "Unknown" : "نامشخص"))), 'error');
    }
  };
  const openPinSetup = () => { setPinMode('set'); setPinValue(''); setPinConfirm(''); setPinError(''); setPinModal(true); };
  const saveDeletePin = async () => {
    if (pinValue.trim().length < 6) { setPinError((language === 'en' ? "Password must contain at least 6 characters." : (language === 'en' ? "Password must contain at least 6 characters." : "رمز باید حداقل ۶ نویسه داشته باشد."))); return; }
    if (pinValue !== pinConfirm) { setPinError((language === 'en' ? "The passwords do not match." : (language === 'en' ? "The passwords do not match." : "تکرار رمز با رمز اصلی یکسان نیست."))); return; }
    try {
      await AsyncStorage.setItem('parking_accounting_delete_guard', pinValue);
      setDeleteGuard(pinValue);
      setPinModal(false);
      setPinValue(''); setPinConfirm('');
      notify((language === 'en' ? "The separate data deletion protection password has been set." : (language === 'en' ? "The separate data deletion protection password has been set." : "رمز جداگانه محافظت از حذف اطلاعات تنظیم شد.")));
    } catch (e) { setPinError((language === 'en' ? "Could not save the password. Please try again." : (language === 'en' ? "Could not save the password. Please try again." : "ذخیره رمز انجام نشد. دوباره تلاش کنید."))); }
  };
  const verifyAndDelete = () => {
    if (!deleteGuard) { notify("ابتدا رمز محافظت از حذف اطلاعات را تنظیم کنید.", 'error'); return; }
    setPinMode('delete'); setPinValue(''); setPinConfirm(''); setDeletePhrase(''); setDeleteAccountPassword(''); setPinError(''); setPinModal(true);
  };
  const confirmProtectedDelete = async () => {
    if (pinValue !== deleteGuard) { setPinError("رمز محافظت نادرست است."); return; }
    if (deletePhrase.trim() !== 'حذف تمام اطلاعات') { setPinError("برای ادامه، عبارت «حذف تمام اطلاعات» را دقیقاً وارد کنید."); return; }
    if (!deleteAccountPassword) { setPinError("رمز ورود حساب را نیز وارد کنید."); return; }
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email: props.userEmail, password: deleteAccountPassword });
      if (authError || !authData?.user?.id) { setPinError("تأیید رمز ورود حساب ناموفق بود؛ حذف انجام نشد."); return; }
      const { error: archiveError } = await supabase.from('user_backup_archives').insert({
        user_id: authData.user.id,
        payload: data,
        reason: 'user_requested_full_data_deletion',
      });
      if (archiveError) {
        setPinError("نسخهٔ محافظتی در فضای ابری ذخیره نشد؛ برای جلوگیری از نابودی اطلاعات، حذف متوقف شد. ابتدا دستور امنیتی پشتیبان را اجرا کنید.");
        return;
      }
      setData(normalize(null));
      setPinModal(false); setPinValue(''); setDeletePhrase(''); setDeleteAccountPassword('');
      notify("اطلاعات پاک شد؛ نسخهٔ محافظتی جداگانه در ابر نگهداری می‌شود.");
    } catch (e) {
      setPinError("عملیات امن حذف انجام نشد؛ اطلاعات دست‌نخورده باقی ماند.");
    }
  };



  const restore = () => {
    try {
      const parsed = JSON.parse(restoreText.trim());
      if (!parsed || !Array.isArray(parsed.transactions)) throw new Error((language === 'en' ? "Invalid backup structure." : (language === 'en' ? "Invalid backup structure." : "ساختار پشتیبان درست نیست.")));
      const valid = parsed.transactions.every((t) => {
        if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !['income', 'expense', 'transfer', 'opening', 'exchange'].includes(t.type) || !parseJ(t.date)) return false;
        if (t.type === 'exchange') return Number(t.giveAmount) > 0 && Number(t.getAmount) > 0;
        return Number.isFinite(Number(t.amount)) && Number(t.amount) > 0;
      });
      if (!valid) throw new Error((language === 'en' ? "A transaction has an invalid type or date." : (language === 'en' ? "A transaction has an invalid type or date." : "یکی از معاملات دارای نوع یا تاریخ نامعتبر است.")));
      setData(normalize(parsed));
      setRestoreOpen(false);
      setRestoreText('');
      notify((language === 'en' ? "Backup restored successfully." : (language === 'en' ? "Backup restored successfully." : "اطلاعات پشتیبان بازیابی شد.")));
    } catch (e) {
      notify((language === 'en' ? "Invalid backup. Please enter the complete backup text." : (language === 'en' ? "Invalid backup. Please enter the complete backup text." : "پشتیبان معتبر نیست. لطفاً متن کامل نسخه پشتیبان را وارد کنید.")), 'error');
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {hasChanges ? (
        <View style={{ paddingTop: insets.top + 7, paddingHorizontal: 12, paddingBottom: 8, alignItems: 'flex-end' }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
            <TouchableOpacity onPress={saveSettings} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 9, backgroundColor: '#16834A' }}>
              <Ionicons name="save-outline" size={15} color="#FFFFFF" />
              <T style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>{language === 'en' ? 'Save' : 'ذخیره تغییرات'}</T>
            </TouchableOpacity>
            <TouchableOpacity onPress={discardAndExit} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 8, paddingHorizontal: 7, borderRadius: 9, backgroundColor: '#A83232' }}>
              <Ionicons name="close-circle-outline" size={14} color="#FFFFFF" />
              <T style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>{language === 'en' ? 'Cancel' : 'انصراف'}</T>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
      {activeSection === 'menu' ? (
        <ScrollView ref={settingsScrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: Platform.OS === 'web' ? 125 : 320 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" scrollEventThrottle={16} onScroll={(event) => { settingsScrollY.current = event.nativeEvent.contentOffset.y; }}>
          <View style={{ alignItems: 'center', marginBottom: 16, paddingVertical: 12 }}>
            <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Ionicons name="settings" size={30} color={C.primary} /></View>
            <T style={{ fontSize: 17, fontWeight: '900' }}>{language === 'en' ? 'Settings Menu' : 'فهرست تنظیمات'}</T>
            <T style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>{language === 'en' ? 'Choose a section to manage' : 'بخش مورد نظر را انتخاب کنید'}</T>
          </View>
          {[
            { id: 'general', title: language === 'en' ? 'General & Home Screen' : 'عمومی و صفحه اصلی', sub: language === 'en' ? 'Language, company name, titles and background' : 'زبان، نام شرکت، عنوان‌ها و تصویر پس‌زمینه', icon: 'home-outline', color: '#0875D1' },
            { id: 'appearance', title: language === 'en' ? 'Appearance & Profile' : 'ظاهر و نمایه', sub: language === 'en' ? 'Display, numbers, themes and icons' : 'حالت نمایش، اعداد، طرح رنگی و نمادها', icon: 'color-palette-outline', color: '#7042C5' },
            { id: 'currency', title: language === 'en' ? 'Currencies' : 'واحدهای پولی', sub: language === 'en' ? 'Main currency and currency list' : 'واحد پول اصلی و فهرست ارزها', icon: 'cash-outline', color: '#07865B' },
            { id: 'categories', title: language === 'en' ? 'Categories' : 'دسته‌بندی‌ها', sub: language === 'en' ? 'Income and expense categories' : 'دسته‌بندی درآمدها و مصارف', icon: 'list-outline', color: '#C56A12' },
            { id: 'backup', title: language === 'en' ? 'Backup & Data Protection' : 'پشتیبان‌گیری و محافظت اطلاعات', sub: language === 'en' ? 'Backup, restore and deletion protection' : 'پشتیبان‌گیری، بازیابی و محافظت از حذف اطلاعات', icon: 'cloud-upload-outline', color: '#0F8B8D' },
            { id: 'security', title: language === 'en' ? 'Security & Users' : 'امنیت و کاربران', sub: language === 'en' ? 'Account security, user management and sign out' : 'امنیت حساب، مدیریت کاربران و خروج از حساب', icon: 'shield-checkmark-outline', color: '#0875D1' },
            { id: 'deleteData', title: language === 'en' ? 'Delete Data' : 'حذف اطلاعات', sub: language === 'en' ? 'Permanently clear this account data after security checks' : 'پاک‌سازی اطلاعات پس از تأیید رمزهای امنیتی', icon: 'trash-outline', color: '#D64545' },
          ].map(item => (
            <TouchableOpacity key={item.id} onPress={() => item.id === 'backup' ? (props.onOpenBackup && props.onOpenBackup()) : item.id === 'deleteData' ? (deleteGuard ? verifyAndDelete() : openPinSetup()) : setActiveSection(item.id)} activeOpacity={0.82} style={{ flexDirection: ROW, alignItems: 'center', padding: 14, marginBottom: 10, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, gap: 12, elevation: 2 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={item.icon} size={23} color={item.color} /></View>
              <View style={{ flex: 1 }}><T style={{ fontSize: 13.5, fontWeight: '900', textAlign: 'right' }}>{item.title}</T><T style={{ fontSize: 10.5, color: C.muted, textAlign: 'right', marginTop: 4 }}>{item.sub}</T></View>
              <Ionicons name="chevron-back" size={19} color={C.muted} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <ScrollView ref={settingsScrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 300 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" scrollEventThrottle={16} onScroll={(event) => { settingsScrollY.current = event.nativeEvent.contentOffset.y; }}>
          <TouchableOpacity onPress={() => setActiveSection('menu')} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', gap: 7, alignSelf: 'flex-start', marginBottom: 12, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.primarySoft }}>
            <Ionicons name="arrow-forward" size={17} color={C.primary} /><T style={{ color: C.primary, fontSize: 12, fontWeight: '900' }}>{language === 'en' ? 'Back to Settings Menu' : 'بازگشت به فهرست تنظیمات'}</T>
          </TouchableOpacity>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 9, marginBottom: 12 }}>
            <Ionicons name={activeSection === 'general' ? 'home-outline' : activeSection === 'appearance' ? 'color-palette-outline' : activeSection === 'currency' ? 'cash-outline' : activeSection === 'security' ? 'shield-checkmark-outline' : 'list-outline'} size={22} color={C.primary} />
            <T style={{ fontSize: 16, fontWeight: '900' }}>{activeSection === 'general' ? (language === 'en' ? 'General & Home Screen' : 'عمومی و صفحه اصلی') : activeSection === 'appearance' ? (language === 'en' ? 'Appearance & Profile' : 'ظاهر و نمایه') : activeSection === 'currency' ? (language === 'en' ? 'Currencies' : 'واحدهای پولی') : activeSection === 'security' ? (language === 'en' ? 'Security & Users' : 'امنیت و کاربران') : (activeSection === 'contact' ? (language === 'en' ? 'Contact Us' : 'ارتباط با ما') : (language === 'en' ? 'Categories' : 'دسته‌بندی‌ها'))}</T>
          </View>{activeSection === 'security' && <>
            <Card style={{ padding: 14, marginBottom: 12, borderColor: C.primary }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <Ionicons name="keypad-outline" size={22} color={C.primary} />
                <T style={{ fontSize: 14, fontWeight: '900' }}>ورود با رمز چهاررقمی</T>
              </View>
              <T style={{ color: C.muted, fontSize: 11, lineHeight: 18, marginBottom: 10 }}>
                {props.pinEnabled ? 'این قابلیت فعال است؛ با خروج از برنامه یا رفتن آن به پس‌زمینه، برای ورود دوباره رمز چهاررقمی خواسته می‌شود.' : 'این قابلیت غیرفعال است؛ برنامه بدون رمز چهاررقمی باز می‌شود.'}
              </T>
              <TouchableOpacity onPress={() => props.onOpenPinSettings && props.onOpenPinSettings()} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: props.pinEnabled ? '#E6F6ED' : C.primarySoft }}>
                <Ionicons name={props.pinEnabled ? 'lock-closed' : 'lock-open-outline'} size={20} color={props.pinEnabled ? C.green : C.primary} />
                <T style={{ color: props.pinEnabled ? C.green : C.primary, fontWeight: '900', fontSize: 12.5 }}>{props.pinEnabled ? 'فعال است؛ تغییر یا غیرفعال‌سازی' : 'غیرفعال است؛ فعال‌سازی رمز'}</T>
              </TouchableOpacity>
            </Card>
            <Card style={{ padding: 14, marginBottom: 12 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <Ionicons name="lock-closed-outline" size={22} color={C.primary} />
                <T style={{ fontSize: 14, fontWeight: '900' }}>{language === 'en' ? 'Account Security' : 'امنیت حساب کاربری'}</T>
              </View>
              <T style={{ color: C.muted, fontSize: 11, lineHeight: 18, marginBottom: 10 }}>{language === 'en' ? 'Change your account password or email address.' : 'رمز عبور یا ایمیل ورود حساب خود را مدیریت کنید.'}</T>
              <TouchableOpacity onPress={() => props.onOpenPassword && props.onOpenPassword()} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: C.primarySoft, marginBottom: 8 }}>
                <Ionicons name="key-outline" size={21} color={C.primary} />
                <T style={{ flex: 1, fontWeight: '800', fontSize: 12.5 }}>{language === 'en' ? 'Change Password' : 'تغییر رمز عبور'}</T>
                <Ionicons name="chevron-back" size={18} color={C.muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => props.onOpenEmail && props.onOpenEmail()} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: C.primarySoft }}>
                <Ionicons name="mail-outline" size={21} color={C.primary} />
                <T style={{ flex: 1, fontWeight: '800', fontSize: 12.5 }}>{language === 'en' ? 'Change Login Email' : 'تغییر ایمیل ورود'}</T>
                <Ionicons name="chevron-back" size={18} color={C.muted} />
              </TouchableOpacity>
            </Card>
            {props.isAdmin ? <Card style={{ padding: 14, marginBottom: 12 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <Ionicons name="people-outline" size={22} color={C.primary} />
                <T style={{ fontSize: 14, fontWeight: '900' }}>{language === 'en' ? 'User Management' : 'مدیریت کاربران'}</T>
              </View>
              <T style={{ color: C.muted, fontSize: 11, lineHeight: 18, marginBottom: 10 }}>{language === 'en' ? 'Create and manage user accounts, passwords and expiration dates.' : 'ایجاد و مدیریت حساب کاربران، رمز عبور و تاریخ انقضای حساب‌ها.'}</T>
              <TouchableOpacity onPress={() => props.onOpenUsers && props.onOpenUsers()} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: C.primarySoft }}>
                <Ionicons name="people" size={21} color={C.primary} />
                <T style={{ flex: 1, fontWeight: '800', fontSize: 12.5 }}>{language === 'en' ? 'Open User Management' : 'ورود به مدیریت کاربران'}</T>
                <Ionicons name="chevron-back" size={18} color={C.muted} />
              </TouchableOpacity>
            </Card> : null}
            <Card style={{ padding: 14, marginBottom: 12, borderColor: '#E8B4B4' }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, marginBottom: 7 }}>
                <Ionicons name="log-out-outline" size={22} color={C.red} />
                <T style={{ fontSize: 14, fontWeight: '900', color: C.red }}>{language === 'en' ? 'Sign Out' : 'خروج از حساب کاربری'}</T>
              </View>
              <T style={{ color: C.muted, fontSize: 11, lineHeight: 18, marginBottom: 10 }}>{language === 'en' ? 'Sign out of this account on this device.' : 'از حساب کاربری فعلی در این دستگاه خارج شوید.'}</T>
              <TouchableOpacity onPress={() => props.confirm ? props.confirm({ title: language === 'en' ? 'Sign out' : 'خروج از حساب', message: language === 'en' ? 'Are you sure you want to sign out?' : 'آیا مطمئن هستید که می‌خواهید از حساب خارج شوید؟', confirmText: language === 'en' ? 'Sign out' : 'خروج', danger: true, onConfirm: () => props.onLogout && props.onLogout() }) : (props.onLogout && props.onLogout())} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FCEEEF' }}>
                <Ionicons name="log-out-outline" size={20} color={C.red} />
                <T style={{ color: C.red, fontWeight: '900', fontSize: 12.5 }}>{language === 'en' ? 'Sign Out' : 'خروج از حساب کاربری'}</T>
              </TouchableOpacity>
            </Card>
          </>}
          {activeSection === 'general' && <>
        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 10 }}>{language === 'en' ? "App Language" : "زبان برنامه"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 10 }}>{language === 'en' ? "Choose your preferred language. The language change applies throughout the app." : "زبان دلخواه را انتخاب کنید. تغییر زبان در تمام بخش‌های برنامه اعمال می‌شود."}</T>
          <Chips options={[{ v: 'fa', l: language === 'en' ? 'Dari' : 'دری' }, { v: 'en', l: 'English' }]} value={language} onChange={(value) => onLanguageChange && onLanguageChange(value)} />
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 8 }}>{language === 'en' ? "Company Name" : "نام شرکت"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 9 }}>{language === 'en' ? "This name appears in the headings of all company reports." : "این نام در سربرگ تمام گزارش‌های مربوط به شرکت نمایش داده می‌شود."}</T>
          <Input value={companyName} onChangeText={(value) => onCompanyNameChange && onCompanyNameChange(value)} maxLength={60} placeholder={language === 'en' ? "e.g. Parking, Store, or Your Company" : "مثلاً پارکینگ، فروشگاه یا شرکت شما"} />
          <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T style={{ color: C.text, fontSize: 13, fontWeight: '900', textAlign: 'right' }}>{language === 'en' ? 'Show Bismillah in report headers' : 'نمایش بسم الله الرحمن الرحیم در سربرگ گزارش‌ها'}</T>
              <T style={{ color: C.muted, fontSize: 11, marginTop: 4, textAlign: 'right' }}>{language === 'en' ? 'Choose whether the phrase appears on printed reports.' : 'هر استفاده‌کننده می‌تواند نمایش این عبارت را روشن یا خاموش کند.'}</T>
            </View>
            <TouchableOpacity onPress={() => setShowBismillah(v => !v)} activeOpacity={0.8} style={{ width: 54, height: 30, borderRadius: 16, padding: 3, backgroundColor: showBismillah ? C.primary : C.border, justifyContent: 'center', alignItems: showBismillah ? 'flex-end' : 'flex-start' }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' }} />
            </TouchableOpacity>
          </View>
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 8 }}>{language === 'en' ? "Home Screen Title" : "عنوان صفحه اصلی"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 9 }}>{language === 'en' ? "Enter a title to display at the top of the home screen." : "عنوان دلخواه خود را وارد کنید تا در بالای صفحه اصلی نمایش داده شود."}</T>
          <Input value={appTitle} onChangeText={(value) => onAppTitleChange && onAppTitleChange(value)} maxLength={40} placeholder={language === 'en' ? "e.g. Parking Accounts" : "مثلاً حسابداری پارکینگ"} />
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 8 }}>{language === 'en' ? "Home Screen Subtitle" : "متن زیر عنوان صفحه اصلی"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 9 }}>{language === 'en' ? "This text appears below the main title. You can edit or remove it." : "این متن زیر عنوان اصلی نمایش داده می‌شود. می‌توانید آن را تغییر دهید یا کاملاً حذف کنید."}</T>
          <Input value={homeSubtitle} onChangeText={(value) => onHomeSubtitleChange && onHomeSubtitleChange(value)} maxLength={80} placeholder={language === 'en' ? "Enter your text" : "متن دلخواه را وارد کنید"} />
          {homeSubtitle ? <Btn label={language === 'en' ? "Remove Text" : "حذف کامل متن"} icon="trash-outline" color={C.red} outline style={{ marginTop: 9 }} onPress={() => confirm({ title: language === 'en' ? 'Remove Home Screen Subtitle' : 'حذف متن زیر عنوان', message: (language === 'en' ? "Text \"" : (language === 'en' ? "Text \"" : "متن «")) + homeSubtitle + (language === 'en' ? "\" will be permanently removed from the home screen?" : (language === 'en' ? "\" will be permanently removed from the home screen?" : "» از صفحه اصلی کاملاً حذف شود؟")), confirmText: (language === 'en' ? "Remove Text" : (language === 'en' ? "Remove Text" : "حذف متن")), danger: true, onConfirm: () => { if (onHomeSubtitleChange) onHomeSubtitleChange(''); notify((language === 'en' ? "Subtitle removed." : (language === 'en' ? "Subtitle removed." : "متن زیر عنوان حذف شد."))); } })} /> : <T style={{ color: C.muted, fontSize: 11, marginTop: 8 }}>{language === 'en' ? "The subtitle has been removed." : "متن زیر عنوان حذف شده است."}</T>}
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 8 }}>{language === 'en' ? "Home Screen Background" : "تصویر پس‌زمینه صفحه اصلی"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 10, lineHeight: 19 }}>{language === 'en' ? "The selected image appears behind the Bismillah, app title, and manager details. Other parts of the screen remain unchanged." : "تصویر انتخابی پشت بسم‌الله، عنوان برنامه و مشخصات مدیر نمایش داده می‌شود؛ سایر بخش‌های صفحه تغییر نمی‌کنند."}</T>
          {homeBackground ? <Image source={{ uri: homeBackground }} resizeMode="cover" style={{ width: '100%', height: 112, borderRadius: 12, marginBottom: 10 }} /> : null}
          <View style={{ flexDirection: ROW, gap: 9 }}>
            <Btn label={homeBackground ? (language === 'en' ? "Change Image" : "تغییر تصویر") : (language === 'en' ? "Choose Image" : "انتخاب تصویر")} icon="image-outline" style={{ flex: 1 }} onPress={chooseHomeBackground} />
            {homeBackground ? <Btn label={language === 'en' ? "Remove Image" : "حذف تصویر"} icon="trash-outline" color={C.red} outline style={{ flex: 1 }} onPress={() => { if (onHomeBackgroundChange) onHomeBackgroundChange(''); notify((language === 'en' ? "Background image removed." : (language === 'en' ? "Background image removed." : "تصویر پس‌زمینه حذف شد."))); }} /> : null}
          </View>
        </Card>

</>}
{activeSection === 'appearance' && <>
        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 10 }}>{language === 'en' ? "Display Mode" : "حالت نمایش"}</T>
          <View style={{ flexDirection: ROW, gap: 10 }}>
            {[
              { value: false, label: (language === 'en' ? "Light Mode" : "حالت روز"), icon: 'sunny', color: '#D97706', bg: '#FFF7E6' },
              { value: true, label: (language === 'en' ? "Dark Mode" : "حالت شب"), icon: 'moon', color: '#6477D8', bg: '#E9EDFF' },
            ].map((item) => (
              <TouchableOpacity key={item.label} onPress={() => onAppearanceChange && onAppearanceChange(item.value)} style={{ flex: 1, padding: 13, borderRadius: 15, borderWidth: 2, borderColor: isDark === item.value ? item.color : C.border, backgroundColor: isDark ? '#1E293B' : item.bg, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Ionicons name={item.icon} size={22} color={item.color} />
                <T style={{ color: item.color, fontWeight: '900' }}>{item.label}</T>
                {isDark === item.value ? <Ionicons name="checkmark-circle" size={17} color={item.color} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 5 }}>{language === 'en' ? "Number Format" : "شیوه نمایش اعداد"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, lineHeight: 18, marginBottom: 12 }}>{language === 'en' ? "Choose how numbers appear while entering amounts and in reports." : "مشخص کنید اعداد هنگام ثبت مبلغ و در گزارش‌ها به کدام شکل نمایش داده شوند."}</T>
          <View style={{ flexDirection: ROW, gap: 10 }}>
            {[{ value: 'fa', sample: '۱۲۳۴۵', label: language === 'en' ? 'Persian digits' : 'اعداد فارسی' }, { value: 'en', sample: '12345', label: language === 'en' ? 'English digits' : 'اعداد انگلیسی' }].map((item) => (
              <TouchableOpacity key={item.value} onPress={() => onNumberStyleChange(item.value)} activeOpacity={0.82} style={{ flex: 1, paddingVertical: 15, paddingHorizontal: 10, borderRadius: 14, borderWidth: 2, borderColor: numberStyle === item.value ? C.primary : C.border, backgroundColor: numberStyle === item.value ? C.primarySoft : C.card, alignItems: 'center', gap: 7 }}>
                <T style={{ color: C.text, fontSize: 23, fontWeight: '900', letterSpacing: 1 }}>{item.sample}</T>
                <T style={{ color: numberStyle === item.value ? C.primary : C.muted, fontSize: 12, fontWeight: '800' }}>{item.label}</T>
                {numberStyle === item.value ? <View style={{ flexDirection: ROW, alignItems: 'center', gap: 4 }}><Ionicons name="checkmark-circle" size={15} color={C.primary} /><T style={{ color: C.primary, fontSize: 10, fontWeight: '800' }}>{language === 'en' ? 'Selected' : 'انتخاب شده'}</T></View> : null}
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 12 }}>{language === 'en' ? "User Profile" : "نمایه استفاده‌کننده"}</T>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 13, marginBottom: 14 }}>
            {profile.photo ? <Image source={{ uri: profile.photo }} style={{ width: 76, height: 76, borderRadius: 40, borderWidth: 2, borderColor: C.primary }} /> : <View style={{ width: 76, height: 76, borderRadius: 40, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={36} color={C.primary} /></View>}
            <View style={{ flex: 1 }}>
              <Btn label={profile.photo ? (language === 'en' ? "Change Image" : "تغییر تصویر") : (language === 'en' ? "Choose Image" : "انتخاب تصویر")} icon="image-outline" small onPress={chooseProfilePhoto} />
              {profile.photo ? <TouchableOpacity onPress={() => updateProfile({ photo: '' })} style={{ padding: 7, alignSelf: 'flex-start' }}><T style={{ color: C.red, fontSize: 11, fontWeight: '700' }}>{language === 'en' ? "Remove Image" : "حذف تصویر"}</T></TouchableOpacity> : null}
            </View>
          </View>
          <T style={{ fontWeight: '700', fontSize: 12, marginBottom: 6 }}>{language === 'en' ? "User Name" : "نام استفاده‌کننده"}</T>
          <Input value={profile.name} onChangeText={(v) => updateProfile({ name: v.slice(0, 24) })} maxLength={24} placeholder={language === 'en' ? "Enter your name" : "نام خود را بنویسید"} />
          <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 }}>
            <T style={{ fontWeight: '700', fontSize: 12 }}>{language === 'en' ? "Home Screen Message" : "پیام دلخواه در صفحه اصلی"}</T>
            <T style={{ color: C.muted, fontSize: 10 }}>{(profile.note || '').trim() ? (profile.note || '').trim().split(/\s+/).length : 0} {language === 'en' ? 'of 10 words' : 'از ۱۰ کلمه'}</T>
          </View>
          <Input value={profile.note} onChangeText={updateNote} multiline maxLength={90} placeholder={language === 'en' ? "A short message to always display on the home screen..." : "یک پیام کوتاه برای نمایش همیشگی در صفحه اصلی..."} style={{ minHeight: 66, textAlignVertical: 'top' }} />
          <T style={{ color: C.muted, fontSize: 10.5, marginTop: 5 }}>{language === 'en' ? "This message is limited to 10 words to keep the home screen neat and readable." : "این پیام حداکثر ۱۰ کلمه دارد تا در صفحه اصلی مرتب و خوانا نمایش داده شود."}</T>
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 4 }}>{language === 'en' ? "Five App Color Themes" : "پنج طرح رنگی برنامه"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 12 }}>{language === 'en' ? "Choose a color theme to change the home screen appearance and the app's primary colors." : "هر طرح رنگی را برگزینید تا ظاهر صفحه اصلی و رنگ‌های اصلی برنامه تغییر کند."}</T>
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 9 }}>
            {[
              { id: 'blue', label: (language === 'en' ? "Ocean Blue" : "آبی اقیانوسی"), color: '#1D4ED8', bg: '#EAF1FF', icon: 'water' },
              { id: 'green', label: (language === 'en' ? "Emerald Green" : "سبز زمردی"), color: '#07865B', bg: '#E4F7EF', icon: 'leaf' },
              { id: 'purple', label: (language === 'en' ? "Royal Purple" : "بنفش سلطنتی"), color: '#7042C5', bg: '#F0EAFE', icon: 'diamond' },
              { id: 'amber', label: (language === 'en' ? "Warm Amber" : "کهربایی گرم"), color: '#C56A12', bg: '#FFF0D9', icon: 'sunny' },
              { id: 'light', label: (language === 'en' ? "Calm Teal" : "فیروزه‌ای آرام"), color: '#0F766E', bg: '#E6FFFB', icon: 'flower' },
            ].map((item) => (
              <TouchableOpacity key={item.id} onPress={() => onThemeChange && onThemeChange(item.id)} style={{ width: '48%', padding: 10, borderRadius: 13, borderWidth: 2, borderColor: theme === item.id ? item.color : C.border, backgroundColor: isDark ? '#1E293B' : item.bg }}>
                <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ width: 34, height: 34, borderRadius: item.id === 'purple' ? 17 : item.id === 'amber' ? 8 : 12, backgroundColor: item.color, alignItems: 'center', justifyContent: 'center', transform: item.id === 'purple' ? [{ rotate: '45deg' }] : [] }}><Ionicons name={item.icon} size={18} color="#fff" /></View>
                  {theme === item.id ? <Ionicons name="checkmark-circle" color={item.color} size={19} /> : null}
                </View>
                <T style={{ color: item.color, fontWeight: '800', fontSize: 11.5, marginTop: 8 }}>{item.label}</T>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '900', fontSize: 15, marginBottom: 4 }}>{language === 'en' ? "Five Icon Styles" : "پنج شیوه نمایش نمادها"}</T>
          <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 12 }}>{language === 'en' ? "Choose an icon style for the home screen buttons." : "شیوه دلخواه نمادها را برای دکمه‌های صفحه اصلی انتخاب کنید."}</T>
          <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 9 }}>
            {[
              { id: 'classic', label: (language === 'en' ? "Classic" : "سنتی"), icon: 'wallet', bg: '#EAF1FF', shape: 10 },
              { id: 'outline', label: (language === 'en' ? "Outline" : "خطی"), icon: 'wallet-outline', bg: '#E8F7FF', shape: 18 },
              { id: 'rounded', label: (language === 'en' ? "Rounded" : "گرد و نرم"), icon: 'apps', bg: '#F0EAFE', shape: 24 },
              { id: 'colorful', label: (language === 'en' ? "Colorful" : "رنگارنگ"), icon: 'color-palette', bg: '#FFF0E6', shape: 7 },
              { id: 'minimal', label: (language === 'en' ? "Minimal" : "ساده"), icon: 'ellipse-outline', bg: '#E8F5EF', shape: 4 },
            ].map((item) => (
              <TouchableOpacity key={item.id} onPress={() => onIconStyleChange && onIconStyleChange(item.id)} style={{ width: '48%', padding: 11, borderRadius: 13, borderWidth: 2, borderColor: iconStyle === item.id ? C.primary : C.border, backgroundColor: iconStyle === item.id ? C.primarySoft : C.card, flexDirection: ROW, alignItems: 'center', gap: 8 }}>
                <View style={{ width: 42, height: 42, borderRadius: item.shape, backgroundColor: isDark ? '#263449' : item.bg, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={item.icon} size={item.id === 'minimal' ? 19 : item.id === 'colorful' ? 27 : 23} color={item.id === 'colorful' ? '#E87932' : C.primary} /></View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 11.5, fontWeight: '800' }}>{item.label}</T>
                  {iconStyle === item.id ? <T style={{ color: C.primary, fontSize: 10 }}>{language === 'en' ? "Selected" : "انتخاب شده"}</T> : null}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </Card>
</>}
{activeSection === 'currency' && <>
        <Card style={{ padding: 14, marginBottom: 12 }}>
          <T style={{ fontWeight: '800', marginBottom: 8 }}>{language === 'en' ? "Currencies" : "واحدهای پولی"}</T>
          <T style={{ color: C.muted, fontSize: 12, marginBottom: 10, lineHeight: 20 }}>{language === 'en' ? "Choose the main currency. A currency used in transactions or loans cannot be deleted, but its name and code can be edited." : "واحد پول اصلی را انتخاب کنید. برای حفظ سوابق، واحد پولی که در معاملات یا قرض و طلب استفاده شده باشد حذف نمی‌شود؛ اما نام و کد آن قابل ویرایش است."}</T>
          <Chips options={data.currencies.map((item) => ({ v: item.code, l: item.name }))} value={data.mainCurrency} onChange={(value) => setData((d) => ({ ...d, mainCurrency: value }))} />
          {data.currencies.map((item) => (
            <View key={item.code} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: C.border, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '800', fontSize: 13 }}>{item.name}{item.code === data.mainCurrency ? (language === 'en' ? " • Main" : " • اصلی") : ''}</T>
                <T style={{ color: C.muted, fontSize: 10.5, marginTop: 2 }}>{item.code}</T>
              </View>
              <View style={{ flexDirection: ROW, gap: 7 }}>
                <Btn label={language === 'en' ? "Edit" : "ویرایش"} small outline icon="create-outline" onPress={() => openCurrencyEditor(item)} />
                <Btn label={language === 'en' ? "Delete" : "حذف"} small outline color={C.red} icon="trash-outline" onPress={() => removeCurrency(item)} />
              </View>
            </View>
          ))}
          <Btn label={language === 'en' ? "Add Currency" : "افزودن واحد پول"} icon="add-circle-outline" style={{ marginTop: 10 }} onPress={() => openCurrencyEditor()} />
          <View style={{ marginTop: 12, padding: 10, borderRadius: 12, backgroundColor: C.primarySoft }}>
            <T style={{ color: C.primary, fontSize: 11.5, lineHeight: 19 }}>{language === 'en' ? "Amounts in different currencies are not added or converted; each currency is kept separately." : "مبالغ ارزهای مختلف با هم جمع یا تبدیل نمی‌شوند؛ هر واحد پول جداگانه نگهداری می‌شود."}</T>
          </View>
        </Card>
</>}
{activeSection === 'contact' && <>
            <Card style={{ padding: 16, marginBottom: 12 }}>
              <View style={{ alignItems: 'center', marginBottom: 14 }}>
                <Ionicons name="headset-outline" size={34} color={C.primary} />
                <T style={{ fontSize: 15, fontWeight: '900', marginTop: 7 }}>{language === 'en' ? 'Contact our support team' : 'برای پشتیبانی با ما در تماس شوید'}</T>
                <T style={{ color: C.muted, fontSize: 11, marginTop: 5, textAlign: 'center' }}>{language === 'en' ? 'Choose your preferred messaging app.' : 'یکی از راه‌های ارتباطی زیر را انتخاب کنید.'}</T>
              </View>
              {showWhatsAppContact && <TouchableOpacity onPress={() => Linking.openURL('https://wa.me/93799464430').catch(() => notify(language === 'en' ? 'Could not open WhatsApp.' : 'بازکردن واتساپ ممکن نشد.', 'error'))} activeOpacity={0.82} style={{ flexDirection: ROW, alignItems: 'center', gap: 11, padding: 14, borderRadius: 13, backgroundColor: '#E8F7EF', marginBottom: 9 }}>
                <Ionicons name="logo-whatsapp" size={25} color="#168B50" />
                <View style={{ flex: 1 }}>
                  <T style={{ color: '#166534', fontWeight: '900', fontSize: 13 }}>{language === 'en' ? 'WhatsApp' : 'واتساپ'}</T>
                  <T style={{ color: '#166534', fontSize: 12, marginTop: 3, writingDirection: 'ltr', textAlign: 'left' }}>0799464430</T>
                </View>
                <Ionicons name="open-outline" size={18} color="#168B50" />
              </TouchableOpacity>}
              {showTelegramContact && <TouchableOpacity onPress={() => Linking.openURL('https://t.me/firooz1446').catch(() => notify(language === 'en' ? 'Could not open Telegram.' : 'بازکردن تلگرام ممکن نشد.', 'error'))} activeOpacity={0.82} style={{ flexDirection: ROW, alignItems: 'center', gap: 11, padding: 14, borderRadius: 13, backgroundColor: '#EAF4FC' }}>
                <Ionicons name="paper-plane-outline" size={24} color="#1684C7" />
                <View style={{ flex: 1 }}>
                  <T style={{ color: '#12669A', fontWeight: '900', fontSize: 13 }}>{language === 'en' ? 'Telegram' : 'تلگرام'}</T>
                  <T style={{ color: '#12669A', fontSize: 12, marginTop: 3, writingDirection: 'ltr', textAlign: 'left' }}>@firooz1446</T>
                </View>
                <Ionicons name="open-outline" size={18} color="#1684C7" />
              </TouchableOpacity>}
              <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: C.border }}>
                <T style={{ fontWeight: '900', fontSize: 13, marginBottom: 9 }}>{language === 'en' ? 'Visible contact options' : 'انتخاب گزینه‌های قابل نمایش'}</T>
                {[{ key: 'whatsapp', title: language === 'en' ? 'Show WhatsApp' : 'نمایش واتساپ', value: showWhatsAppContact }, { key: 'telegram', title: language === 'en' ? 'Show Telegram' : 'نمایش تلگرام', value: showTelegramContact }].map(option => (
                  <TouchableOpacity key={option.key} onPress={() => updateContactVisibility(option.key, !option.value)} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                    <T style={{ fontSize: 12.5, fontWeight: '800' }}>{option.title}</T>
                    <View style={{ width: 50, height: 29, borderRadius: 16, padding: 3, backgroundColor: option.value ? C.primary : C.border, justifyContent: 'center', alignItems: option.value ? 'flex-end' : 'flex-start' }}>
                      <View style={{ width: 23, height: 23, borderRadius: 12, backgroundColor: '#FFFFFF' }} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          </>}
          {activeSection === 'categories' && <>
        <ListEditor language={language} title={language === 'en' ? "Income Categories" : "دسته‌بندی درآمدها"} items={data.incomeCats} onAdd={addCat('incomeCats')} onRemove={removeCat('incomeCats')} onInputFocus={handleCategoryInputFocus} placeholder={language === 'en' ? "New Income Category" : "دسته جدید درآمد"} />
        <ListEditor language={language} title={language === 'en' ? "Expense Categories" : "دسته‌بندی مصارف"} items={data.expenseCats} onAdd={addCat('expenseCats')} onRemove={removeCat('expenseCats')} onInputFocus={handleCategoryInputFocus} placeholder={language === 'en' ? "New Expense Category" : "دسته جدید مصرف"} />

</>}
        </ScrollView>
      )}


      <Modal visible={exitPrompt} animationType="fade" transparent onRequestClose={() => setExitPrompt(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.62)', justifyContent: 'center', padding: 22 }}>
          <Card style={{ padding: 18 }}>
            <T style={{ fontSize: 17, fontWeight: '900', marginBottom: 9 }}>{language === 'en' ? "Save Changes?" : "ذخیره تغییرات؟"}</T>
            <T style={{ color: C.muted, fontSize: 12.5, lineHeight: 21, marginBottom: 16 }}>{language === 'en' ? "You have made changes to the settings. Would you like to save them before leaving?" : "تغییراتی در تنظیمات انجام داده‌اید. می‌خواهید پیش از خروج آن‌ها را ذخیره کنید؟"}</T>
            <View style={{ flexDirection: ROW, gap: 8, flexWrap: 'wrap' }}>
              <Btn label={language === 'en' ? "Save & Exit" : "ذخیره و خروج"} style={{ flex: 1 }} onPress={() => { saveSettings(); setExitPrompt(false); onBack(); }} />
              <Btn label={language === 'en' ? "Exit Without Saving" : "خروج بدون ذخیره"} color={C.red} outline style={{ flex: 1 }} onPress={discardAndExit} />
            </View>
            <Btn label={language === 'en' ? "Continue Editing" : "ادامه تنظیمات"} color={C.muted} outline style={{ marginTop: 9 }} onPress={() => setExitPrompt(false)} />
          </Card>
        </View>
      </Modal>
      <Modal visible={!!currencyEditor} animationType="fade" transparent onRequestClose={() => setCurrencyEditor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', padding: 20 }}>
          <Card style={{ padding: 18 }}>
            <T style={{ fontSize: 17, fontWeight: '900', marginBottom: 12 }}>{currencyEditor?.originalCode ? (language === 'en' ? "Edit Currency" : "ویرایش واحد پول") : (language === 'en' ? "Add Currency" : "افزودن واحد پول")}</T>
            <T style={{ color: C.muted, fontSize: 11.5, marginBottom: 5 }}>{language === 'en' ? "Currency Code (e.g. AFN or USD)" : "کد واحد پول (مانند AFN یا USD)"}</T>
            <Input value={currencyCode} onChangeText={setCurrencyCode} placeholder={language === 'en' ? "Currency Code" : "کد واحد پول"} autoCapitalize="characters" maxLength={8} />
            <T style={{ color: C.muted, fontSize: 11.5, marginTop: 10, marginBottom: 5 }}>{language === 'en' ? "Currency Name" : "نام واحد پول"}</T>
            <Input value={currencyName} onChangeText={setCurrencyName} placeholder={language === 'en' ? "e.g. Afghan Afghani" : "مثلاً افغانی"} maxLength={30} />
            <View style={{ flexDirection: ROW, gap: 9, marginTop: 16 }}>
              <Btn label={language === 'en' ? "Save" : "ذخیره"} style={{ flex: 1 }} onPress={saveCurrency} />
              <Btn label={language === 'en' ? "Cancel" : "انصراف"} outline color={C.muted} style={{ flex: 1 }} onPress={() => setCurrencyEditor(null)} />
            </View>
          </Card>
        </View>
      </Modal>
      <Modal visible={pinModal} animationType="fade" transparent onRequestClose={() => setPinModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', padding: 20 }}>
          <Card style={{ padding: 18 }}>
            <T style={{ fontSize: 17, fontWeight: '900', marginBottom: 8 }}>{pinMode === 'set' ? (deleteGuard ? (language === 'en' ? "Change Protection Password" : "تغییر رمز محافظت") : (language === 'en' ? "Set Protection Password" : "تنظیم رمز محافظت")) : (language === 'en' ? "Confirm Delete All Data" : "تأیید حذف همه اطلاعات")}</T>
            <T style={{ color: C.muted, fontSize: 12, lineHeight: 20, marginBottom: 12 }}>{pinMode === 'set' ? (language === 'en' ? "Set a separate password with at least 6 characters. This is not your app login password." : "یک رمز جداگانه با حداقل ۶ نویسه تعیین کنید. این رمز، رمز ورود برنامه نیست.") : (language === 'en' ? "Enter the protection password to delete all transactions and settings." : "برای حذف همه معاملات و تنظیمات، رمز محافظت را وارد کنید.")}</T>
            <Input value={pinValue} onChangeText={(v) => { setPinValue(v); setPinError(''); }} secureTextEntry placeholder={language === 'en' ? "Protection Password" : "رمز محافظت"} autoCapitalize="none" />
            {pinMode === 'delete' ? <><Input value={deleteAccountPassword} onChangeText={(v) => { setDeleteAccountPassword(v); setPinError(''); }} secureTextEntry placeholder="رمز ورود حساب کاربری" autoCapitalize="none" style={{ marginTop: 9 }} /><Input value={deletePhrase} onChangeText={(v) => { setDeletePhrase(v); setPinError(''); }} placeholder="عبارت حذف تمام اطلاعات را دقیقاً تایپ کنید" autoCapitalize="none" style={{ marginTop: 9 }} /></> : null}
            {pinMode === 'set' ? <Input value={pinConfirm} onChangeText={(v) => { setPinConfirm(v); setPinError(''); }} secureTextEntry placeholder={language === 'en' ? "Confirm Protection Password" : "تکرار رمز محافظت"} autoCapitalize="none" style={{ marginTop: 9 }} /> : null}
            {pinError ? <T style={{ color: C.red, fontSize: 11.5, marginTop: 8 }}>{pinError}</T> : null}
            <View style={{ flexDirection: ROW, gap: 9, marginTop: 16 }}>
              <Btn label={pinMode === 'set' ? (language === 'en' ? "Save Password" : "ذخیره رمز") : (language === 'en' ? "Confirm and Delete Data" : "تأیید و حذف اطلاعات")} color={pinMode === 'set' ? C.primary : C.red} style={{ flex: 1 }} onPress={pinMode === 'set' ? saveDeletePin : confirmProtectedDelete} />
              <Btn label={language === 'en' ? "Cancel" : "انصراف"} outline color={C.muted} style={{ flex: 1 }} onPress={() => { setPinModal(false); setPinValue(''); setDeletePhrase(''); setDeleteAccountPassword(''); }} />
            </View>
          </Card>
        </View>
      </Modal>
      <ImageCropEditor language={language} request={cropRequest} onCancel={() => setCropRequest(null)} onSave={(uri) => { if (cropRequest && cropRequest.kind === 'background') { setHomeBackground(uri); notify(language === 'en' ? "Crop selected. Press Save to apply it." : "برش تصویر انتخاب شد؛ برای ثبت نهایی دکمه ذخیره را بزنید."); } else if (cropRequest) { updateProfile({ photo: uri }); notify(language === 'en' ? "Profile crop selected. Press Save to apply it." : "برش عکس پروفایل انتخاب شد؛ برای ثبت نهایی دکمه ذخیره را بزنید."); } setCropRequest(null); }} />
      <Modal visible={restoreOpen} animationType="slide" onRequestClose={() => setRestoreOpen(false)}>
        <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: insets.top + 16 }}>
          <T style={[S.bismillah, { color: C.primary }]}>بسم الله الرحمن الرحیم</T>
          <T style={{ fontSize: 18, fontWeight: '800', marginBottom: 6 }}>{language === 'en' ? "Restore Backup" : "بازیابی پشتیبان"}</T>
          <T style={{ color: C.muted, fontSize: 12.5, marginBottom: 12, lineHeight: 20 }}>{language === 'en' ? "Paste the complete backup text here. Note: current data will be replaced by the backup." : "متن کامل پشتیبان را اینجا بچسبانید. توجه: اطلاعات فعلی با نسخه پشتیبان جایگزین می‌شود."}</T>
          <Input value={restoreText} onChangeText={setRestoreText} multiline placeholder={language === 'en' ? "Enter backup text here" : "متن نسخه پشتیبان را اینجا وارد کنید"} style={{ minHeight: 220, textAlign: 'left', writingDirection: 'ltr' }} />
          <View style={{ flexDirection: ROW, gap: 10, marginTop: 14 }}>
            <Btn label={language === 'en' ? "Restore" : "بازیابی"} icon="checkmark" style={{ flex: 1 }} onPress={restore} />
            <Btn label={language === 'en' ? "Cancel" : "لغو"} outline color={C.muted} style={{ flex: 1 }} onPress={() => setRestoreOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}



function BackupScreen(props) {
  const { data, setData, notify, confirm, onBack } = props;
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const makePayload = () => ({ app: 'EasyAccounting', version: 3, exportedAt: new Date().toISOString(), ...data });

  const createBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const payload = makePayload();
      const json = JSON.stringify(payload, null, 2);
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = 'EasyAccounting-Backup-' + stamp + '.json';

      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        notify('فایل پشتیبان دانلود شد.');
      } else if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) {
          notify('ذخیره فایل لغو شد؛ پوشه‌ای برای ذخیره انتخاب نشد.', 'error');
          return;
        }
        const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, filename, 'application/json');
        await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
        notify('فایل پشتیبان در پوشه انتخاب‌شده ذخیره شد.');
      } else {
        const fileUri = FileSystem.cacheDirectory + filename;
        await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
        await Share.share({ url: fileUri, title: 'پشتیبان حسابداری آسان' });
        notify('فایل پشتیبان آماده ذخیره است.');
      }
    } catch (e) {
      notify('ساخت فایل پشتیبان انجام نشد: ' + (e?.message || 'خطای نامشخص'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const restoreFromFile = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json', 'application/octet-stream'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const asset = picked.assets[0];
      if (asset.name && !asset.name.toLowerCase().endsWith('.json')) {
        throw new Error('لطفاً فایل پشتیبان با پسوند .json انتخاب کنید.');
      }
      const raw = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.app !== 'EasyAccounting' || !Array.isArray(parsed.transactions)) throw new Error('ساختار فایل پشتیبان معتبر نیست.');
      const valid = parsed.transactions.every((t) => {
        if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !['income', 'expense', 'transfer', 'opening', 'exchange'].includes(t.type) || !parseJ(t.date)) return false;
        if (t.type === 'exchange') return Number(t.giveAmount) > 0 && Number(t.getAmount) > 0;
        return Number.isFinite(Number(t.amount)) && Number(t.amount) > 0;
      });
      if (!valid) throw new Error('یکی از معاملات فایل پشتیبان نامعتبر است.');
      const safeData = normalize(parsed);
      confirm({
        title: 'تأیید بازیابی پشتیبان',
        message: 'اطلاعات فعلی این دستگاه با اطلاعات فایل انتخاب‌شده جایگزین می‌شود. فقط در صورت اطمینان ادامه دهید.',
        confirmText: 'بازیابی و جایگزینی',
        danger: true,
        onConfirm: () => {
          setData(safeData);
          notify('اطلاعات فایل پشتیبان با موفقیت بازیابی شد.');
        },
      });
    } catch (e) {
      notify('خواندن فایل پشتیبان ناموفق بود: ' + (e?.message || 'فایل نامعتبر است.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 7, paddingBottom: 12 }]}>
        <T style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900', textAlign: 'center', alignSelf: 'center', marginBottom: 7 }}>بسم الله الرحمن الرحیم</T>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <View style={{ flex: 1 }}>
            <T style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>پشتیبان‌گیری و داده‌ها</T>
            <T style={{ color: '#E5EFFB', fontSize: 10.5, marginTop: 2 }}>ذخیره و بازیابی فایل پشتیبان</T>
          </View>
          <TouchableOpacity onPress={onBack} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 40, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)' }}>
            <Ionicons name="arrow-forward-circle-outline" size={19} color="#FFFFFF" />
            <T style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 }}>بازگشت</T>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 24) + 92, gap: 9 }}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ padding: 12, marginBottom: 0 }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Ionicons name="phone-portrait-outline" size={21} color={C.primary} />
            <T style={{ fontWeight: '900', fontSize: 14 }}>پشتیبان‌گیری روی گوشی</T>
          </View>
          <T style={{ color: C.muted, fontSize: 11, lineHeight: 17, marginBottom: 9 }}>یک فایل واقعی با پسوند JSON بسازید یا فایل قبلی را از حافظه انتخاب کنید.</T>
          <View style={{ flexDirection: ROW, gap: 8 }}>
            <Btn label={busy ? 'لطفاً صبر کنید...' : 'ایجاد فایل پشتیبان'} icon="download-outline" style={{ flex: 1 }} onPress={createBackup} />
            <Btn label="بازیابی از فایل" icon="folder-open-outline" color={C.sky} style={{ flex: 1 }} onPress={restoreFromFile} />
          </View>
        </Card>

        <Card style={{ padding: 12, marginBottom: 0 }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <Ionicons name="cloud-outline" size={21} color={C.primary} />
            <T style={{ fontWeight: '900', fontSize: 14 }}>پشتیبان‌گیری ابری</T>
          </View>
          {props.userEmail ? <T style={{ color: C.primary, fontSize: 10.5, fontWeight: '800', marginBottom: 5 }}>حساب واردشده: {props.userEmail}</T> : null}
          <T style={{ color: C.muted, fontSize: 10.5, lineHeight: 16, marginBottom: 7 }}>{props.cloudBackupStatus || 'پشتیبان ابری زیر حساب کاربری شما ذخیره می‌شود.'}</T>
          <View style={{ flexDirection: ROW, gap: 8 }}>
            <Btn label="ذخیره در ابر" icon="cloud-upload" style={{ flex: 1 }} onPress={props.onCloudBackup} />
            <Btn label="بازیابی از ابر" icon="cloud-download" color={C.sky} style={{ flex: 1 }} onPress={props.onCloudRestore} />
          </View>
        </Card>

        <Card style={{ padding: 12, marginBottom: 0 }}>
          <T style={{ fontWeight: '900', fontSize: 13, marginBottom: 4 }}>زمان‌بندی پشتیبان ابری</T>
          <T style={{ color: C.muted, fontSize: 10.5, lineHeight: 16, marginBottom: 7 }}>پشتیبان‌گیری زمان‌بندی‌شده فقط هنگام باز بودن برنامه و اتصال اینترنت اجرا می‌شود.</T>
          <Chips options={[
            { v: '-1', l: 'پس از هر تغییر' },
            { v: '1', l: '۱ دقیقه' },
            { v: '60', l: '۱ ساعت' },
            { v: '1440', l: '۱ روز' },
            { v: '10080', l: '۱ هفته' },
            { v: '43200', l: '۱ ماه' },
            { v: '0', l: 'فقط دستی' },
          ]} value={String(props.cloudBackupInterval ?? -1)} onChange={(v) => props.onCloudBackupIntervalChange && props.onCloudBackupIntervalChange(Number(v))} />
        </Card>
      </ScrollView>
    </View>
  );
}

function PasswordSettings({ userEmail, language = 'fa', onBack, mode = 'password' }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [busyPassword, setBusyPassword] = useState(false);
  const [busyEmail, setBusyEmail] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const insets = useSafeAreaInsets();

  const changePassword = async () => {
    setPasswordMessage('');
    if (!userEmail || !currentPassword) { setPasswordMessage('ایمیل حساب و رمز فعلی لازم است.'); setPasswordError(true); return; }
    if (newPassword.length < 8) { setPasswordMessage('رمز جدید باید حداقل ۸ نویسه داشته باشد.'); setPasswordError(true); return; }
    if (newPassword !== confirmPassword) { setPasswordMessage('تکرار رمز جدید یکسان نیست.'); setPasswordError(true); return; }
    if (newPassword === currentPassword) { setPasswordMessage('رمز جدید باید با رمز فعلی متفاوت باشد.'); setPasswordError(true); return; }
    setBusyPassword(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: userEmail, password: currentPassword });
      if (verifyError) { setPasswordMessage('رمز فعلی حساب نادرست است.'); setPasswordError(true); return; }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) { setPasswordMessage('تغییر رمز انجام نشد: ' + error.message); setPasswordError(true); return; }
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setPasswordMessage('رمز ورود حساب با موفقیت تغییر کرد.'); setPasswordError(false);
    } catch (e) { setPasswordMessage('ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.'); setPasswordError(true); }
    finally { setBusyPassword(false); }
  };

  const changeEmail = async () => {
    setEmailMessage('');
    const cleanEmail = String(newEmail || '').trim().toLowerCase();
    if (!userEmail || !emailPassword) { setEmailMessage('رمز فعلی حساب را وارد کنید.'); setEmailError(true); return; }
    if (!cleanEmail || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(cleanEmail)) { setEmailMessage('ایمیل جدید معتبر نیست.'); setEmailError(true); return; }
    if (cleanEmail === String(userEmail).toLowerCase()) { setEmailMessage('ایمیل جدید با ایمیل فعلی یکسان است.'); setEmailError(true); return; }
    setBusyEmail(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: userEmail, password: emailPassword });
      if (verifyError) { setEmailMessage('رمز فعلی حساب نادرست است.'); setEmailError(true); return; }
      const { error } = await supabase.auth.updateUser({ email: cleanEmail });
      if (error) { setEmailMessage('درخواست تغییر ایمیل انجام نشد: ' + error.message); setEmailError(true); return; }
      setEmailPassword('');
      setEmailMessage('لینک تأیید به ایمیل جدید ارسال شد. تا تأیید آن، ایمیل قبلی فعال می‌ماند.'); setEmailError(false);
    } catch (e) { setEmailMessage('ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.'); setEmailError(true); }
    finally { setBusyEmail(false); }
  };

  const messageBox = (message, error) => message ? <View style={{ padding: 9, borderRadius: 10, marginTop: 10, backgroundColor: error ? '#FDECEC' : '#E6F6ED' }}><T style={{ color: error ? C.red : C.green, fontWeight: '700', lineHeight: 19, fontSize: 11 }}>{message}</T></View> : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ backgroundColor: C.primary, paddingTop: Math.max(insets.top, 12) + 12, paddingBottom: 16, paddingHorizontal: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}>
          <TouchableOpacity onPress={onBack} style={{ flexDirection: ROW, alignItems: 'center', gap: 7, padding: 9, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)' }}>
            <Ionicons name="arrow-forward-circle-outline" size={20} color="#fff" />
            <T style={{ color: '#fff', fontWeight: '800' }}>بازگشت</T>
          </TouchableOpacity>
          <T style={{ color: '#fff', fontSize: 19, fontWeight: '900' }}>{mode === 'email' ? 'تغییر ایمیل ورود' : 'تغییر رمز عبور'}</T>
        </View>
        <T style={{ color: '#E6FFF5', fontSize: 12, textAlign: 'right', marginTop: 12 }}>{mode === 'email' ? 'به‌روزرسانی ایمیل ورود به حساب' : 'به‌روزرسانی رمز ورود به حساب'}</T>
      </View>
      <ScrollView style={{ flex: 1 }} horizontal={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 10, paddingBottom: 150 }}>
        {mode === 'password' ? <Card style={{ padding: 14 }}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <Ionicons name="lock-closed-outline" size={27} color={C.primary} />
              <T style={{ fontSize: 14, fontWeight: '900', textAlign: 'center', marginTop: 5 }}>تغییر رمز عبور</T>
            </View>
            <T style={{ fontSize: 10.5, color: C.muted, marginBottom: 5 }}>رمز فعلی</T>
            <Input value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry placeholder="رمز فعلی" autoCapitalize="none" />
            <T style={{ fontSize: 10.5, fontWeight: '800', marginTop: 10, marginBottom: 5 }}>رمز جدید</T>
            <Input value={newPassword} onChangeText={setNewPassword} secureTextEntry placeholder="حداقل ۸ نویسه" autoCapitalize="none" />
            <T style={{ fontSize: 10.5, fontWeight: '800', marginTop: 10, marginBottom: 5 }}>تکرار رمز</T>
            <Input value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="تکرار رمز جدید" autoCapitalize="none" />
            {messageBox(passwordMessage, passwordError)}
            <Btn label={busyPassword ? 'در حال ذخیره...' : 'ذخیره رمز'} icon="save-outline" disabled={busyPassword} style={{ marginTop: 12, minHeight: 43 }} onPress={changePassword} />
          </Card> : <Card style={{ padding: 14 }}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <Ionicons name="mail-outline" size={27} color={C.primary} />
              <T style={{ fontSize: 14, fontWeight: '900', textAlign: 'center', marginTop: 5 }}>تغییر ایمیل</T>
            </View>
            <T style={{ fontSize: 10.5, color: C.muted, marginBottom: 5 }}>ایمیل فعلی</T>
            <View style={{ borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 8, minHeight: 43, justifyContent: 'center' }}>
              <T style={{ fontSize: 10.5, textAlign: 'left' }}>{userEmail || 'ثبت نشده'}</T>
            </View>
            <T style={{ fontSize: 10.5, fontWeight: '800', marginTop: 10, marginBottom: 5 }}>ایمیل جدید</T>
            <Input value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" placeholder="ایمیل جدید" />
            <T style={{ fontSize: 10.5, fontWeight: '800', marginTop: 10, marginBottom: 5 }}>رمز فعلی حساب</T>
            <Input value={emailPassword} onChangeText={setEmailPassword} secureTextEntry placeholder="برای تأیید هویت" autoCapitalize="none" />
            {messageBox(emailMessage, emailError)}
            <Btn label={busyEmail ? 'در حال ارسال...' : 'ارسال تأیید ایمیل'} icon="mail-outline" disabled={busyEmail} style={{ marginTop: 12, minHeight: 43 }} onPress={changeEmail} />
          </Card>}
        <Card style={{ padding: 11, marginTop: 10 }}>
          <T style={{ fontWeight: '800', marginBottom: 4 }}>نکته امنیتی</T>
          <T style={{ color: C.muted, fontSize: 11, lineHeight: 18 }}>تغییر ایمیل پس از تأیید لینک ارسالی نهایی می‌شود. تغییر رمز ورود، رمز جداگانهٔ محافظت از حذف اطلاعات را تغییر نمی‌دهد.</T>
        </Card>
      </ScrollView>
    </View>
  );
}
export { Settings, BackupScreen, PasswordSettings };
