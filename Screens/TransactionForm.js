import React, { useState, useRef } from 'react';
import { View, Modal, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, TRANSFER_OPTS, parseNum, parseJ, displayJ, todayJ, addDaysJ, toFa, toEn, fmt, longDate, rateText, calcBalances, negativeWarning, uid, useCur, MONTHS, j2g } from '../constants';
import { S } from '../styles';
import { T, Card, Btn, Chips, Field, Input, ConfirmOverlay, TxItem, Empty } from '../components';

function TxForm({ initialType, editing, data, sessionRecords = [], onSave, onClose, onEdit, onDelete, onSessionTypeChange }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const amountRef = useRef(null);
  const noteRef = useRef(null);
  const e = editing;
  const [type, setType] = useState(e ? e.type : initialType);
  const [date, setDate] = useState(e ? displayJ(e.date) : displayJ(todayJ()));
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => { const p = parseJ(e ? e.date : todayJ()); return p ? p.slice(0, 7) : todayJ().slice(0, 7); });
  const [account, setAccount] = useState(e ? (e.account || 'cash') : (initialType === 'transfer' ? 'cash' : 'cash'));
  const [amount, setAmount] = useState(e && e.amount != null ? String(e.amount) : '0');
  const [currency, setCurrency] = useState((e && e.currency) || data.mainCurrency || 'AFN');
  const [category, setCategory] = useState((e && e.category) || '');
  const [note, setNote] = useState((e && e.note) || '');
  // فقط برای ویرایش ثبت‌های پیشین تبدیل ارز نسخه قبلی نگه داشته شده است.
  const [giveCur, setGiveCur] = useState((e && e.giveCurrency) || 'AFN');
  const [giveAmt, setGiveAmt] = useState(e && e.giveAmount != null ? String(e.giveAmount) : '');
  const [getCur, setGetCur] = useState((e && e.getCurrency) || 'AFN');
  const [getAmt, setGetAmt] = useState(e && e.getAmount != null ? String(e.getAmount) : '');
  const [err, setErr] = useState('');
  const [dlg, setDlg] = useState(null);

  const cats = type === 'income' ? data.incomeCats : data.expenseCats;
  const catList = [...(category && !cats.includes(category) ? [category, ...cats] : cats)].sort((a, b) => a.localeCompare(b, 'fa'));
  const catValue = category || cats[0] || '';
  const meta = TYPE_META[type] || TYPE_META.income;
  const toAccount = account === 'cash' ? 'exchange' : 'cash';
  const a = parseNum(amount);
  const ga = parseNum(giveAmt);
  const ra = parseNum(getAmt);
  const rate = ga > 0 && ra > 0 ? rateText({ giveAmount: ga, getAmount: ra, giveCurrency: giveCur, getCurrency: getCur }, cn) : '';

  const submit = () => {
    setErr('');
    const d = parseJ(date);
    if (!d) return setErr('تاریخ نامعتبر است. قالب درست: روز/ماه/سال؛ نمونه ۰۱/۰۱/۱۴۰۵');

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
    const warn = type === 'income' ? null : negativeWarning(base, tx, cn);
    // موجودی منفی در حسابداری پارکینگ پذیرفته نمی‌شود؛ هشدار قابل دور زدن نیست.
    if (warn) return setErr(warn);
    onSave(tx);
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

        <View style={{ marginHorizontal: 16, marginTop: 12, marginBottom: 2, padding: 12, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: meta.soft, flexDirection: ROW, alignItems: 'center', gap: 11, shadowColor: '#14213D', shadowOpacity: 0.07, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 2 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: meta.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={meta.icon} size={22} color={meta.color} />
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ color: C.text, fontSize: 14, fontWeight: '900', textAlign: 'right' }}>{e ? 'ویرایش ' : 'ثبت '}{meta.label}</T>
            <T style={{ color: C.muted, fontSize: 11, marginTop: 3, textAlign: 'right' }}>{e ? 'در حال تغییر اطلاعات این معامله' : 'فرم ثبت اطلاعات ' + meta.label}</T>
          </View>
          <View style={{ backgroundColor: meta.soft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 }}>
            <T style={{ color: meta.color, fontSize: 10, fontWeight: '900' }}>{e ? 'ویرایش' : 'ثبت جدید'}</T>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {!e ? (
            <View style={{ flexDirection: ROW, gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              {typeBtns.map((k) => {
                const on = k === type;
                return (
                  <TouchableOpacity key={k} onPress={() => { if (k !== type && onSessionTypeChange) onSessionTypeChange(); setType(k); setCategory(''); setAmount('0'); setErr(''); setTimeout(() => amountRef.current && amountRef.current.focus(), 150); }} style={[S.seg, on && { backgroundColor: TYPE_META[k].color, borderColor: TYPE_META[k].color }]}>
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
                <T style={{ color: C.muted, fontSize: 12, fontWeight: '600' }}>تاریخ شمسی (روز/ماه/سال)</T>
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
              <Field label="نوع انتقال صرافی" hint={account === 'cash' ? 'پول از صندوق نقدی به صرافی می‌رود.' : 'پول از صرافی به صندوق نقدی می‌آید.'}>
                <Chips options={TRANSFER_OPTS} value={account} onChange={setAccount} color={meta.color} />
              </Field>
            ) : null}

            {isLegacyExchange ? (
              <>
                <Field label="مبلغ پرداختی (سابق)">
                  <Input value={toFa(giveAmt)} onChangeText={(v) => setGiveAmt(toEn(v))} keyboardType="decimal-pad" placeholder="مبلغ پرداختی" />
                  <View style={{ height: 8 }} />
                  <Chips options={data.currencies.map((c) => ({ v: c.code, l: c.name }))} value={giveCur} onChange={setGiveCur} color={C.red} />
                </Field>
                <Field label="مبلغ دریافتی (سابق)">
                  <Input value={toFa(getAmt)} onChangeText={(v) => setGetAmt(toEn(v))} keyboardType="decimal-pad" placeholder="مبلغ دریافتی" />
                  <View style={{ height: 8 }} />
                  <Chips options={data.currencies.map((c) => ({ v: c.code, l: c.name }))} value={getCur} onChange={setGetCur} color={C.green} />
                </Field>
                {rate ? <View style={S.rateBox}><Ionicons name="trending-up" size={18} color={C.violet} /><T style={{ color: C.violet, fontWeight: '800' }}>{rate}</T></View> : null}
              </>
            ) : (
              <>
              <Field label={`مبلغ به ${cn(currency)}`}>
                <Input ref={amountRef} autoFocus={!e} selectTextOnFocus={!e} value={toFa(amount)} onChangeText={(v) => setAmount(toEn(v))} keyboardType="decimal-pad" placeholder="مثلاً ۲۵۰۰" />
                {a > 0 ? <T style={S.preview}>{fmt(a)} {cn(currency)}</T> : null}
              </Field>
              </>
            )}

            {type === 'income' || type === 'expense' ? (
              <Field label="دسته‌بندی">
                <Chips options={catList.map((c) => ({ v: c, l: c }))} value={catValue} onChange={(v) => { setCategory(v); setTimeout(() => noteRef.current && noteRef.current.focus(), 120); }} color={meta.color} />
              </Field>
            ) : null}
            <Field label="جزئیات (اختیاری)">
              <Input ref={noteRef} value={note} onChangeText={setNote} onFocus={() => { const end = note.length; setTimeout(() => noteRef.current && noteRef.current.setNativeProps({ selection: { start: end, end } }), 0); }} placeholder={type === 'income' ? "مثلاً دریافتی بابت پارچه‌های امروز" : type === 'expense' ? "مثلاً پرداخت معاش" : type === 'transfer' ? (account === 'cash' ? "مثلاً پرداخت پول به صرافی جهت ذخیره" : "مثلاً دریافت پول جهت مصرف پارکینگ") : "مثلاً نام طرف حساب یا توضیحات معامله"} multiline />
            </Field>
          </Card>

          {err ? <View style={S.errBox}><Ionicons name="alert-circle" size={18} color={C.red} /><T style={{ color: C.red, flex: 1, fontSize: 13 }}>{err}</T></View> : null}
          <Btn label={e ? 'ذخیره تغییرات' : `ثبت ${meta.label}`} icon="checkmark-circle" color={meta.color} onPress={submit} style={{ marginTop: 14, paddingVertical: 14 }} />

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
