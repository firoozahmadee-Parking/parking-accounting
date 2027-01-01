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
  transfer: { label: 'انتقال مالی', color: C.violet, soft: C.violetSoft, icon: 'swap-horizontal' },
  opening: { label: 'ثبت قبلی', color: C.sky, soft: C.skySoft, icon: 'wallet' }, // فقط برای نمایش پیشینه قدیمی
  // این نوع فقط برای نمایش و نگهداری معاملات تبدیل ارزِ ثبت‌شده در نسخه قدیمی است.
  exchange: { label: 'تبدیل ارز قدیمی', color: C.violet, soft: C.violetSoft, icon: 'swap-horizontal' },
};
const ACC = { cash: 'صندوق نقدی', exchange: 'موجودی نزد صرافی', bank: 'موجودی بانکی' };
const ACC_OPTS = [
  { v: 'cash', l: 'صندوق نقدی' },
  { v: 'exchange', l: 'موجودی نزد صرافی' },
];
const TRANSFER_OPTS = [
  { v: 'cash_exchange', l: 'پرداخت به صرافی' },
  { v: 'exchange_cash', l: 'دریافت از صرافی' },
  { v: 'cash_bank', l: 'واریز به بانک' },
  { v: 'bank_cash', l: 'برداشت از بانک' },
];

// ------------------------------- داده‌ی پیش‌فرض -------------------------------
const KEY = 'parking_accounting_v1';
const DEFAULT_DATA = {
  transactions: [],
  photos: [],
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
  d.photos = Array.isArray(d.photos) ? d.photos.filter((p) => p && typeof p.id === 'string' && ['income','expense'].includes(p.type) && typeof p.uri === 'string').map((p) => ({ ...p, title: String(p.title || (p.type === 'income' ? 'تصویر ثبت درآمد' : 'تصویر ثبت مصارف')), createdAt: Number(p.createdAt) || Date.now() })) : [];
  d.loans = Array.isArray(d.loans) ? d.loans.filter((x) => x && typeof x.id === 'string' && ['given', 'taken'].includes(x.kind) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, date: parseJ(x.date), amount: Number(x.amount), currency: x.currency || 'AFN', account: x.account === 'exchange' ? 'exchange' : 'cash', payments: Array.isArray(x.payments) ? x.payments.filter((p) => p && typeof p.id === 'string' && Number(p.amount) > 0 && !!parseJ(p.date)).map((p) => ({ ...p, date: parseJ(p.date), amount: Number(p.amount), account: p.account === 'exchange' ? 'exchange' : 'cash' })) : [] })) : [];
  d.managerLoans = Array.isArray(d.managerLoans) ? d.managerLoans.filter((x) => x && typeof x.id === 'string' && ['given', 'taken'].includes(x.kind) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, date: parseJ(x.date), amount: Number(x.amount), currency: x.currency || 'AFN', account: 'personal', payments: Array.isArray(x.payments) ? x.payments.filter((p) => p && typeof p.id === 'string' && Number(p.amount) > 0 && !!parseJ(p.date)).map((p) => ({ ...p, date: parseJ(p.date), amount: Number(p.amount), account: 'personal' })) : [] })) : [];
  d.managerEntries = Array.isArray(d.managerEntries) ? d.managerEntries.filter((x) => x && typeof x.id === 'string' && ['income','expense'].includes(x.type) && Number(x.amount) > 0 && !!parseJ(x.date)).map((x) => ({ ...x, amount: Number(x.amount), date: parseJ(x.date), note: String(x.note || ''), currency: x.currency || 'AFN' })) : [];
  d.currencies = Array.isArray(d.currencies) ? d.currencies.filter((c) => c && c.code && c.name) : [];
  if (!d.currencies.length) d.currencies = [...DEFAULT_DATA.currencies];
  if (!Array.isArray(d.incomeCats)) d.incomeCats = DEFAULT_DATA.incomeCats;
  d.incomeCats = d.incomeCats.filter((c) => c !== 'موجودی اول دوره');
  if (!Array.isArray(d.expenseCats)) d.expenseCats = DEFAULT_DATA.expenseCats;
  if (!d.currencies.some((currency) => currency.code === d.mainCurrency)) d.mainCurrency = d.currencies[0]?.code || 'AFN';
  return d;
}

// ------------------------------- ابزار اعداد --------------------------------
const FA = '۰۱۲۳۴۵۶۷۸۹';
let numberStyle = 'fa';
const applyNumberStyle = (style) => { numberStyle = style === 'en' ? 'en' : 'fa'; };
const toFa = (s) => numberStyle === 'en' ? String(s) : String(s).replace(/\d/g, (d) => FA[d]);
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
  // ورودی و نمایش استاندارد: سال/ماه/روز؛ قالب قدیمی روز/ماه/سال نیز برای سوابق قبلی پذیرفته می‌شود.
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
  return toFa(`${y}/${pad(m)}/${pad(d)}`);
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
  return toFa(`${y}/${pad(m)}/${pad(d)}`);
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
  const b = { cash: {}, exchange: {}, bank: {} };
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
    case 'transfer': {
      const from = t.account || 'cash';
      const to = t.toAccount || (from === 'cash' ? 'exchange' : 'cash');
      const titles = { 'cash:exchange': 'پرداخت به صرافی', 'exchange:cash': 'دریافت از صرافی', 'cash:bank': 'واریز به بانک', 'bank:cash': 'برداشت از بانک' };
      return {
        title: titles[from + ':' + to] || 'انتقال مالی',
        acc: `${ACC[from] || from} ← ${ACC[to] || to}`,
        lines: [{ t: `${fmt(t.amount)} ${cn(t.currency || 'AFN')}`, c: C.violet }],
      };
    }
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
  const transfers = { toSarafi: 0, fromSarafi: 0, toBank: 0, fromBank: 0, count: 0, cats: { 'پرداخت به صرافی': 0, 'دریافت از صرافی': 0, 'واریز به بانک': 0, 'برداشت از بانک': 0 } };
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
      const amount = Number(t.amount) || 0;
      const from = t.account || 'cash';
      const to = t.toAccount || (from === 'cash' ? 'exchange' : 'cash');
      if (from === 'cash' && to === 'exchange') { transfers.toSarafi += amount; transfers.cats['پرداخت به صرافی'] += amount; }
      else if (from === 'exchange' && to === 'cash') { transfers.fromSarafi += amount; transfers.cats['دریافت از صرافی'] += amount; }
      else if (from === 'cash' && to === 'bank') { transfers.toBank += amount; transfers.cats['واریز به بانک'] += amount; }
      else if (from === 'bank' && to === 'cash') { transfers.fromBank += amount; transfers.cats['برداشت از بانک'] += amount; }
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

function buildHtml({ data, report, label, searchTerm = '', cur, balances, cn, companyName = 'پارکینگ', showBismillah = true, focusedCategory = null }) {
  const catRows = (obj) =>
    Object.entries(obj)
      .filter(([, v]) => Number(v) !== 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${fmt(v)} ${esc(cn(cur))}</td></tr>`)
      .join('') || '<tr><td colspan="2" class="empty">در این بازه موردی ثبت نشده است.</td></tr>';
  const reportCurrencyCodes = new Set(report.list.flatMap((tx) => tx.type === 'exchange'
    ? [tx.giveCurrency, tx.getCurrency].filter(Boolean)
    : [tx.currency || 'AFN']));
  const balRows = data.currencies
    .filter((currency) => reportCurrencyCodes.has(currency.code))
    .map((c) => `<tr><td>${esc(c.name)}</td><td class="n">${fmt(balances.cash[c.code] || 0)}</td><td class="n">${fmt(balances.exchange[c.code] || 0)}</td><td class="n">${fmt(balances.bank[c.code] || 0)}</td><td class="n">${fmt((balances.cash[c.code] || 0) + (balances.exchange[c.code] || 0) + (balances.bank[c.code] || 0))}</td></tr>` )
    .join('');
  const txRows = report.list.map((t) => {
    const info = txInfo(t, cn);
    const kind = t.type === 'transfer' || t.type === 'exchange' ? 'انتقالات مالی' : t.type === 'income' ? 'درآمد' : t.type === 'expense' ? 'مصارف' : 'ثبت قبلی';
    const topic = info.title || (t.type === 'income' ? 'درآمد' : t.type === 'expense' ? 'مصرف' : 'انتقال مالی');
    const amount = t.type === 'exchange' ? info.lines.map((line) => line.t).join(' / ') : fmt(t.amount) + ' ' + cn(t.currency || 'AFN');
    const details = [t.note || '', info.extra || ''].filter(Boolean).join(' | ');
    return `<tr><td class="date-cell">${faDate(t.date)}</td><td class="n">${esc(amount)}</td><td>${kind}</td><td>${esc(topic)}</td><td class="details">${esc(details || '—')}</td></tr>`;
  }).join('') || '<tr><td colspan="5" class="empty">در این بازه معامله‌ای ثبت نشده است.</td></tr>';
  const totalTransactions = report.list.length;
  const transferTotal = report.transfers.toSarafi + report.transfers.fromSarafi + report.transfers.toBank + report.transfers.fromBank;
  const totalTurnover = report.income.total + report.expense.total + transferTotal;
  const searchMode = Boolean(String(searchTerm || '').trim());
  const reportRangeLabel = String(label).split(' | جستجو:')[0];
  const reportTitle = searchMode
    ? `گزارش متن «${searchTerm}» در بازه ${reportRangeLabel}`
    : label === 'همه معاملات' ? 'گزارش تمام معاملات' : `گزارش تمام معاملات (${label})`;
  const searchTotalRows = [
    ['مجموع درآمدهای مرتبط', report.income.total, cn(cur)],
    ['مجموع مصارف مرتبط', report.expense.total, cn(cur)],
    ['پرداخت به صرافی', report.transfers.toSarafi, cn(cur)],
    ['دریافت از صرافی', report.transfers.fromSarafi, cn(cur)],
    ['واریز به بانک', report.transfers.toBank, cn(cur)],
    ['برداشت از بانک', report.transfers.fromBank, cn(cur)],
    ['ثبت‌های قبلی', report.openingTotal, cn(cur)],
    ...report.exchanges.flatMap((x) => [
      [`تبدیل: پرداخت ${cn(x.give)}`, x.giveSum, cn(x.give)],
      [`تبدیل: دریافت ${cn(x.get)}`, x.getSum, cn(x.get)],
    ]),
  ].filter(([, amount]) => Number(amount) !== 0)
    .map(([title, amount, currency]) => `<tr><td>${esc(title)}</td><td class="n">${fmt(amount)} ${esc(currency)}</td></tr>`)
    .join('') || '<tr><td colspan="2" class="empty">برای این متن در بازه انتخاب‌شده معامله‌ای ثبت نشده است.</td></tr>';
  const normalSummary = searchMode ? '' : `
<h2>درآمد به تفکیک بخش</h2><table><thead><tr><th>دسته درآمد</th><th>مجموع</th></tr></thead><tbody>${catRows(report.income.cats)}</tbody></table>
<h2>مصارف به تفکیک بخش</h2><table><thead><tr><th>دسته مصارف</th><th>مجموع</th></tr></thead><tbody>${catRows(report.expense.cats)}</tbody></table>
<h2>انتقالات مالی به تفکیک نوع معامله</h2><table><thead><tr><th>نوع انتقال</th><th>مجموع</th></tr></thead><tbody>${catRows(report.transfers.cats)}</tbody></table>
<h2>موجودی فعلی حساب‌ها</h2><table><thead><tr><th>پول</th><th>صندوق نقدی</th><th>موجودی نزد صرافی</th><th>موجودی بانک</th><th>مجموع موجودی</th></tr></thead><tbody>${balRows}</tbody></table>`;
  let searchSummary = '';
  if (searchMode) {
    searchSummary = `
<h2>مجموع معاملات مربوط به «${esc(searchTerm)}»</h2>
<table><thead><tr><th>شرح معاملات پیدا شده</th><th>مجموع</th></tr></thead><tbody>${searchTotalRows}
<tr class="total"><td>مجموع گردش معاملات به ${esc(cn(cur))}</td><td class="n">${fmt(totalTurnover + report.openingTotal)} ${esc(cn(cur))}</td></tr>
<tr><td>تعداد کل معاملات پیدا شده</td><td class="n">${toFa(totalTransactions)} مورد</td></tr>
</tbody></table>`;
  } else {
    searchSummary = `
<h2>مجموع معاملات این بازه</h2>
<table><thead><tr><th>شرح</th><th>مجموع ${esc(cn(cur))}</th></tr></thead><tbody>
<tr><td>درآمد</td><td class="n">${fmt(report.income.total)}</td></tr><tr><td>مصارف</td><td class="n">${fmt(report.expense.total)}</td></tr><tr><td>پرداخت به صرافی</td><td class="n">${fmt(report.transfers.toSarafi)}</td></tr><tr><td>دریافت از صرافی</td><td class="n">${fmt(report.transfers.fromSarafi)}</td></tr><tr><td>واریز به بانک</td><td class="n">${fmt(report.transfers.toBank)}</td></tr><tr><td>برداشت از بانک</td><td class="n">${fmt(report.transfers.fromBank)}</td></tr><tr class="total"><td>مجموع گردش معاملات و انتقالات</td><td class="n">${fmt(totalTurnover)}</td></tr>
</tbody></table>`;
  }
  if (focusedCategory && (focusedCategory.type === 'income' || focusedCategory.type === 'expense') && focusedCategory.name) {
    const focusedIncome = focusedCategory.type === 'income';
    const focusedTotal = focusedIncome ? report.income.total : report.expense.total;
    const focusedTitle = 'گزارش اختصاصی ' + (focusedIncome ? 'درآمد' : 'مصارف') + ': ' + focusedCategory.name;
    return '<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>' + esc(focusedTitle) + '</title>' +
      '<style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#172033;direction:rtl;font-size:14px;line-height:1.8}.head{text-align:center;border-bottom:2px solid #244b78;padding:8px;margin-bottom:12px}h1{font-size:19px;color:#173b63;margin:5px}h2{font-size:15px;background:#eef3f8;padding:6px 9px;border-right:3px solid #315b85}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:10px 0}th,td{border:1px solid #aebdcd;padding:7px 5px;text-align:right;overflow-wrap:anywhere}th{background:#e6edf5;color:#173b63}.n{white-space:nowrap}.total td{font-weight:bold;background:#e6edf5}.empty{text-align:center;color:#64748b}</style></head><body>' +
      '<div id="pdf-toolbar" style="position:sticky;top:0;z-index:99;background:#102f55;padding:10px;text-align:center;margin-bottom:8px"><button onclick="saveReportPdf()" style="border:0;border-radius:8px;background:#1769d2;color:#fff;font:bold 15px Tahoma;padding:11px 24px">چاپ / ذخیره PDF</button><script>function saveReportPdf(){const suggested=' + JSON.stringify(focusedTitle) + ';const entered=window.prompt("نام فایل PDF را وارد کنید:",suggested);if(entered===null)return;const name=entered.trim();if(!name){window.alert("نام فایل نمی‌تواند خالی باشد.");return;}document.title=name.replace(/\\.pdf$/i,"");window.print();}</script><div style="color:#fff;font:12px Tahoma;margin-top:6px">برای دریافت فایل، دکمه را بزنید و گزینه «ذخیره به‌صورت PDF» را انتخاب کنید.</div></div>' +
      '<div class="head">' + (showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '') + '<h1>' + esc(focusedTitle) + '</h1><div>بازه گزارش: ' + esc(label) + '</div><div>تاریخ ترتیب: ' + faDate(todayJ()) + '</div></div>' +
      '<h2>فهرست ثبت‌های مربوط به همین دسته</h2><table><thead><tr><th style="width:18%">تاریخ</th><th style="width:22%">مبلغ</th><th style="width:60%">توضیحات</th></tr></thead><tbody>' +
      (report.list.map((t) => '<tr><td>' + faDate(t.date) + '</td><td class="n">' + fmt(t.amount) + ' ' + esc(cn(t.currency || 'AFN')) + '</td><td>' + esc(t.note || '—') + '</td></tr>').join('') || '<tr><td colspan="3" class="empty">در این بازه ثبت مربوط به این دسته وجود ندارد.</td></tr>') +
      '</tbody></table><h2>خلاصه گزارش</h2><table><tbody><tr><td>دسته</td><td>' + esc(focusedCategory.name) + '</td></tr><tr><td>تعداد ثبت‌ها</td><td>' + toFa(report.list.length) + '</td></tr><tr class="total"><td>مجموع ' + (focusedIncome ? 'درآمد' : 'مصارف') + '</td><td>' + fmt(focusedTotal) + ' ' + esc(cn(cur)) + '</td></tr></tbody></table></body></html>';
  }
  return `<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>${esc(reportTitle)}</title>
<style>
 @page{
   size:A4 portrait;
   margin:10mm 10mm 14mm;
   @bottom-center{
     content:"صفحه " counter(page) " از " counter(pages);
     font-family:"B Nazanin","BNazanin",Tahoma,serif;
     font-size:12pt;
     color:#334155;
     direction:rtl;
   }
 }
 *{box-sizing:border-box}
 html,body{margin:0;padding:0;width:100%;max-width:none;font-family:"B Nazanin","BNazanin",Tahoma,serif;color:#172033;direction:rtl;font-size:16px}
 body{padding:0}
 @media screen{
   html,body{width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;padding:0!important;overflow-x:hidden!important}
   body{padding:10px!important;font-size:16px!important;line-height:1.55!important}
   #pdf-toolbar{position:static!important;width:100%!important;box-sizing:border-box!important;margin:0 0 10px!important;padding:10px 8px!important}
   #pdf-toolbar button{width:100%!important;max-width:360px!important;box-sizing:border-box!important;padding:13px 12px!important;font-size:16px!important}
   #pdf-toolbar div{font-size:16px!important;line-height:1.6!important}
   .head{width:100%!important;max-width:100%!important;box-sizing:border-box!important;padding:10px 5px!important;margin-bottom:9px!important}
   .bism{font-size:16px!important}
   h1{font-size:20px!important;line-height:1.5!important;overflow-wrap:anywhere!important}
   .date,.sub{font-size:16px!important;line-height:1.7!important;overflow-wrap:anywhere!important}
   .cards{display:flex!important;flex-wrap:wrap!important;gap:7px!important;margin:8px 0 10px!important}
   .c{flex:1 1 calc(50% - 7px)!important;min-width:0!important;padding:8px 5px!important;font-size:16px!important}
   .c b{font-size:16px!important;white-space:normal!important;overflow-wrap:anywhere!important}
   h2{font-size:16px!important;line-height:1.6!important;padding:5px 7px!important;overflow-wrap:anywhere!important}
   table{display:table!important;width:100%!important;min-width:0!important;max-width:100%!important;table-layout:fixed!important;font-size:16px!important;margin-bottom:9px!important}
   th,td{box-sizing:border-box!important;min-width:0!important;padding:6px 3px!important;font-size:16px!important;line-height:1.55!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important}
   .tx-table th,.tx-table td{padding:6px 2px!important;font-size:16px!important}
   .tx-table th:nth-child(1),.tx-table td:nth-child(1){width:16%!important}
   .tx-table th:nth-child(2),.tx-table td:nth-child(2){width:19%!important}
   .tx-table th:nth-child(3),.tx-table td:nth-child(3){width:17%!important}
   .tx-table th:nth-child(4),.tx-table td:nth-child(4){width:20%!important}
   .tx-table th:nth-child(5),.tx-table td:nth-child(5){width:28%!important}
   .tx-table .n,.tx-table .date-cell{white-space:normal!important}
   .tx-table .details{white-space:pre-wrap!important;overflow-wrap:anywhere!important}
   .small-note{font-size:16px!important;line-height:1.6!important}
 } @media print{
   #pdf-toolbar{display:none!important}
   /* A4 PDF uses the same report typography and table scale as the on-screen report. */
   html,body{font-size:16px!important;line-height:1.55!important}
   h1{font-size:20px!important;line-height:1.5!important}
   .date,.sub{font-size:16px!important;line-height:1.7!important}
   .c{font-size:16px!important;padding:8px 5px!important}
   .c b{font-size:16px!important}
   h2{font-size:16px!important;line-height:1.6!important;padding:5px 7px!important}
   table{font-size:16px!important}
   th,td{padding:6px 3px!important;font-size:16px!important;line-height:1.55!important}
   .tx-table th,.tx-table td{padding:6px 2px!important;font-size:16px!important}
   .small-note{font-size:16px!important;line-height:1.6!important}
   *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
 }
 .head{text-align:center;padding:7px 8px 9px;margin-bottom:7px;border-bottom:2px solid #244b78}
 .bism{font-size:16px;font-weight:bold;margin-bottom:3px;color:#244b78}
 h1{font-size:20px;line-height:1.35;margin:0 0 3px;color:#173b63}
 .date{font-size:16px;color:#475569;direction:rtl;text-align:right;unicode-bidi:isolate}
 .date-cell,.date-value,.report-date{direction:rtl!important;text-align:right!important;unicode-bidi:isolate!important;}
 .sub{font-size:16px;line-height:1.55;margin:5px 1px 7px;padding:5px 8px;background:#f1f5f9;border-right:3px solid #64748b}
 .cards{display:flex;gap:5px;flex-wrap:nowrap;margin:6px 0 9px}
 .c{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:4px;padding:5px 6px;text-align:center;font-size:16px;background:#f8fafc}
 .c b{display:block;font-size:16px;margin-top:2px;white-space:nowrap}
 .g{color:#047857}.r{color:#b91c1c}.b{color:#1d4ed8}
 h2{font-size:16px;margin:9px 0 4px;padding:3px 7px;border-right:3px solid #315b85;background:#f1f5f9;color:#173b63}
 table{width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;direction:rtl;margin:0 0 7px;font-size:16px}
 thead{display:table-header-group}
 tfoot{display:table-footer-group}
 tr{page-break-inside:avoid;break-inside:avoid}
 th{background:#e6edf5;color:#173b63;font-weight:bold}
 td,th{border:1px solid #aebdcd;padding:2px 3px;text-align:right;vertical-align:middle;line-height:1.4;overflow-wrap:normal;word-break:normal}
 tbody tr:nth-child(even) td{background:#f8fafc}
 .n,.date-cell,.num{white-space:nowrap;direction:rtl;unicode-bidi:embed}
 .details{white-space:pre-wrap;overflow-wrap:break-word;word-break:normal}
 .tx-table td,.tx-table th{white-space:normal;overflow-wrap:normal;word-break:normal}
 .tx-table .n,.tx-table .date-cell{white-space:nowrap}
 .tx-table .details{white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal}
 .empty{text-align:center;color:#64748b;padding:8px}
 .total td{background:#e6edf5!important;font-weight:bold}
 .small-note{font-size:16px;color:#64748b}
 @media print{
   html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
   .head,h2,.cards{break-inside:avoid}
   table{page-break-inside:auto}
   tr{page-break-inside:avoid;break-inside:avoid}
 }
</style></head><body>
<div id="pdf-toolbar" style="position:sticky;top:0;z-index:99;background:#102f55;padding:10px;text-align:center;margin-bottom:8px"><button onclick="saveReportPdf()" style="border:0;border-radius:8px;background:#1769d2;color:#fff;font: bold 15px Tahoma;padding:11px 24px">چاپ / ذخیره PDF</button><script>function saveReportPdf(){const suggested=${JSON.stringify(reportTitle)};const entered=window.prompt("نام فایل PDF را وارد کنید:",suggested);if(entered===null)return;const name=entered.trim();if(!name){window.alert("نام فایل نمی‌تواند خالی باشد.");return;}document.title=name.replace(/\.pdf$/i,"");window.print();}</script><div style="color:#fff;font:12px Tahoma;margin-top:6px">برای دریافت فایل، دکمه را بزنید و گزینه «ذخیره به‌صورت PDF» را انتخاب کنید.</div></div><div class="head">${showBismillah ? '<div class="bism">بسم الله الرحمن الرحیم</div>' : ''}<h1>${esc(reportTitle)}</h1><div class="date">تاریخ ترتیب: ${faDate(todayJ())} &nbsp; | &nbsp; پول گزارش: ${esc(cn(cur))}</div></div>
<div class="sub">بازه گزارش: <b>${esc(searchMode ? reportRangeLabel : label)}</b> &nbsp; | &nbsp; تعداد معاملات: <b>${toFa(totalTransactions)}</b></div>
${searchMode ? `<div class="sub">عبارت جستجو: <b>${esc(searchTerm)}</b> &nbsp; | &nbsp; فقط معاملات مطابق این عبارت در بازه انتخاب‌شده نمایش داده می‌شود.</div>` : `
<div class="cards">
 <div class="c">مجموع درآمد<b class="g">${fmt(report.income.total)} ${esc(cn(cur))}</b></div>
 <div class="c">مجموع مصارف<b class="r">${fmt(report.expense.total)} ${esc(cn(cur))}</b></div>
 <div class="c">فایده خالص<b class="${report.net < 0 ? 'r' : 'b'}">${fmt(report.net)} ${esc(cn(cur))}</b></div>
 <div class="c">گردش انتقالات مالی<b class="b">${fmt(transferTotal)} ${esc(cn(cur))}</b></div>
</div>
`}${normalSummary}
<h2>فهرست معاملات ${searchMode ? 'مطابق متن جستجو' : 'این گزارش'}</h2>
<div class="small-note">مشخصات گزارش در بالای جدول درج شده است؛ ردیف عنوان ستون‌ها در صفحات بعدی نیز تکرار می‌شود.</div>
<table class="tx-table"><colgroup><col style="width:13%"/><col style="width:17%"/><col style="width:15%"/><col style="width:20%"/><col style="width:35%"/></colgroup><thead><tr><th>تاریخ</th><th>مقدار پول</th><th>نوع انتقال</th><th>موضوع انتقال</th><th>توضیحات</th></tr></thead><tbody>${txRows}</tbody></table>
${searchSummary}
</body></html>`;
}


export {
  ROW, LRM, C, TYPE_META, ACC, ACC_OPTS, TRANSFER_OPTS,
  KEY, DEFAULT_DATA, normalize,
  FA, toFa, toEn, parseNum, fmt, uid, pad, applyNumberStyle,
  g2j, j2g, MONTHS, todayJ, parseJ, displayJ, addDaysJ, faDate, longDate,
  effects, calcBalances, negativeWarning, rateText, txInfo, sortTx, buildReport,
  CurCtx, useCur, PERIODS, rangeFor, esc, buildHtml,
};
