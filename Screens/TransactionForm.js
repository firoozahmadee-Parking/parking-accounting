import React, { useState, useRef } from 'react';
import { View, Modal, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, TRANSFER_OPTS, parseNum, parseJ, displayJ, todayJ, addDaysJ, toFa, toEn, fmt, longDate, rateText, calcBalances, negativeWarning, uid, useCur } from '../constants';
import { S } from '../styles';
import { T, Card, Btn, Chips, Field, Input, ConfirmOverlay, TxItem, Empty } from '../components';

function TxForm({ initialType, editing, data, sessionRecords = [], onSave, onClose, onEdit, onDelete }) {
  const cn = useCur();
  const insets = useSafeAreaInsets();
  const amountRef = useRef(null);
  const e = editing;
  const [type, setType] = useState(e ? e.type : initialType);
  const [date, setDate] = useState(e ? displayJ(e.date) : displayJ(todayJ()));
  const [account, setAccount] = useState(e ? (e.account || 'cash') : (initialType === 'transfer' ? 'cash' : 'cash'));
  const [amount, setAmount] = useState(e && e.amount != null ? String(e.amount) : '');
  const [currency, setCurrency] = useState((e && e.currency) || data.mainCurrency || 'AFN');
  const [category, setCategory] = useState((e && e.category) || '');
  const [note, setNote] = useState((e && e.note) || '');
  // فقط برای ویرایش سوابق تبدیل ارز نسخه قبلی نگه داشته شده است.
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
      if (!(ga > 0) || !(ra > 0)) return setErr('مبالغ سوابق تبدیل ارز باید معتبر باشند.');
      if (giveCur === getCur) return setErr('ارز پرداختی و دریافتی نباید یکسان باشند.');
      tx = { ...tx, giveCurrency: giveCur, giveAmount: ga, getCurrency: getCur, getAmount: ra };
    }

    const base = calcBalances(data.transactions, e ? e.id : null);
    const warn = type === 'income' ? null : negativeWarning(base, tx, cn);
    // موجودی منفی در حسابداری پارکینگ پذیرفته نمی‌شود؛ هشدار قابل دور زدن نیست.
    if (warn) return setErr(warn);
    onSave(tx);
  };

  const typeBtns = ['income', 'expense', 'transfer'];
  const isLegacyExchange = type === 'exchange';
  const currentSession = sessionRecords.filter((item) => item.type === type).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0));
  const sectionTotal = currentSession.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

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
                  <TouchableOpacity key={k} onPress={() => { setType(k); setCategory(''); setErr(''); }} style={[S.seg, on && { backgroundColor: TYPE_META[k].color, borderColor: TYPE_META[k].color }]}>
                    <Ionicons name={TYPE_META[k].icon} size={18} color={on ? '#fff' : TYPE_META[k].color} />
                    <T style={{ color: on ? '#fff' : C.text, fontSize: 12, fontWeight: '700' }}>{TYPE_META[k].label}</T>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <Card style={{ padding: 14 }}>
            <Field label="تاریخ شمسی (روز/ماه/سال)" hint={parseJ(date) ? longDate(date) : undefined}>
              <View style={{ flexDirection: ROW, gap: 8, alignItems: 'center' }}>
                <TouchableOpacity style={S.stepBtn} onPress={() => setDate(displayJ(addDaysJ(date, 1)))}>
                  <Ionicons name="chevron-up" size={18} color={C.primary} />
                </TouchableOpacity>
                <Input value={toFa(date)} onChangeText={(v) => setDate(toEn(v))} placeholder="۰۱/۰۱/۱۴۰۵" keyboardType="numbers-and-punctuation" style={{ flex: 1, textAlign: 'center' }} />
                <TouchableOpacity style={S.stepBtn} onPress={() => setDate(displayJ(addDaysJ(date, -1)))}>
                  <Ionicons name="chevron-down" size={18} color={C.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={[S.stepBtn, { paddingHorizontal: 12, width: undefined }]} onPress={() => setDate(displayJ(todayJ()))}>
                  <T style={{ color: C.primary, fontWeight: '700', fontSize: 12 }}>امروز</T>
                </TouchableOpacity>
              </View>
            </Field>

            {type === 'transfer' ? (
              <Field label="نوع انتقال صرافی" hint={account === 'cash' ? 'پول از صندوق نقدی به صرافی می‌رود.' : 'پول از صرافی به صندوق نقدی می‌آید.'}>
                <Chips options={TRANSFER_OPTS} value={account} onChange={setAccount} color={meta.color} />
              </Field>
            ) : type === 'income' || type === 'expense' ? (
              <Field label={type === 'income' ? 'واریز درآمد به' : 'پرداخت مصارف از'}>
                <T style={{ color: C.primary, fontWeight: '800' }}>صندوق نقدی</T>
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
              <Field label="واحد پول معامله">
                <Chips options={data.currencies.map((item) => ({ v: item.code, l: item.name }))} value={currency} onChange={setCurrency} color={meta.color} />
              </Field>
              <Field label={`مبلغ به ${cn(currency)}`}>
                <Input ref={amountRef} autoFocus={!e} value={toFa(amount)} onChangeText={(v) => setAmount(toEn(v))} keyboardType="decimal-pad" placeholder="مثلاً ۵۰۰۰۰۰" />
                {a > 0 ? <T style={S.preview}>{fmt(a)} {cn(currency)}</T> : null}
              </Field>
              </>
            )}

            {type === 'income' || type === 'expense' ? (
              <Field label="دسته‌بندی">
                <Chips options={catList.map((c) => ({ v: c, l: c }))} value={catValue} onChange={setCategory} color={meta.color} />
              </Field>
            ) : null}
            {!isLegacyExchange ? <T style={{ color: C.muted, fontSize: 12, marginBottom: 12 }}>پول این معامله: {cn(currency)}</T> : null}
            <Field label="جزئیات (اختیاری)">
              <Input value={note} onChangeText={setNote} placeholder="مثلاً شماره پلیت، نام طرف حساب، ..." multiline />
            </Field>
          </Card>

          {err ? <View style={S.errBox}><Ionicons name="alert-circle" size={18} color={C.red} /><T style={{ color: C.red, flex: 1, fontSize: 13 }}>{err}</T></View> : null}
          <Btn label={e ? 'ذخیره تغییرات' : `ثبت ${meta.label}`} icon="checkmark-circle" color={meta.color} onPress={submit} style={{ marginTop: 14, paddingVertical: 14 }} />

          <View style={{ marginTop: 22, marginBottom: 8 }}>
            <T style={{ fontSize: 16, fontWeight: '800', color: C.primaryDark }}>سوابق {meta.label} همین بخش</T>
            <View style={{ flexDirection: ROW, gap: 8, marginTop: 10 }}>
              <View style={{ flex: 1, backgroundColor: '#EFF6FF', borderRadius: 10, padding: 12 }}>
                <T style={{ color: C.muted, fontSize: 11 }}>تعداد رکاردها</T>
                <T style={{ color: C.primaryDark, fontWeight: '900', fontSize: 18 }}>{toFa(currentSession.length)}</T>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EFF6FF', borderRadius: 10, padding: 12 }}>
                <T style={{ color: C.muted, fontSize: 11 }}>مجموع مبلغ</T>
                <T style={{ color: C.primaryDark, fontWeight: '900', fontSize: 16 }}>{fmt(sectionTotal)} افغانی</T>
                <T style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>فقط ثبت‌های همین نوبت حضور</T>
              </View>
            </View>
          </View>
          <T style={{ fontSize: 14, fontWeight: '800', color: C.primaryDark, marginTop: 12, marginBottom: 8 }}>رکاردهای ثبت‌شده در همین نوبت</T>
          {currentSession.length ? currentSession.map((item) => (
            <TxItem key={item.id} t={item} onEdit={onEdit} onDelete={(target) => setDlg({ title: 'حذف رکارد', message: 'این رکارد حذف شود؟ این کار قابل بازگشت نیست.', confirmText: 'حذف', danger: true, onConfirm: () => onDelete(target) })} />
          )) : <Empty icon="document-text-outline" text="در این نوبت هنوز رکاردی ثبت نشده است." />}
          <T style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 8 }}>سوابق کلی همه معاملات در بخش «تمام معاملات» و فهرست‌های جداگانه قابل مشاهده است.</T>
        </ScrollView>
        <ConfirmOverlay dlg={dlg} onClose={() => setDlg(null)} />
      </KeyboardAvoidingView>
    </Modal>
  );
}


export { TxForm };
