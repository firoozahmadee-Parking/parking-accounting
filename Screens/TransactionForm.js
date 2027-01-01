import React, { useState, useRef } from 'react';
import { View, Modal, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, TRANSFER_OPTS, parseNum, parseJ, displayJ, todayJ, addDaysJ, toFa, toEn, fmt, longDate, rateText, calcBalances, negativeWarning, uid, useCur, MONTHS, j2g } from '../constants';
import { S } from '../styles';
import { T, Card, Btn, Chips, Field, Input, CurrencyPicker, ConfirmOverlay, TxItem, Empty } from '../components';

function TxForm({ initialType, editing, data, sessionRecords = [], onSave, onClose, onEdit, onDelete, onSessionTypeChange, onAddCategory, onAddPhoto }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const amountRef = useRef(null);
  const noteRef = useRef(null);
  const e = editing;
  const [type, setType] = useState(e ? e.type : initialType);
  const [date, setDate] = useState(e ? displayJ(e.date) : displayJ(todayJ()));
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => { const p = parseJ(e ? e.date : todayJ()); return p ? p.slice(0, 7) : todayJ().slice(0, 7); });
  const [transferRoute, setTransferRoute] = useState(() => { const from = e && e.type === 'transfer' ? (e.account || 'cash') : 'cash'; const to = e && e.type === 'transfer' ? (e.toAccount || (from === 'cash' ? 'exchange' : 'cash')) : 'exchange'; return from + '_' + to; });
  const account = transferRoute.split('_')[0];
  const toAccount = transferRoute.split('_')[1] || (account === 'cash' ? 'exchange' : 'cash');
  const [amount, setAmount] = useState(e && e.amount != null ? String(e.amount) : '');
  const [currency, setCurrency] = useState((e && e.currency) || 'AFN');
  const [category, setCategory] = useState((e && e.category) || '');
  const [note, setNote] = useState((e && e.note) || '');
  // فقط برای ویرایش ثبت‌های پیشین تبدیل ارز نسخه قبلی نگه داشته شده است.
  const [giveCur, setGiveCur] = useState((e && e.giveCurrency) || 'AFN');
  const [giveAmt, setGiveAmt] = useState(e && e.giveAmount != null ? String(e.giveAmount) : '');
  const [getCur, setGetCur] = useState((e && e.getCurrency) || 'AFN');
  const [getAmt, setGetAmt] = useState(e && e.getAmount != null ? String(e.getAmount) : '');
  const [err, setErr] = useState('');
  const submitLock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [dlg, setDlg] = useState(null);
  const [categoryDialogVisible, setCategoryDialogVisible] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const addPhoto = async (source) => {
    try {
      setPhotoBusy(true);
      const permission = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { setErr('برای انتخاب یا گرفتن عکس، اجازهٔ دسترسی لازم است.'); return; }
      const options = { mediaTypes: ['images'], quality: 0.82, allowsEditing: false, base64: true };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (onAddPhoto) await onAddPhoto({ type, uri: asset.uri, base64: asset.base64 || null, title: type === 'income' ? 'تصویر ثبت درآمد' : 'تصویر ثبت مصارف', createdAt: Date.now() });
    } catch (error) { setErr('ثبت تصویر انجام نشد: ' + (error?.message || 'خطا')); }
    finally { setPhotoBusy(false); }
  };

  const cats = type === 'income' ? data.incomeCats : data.expenseCats;
  const catList = [...(category && !cats.includes(category) ? [category, ...cats] : cats)].sort((a, b) => a.localeCompare(b, 'fa'));
  const catValue = category || cats[0] || '';
  const meta = TYPE_META[type] || TYPE_META.income;
  const a = parseNum(amount);
  const ga = parseNum(giveAmt);
  const ra = parseNum(getAmt);
  const rate = ga > 0 && ra > 0 ? rateText({ giveAmount: ga, getAmount: ra, giveCurrency: giveCur, getCurrency: getCur }, cn) : '';

  const submit = () => {
    setErr('');
    const d = parseJ(date);
    if (!d) return setErr('تاریخ نامعتبر است. قالب درست: سال/ماه/روز؛ نمونه ۱۴۰۵/۰۱/۰۱');

    const transactionAccount = type === 'transfer' ? account : (e && e.account ? e.account : 'cash');
    let tx = { id: e ? e.id : uid(), createdAt: e ? e.createdAt : Date.now(), type, date: d, account: transactionAccount, note: note.trim() };
    if (type === 'income' || type === 'expense') {
      if (!(a > 0) || !Number.isFinite(a) || !Number.isInteger(a)) return setErr('مبلغ را به واحد پول انتخاب‌شده، بزرگ‌تر از صفر و بدون اعشار وارد کنید.');
      tx = { ...tx, amount: a, currency };
      if (type === 'income' || type === 'expense') tx.category = catValue;
    } else if (type === 'transfer') {
      if (!(a > 0) || !Number.isFinite(a) || !Number.isInteger(a)) return setErr('مبلغ انتقال را به واحد پول انتخاب‌شده و بدون اعشار وارد کنید.');
      tx = { ...tx, amount: a, currency, toAccount };
    } else if (type === 'exchange') {
      if (!(ga > 0) || !(ra > 0)) return setErr('مبالغ ثبت‌های پیشین تبدیل ارز باید معتبر باشند.');
      if (giveCur === getCur) return setErr('ارز پرداختی و دریافتی نباید یکسان باشند.');
      tx = { ...tx, giveCurrency: giveCur, giveAmount: ga, getCurrency: getCur, getAmount: ra };
    }

    const base = calcBalances(data.transactions, e ? e.id : null, data.loans);
    // پرداخت به صرافی حتی با موجودی ناکافی مجاز است؛ مانده صرافی می‌تواند منفی شود.
    // دریافت از صرافی و سایر انتقالات همچنان باید موجودی کافی داشته باشند.
    const paymentToExchange = type === 'transfer' && account === 'cash' && toAccount === 'exchange';
    const warn = !paymentToExchange && (type === 'transfer' || type === 'exchange') ? negativeWarning(base, tx, cn) : null;
    if (warn) return setErr(warn);
    // جلوگیری از ثبت تکراری در اثر چند بار لمس سریع دکمه ذخیره
    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    onSave(tx);
    if (!e && (type === 'income' || type === 'expense' || type === 'transfer')) {
      setAmount('');
      setNote('');
      setCategory('');
      if (type === 'transfer') setTransferRoute('cash_exchange');
      setErr('');
      setTimeout(() => amountRef.current && amountRef.current.focus(), 180);
      setTimeout(() => { submitLock.current = false; setSaving(false); }, 700);
    }
  };

  const typeBtns = ['income', 'expense', 'transfer'];
  const isLegacyExchange = type === 'exchange';
  const currentSession = sessionRecords.filter((item) => item.type === type).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0));
  const sectionTotal = currentSession.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const monthParts = calendarMonth.split('/').map(Number);
  const calYear = monthParts[0], calMonth = monthParts[1];
  const shiftCalendarMonth = (delta) => {
    let y = calYear, m = calMonth + delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setCalendarMonth(`${y}/${String(m).padStart(2, '0')}`);
  };
  const daysInCalendarMonth = Array.from({ length: 31 }, (_, i) => i + 1)
    .filter((day) => !!parseJ(`${calYear}/${String(calMonth).padStart(2, '0')}/${String(day).padStart(2, '0')}`));
  const firstGregorian = j2g(calYear, calMonth, 1);
  const firstWeekday = (new Date(firstGregorian[0], firstGregorian[1] - 1, firstGregorian[2]).getDay() + 1) % 7;
  const selectedParts = parseJ(date)?.split('/').map(Number) || [];
  const todayParts = parseJ(todayJ()).split('/').map(Number);
  const weekDays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[S.formHead, { paddingTop: insets.top + 8, backgroundColor: meta.color }]}>
          <View style={{ width: 36 }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T style={{ color: '#fff', fontSize: 13, fontWeight: '700', marginBottom: 3 }}>بسم الله الرحمن الرحیم</T>
            <T style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>{e ? 'ویرایش' : 'ثبت'} {meta.label}</T>
          </View>
          <TouchableOpacity onPress={onClose} style={S.closeBtn}>
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>


        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {!e ? (
            <View style={{ flexDirection: ROW, gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              {typeBtns.map((k) => {
                const on = k === type;
                return (
                  <TouchableOpacity key={k} onPress={() => { if (k !== type && onSessionTypeChange) onSessionTypeChange(); setType(k); setCategory(''); setAmount(''); setErr(''); setTimeout(() => amountRef.current && amountRef.current.focus(), 150); }} style={[S.seg, on && { backgroundColor: TYPE_META[k].color, borderColor: TYPE_META[k].color }]}>
                    <Ionicons name={TYPE_META[k].icon} size={18} color={on ? '#fff' : TYPE_META[k].color} />
                    <T style={{ color: on ? '#fff' : C.text, fontSize: 12, fontWeight: '700' }}>{TYPE_META[k].label}</T>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <Card style={{ padding: 14 }}>
            <View style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <T style={{ color: C.muted, fontSize: 12, fontWeight: '600' }}>تاریخ شمسی (سال/ماه/روز)</T>
                {parseJ(date) ? <T style={{ color: C.primary, fontSize: 12, fontWeight: '600' }}>{longDate(date)}</T> : null}
              </View>
              <View style={{ flexDirection: ROW, gap: 8, alignItems: 'center' }}>
                <TouchableOpacity style={S.stepBtn} onPress={() => setDate(displayJ(addDaysJ(date, 1)))}>
                  <Ionicons name="chevron-up" size={18} color={C.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { const p = parseJ(date); setCalendarMonth(p ? p.slice(0, 7) : todayJ().slice(0, 7)); setCalendarVisible(true); }} style={{ flex: 1, minHeight: 46, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: C.card }}>
                  <T style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{toFa(date)}</T>
                </TouchableOpacity>
                <TouchableOpacity style={S.stepBtn} onPress={() => setDate(displayJ(addDaysJ(date, -1)))}>
                  <Ionicons name="chevron-down" size={18} color={C.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={[S.stepBtn, { paddingHorizontal: 12, width: undefined }]} onPress={() => setDate(displayJ(todayJ()))}>
                  <T style={{ color: C.primary, fontWeight: '700', fontSize: 12 }}>امروز</T>
                </TouchableOpacity>
              </View>
            </View>

            {type === 'transfer' ? (
              <Field label="نوع انتقال مالی" hint={transferRoute === 'cash_exchange' ? 'پول از صندوق نقدی به صرافی منتقل می‌شود.' : transferRoute === 'exchange_cash' ? 'پول از صرافی به صندوق نقدی منتقل می‌شود.' : transferRoute === 'cash_bank' ? 'پول از صندوق نقدی به حساب بانکی واریز می‌شود.' : 'پول از حساب بانکی به صندوق نقدی برداشت می‌شود.'}>
                <Chips options={TRANSFER_OPTS} value={transferRoute} onChange={setTransferRoute} color={meta.color} />
              </Field>
            ) : null}

            {isLegacyExchange ? (
              <>
                <Field label="مبلغ پرداختی (سابق)">
                  <Input value={toFa(giveAmt)} onChangeText={(v) => setGiveAmt(toEn(v))} keyboardType="number-pad" placeholder="" />
                  <View style={{ height: 8 }} />
                  <Chips options={data.currencies.map((c) => ({ v: c.code, l: c.name }))} value={giveCur} onChange={setGiveCur} color={C.red} />
                </Field>
                <Field label="مبلغ دریافتی (سابق)">
                  <Input value={toFa(getAmt)} onChangeText={(v) => setGetAmt(toEn(v))} keyboardType="number-pad" placeholder="" />
                  <View style={{ height: 8 }} />
                  <Chips options={data.currencies.map((c) => ({ v: c.code, l: c.name }))} value={getCur} onChange={setGetCur} color={C.green} />
                </Field>
                {rate ? <View style={S.rateBox}><Ionicons name="trending-up" size={18} color={C.violet} /><T style={{ color: C.violet, fontWeight: '800' }}>{rate}</T></View> : null}
              </>
            ) : (
              <>
              <Field label="مقدار پول">
                <View style={{flexDirection:ROW,alignItems:'center',gap:9}}><View style={{flex:1}}><Input ref={amountRef} autoFocus={!e} selectTextOnFocus={!e} value={toFa(amount)} onChangeText={(v) => setAmount(toEn(v).replace(/[^0-9]/g, ''))} onFocus={() => { if (amount === '0' || amount === '.') setAmount(''); }} keyboardType="number-pad" placeholder="" /></View><CurrencyPicker currencies={data.currencies} value={currency} onChange={setCurrency}/></View>
                {a > 0 ? <T style={S.preview}>{fmt(a)} {cn(currency)}</T> : null}
              </Field>
              </>
            )}

            {type === 'income' || type === 'expense' ? (
              <Field label="دسته‌بندی">
                <Chips options={catList.map((c) => ({ v: c, l: c }))} value={catValue} onChange={(v) => { setCategory(v); setTimeout(() => noteRef.current && noteRef.current.focus(), 120); }} color={meta.color} />
                <TouchableOpacity onPress={() => { setNewCategoryName(''); setCategoryDialogVisible(true); }} activeOpacity={0.8} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 10, paddingVertical: 10, borderRadius: 9, borderWidth: 1, borderStyle: 'dashed', borderColor: meta.color, backgroundColor: meta.soft }}>
                  <Ionicons name="add-circle-outline" size={19} color={meta.color} />
                  <T style={{ color: meta.color, fontSize: 13, fontWeight: '800' }}>افزودن دسته جدید</T>
                </TouchableOpacity>
              </Field>
            ) : null}
            {type === 'income' || type === 'expense' ? (
              <View style={{ marginTop: 4, marginBottom: 12, padding: 12, borderWidth: 1, borderColor: meta.color, borderStyle: 'dashed', borderRadius: 12, backgroundColor: meta.soft }}>
                <T style={{ color: meta.color, fontSize: 14, fontWeight: '900', marginBottom: 5 }}>دفترچهٔ تصاویر {type === 'income' ? 'درآمد' : 'مصارف'}</T>
                <T style={{ color: C.text, fontSize: 12, marginBottom: 10 }}>تصویرها مستقل از مبلغ و ثبت معامله ذخیره می‌شوند.</T>
                <View style={{ flexDirection: ROW, gap: 8 }}>
                  <TouchableOpacity disabled={photoBusy} onPress={() => addPhoto('camera')} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 9, backgroundColor: meta.color, flexDirection: ROW, gap: 6 }}>
                    <Ionicons name="camera-outline" size={18} color="#fff" /><T style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{photoBusy ? 'در حال ثبت...' : 'گرفتن عکس'}</T>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={photoBusy} onPress={() => addPhoto('gallery')} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 9, borderWidth: 1, borderColor: meta.color, flexDirection: ROW, gap: 6 }}>
                    <Ionicons name="images-outline" size={18} color={meta.color} /><T style={{ color: meta.color, fontWeight: '800', fontSize: 12 }}>انتخاب از گالری</T>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
            <Field label="جزئیات (اختیاری)">
              <Input ref={noteRef} value={note} onChangeText={setNote} onFocus={() => { const end = note.length; setTimeout(() => noteRef.current && noteRef.current.setNativeProps({ selection: { start: end, end } }), 0); }} placeholder={type === 'income' ? "مثلاً دریافتی بابت پارچه‌های امروز" : type === 'expense' ? "مثلاً پرداخت معاش" : type === 'transfer' ? (transferRoute === 'cash_exchange' ? "مثلاً پرداخت پول به صرافی جهت ذخیره" : transferRoute === 'exchange_cash' ? "مثلاً دریافت پول از صرافی" : transferRoute === 'cash_bank' ? "مثلاً واریز درآمد به حساب بانکی" : "مثلاً برداشت پول از بانک") : "مثلاً نام طرف حساب یا توضیحات معامله"} multiline />
            </Field>
          </Card>

          {err ? <View style={S.errBox}><Ionicons name="alert-circle" size={18} color={C.red} /><T style={{ color: C.red, flex: 1, fontSize: 13 }}>{err}</T></View> : null}
          <Btn label={saving ? 'در حال ذخیره...' : e ? 'ذخیره تغییرات' : `ثبت ${meta.label}`} icon="checkmark-circle" color={meta.color} onPress={submit} disabled={saving} style={{ marginTop: 14, paddingVertical: 14 }} />

          <View style={{ marginTop: 22, marginBottom: 8 }}>
            <T style={{ fontSize: 16, fontWeight: '800', color: C.text }}>پیشینه {meta.label} همین بخش</T>
            <View style={{ flexDirection: ROW, gap: 8, marginTop: 10 }}>
              <View style={{ flex: 1, backgroundColor: C.primarySoft, borderRadius: 10, padding: 12 }}>
                <T style={{ color: C.muted, fontSize: 11 }}>شمار ثبت‌ها</T>
                <T style={{ color: C.text, fontWeight: '900', fontSize: 18 }}>{toFa(currentSession.length)}</T>
              </View>
              <View style={{ flex: 1, backgroundColor: C.primarySoft, borderRadius: 10, padding: 12 }}>
                <T style={{ color: C.muted, fontSize: 11 }}>مجموع مبلغ</T>
                <T style={{ color: C.text, fontWeight: '900', fontSize: 16 }}>{fmt(sectionTotal)} افغانی</T>
                <T style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>فقط ثبت‌های همین نوبت حضور</T>
              </View>
            </View>
          </View>
          <T style={{ fontSize: 14, fontWeight: '800', color: C.text, marginTop: 12, marginBottom: 8 }}>ثبت‌های انجام‌شده در همین نوبت</T>
          {currentSession.length ? currentSession.map((item) => (
            <TxItem key={item.id} t={item} onEdit={onEdit} onDelete={(target) => setDlg({ title: 'حذف ثبت', message: 'این ثبت حذف شود؟ این کار قابل بازگشت نیست.', confirmText: 'حذف', danger: true, onConfirm: () => onDelete(target) })} />
          )) : <Empty icon="document-text-outline" text="در این نوبت هنوز چیزی ثبت نشده است." />}
          <T style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 8 }}>پیشینه همه معاملات در بخش «تمام معاملات» و فهرست‌های جداگانه قابل مشاهده است.</T>
        </ScrollView>
        <Modal visible={categoryDialogVisible} transparent animationType="fade" onRequestClose={() => setCategoryDialogVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.48)', justifyContent: 'center', padding: 20 }}>
            <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 18 }}>
              <T style={{ color: C.text, fontSize: 16, fontWeight: '900', marginBottom: 12 }}>{'افزودن دسته ' + (type === 'income' ? 'درآمد' : 'مصارف')}</T>
              <TextInput value={newCategoryName} onChangeText={setNewCategoryName} placeholder="نام دسته جدید" placeholderTextColor={C.muted} autoFocus textAlign="right" returnKeyType="done" style={{ borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: C.text, backgroundColor: C.bg, marginBottom: 14 }} />
              <View style={{ flexDirection: ROW, gap: 9 }}>
                <TouchableOpacity onPress={() => { const name = newCategoryName.trim(); if (!name) return; const list = type === 'income' ? data.incomeCats : data.expenseCats; const duplicate = list.find((item) => String(item).trim().toLocaleLowerCase() === name.toLocaleLowerCase()); if (duplicate) setCategory(duplicate); else { if (onAddCategory) onAddCategory(type, name); setCategory(name); } setCategoryDialogVisible(false); }} style={{ flex: 1, backgroundColor: meta.color, borderRadius: 9, paddingVertical: 12, alignItems: 'center' }}>
                  <T style={{ color: '#fff', fontWeight: '800' }}>افزودن</T>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setCategoryDialogVisible(false)} style={{ flex: 1, backgroundColor: C.primarySoft, borderRadius: 9, paddingVertical: 12, alignItems: 'center' }}>
                  <T style={{ color: C.text, fontWeight: '700' }}>انصراف</T>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={() => setCalendarVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.42)', justifyContent: 'center', padding: 18 }}>
            <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16 }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <TouchableOpacity onPress={() => shiftCalendarMonth(-1)} style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-forward" size={22} color={C.primary} />
                </TouchableOpacity>
                <View style={{ alignItems: 'center' }}>
                  <T style={{ fontSize: 17, color: C.text, fontWeight: '900' }}>{MONTHS[calMonth - 1]} {toFa(calYear)}</T>
                  <T style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>انتخاب روز</T>
                </View>
                <TouchableOpacity onPress={() => shiftCalendarMonth(1)} style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={22} color={C.primary} />
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: ROW, marginBottom: 6 }}>
                {weekDays.map((day) => <View key={day} style={{ flex: 1, alignItems: 'center', paddingVertical: 7 }}><T style={{ color: C.muted, fontSize: 10, fontWeight: '700' }}>{day}</T></View>)}
              </View>
              <View style={{ flexDirection: ROW, flexWrap: 'wrap' }}>
                {Array.from({ length: firstWeekday }, (_, i) => <View key={`empty-${i}`} style={{ width: '14.2857%', height: 43 }} />)}
                {daysInCalendarMonth.map((day) => {
                  const chosen = selectedParts[0] === calYear && selectedParts[1] === calMonth && selectedParts[2] === day;
                  const today = todayParts[0] === calYear && todayParts[1] === calMonth && todayParts[2] === day;
                  return <TouchableOpacity key={day} onPress={() => { setDate(displayJ(`${calYear}/${String(calMonth).padStart(2, '0')}/${String(day).padStart(2, '0')}`)); setCalendarVisible(false); }} style={{ width: '14.2857%', height: 43, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: chosen ? C.primary : today ? C.primarySoft : 'transparent', borderWidth: today && !chosen ? 1 : 0, borderColor: C.primary }}>
                      <T style={{ color: chosen ? '#fff' : C.text, fontSize: 13, fontWeight: chosen || today ? '900' : '600' }}>{toFa(day)}</T>
                    </View>
                  </TouchableOpacity>;
                })}
              </View>
              <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <TouchableOpacity onPress={() => { setDate(displayJ(todayJ())); setCalendarMonth(todayJ().slice(0, 7)); setCalendarVisible(false); }}><T style={{ color: C.primary, fontWeight: '800' }}>امروز</T></TouchableOpacity>
                <TouchableOpacity onPress={() => setCalendarVisible(false)}><T style={{ color: C.muted, fontWeight: '700' }}>بستن</T></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        <ConfirmOverlay dlg={dlg} onClose={() => setDlg(null)} />
      </KeyboardAvoidingView>
    </Modal>
  );
}


export { TxForm };
