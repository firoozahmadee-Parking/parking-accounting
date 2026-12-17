import React, { useContext } from 'react';
import { I18nManager } from 'react-native';

// ------------------------------- RTL ---------------------------------------
// چینش راست‌چین را خودمان کنترل می‌کنیم تا روی هر گوشی (حتی با زبان انگلیسی) درست باشد.
try {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
} catch (e) {
  console.warn('تنظیم راست‌چین در این محیط انجام نشد:', e);
}
const ROW = I18nManager.isRTL ? 'row' : 'row-reverse';
const LRM = '\u200E';

// ------------------------------- رنگ‌ها -------------------------------------
const C = {
  primary: '#1D4ED8',
  primaryDark: '#1E3A8A',
  primarySoft: '#EAF1FF',
  bg: '#F3F7FE',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#059669',
  greenSoft: '#E7F8F1',
  red: '#DC2626',
  redSoft: '#FDECEC',
  violet: '#7C3AED',
  violetSoft: '#F1EAFE',
  sky: '#0284C7',
  skySoft: '#E0F2FE',
};

const TYPE_META = {
  income: { label: 'درآمد', color: C.green, soft: C.greenSoft, icon: 'arrow-down-circle' },
  expense: { label: 'مصارف', color: C.red, soft: C.redSoft, icon: 'arrow-up-circle' },
  transfer: { label: 'صرافی', color: C.violet, soft: C.violetSoft, icon: 'swap-horizontal' },
  opening: { label: 'ثبت قبلی', color: C.sky, soft: C.skySoft, icon: 'wallet' }, // فقط برای نمایش پیشینه قدیمی
  // این نوع فقط برای نمایش و نگهداری معاملات تبدیل ارزِ ثبت‌شده در نسخه قدیمی است.
  exchange: { label: 'تبدیل ارز قدیمی', color: C.violet, soft: C.violetSoft, icon: 'swap-horizontal' },
};
const ACC = { cash: 'صندوق نقدی', exchange: 'موجودی نزد صرافی' };
const ACC_OPTS = [
  { v: 'cash', l: 'صندوق نقدی' },
  { v: 'exchange', l: 'موجودی نزد صرافی' },
];
const TRANSFER_OPTS = [
  { v: 'cash', l: 'پرداخت به صرافی' },
  { v: 'exchange', l: 'دریافت از صرافی' },
];

// ------------------------------- داده‌ی پیش‌فرض -------------------------------
const KEY = 'parking_accounting_v1';
const DEFAULT_DATA = {
  transactions: [],
  loans: [],
  managerLoans: [],
  managerEntries: [],
  currencies: [{ code: 'AFN', name: 'افغانی' }, { code: 'IRR', name: 'ریال' }, { code: 'USD', name: 'دالر' }, { code: 'PKR', name: 'کلدار' }],
  incomeCats: ['عواید روزانه پارکینگ', 'اشتراک ماهانه', 'پارکینگ شبانه', 'جریمه تأخیر', 'خدمات جانبی', 'سایر'],
  expenseCats: ['مصارف عمومی', 'حقوق کارکنان', 'برق و آب', 'اجاره', 'تعمیر و نگهداری', 'مالیات و عوارض', 'تجهیزات', 'سایر'],
  mainCurrency: 'AFN',
};

function normalize(raw) {
  const d = { ...DEFAULT_DATA, ...(raw || {}) };
  d.transactions = Array.isArray(d.transactions)
    ? d.transactions.filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && ['income', 'expense', 'transfer', 'opening', 'exchange'].includes(t.type) && !!parseJ(t.date)).map((t) => {
        // سازگاری با داده‌های نسخه قبلی: «موجودی اول دوره» درآمد واقعی نیست.
        if (t.type === 'income' && t.category === 'موجودی اول دوره') {
          return { ...t, type: 'opening', category: undefined, date: parseJ(t.date), currency: t.currency || 'AFN' };
        }
        return { ...t, date: parseJ(t.date), currency: t.currency || 'AFN' };
      })
    : [];
  d.loans = Array.isArray(d.loans) ? d.loans.filter((x) => x && typeof x.id === 'string' && ['given', 'taken'].includes(x.kind) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, date: parseJ(x.date), amount: Number(x.amount), currency: x.currency || 'AFN', account: x.account === 'exchange' ? 'exchange' : 'cash', payments: Array.isArray(x.payments) ? x.payments.filter((p) => p && typeof p.id === 'string' && Number(p.amount) > 0 && !!parseJ(p.date)).map((p) => ({ ...p, date: parseJ(p.date), amount: Number(p.amount), account: p.account === 'exchange' ? 'exchange' : 'cash' })) : [] })) : [];
  d.managerLoans = Array.isArray(d.managerLoans) ? d.managerLoans.filter((x) => x && typeof x.id === 'string' && ['given', 'taken'].includes(x.kind) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, date: parseJ(x.date), amount: Number(x.amount), currency: x.currency || 'AFN', account: 'personal', payments: Array.isArray(x.payments) ? x.payments.filter((p) => p && typeof p.id === 'string' && Number(p.amount) > 0 && !!parseJ(p.date)).map((p) => ({ ...p, date: parseJ(p.date), amount: Number(p.amount), account: 'personal' })) : [] })) : [];
  d.managerEntries = Array.isArray(d.managerEntries) ? d.managerEntries.filter((x) => x && typeof x.id === 'string' && ['income','expense'].includes(x.type) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, amount: Number(x.amount), date: parseJ(x.date), note: String(x.note || '') })) : [];
  d.currencies = Array.isArray(d.currencies) ? d.currencies.filter((c) => c && c.code && c.name) : [];
  const standardCurrencies = [{ code: 'AFN', name: 'افغانی' }, { code: 'IRR', name: 'ریال' }, { code: 'USD', name: 'دالر' }, { code: 'PKR', name: 'کلدار' }];
  standardCurrencies.forEach((currency) => {
    if (!d.currencies.some((item) => item.code === currency.code)) d.currencies.push(currency);
  });
  if (!d.currencies.length) d.currencies = [...standardCurrencies];
  if (!Array.isArray(d.incomeCats)) d.incomeCats = DEFAULT_DATA.incomeCats;
  d.incomeCats = d.incomeCats.filter((c) => c !== 'موجودی اول دوره');
  if (!Array.isArray(d.expenseCats)) d.expenseCats = DEFAULT_DATA.expenseCats;
  if (!d.currencies.some((currency) => currency.code === d.mainCurrency)) d.mainCurrency = 'AFN';
  return d;
}

// ------------------------------- ابزار اعداد --------------------------------
const FA = '۰۱۲۳۴۵۶۷۸۹';
const toFa = (s) => String(s).replace(/\d/g, (d) => FA[d]);
const toEn = (s) =>
  String(s)
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const parseNum = (s) => {
  const t = toEn(s)
    .replace(/[,٬،\s]/g, '')
    .replace(/٫/g, '.');
  if (t === '' || !/^\d*\.?\d*$/.test(t) || t === '.') return NaN;
  return parseFloat(t);
};
const fmt = (n) => {
  const value = Number(n);
  const v0 = Number.isFinite(value) ? value : 0;
  const neg = v0 < -0.000001;
  const i = Math.round(Math.abs(v0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? LRM + '-' : '') + toFa(i);
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');

// ------------------------------- تاریخ شمسی ---------------------------------
function g2j(gy, gm, gd) {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = gy <= 1600 ? 0 : 979;
  gy -= gy <= 1600 ? 621 : 1600;
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + gdm[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}
function j2g(jy, jm, jd) {
  let gy = jy <= 979 ? 621 : 1600;
  jy -= jy <= 979 ? 0 : 979;
  let days =
    365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + 78 + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    days--;
    gy += 100 * Math.floor(days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const sal = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 13 && gd > sal[gm]) {
    gd -= sal[gm];
    gm++;
  }
  return [gy, gm, gd];
}
const MONTHS = ['حمل', 'ثور', 'جوزا', 'سرطان', 'اسد', 'سنبله', 'میزان', 'عقرب', 'قوس', 'جدی', 'دلو', 'حوت'];

function todayJ() {
  const d = new Date();
  const [y, m, dd] = g2j(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${y}/${pad(m)}/${pad(dd)}`; // قالب داخلی برای مرتب‌سازی
}
function parseJ(s) {
  const t = toEn(s || '').trim().replace(/[-.]/g, '/');
  const parts = t.split('/');
  if (parts.length !== 3) return null;
  let y, mo, d;
  // قالب جدید: روز/ماه/سال؛ قالب قدیمی سال/ماه/روز نیز برای پیشینه قبلی پذیرفته می‌شود.
  if (/^\d{4}$/.test(parts[0])) {
    [y, mo, d] = parts.map(Number);
  } else if (/^\d{4}$/.test(parts[2])) {
    [d, mo, y] = parts.map(Number);
  } else return null;
  if (!Number.isInteger(y) || y < 1200 || y > 1600 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const [gy, gm, gd] = j2g(y, mo, d);
  const back = g2j(gy, gm, gd);
  if (back[0] !== y || back[1] !== mo || back[2] !== d) return null;
  return `${y}/${pad(mo)}/${pad(d)}`;
}
function displayJ(s) {
  const p = parseJ(s);
  if (!p) return toFa(s || '');
  const [y, m, d] = p.split('/').map(Number);
  return toFa(`${pad(d)}/${pad(m)}/${y}`);
}
function addDaysJ(s, n) {
  const p = parseJ(s) || todayJ();
  const [y, m, d] = p.split('/').map(Number);
  const [gy, gm, gd] = j2g(y, m, d);
  const dt = new Date(gy, gm - 1, gd + n);
  const [jy, jm, jd] = g2j(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  return `${jy}/${pad(jm)}/${pad(jd)}`;
}
const faDate = (s) => displayJ(s);
function longDate(s) {
  const p = parseJ(s);
  if (!p) return toFa(s);
  const [y, m, d] = p.split('/').map(Number);
  return toFa(`${d} ${MONTHS[m - 1]} ${y}`);
}

// ------------------------------- منطق مالی ----------------------------------
function effects(t) {
  const amount = Number(t.amount) || 0;
  const currency = t.currency || 'AFN';
  switch (t.type) {
    case 'income':
    case 'opening':
      return [[t.account || 'cash', currency, amount]];
    case 'expense':
      return [[t.account || 'cash', currency, -amount]];
    case 'exchange': // فقط ثبت‌های پیشین تبدیل ارز نسخه قبلی
      return [
        [t.account || 'exchange', t.giveCurrency, -(Number(t.giveAmount) || 0)],
        [t.account || 'exchange', t.getCurrency, Number(t.getAmount) || 0],
      ];
    case 'transfer':
      return [
        [t.account || 'cash', currency, -amount],
        [t.toAccount || (t.account === 'cash' ? 'exchange' : 'cash'), currency, amount],
      ];
    default:
      return [];
  }
}
function calcBalances(txs, excludeId, loans = []) {
  const b = { cash: {}, exchange: {} };
  for (const t of txs) {
    if (excludeId && t.id === excludeId) continue;
    for (const [acc, cur, v] of effects(t)) {
      if (!b[acc]) b[acc] = {};
      if (cur) b[acc][cur] = (b[acc][cur] || 0) + v;
    }
  }
  for (const loan of (Array.isArray(loans) ? loans : [])) {
    const account = loan.account || 'cash';
    const currency = loan.currency || 'AFN';
    const sign = loan.kind === 'given' ? -1 : 1;
    if (!b[account]) b[account] = {};
    b[account][currency] = (b[account][currency] || 0) + sign * (Number(loan.amount) || 0);
    (loan.payments || []).forEach((payment) => {
      const paymentAccount = payment.account || account;
      if (!b[paymentAccount]) b[paymentAccount] = {};
      const paymentSign = loan.kind === 'given' ? 1 : -1;
      b[paymentAccount][currency] = (b[paymentAccount][currency] || 0) + paymentSign * (Number(payment.amount) || 0);
    });
  }
  return b;
}
function negativeWarning(base, tx, cn) {
  const msgs = [];
  const allEffects = effects(tx);
  for (const [acc, cur, v] of allEffects) {
    if (v >= 0) continue;
    const change = allEffects.filter((e) => e[0] === acc && e[1] === cur).reduce((sum, e) => sum + e[2], 0);
    const after = ((base[acc] && base[acc][cur]) || 0) + change;
    if (after < -0.000001) {
      const line = `موجودی ${ACC[acc] || acc} (${cn(cur)}) کافی نیست. موجودی پس از ثبت ${fmt(after)} می‌شود.`;
      if (!msgs.includes(line)) msgs.push(line);
    }
  }
  return msgs.length ? msgs.join('\n') : null;
}
function rateText(t, cn) {
  if (!t.giveAmount || !t.getAmount) return '';
  const r = t.getAmount / t.giveAmount;
  return r >= 1
    ? `نرخ: ۱ ${cn(t.giveCurrency)} = ${fmt(r)} ${cn(t.getCurrency)}`
    : `نرخ: ۱ ${cn(t.getCurrency)} = ${fmt(1 / r)} ${cn(t.giveCurrency)}`;
}
function txInfo(t, cn) {
  switch (t.type) {
    case 'income':
      return { title: t.category || 'درآمد', acc: ACC[t.account] || ACC.cash, lines: [{ t: `${LRM}+${fmt(t.amount)} ${cn(t.currency || 'AFN')}`, c: C.green }] };
    case 'expense':
      return { title: t.category || 'مصرف', acc: ACC[t.account] || ACC.cash, lines: [{ t: `${LRM}-${fmt(t.amount)} ${cn(t.currency || 'AFN')}`, c: C.red }] };
    case 'opening':
      return { title: 'ثبت قبلی', acc: ACC[t.account] || ACC.cash, lines: [{ t: `${LRM}+${fmt(t.amount)} ${cn(t.currency || 'AFN')}`, c: C.sky }] };
    case 'exchange':
      return {
        title: `تبدیل قدیمی ${cn(t.giveCurrency)} به ${cn(t.getCurrency)}`,
        acc: ACC[t.account] || ACC.exchange,
        extra: rateText(t, cn),
        lines: [
          { t: `${LRM}-${fmt(t.giveAmount)} ${cn(t.giveCurrency)}`, c: C.red },
          { t: `${LRM}+${fmt(t.getAmount)} ${cn(t.getCurrency)}`, c: C.green },
        ],
      };
    case 'transfer':
      return {
        title: t.account === 'cash' ? 'پرداخت به صرافی' : 'دریافت از صرافی',
        acc: `${ACC[t.account] || t.account} ← ${ACC[t.toAccount] || t.toAccount}`,
        lines: [{ t: `${fmt(t.amount)} ${cn(t.currency || 'AFN')}`, c: C.violet }],
      };
    default:
      return { title: 'معامله نامشخص', acc: '', lines: [] };
  }
}
const sortTx = (list) => [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));

function buildReport(txs, from, to, cur) {
  const list = sortTx(txs.filter((t) => t.date >= from && t.date <= to));
  const income = { total: 0, cats: {}, count: 0 };
  const expense = { total: 0, cats: {}, count: 0 };
  const legacyExchanges = {};
  const transfers = { toSarafi: 0, fromSarafi: 0, count: 0, cats: { 'پرداخت به صرافی': 0, 'دریافت از صرافی': 0 } };
  let openingTotal = 0;
  for (const t of list) {
    if (t.type === 'income' && (t.currency || 'AFN') === cur) {
      income.total += Number(t.amount) || 0;
      income.count++;
      income.cats[t.category || 'بدون دسته'] = (income.cats[t.category || 'بدون دسته'] || 0) + (Number(t.amount) || 0);
    } else if (t.type === 'expense' && (t.currency || 'AFN') === cur) {
      expense.total += Number(t.amount) || 0;
      expense.count++;
      expense.cats[t.category || 'بدون دسته'] = (expense.cats[t.category || 'بدون دسته'] || 0) + (Number(t.amount) || 0);
    } else if (t.type === 'opening' && (t.currency || 'AFN') === cur) {
      openingTotal += Number(t.amount) || 0;
    } else if (t.type === 'transfer' && (t.currency || 'AFN') === cur) {
      transfers.count++;
      if (t.account === 'cash') { transfers.toSarafi += Number(t.amount) || 0; transfers.cats['پرداخت به صرافی'] += Number(t.amount) || 0; }
      else { transfers.fromSarafi += Number(t.amount) || 0; transfers.cats['دریافت از صرافی'] += Number(t.amount) || 0; }
    } else if (t.type === 'exchange') {
      const k = `${t.giveCurrency}>${t.getCurrency}`;
      if (!legacyExchanges[k]) legacyExchanges[k] = { give: t.giveCurrency, get: t.getCurrency, giveSum: 0, getSum: 0, count: 0 };
      legacyExchanges[k].giveSum += Number(t.giveAmount) || 0;
      legacyExchanges[k].getSum += Number(t.getAmount) || 0;
      legacyExchanges[k].count++;
    }
  }
  return { list, income, expense, net: income.total - expense.total, exchanges: Object.values(legacyExchanges), transfers, openingTotal };
}

// ------------------------------- context ------------------------------------
const CurCtx = React.createContext((c) => c);
const useCur = () => useContext(CurCtx);

const PERIODS = [
  { v: 'today', l: 'امروز' },
  { v: 'week', l: '۷ روز اخیر' },
  { v: 'month', l: 'این ماه' },
  { v: 'year', l: 'امسال' },
  { v: 'all', l: 'همه' },
  { v: 'custom', l: 'بازه دلخواه' },
];
function rangeFor(p, cf, ct) {
  const t = todayJ();
  const [y, m] = t.split('/');
  switch (p) {
    case 'today': return [t, t];
    case 'week': return [addDaysJ(t, -6), t];
    case 'month': return [`${y}/${m}/01`, `${y}/${m}/31`];
    case 'year': return [`${y}/01/01`, `${y}/12/31`];
    case 'custom': {
      const a = parseJ(cf), b = parseJ(ct);
      return a && b && a <= b ? [a, b] : ['9999/99/99', '0000/00/00'];
    }
    default: return ['0000/00/00', '9999/99/99'];
  }
}
const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function buildHtml({ data, report, label, cur, balances, cn }) {
  const catRows = (obj) =>
    Object.entries(obj)
      .filter(([, v]) => Number(v) !== 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${fmt(v)} ${esc(cn(cur))}</td></tr>`)
      .join('') || '<tr><td colspan="2" class="m">در این بازه موردی ثبت نشده است.</td></tr>';
  const balRows = data.currencies
    .map((c) => `<tr><td>${esc(c.name)}</td><td class="n">${fmt(balances.cash[c.code] || 0)}</td><td class="n">${fmt(balances.exchange[c.code] || 0)}</td><td class="n">${fmt((balances.cash[c.code] || 0) + (balances.exchange[c.code] || 0))}</td></tr>`)
    .join('');
  const txRows = report.list.map((t, i) => {
    const info = txInfo(t, cn);
    const kind = t.type === 'opening' ? 'ثبت قبلی' : (TYPE_META[t.type] ? TYPE_META[t.type].label : 'معامله');
    const titleLabel = t.type === 'income' ? 'عنوان درآمد' : t.type === 'expense' ? 'عنوان مصرف' : t.type === 'transfer' ? 'نوع صرافی' : 'عنوان معامله';
    const details = [t.note || '', info.extra || ''].filter(Boolean).join(' | ');
    return `<tr><td class="num">${toFa(i + 1)}</td><td class="date-cell">${faDate(t.date)}</td><td>${kind}</td><td><span class="field-label">${titleLabel}:</span> ${esc(info.title)}</td><td>${esc(info.acc)}</td><td class="n">${info.lines.map((l) => esc(l.t)).join('<br/>')}</td><td class="details">${esc(details)}</td></tr>`;
  }).join('') || '<tr><td colspan="7" class="m">در این بازه معامله‌ای ثبت نشده است.</td></tr>';
  const totalTransactions = report.list.length;
  const transferTotal = report.transfers.toSarafi + report.transfers.fromSarafi;
  const totalTurnover = report.income.total + report.expense.total + transferTotal;
  const reportTitle = `گزارش ${label}`;
  return `<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
 body{font-family:Tahoma,'Noto Naskh Arabic','Noto Sans Arabic',sans-serif;direction:rtl;color:#0f172a;padding:22px;font-size:12px}
 .head{background:#1e3a8a;color:#fff;border-radius:16px;padding:18px;margin-bottom:14px;text-align:center}
 .bism{font-size:15px;font-weight:bold;margin-bottom:10px;color:#eaf1ff}
 h1{color:#fff;margin:0;font-size:23px} .date{color:#dbeafe;margin-top:8px;font-size:12px}
 h2{color:#1e3a8a;font-size:15px;margin:20px 0 6px;border-right:4px solid #1d4ed8;padding-right:8px}
 .sub{color:#64748b;margin-bottom:14px;line-height:2}
 table{width:100%;border-collapse:collapse;margin-bottom:8px;table-layout:fixed;direction:rtl}
 th{background:#1d4ed8;color:#fff;font-weight:700}
 td,th{border:1px solid #cbd5e1;padding:7px;text-align:right;vertical-align:top;overflow-wrap:anywhere;line-height:1.8}
 tr:nth-child(even) td{background:#f4f8ff}
 .n{white-space:nowrap;direction:rtl;unicode-bidi:plaintext;text-align:right}
 .date-cell{direction:rtl;unicode-bidi:isolate;text-align:right;white-space:nowrap}
 .num{direction:rtl;unicode-bidi:isolate;text-align:right}
 .details{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}
 .field-label{font-weight:bold;color:#1e3a8a}
 .m{text-align:center;color:#94a3b8}
 .cards{display:flex;gap:10px;margin:10px 0;flex-wrap:wrap} .c{flex:1;min-width:28%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;background:#f8fbff}
 .c b{display:block;font-size:16px;margin-top:4px} .g{color:#059669}.r{color:#dc2626}.b{color:#1d4ed8}
 small{color:#7c3aed}
 .total{background:#eaf1ff;font-weight:bold}
 @media print{body{padding:10px}.head{break-inside:avoid}table{page-break-inside:auto}tr{page-break-inside:avoid}}
</style></head><body>
<div class="head"><div class="bism">بسم الله الرحمن الرحیم</div><h1>${esc(reportTitle)}</h1><div class="date">تاریخ ترتیب: ${faDate(todayJ())} &nbsp; | &nbsp; پول گزارش: ${esc(cn(cur))}</div></div>
<div class="sub">بازه انتخاب‌شده در گزارش‌گیری: <b>${esc(label)}</b><br/>تعداد معاملات در این بازه: <b>${toFa(totalTransactions)}</b></div>
<div class="cards">
 <div class="c">مجموع درآمد<b class="g">${fmt(report.income.total)} ${esc(cn(cur))}</b></div>
 <div class="c">مجموع مصارف<b class="r">${fmt(report.expense.total)} ${esc(cn(cur))}</b></div>
 <div class="c">فایده خالص<b class="${report.net < 0 ? 'r' : 'b'}">${fmt(report.net)} ${esc(cn(cur))}</b></div>
 <div class="c">مجموع گردش صرافی<b class="b">${fmt(transferTotal)} ${esc(cn(cur))}</b></div>
</div>
<h2>درآمد به تفکیک بخش</h2><table><tr><th>دسته درآمد</th><th>مجموع</th></tr>${catRows(report.income.cats)}</table>
<h2>مصارف به تفکیک بخش</h2><table><tr><th>دسته مصارف</th><th>مجموع</th></tr>${catRows(report.expense.cats)}</table>
<h2>صرافی به تفکیک نوع معامله</h2><table><tr><th>نوع معامله صرافی</th><th>مجموع</th></tr>${catRows(report.transfers.cats)}</table>
<h2>موجودی فعلی حساب‌ها</h2><table><tr><th>پول</th><th>صندوق نقدی</th><th>موجودی نزد صرافی</th><th>مجموع موجودی</th></tr>${balRows}</table>
<h2>فهرست تمام معاملات این گزارش</h2>
<table><colgroup><col style="width:5%"/><col style="width:12%"/><col style="width:9%"/><col style="width:19%"/><col style="width:14%"/><col style="width:15%"/><col style="width:26%"/></colgroup><thead><tr><th>شماره</th><th>تاریخ</th><th>نوع</th><th>عنوان درآمد / مصرف</th><th>حساب</th><th>مبلغ</th><th>توضیحات</th></tr></thead><tbody>${txRows}</tbody></table>
<h2>مجموع معاملات این بازه</h2><table><tr><th>شرح</th><th>مجموع ${esc(cn(cur))}</th></tr>
<tr><td>درآمد</td><td class="n">${fmt(report.income.total)}</td></tr><tr><td>مصارف</td><td class="n">${fmt(report.expense.total)}</td></tr><tr><td>پرداخت به صرافی</td><td class="n">${fmt(report.transfers.toSarafi)}</td></tr><tr><td>دریافت از صرافی</td><td class="n">${fmt(report.transfers.fromSarafi)}</td></tr><tr class="total"><td>مجموع گردش معاملات و انتقالات</td><td class="n">${fmt(totalTurnover)}</td></tr>
</table>
</body></html>`;
}



export {
  ROW, LRM, C, TYPE_META, ACC, ACC_OPTS, TRANSFER_OPTS,
  KEY, DEFAULT_DATA, normalize,
  FA, toFa, toEn, parseNum, fmt, uid, pad,
  g2j, j2g, MONTHS, todayJ, parseJ, displayJ, addDaysJ, faDate, longDate,
  effects, calcBalances, negativeWarning, rateText, txInfo, sortTx, buildReport,
  CurCtx, useCur, PERIODS, rangeFor, esc, buildHtml,
};
