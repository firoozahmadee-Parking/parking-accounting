import React, { useMemo, useState } from 'react';
import { View, ScrollView, TextInput, TouchableOpacity, Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, uid, todayJ, displayJ, parseJ, toFa, toEn, parseNum, fmt, faDate, longDate, ACC_OPTS, PERIODS, rangeFor, esc, MONTHS, j2g } from '../constants';
import { S } from '../styles';
import { BackButton, T, Card, Btn, Chips, Field, Input, CurrencyPicker, Empty, SectionTitle, PdfNameDialog } from '../components';

const accountLabel = (v) => v === 'exchange' ? 'موجودی نزد صرافی' : v === 'bank' ? 'موجودی بانکی' : 'صندوق نقدی';
const LOAN_ACC_OPTS = [
  { v: 'cash', l: 'صندوق نقدی' },
  { v: 'exchange', l: 'موجودی نزد صرافی' },
  { v: 'bank', l: 'موجودی بانکی' },
];
const remaining = (loan) => Math.max(0, (Number(loan.amount) || 0) - (loan.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0));

function Loans({ data, setData, balances, notify, confirm, onBack, onOpenManagerLedger, personal = false, reportOnly = false, managerTitle = 'حساب شخصی مدیر', companyName = 'پارکینگ', showBismillah = true }) {
  const loanKey = personal ? 'managerLoans' : 'loans';
  const loanData = data[loanKey] || [];
  const displayAccountLabel = (value) => personal ? 'حساب شخصی' : accountLabel(value);
  const insets = useSafeAreaInsets();
  const [kindFilter, setKindFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(reportOnly ? 'report' : 'list');
  const [reportScope, setReportScope] = useState('all');
  const [reportNameFilter, setReportNameFilter] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [editing, setEditing] = useState(null);
  const [linkedCustomerName, setLinkedCustomerName] = useState('');
  const [paying, setPaying] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [entryCurrency, setEntryCurrency] = useState('AFN');
  const [date, setDate] = useState(displayJ(todayJ()));
  const [account, setAccount] = useState(personal ? 'personal' : 'cash');
  const [note, setNote] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(displayJ(todayJ()));
  const [payAccount, setPayAccount] = useState(personal ? 'personal' : 'cash');
  const [payNote, setPayNote] = useState('');
  const [period, setPeriod] = useState('all');
  const [cf, setCf] = useState(displayJ(todayJ().slice(0,7) + '/01'));
  const [ct, setCt] = useState(displayJ(todayJ()));
  const [rangePicking, setRangePicking] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(todayJ().slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [pdfNameOpen, setPdfNameOpen] = useState(false);
  const [pdfName, setPdfName] = useState('');
  const [pendingPdf, setPendingPdf] = useState(null);
  const currency = data.mainCurrency || 'AFN';
  const cn = (code) => (data.currencies.find((x) => x.code === code) || {}).name || code;
  const records = useMemo(() => {
    const q = toEn(query).trim().toLowerCase();
    return [...loanData].sort((a,b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0))).filter((x) => (kindFilter === 'all' || x.kind === kindFilter) && (!q || [x.name,x.phone,x.note,x.date,faDate(x.date)].join(' ').toLowerCase().includes(q)));
  }, [loanData, kindFilter, query]);
  const groupedRecords = useMemo(() => {
    const groups = [];
    const byName = new Map();
    records.forEach((loan) => {
      const key = String(loan.name || '').trim().toLocaleLowerCase();
      let group = byName.get(key);
      if (!group) {
        group = { name: String(loan.name || '').trim(), loans: [] };
        byName.set(key, group);
        groups.push(group);
      }
      group.loans.push(loan);
    });
    return groups;
  }, [records]);
  const totals = useMemo(() => {
    const all = loanData;
    return all.reduce((s,x) => {
      if ((x.currency || 'AFN') !== currency) return s;
      const left = remaining(x);
      if (x.kind === 'given') { s.given += x.amount; s.givenLeft += left; s.givenPaid += x.amount-left; }
      else { s.taken += x.amount; s.takenLeft += left; s.takenPaid += x.amount-left; }
      return s;
    }, {given:0,taken:0,givenLeft:0,takenPaid:0,givenPaid:0,takenLeft:0});
  }, [loanData, currency]);
  const resetForm = () => { setName(''); setPhone(''); setAmount(''); setEntryCurrency('AFN'); setDate(displayJ(todayJ())); setAccount(personal ? 'personal' : 'cash'); setNote(''); setEditing(null); setLinkedCustomerName(''); };
  const openScopedReport = (scope) => { setReportScope(scope); setMode('report'); };
  const startAdd = (kind, customerName = '') => { resetForm(); const existing = loanData.find((x) => String(x.name || '').trim().toLowerCase() === String(customerName || '').trim().toLowerCase() && x.phone); setName(customerName); setPhone(existing ? existing.phone : ''); setLinkedCustomerName(customerName); setEditing({ kind }); setMode('form'); };
  const startEdit = (loan) => { setEntryCurrency(loan.currency || 'AFN'); setName(loan.name); setPhone(loan.phone || ''); setAmount(String(loan.amount)); setDate(displayJ(loan.date)); setAccount(loan.account || 'cash'); setNote(loan.note || ''); setEditing(loan); setMode('form'); };
  const saveLoan = () => {
    const n = name.trim(); const a = parseNum(amount); const d = parseJ(date);
    if (!n) { notify('نام شخص را وارد کنید.', 'error'); return; }
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مبلغ معتبر و بدون اعشار وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ را به قالب سال/ماه/روز وارد کنید.', 'error'); return; }
    const old = editing && editing.id ? editing : null;
    const normalizePersonName = (value) => String(value || '').normalize('NFC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    const duplicatePerson = !old && loanData.some((x) => normalizePersonName(x.name) === normalizePersonName(n));
    const isSameLinkedPerson = normalizePersonName(linkedCustomerName) === normalizePersonName(n);
    if (duplicatePerson && !isSameLinkedPerson) { notify('این نام قبلاً ثبت شده است. برای ثبت قرض یا طلب جدید، از دکمه همان شخص در فهرست استفاده کنید؛ نام تکراری مجاز نیست.', 'error'); return; }
    if (old && a < (old.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0)) { notify('مبلغ قرض نمی‌تواند از مجموع بازپرداخت‌های قبلی کمتر باشد.', 'error'); return; }
    if (!personal && old && (old.payments || []).length && (a !== Number(old.amount) || account !== old.account)) { notify('پس از ثبت بازپرداخت، مبلغ و حساب اصلی قرض قابل تغییر نیست؛ فقط نام، تاریخ و توضیحات را ویرایش کنید.', 'error'); return; }
    if (!personal && editing.kind === 'given') {
      const current = (balances[account] && balances[account][entryCurrency]) || 0;
      const available = old && old.kind === 'given' && old.account === account && (old.currency || 'AFN') === entryCurrency ? current + Number(old.amount) : current;
      if (a > available) { notify('موجودی حساب برای پرداخت این قرض کافی نیست.', 'error'); return; }
    }
    const item = { id: old ? old.id : uid(), kind: editing.kind || old.kind, name:n, phone:phone.trim(), amount:a, date:d, account: personal ? 'personal' : account, note:note.trim(), currency:entryCurrency, payments:old ? (old.payments || []) : [], createdAt:old ? old.createdAt : Date.now() };
    setData((prev) => ({...prev, [loanKey]: old ? (prev[loanKey] || []).map((x) => x.id === old.id ? item : x) : [item, ...(prev[loanKey] || [])]}));
    notify(old ? 'اطلاعات قرض ویرایش شد.' : (item.kind === 'given' ? 'قرض پرداخت‌شده ثبت شد.' : 'قرض دریافت‌شده ثبت شد.'));
    setMode('list'); resetForm();
  };
  const startPayment = (loan) => { setPaying(loan); setPayAmount(''); setPayDate(displayJ(todayJ())); setPayAccount(personal ? 'personal' : 'cash'); setPayNote(''); setMode('payment'); };
  const savePayment = () => {
    const a = parseNum(payAmount); const d = parseJ(payDate);
    if (!paying) return;
    if (!Number.isFinite(a) || a <= 0 || Math.floor(a) !== a) { notify('مبلغ پرداخت معتبر وارد کنید.', 'error'); return; }
    if (!d) { notify('تاریخ پرداخت را به قالب سال/ماه/روز وارد کنید.', 'error'); return; }
    if (a > remaining(paying)) { notify('مبلغ پرداخت از باقی‌مانده قرض بیشتر است.', 'error'); return; }
    if (!personal && paying.kind === 'taken' && a > ((balances[payAccount] && balances[payAccount][paying.currency || currency]) || 0)) { notify('موجودی حساب برای بازپرداخت این قرض کافی نیست.', 'error'); return; }
    const payment = { id:uid(), amount:a, date:d, account: personal ? 'personal' : payAccount, note:payNote.trim(), createdAt:Date.now() };
    setData((prev) => ({...prev, [loanKey]:(prev[loanKey] || []).map((x) => x.id === paying.id ? {...x, payments:[...(x.payments || []), payment]} : x)}));
    notify('بازپرداخت ثبت شد.');
    setMode('list'); setPaying(null);
  };
  const removeLoan = (loan) => confirm({ title:'حذف قرض و طلب', message:`قرض ثبت‌شده برای «${loan.name}» به تاریخ ${faDate(loan.date)} و تمام بازپرداخت‌های آن حذف شود؟ این کار قابل بازگشت نیست.`, confirmText:'حذف', danger:true, onConfirm:()=>{ setData((prev)=>({...prev,[loanKey]:(prev[loanKey]||[]).filter((x)=>x.id!==loan.id)})); notify('قرض و تاریخچه بازپرداخت آن حذف شد.'); } });
  const [from,to] = rangeFor(period,cf,ct);
  const customErr = period === 'custom' && (!parseJ(cf) || !parseJ(ct) || parseJ(cf)>parseJ(ct));
  const normalizeReportName = (value) => String(value || '').normalize('NFC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  const selectedReportLoans = loanData.filter((x) => !reportNameFilter.trim() || normalizeReportName(x.name).includes(normalizeReportName(reportNameFilter)));
  const reportRows = selectedReportLoans.filter((x) => (x.date >= from && x.date <= to) || (x.payments || []).some((p) => p.date >= from && p.date <= to));
  const reportStats = reportRows.reduce((s,x) => {
    const paid = (x.payments || []).filter((p) => p.date >= from && p.date <= to).reduce((a,p)=>a+p.amount,0);
    if (x.date >= from && x.date <= to) { if (x.kind === 'given') s.given += x.amount; else s.taken += x.amount; }
    if (x.kind === 'given') s.givenPaid += paid; else s.takenPaid += paid;
    return s;
  }, {given:0,taken:0,givenPaid:0,takenPaid:0});
  const installPdfSaveToolbar = (printWindow, defaultTitle) => {
    const install = () => {
      if (!printWindow || !printWindow.document.body || printWindow.document.getElementById('pdf-save-toolbar')) return;
      const style = printWindow.document.createElement('style');
      style.textContent = '#pdf-save-toolbar{position:fixed;top:10px;left:10px;right:10px;z-index:2147483647;display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px;border-radius:12px;background:rgba(15,35,65,.96);font-family:Tahoma,Arial,sans-serif}#pdf-save-toolbar button{border:0;border-radius:8px;padding:11px 22px;color:#fff;background:#1769d2;font-size:15px;font-weight:700}#pdf-save-toolbar span{color:#fff;font-size:12px;text-align:center}@media print{#pdf-save-toolbar{display:none!important}}';
      printWindow.document.head.appendChild(style);
      const toolbar = printWindow.document.createElement('div'); toolbar.id = 'pdf-save-toolbar';
      const button = printWindow.document.createElement('button'); button.type = 'button'; button.textContent = 'پیش‌نمایش / ذخیره PDF';
      button.addEventListener('click', () => {
        if (printWindow.document.getElementById('pdf-name-dialog')) return;
        const overlay = printWindow.document.createElement('div'); overlay.id = 'pdf-name-dialog';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483648;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Tahoma,Arial,sans-serif;direction:rtl';
        const panel = printWindow.document.createElement('div'); panel.style.cssText = 'width:min(420px,100%);background:#fff;border-radius:12px;padding:18px;box-shadow:0 12px 36px rgba(0,0,0,.25);color:#172033';
        const label = printWindow.document.createElement('label'); label.textContent = 'نام فایل PDF'; label.style.cssText = 'display:block;font-size:15px;font-weight:700;margin-bottom:10px';
        const input = printWindow.document.createElement('input'); input.type = 'text'; input.value = printWindow.document.title || defaultTitle || 'گزارش'; input.dir = 'auto'; input.style.cssText = 'width:100%;box-sizing:border-box;padding:11px;border:1px solid #aebdcd;border-radius:7px;font:14px Tahoma;margin-bottom:14px';
        const actions = printWindow.document.createElement('div'); actions.style.cssText = 'display:flex;gap:8px;justify-content:flex-start';
        const save = printWindow.document.createElement('button'); save.type = 'button'; save.textContent = 'ادامه و ذخیره'; save.style.cssText = 'background:#1769d2;color:#fff;border:0;border-radius:7px;padding:10px 16px;font-weight:700';
        const cancel = printWindow.document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'انصراف'; cancel.style.cssText = 'background:#e8edf3;color:#172033;border:0;border-radius:7px;padding:10px 16px';
        save.addEventListener('click', () => {
          const name = input.value.trim().replace(/[\\/:*?"<>|]/g, '-');
          if (!name) { input.focus(); return; }
          printWindow.document.title = name.toLowerCase().endsWith('.pdf') ? name.slice(0, -4) : name;
          overlay.remove(); printWindow.focus(); printWindow.print();
        });
        cancel.addEventListener('click', () => overlay.remove());
        label.appendChild(input); actions.appendChild(save); actions.appendChild(cancel); panel.appendChild(label); panel.appendChild(actions); overlay.appendChild(panel); printWindow.document.body.appendChild(overlay); input.focus(); input.select();
      });
      const note = printWindow.document.createElement('span'); note.textContent = 'برای دریافت فایل، دکمه را بزنید و گزینه «ذخیره به‌صورت PDF» را انتخاب کنید.';
      toolbar.appendChild(button); toolbar.appendChild(note); printWindow.document.body.insertBefore(toolbar, printWindow.document.body.firstChild);
    };
    if (printWindow.document.readyState === 'complete') install();
    else { printWindow.addEventListener('load', install, { once: true }); setTimeout(install, 300); }
  };
  const deliverExtraPdf = async (html, title, preopenedWindow = null) => {
    let printWindow = preopenedWindow;
    try {
      if (Platform.OS === 'web') {
        printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('اجازه بازشدن پنجره گزارش را بدهید.');
        printWindow.document.open(); printWindow.document.write(html); printWindow.document.close();
        installPdfSaveToolbar(printWindow, title);
      } else {
        setPendingPdf({ html, title });
        setPdfName(title);
        setPdfNameOpen(true);
      }
    } catch(e) {
      if(printWindow&&!printWindow.closed){try{printWindow.close();}catch(_){}}
      notify('ساخت گزارش ناموفق بود: '+(e.message||'خطا'),'error');
    }
  };
  const makeExtraReportHtml = (title, info, rows, summary) => '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>'+esc(title)+'</title><style>@page{size:A4 portrait;margin:10mm 10mm 14mm}*{box-sizing:border-box}body{font-family:"B Nazanin","Nazanin",Tahoma,Arial,sans-serif;color:#172033;font-size:14px;margin:0}header{background:#174b98;color:#fff;padding:10px 14px;text-align:right}h2{margin:4px 0;font-size:21px}.info{font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin-top:10px;table-layout:fixed}th,td{border:1px solid #bfc8d4;padding:5px;text-align:right;vertical-align:middle;font-size:13px;overflow-wrap:anywhere}th{background:#1d4ed8;color:white}tr:nth-child(even){background:#f1f6fc}.summary{width:55%;margin-right:0;margin-left:auto;margin-top:14px}.summary td{font-weight:800;background:#edf2fa}.date{text-align:right;margin-top:12px;font-size:13px;color:#526078}@media screen{body{width:100%;max-width:100%;margin:0 auto;padding:10px;overflow-x:hidden}}@media print{tr{break-inside:avoid}}</style></head><body><header>'+(showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '')+'<h2>'+esc(title)+'</h2><div class="info">'+info+' | تاریخ گزارش: '+longDate(todayJ())+'</div></header><table><colgroup><col style="width:18%"><col style="width:12%"><col style="width:16%"><col style="width:16%"><col style="width:14%"><col style="width:24%"></colgroup><thead><tr><th>نام شخص</th><th>تاریخ</th><th>مبلغ دریافت‌شده از شخص</th><th>مبلغ پرداخت‌شده به شخص</th><th>مانده حساب</th><th>توضیحات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6" style="text-align:center">موردی ثبت نشده است.</td></tr>')+'</tbody></table><table class="summary"><tbody>'+summary+'</tbody></table><div class="date">تاریخ گزارش‌گیری: '+longDate(todayJ())+'</div></body></html>';
  const exportCustomerHistory = async () => {
    const list=loanData.filter(x=>String(x.name||'').trim().toLowerCase()===selectedCustomer.trim().toLowerCase()).filter(x=>(x.currency||'AFN')===currency);
    const historyRows=[];
    list.forEach(x=>{
      historyRows.push({date:x.date,paid:x.kind==='given'?Number(x.amount)||0:0,received:x.kind==='taken'?Number(x.amount)||0:0,note:x.note||''});
      (x.payments||[]).forEach(p=>historyRows.push({date:p.date,paid:x.kind==='taken'?Number(p.amount)||0:0,received:x.kind==='given'?Number(p.amount)||0:0,note:p.note||'بازپرداخت'}));
    });
    historyRows.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    const rows=historyRows.map(x=>'<tr><td class="date-cell">'+faDate(x.date)+'</td><td>'+(x.paid?fmt(x.paid)+' '+esc(cn(currency)):'—')+'</td><td>'+(x.received?fmt(x.received)+' '+esc(cn(currency)):'—')+'</td><td>'+esc(x.note||'—')+'</td></tr>').join('');
    const totalPaidTo=list.filter(x=>x.kind==='given').reduce((s,x)=>s+(Number(x.amount)||0),0)+list.filter(x=>x.kind==='taken').reduce((s,x)=>s+(x.payments||[]).reduce((a,p)=>a+(Number(p.amount)||0),0),0);
    const totalReceivedFrom=list.filter(x=>x.kind==='taken').reduce((s,x)=>s+(Number(x.amount)||0),0)+list.filter(x=>x.kind==='given').reduce((s,x)=>s+(x.payments||[]).reduce((a,p)=>a+(Number(p.amount)||0),0),0);
    const netBalance=totalPaidTo-totalReceivedFrom;
    const balanceLabel=netBalance>0?'طلب باقی‌مانده ما از '+esc(selectedCustomer):netBalance<0?'بدهی باقی‌مانده ما به '+esc(selectedCustomer):'مانده حساب (تصفیه‌شده)';
    const summary='<tr><td>مجموع پرداخت‌شده به '+esc(selectedCustomer)+'</td><td>'+fmt(totalPaidTo)+' '+esc(cn(currency))+'</td></tr><tr><td>مجموع دریافت‌شده از '+esc(selectedCustomer)+'</td><td>'+fmt(totalReceivedFrom)+' '+esc(cn(currency))+'</td></tr><tr><td>'+balanceLabel+'</td><td>'+fmt(Math.abs(netBalance))+' '+esc(cn(currency))+'</td></tr>';
    const customerReportHtml='<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>گزارش معاملات با '+esc(selectedCustomer)+'</title><style>@page{size:A4 portrait;margin:10mm 10mm 14mm}*{box-sizing:border-box}body{font-family:"B Nazanin","Nazanin",Tahoma,Arial,sans-serif;color:#172033;font-size:14px;margin:0}header{background:#174b98;color:#fff;padding:10px 14px;text-align:right}h2{margin:4px 0;font-size:21px}.info{font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin-top:10px;table-layout:fixed}thead{display:table-header-group}th,td{border:1px solid #bfc8d4;padding:6px;text-align:right;vertical-align:middle;font-size:13px;overflow-wrap:anywhere}th{background:#1d4ed8;color:white;white-space:nowrap;font-size:12px;padding:6px 4px}tr:nth-child(even){background:#f1f6fc}.summary{width:55%;margin-right:0;margin-left:auto;margin-top:14px}.summary td{font-weight:800;background:#edf2fa}.date{text-align:right;margin-top:12px;font-size:13px;color:#526078}.page-footer{position:fixed;bottom:-8mm;left:0;right:0;text-align:center;color:#526078;font-size:12px}.page-footer:after{content:"صفحه " counter(page) " از " counter(pages)}@media screen{body{width:100%;max-width:100%;margin:0 auto;padding:10px;overflow-x:hidden}}@media print{tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body><header>'+(showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '')+'<h2>گزارش معاملات با '+esc(selectedCustomer)+'</h2><div class="info">تعداد معاملات: '+toFa(historyRows.length)+' | تاریخ گزارش: '+longDate(todayJ())+'</div></header><table><colgroup><col style="width:12%"><col style="width:20%"><col style="width:20%"><col style="width:48%"></colgroup><thead><tr><th>تاریخ</th><th>پرداخت به شخص</th><th>دریافت از شخص</th><th>توضیحات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" style="text-align:center">موردی ثبت نشده است.</td></tr>')+'</tbody></table><table class="summary"><tbody>'+summary+'</tbody></table><div class="date">تاریخ گزارش‌گیری: '+longDate(todayJ())+'</div><div class="page-footer"></div></body></html>';
    const title='گزارش معاملات با '+selectedCustomer;
    setBusy(true);await deliverExtraPdf(customerReportHtml,title);setBusy(false);
  };
  const exportGroupHistory = async (kind) => {
    // پنجره را مستقیماً در رویداد کلیک باز می‌کنیم تا مرورگر آن را مسدود نکند.
    const previewWindow = Platform.OS === 'web' ? window.open('', '_blank') : null;
    if (Platform.OS === 'web' && !previewWindow) {
      notify('مرورگر بازشدن پنجره گزارش را مسدود کرده است؛ اجازه بازشدن پنجره جدید را بدهید و دوباره تلاش کنید.','error');
      return;
    }
    const given = kind === 'given';
    const list = loanData.filter(x => x.kind === kind && (x.currency || 'AFN') === currency);
    const peopleMap = new Map();
    list.forEach(loan => {
      const key = String(loan.name || '').trim().normalize('NFC').toLocaleLowerCase();
      if (!peopleMap.has(key)) peopleMap.set(key, { name:String(loan.name || '').trim(), events:[], balance:0 });
      const person = peopleMap.get(key);
      person.events.push({ date:loan.date, received:given ? 0 : Number(loan.amount)||0, paid:given ? Number(loan.amount)||0 : 0, note:loan.note || 'ثبت قرض', createdAt:loan.createdAt || 0 });
      (loan.payments || []).forEach(payment => person.events.push({
        date:payment.date,
        received:given ? Number(payment.amount)||0 : 0,
        paid:given ? 0 : Number(payment.amount)||0,
        note:payment.note || 'بازپرداخت',
        createdAt:payment.createdAt || 0
      }));
    });
    let totalReceived = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    const rows = [];
    [...peopleMap.values()].forEach(person => {
      person.events.sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')) || a.createdAt-b.createdAt);
      let balance = 0;
      person.events.forEach(event => {
        totalReceived += event.received;
        totalPaid += event.paid;
        balance += given ? event.paid-event.received : event.received-event.paid;
        rows.push('<tr><td>'+esc(person.name)+'</td><td>'+faDate(event.date)+'</td><td>'+(event.received ? fmt(event.received)+' '+esc(cn(currency)) : '—')+'</td><td>'+(event.paid ? fmt(event.paid)+' '+esc(cn(currency)) : '—')+'</td><td>'+fmt(Math.max(0,balance))+' '+esc(cn(currency))+'</td><td>'+esc(event.note || '—')+'</td></tr>');
      });
      totalBalance += balance;
    });
    const title = given ? 'گزارش عمومی تمام قرض‌دارها' : 'گزارش عمومی تمام طلبکارها';
    const summary = '<tr><td>مجموع پول دریافت‌شده از اشخاص</td><td>'+fmt(totalReceived)+' '+esc(cn(currency))+'</td></tr><tr><td>مجموع پول پرداخت‌شده به اشخاص</td><td>'+fmt(totalPaid)+' '+esc(cn(currency))+'</td></tr><tr><td>مجموع مانده حساب‌ها</td><td>'+fmt(Math.max(0,totalBalance))+' '+esc(cn(currency))+'</td></tr>';
    const info = (given ? 'تعداد قرض‌دارها: ' : 'تعداد طلبکارها: ') + toFa(peopleMap.size) + ' | تعداد رویدادها: ' + toFa(rows.length);
    const html = makeExtraReportHtml(title, info, rows.join(''), summary);
    setBusy(true); await deliverExtraPdf(html,title,previewWindow); setBusy(false);
  };
  const exportPdf = async () => {
    setBusy(true);
    let printWindow = null;
    try {
      const normalizeName = (value) => String(value || '').normalize('NFC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
      const makePeople = (kind) => {
        const people = new Map();
        selectedReportLoans.filter(x => x.kind === kind && (x.currency || 'AFN') === currency).forEach(loan => {
          const key = normalizeName(loan.name);
          if (!key) return;
          if (!people.has(key)) people.set(key, { name:String(loan.name || '').trim(), events:[], balance:0 });
          const person = people.get(key);
          const amount = Number(loan.amount) || 0;
          const payments = loan.payments || [];
          person.balance += Math.max(0, amount - payments.reduce((sum,p) => sum + (Number(p.amount) || 0), 0));
          if (loan.date >= from && loan.date <= to) {
            person.events.push({
              date:loan.date,
              received:kind === 'taken' ? amount : 0,
              paid:kind === 'given' ? amount : 0,
              note:loan.note || 'ثبت قرض',
              createdAt:loan.createdAt || 0
            });
          }
          payments.filter(p => p.date >= from && p.date <= to).forEach(payment => person.events.push({
            date:payment.date,
            received:kind === 'given' ? Number(payment.amount) || 0 : 0,
            paid:kind === 'taken' ? Number(payment.amount) || 0 : 0,
            note:payment.note || 'بازپرداخت',
            createdAt:payment.createdAt || 0
          }));
        });
        return [...people.values()].filter(person => person.events.length).sort((a,b) => a.name.localeCompare(b.name,'fa'));
      };
      const debtors = reportScope === 'taken' ? [] : makePeople('given');
      const creditors = reportScope === 'given' ? [] : makePeople('taken');
      const cur = esc(cn(currency));
      const renderSection = (people, kind) => {
        const debtor = kind === 'given';
        const colorClass = debtor ? 'debtor' : 'creditor';
        const heading = debtor ? 'فهرست قرض‌دارها' : 'فهرست طلبکارها';
        if (!people.length) return '<tr class="section '+colorClass+'"><td colspan="5">'+heading+' — موردی ثبت نشده است.</td></tr>';
        let html = '<tr class="section '+colorClass+'"><td colspan="5">'+heading+' ('+toFa(people.length)+' نفر)</td></tr>';
        people.forEach(person => {
          person.events.sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')) || a.createdAt-b.createdAt);
          person.events.forEach((event,index) => {
            html += '<tr class="'+colorClass+'">'+
              (index === 0 ? '<td class="person" rowspan="'+person.events.length+'">'+esc(person.name)+'</td>' : '')+
              '<td class="date-cell">'+faDate(event.date)+'</td>'+
              '<td class="money">'+(event.received ? fmt(event.received)+' '+cur : '—')+'</td>'+
              '<td class="money">'+(event.paid ? fmt(event.paid)+' '+cur : '—')+'</td>'+
              '<td class="notes">'+esc(event.note || '—')+'</td></tr>';
          });
        });
        return html;
      };
      const totalDebtorBalance = debtors.reduce((sum,p) => sum + p.balance,0);
      const totalCreditorBalance = creditors.reduce((sum,p) => sum + p.balance,0);
      const summaryHtml =
        '<tr class="debtor-summary"><td>تعداد قرض‌دارها</td><td>'+toFa(debtors.length)+' نفر</td></tr>'+
        '<tr class="debtor-summary"><td>مجموع طلب باقی‌مانده از قرض‌دارها</td><td>'+fmt(totalDebtorBalance)+' '+cur+'</td></tr>'+
        '<tr class="creditor-summary"><td>تعداد طلبکارها</td><td>'+toFa(creditors.length)+' نفر</td></tr>'+
        '<tr class="creditor-summary"><td>مجموع بدهی باقی‌مانده به طلبکارها</td><td>'+fmt(totalCreditorBalance)+' '+cur+'</td></tr>'+
        '<tr><td>مجموع کل طلب و بدهی باقی‌مانده</td><td>'+fmt(totalDebtorBalance+totalCreditorBalance)+' '+cur+'</td></tr>'+
        '<tr><td>تعداد کل افراد یکتا</td><td>'+toFa(new Set([...debtors,...creditors].map(p=>String(p.name||'').normalize("NFC").trim().toLocaleLowerCase())).size)+' نفر</td></tr>';
      const scopeTitle = (reportScope === 'given' ? 'گزارش طلب‌ها' : reportScope === 'taken' ? 'گزارش بدهی‌ها' : 'گزارش کامل قرض و طلب') + (reportNameFilter.trim() ? ' - ' + reportNameFilter.trim() : '');
      const title = (personal ? scopeTitle + ' شخصی مدیر' : scopeTitle + (String(companyName || '').trim() ? ' ' + String(companyName).trim() : ''));
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style>'+
        '@page{size:A4 portrait;margin:10mm 10mm 14mm}*{box-sizing:border-box}body{font-family:"B Nazanin","Nazanin",Tahoma,Arial,sans-serif;color:#172033;font-size:14px;margin:0}'+
        'header{background:#e5e7eb;color:#111827;text-align:right;padding:9px 14px}h2{margin:3px 0;font-size:21px;color:#000;font-weight:900;text-align:center}.report-info{font-size:13px;line-height:1.6;color:#111827}'+
        'table{width:100%;border-collapse:collapse;margin-top:9px;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}'+
        'th,td{border:1px solid #aeb8c5;padding:5px 5px;text-align:right;vertical-align:middle;line-height:1.3;font-size:13px;direction:rtl;unicode-bidi:plaintext;white-space:normal;overflow-wrap:anywhere;word-break:normal}'+
        'th{background:#d1d5db;color:#111827;font-weight:900;line-height:1.25}'+
        'col.name{width:20%}col.date{width:14%}col.received{width:19%}col.paid{width:19%}col.notes{width:28%}'+
        'td.person{font-weight:900;vertical-align:middle;background:#e9f8ef;color:#147a3e}td.date-cell{text-align:right!important;direction:rtl!important;unicode-bidi:isolate!important;white-space:nowrap}td.money{text-align:center;white-space:nowrap}.date,.report-date,.date-value{direction:rtl!important;text-align:right!important;unicode-bidi:isolate!important}td.notes{width:28%;white-space:normal;overflow-wrap:anywhere}'+
        'tr.debtor td{background:#f0fbf4}tr.creditor td{background:#fff1f1}tr.debtor td.person{background:#d9f3e2;color:#087334}tr.creditor td.person{background:#ffe0e0;color:#c62828}'+
        'tr.section td{font-weight:900;font-size:16px;padding:9px 10px}tr.section.debtor td{background:#168044;color:#fff}tr.section.creditor td{background:#c62828;color:#fff}'+
        'tr.debtor-summary td{background:#e9f8ef;color:#147a3e;font-weight:900}tr.creditor-summary td{background:#fff0f0;color:#c62828;font-weight:900}'+
        '.summary{width:58%;margin:14px 0 0 auto;table-layout:auto}.summary td{white-space:nowrap}.report-date{text-align:right;margin-top:10px;color:#526078;font-size:12px}'+
        '.page-footer{position:fixed;bottom:-5mm;left:0;right:0;text-align:center;color:#526078;font-size:11px}.page-footer:after{content:"صفحه " counter(page) " از " counter(pages)}'+
        '@media screen{body{width:100%;max-width:100%;margin:0 auto;padding:10px;overflow-x:hidden}}@media print{tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body>'+
        '<header>'+(showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '')+'<h2>'+esc(title)+'</h2><div class="report-info">بازه گزارش: '+faDate(from)+' تا '+faDate(to)+' | قرض‌دارها: '+toFa(debtors.length)+' نفر | طلبکارها: '+toFa(creditors.length)+' نفر | تاریخ گزارش: '+longDate(todayJ())+'</div></header>'+
        '<table><colgroup><col class="name"><col class="date"><col class="received"><col class="paid"><col class="notes"></colgroup><thead><tr><th>نام</th><th>تاریخ</th><th>مقدار پول دریافتی از شخص</th><th>مقدار پول پرداختی به شخص</th><th>توضیحات</th></tr></thead><tbody>'+
        renderSection(debtors,'given')+renderSection(creditors,'taken')+
        '</tbody></table><table class="summary"><tbody>'+summaryHtml+'</tbody></table>'+
        '<div class="report-date">تاریخ گزارش‌گیری: '+longDate(todayJ())+'</div><div class="page-footer"></div></body></html>';
      if (Platform.OS === 'web') {
        printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('مرورگر بازشدن صفحه گزارش را مسدود کرد؛ اجازه بازشدن پنجره را بدهید و دوباره بزنید.');
        printWindow.document.open(); printWindow.document.write(html); printWindow.document.close();
        installPdfSaveToolbar(printWindow, title);
      } else {
        setPendingPdf({ html, title });
        setPdfName(title);
        setPdfNameOpen(true);
      }
    } catch(e) {
      if(printWindow&&!printWindow.closed){try{printWindow.close();}catch(_){}}
      notify('ساخت گزارش ناموفق بود: '+(e.message||'خطا'),'error');
    }
    setBusy(false);
  };

  const savePendingPdf = async () => {
    const cleanName = String(pdfName || '').trim().replace(/[\\/:*?"<>|]/g, '-');
    if (!cleanName || !pendingPdf) { notify('نام فایل را وارد کنید.', 'error'); return; }
    setPdfNameOpen(false);
    setBusy(true);
    try {
      let namedHtml = pendingPdf.html;
      const titleStart = namedHtml.indexOf('<title>');
      const titleEnd = namedHtml.indexOf('</title>');
      if (titleStart >= 0 && titleEnd > titleStart) {
        namedHtml = namedHtml.slice(0, titleStart) + '<title>' + cleanName.replace(/\.pdf$/i, '') + '</title>' + namedHtml.slice(titleEnd + 8);
      }
      await Print.printAsync({ html: namedHtml });
    } catch (e) {
      notify('ذخیره گزارش ناموفق بود: ' + (e.message || 'خطا'), 'error');
    }
    setPendingPdf(null);
    setBusy(false);
  };

  const header = (title, right) => (
    <View>
    <View style={[S.pageHead,{paddingTop:insets.top+7,paddingBottom:13,gap:0}]}>
      {showBismillah ? <T style={{color:'#FFFFFF',fontSize:15,fontWeight:'900',textAlign:'center',alignSelf:'center',marginBottom:9,textShadowColor:'rgba(0,0,0,0.8)',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بسم الله الرحمن الرحیم</T> : null}
      <View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',minHeight:76}}>
        <View style={{flex:1,alignItems:'flex-end',justifyContent:'center',paddingRight:8,paddingLeft:12}}>
          <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82} style={{color:'#FFFFFF',fontSize:17,lineHeight:23,fontWeight:'900',textAlign:'right',textShadowColor:'rgba(0,0,0,0.85)',textShadowOffset:{width:1,height:2},textShadowRadius:4}}>{title}</T>
          {personal ? <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={{color:'#FFFFFF',fontSize:10,marginTop:3,textAlign:'right',writingDirection:'rtl',alignSelf:'stretch',textShadowColor:'rgba(0,0,0,0.9)',textShadowOffset:{width:1,height:1},textShadowRadius:4}}>بخش ثبت قرض و بدهی شخصی</T> : null}
        </View>
        <View style={{alignItems:'stretch',justifyContent:'center',gap:4,width:126,paddingLeft:4}}>
          {right || null}
          <TouchableOpacity onPress={reportOnly ? onBack : mode === 'list' ? onBack : () => setMode('list')} activeOpacity={0.75} style={{width:126,height:34,flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:6,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)'}}>
            <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/>
            <T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900',textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بازگشت</T>
          </TouchableOpacity>
        </View>
      </View>
    </View>
    {personal ? <View style={{flexDirection:ROW,gap:8,paddingHorizontal:12,paddingTop:10,paddingBottom:4,backgroundColor:C.bg}}>
      <TouchableOpacity onPress={onOpenManagerLedger} activeOpacity={0.82} style={{flex:1,minHeight:42,borderRadius:11,backgroundColor:C.card,borderWidth:1,borderColor:C.border,alignItems:'center',justifyContent:'center',paddingHorizontal:6}}><T numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'900',color:C.text}}>مصرف و درآمد</T></TouchableOpacity>
      <View style={{flex:1,minHeight:42,borderRadius:11,backgroundColor:C.primary,borderWidth:1,borderColor:C.primary,alignItems:'center',justifyContent:'center',paddingHorizontal:6}}><T numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'900',color:'#FFFFFF'}}>قرض‌ها و بدهی‌ها</T></View>
    </View> : null}
    </View>
  );
  if (mode === 'form') return <View style={{flex:1}}>{header(personal ? managerTitle : 'ثبت قرض و طلب')}<ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:120 + insets.bottom}} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}><Card style={{padding:14}}>
    <Field label="نام شخص"><Input value={name} onChangeText={setName} placeholder="نام شخص را بنویسید"/></Field>
    <Field label="شماره تماس"><Input value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="شماره تماس شخص (اختیاری)"/></Field>
    <Field label="مقدار پول"><View style={{flexDirection:ROW,alignItems:'center',gap:9}}><View style={{flex:1}}><Input value={toFa(amount)} onChangeText={(v)=>setAmount(toEn(v).replace(/[^0-9]/g, ''))} onFocus={() => { if (amount === '0' || amount === '.') setAmount(''); }} keyboardType="number-pad" placeholder=""/></View><CurrencyPicker currencies={data.currencies} value={entryCurrency} onChange={setEntryCurrency}/></View></Field>
    <Field label="تاریخ ثبت (سال/ماه/روز)"><Input value={toFa(date)} onChangeText={(v)=>setDate(toEn(v))} keyboardType="numbers-and-punctuation" placeholder="سال/ماه/روز"/></Field>
    {!personal ? <Field label={editing.kind === 'given' ? 'حسابی که پول از آن پرداخت شد' : 'حسابی که پول به آن دریافت شد'}><Chips options={LOAN_ACC_OPTS} value={account} onChange={setAccount}/></Field> : null}
    <Field label="توضیحات (اختیاری)"><Input value={note} onChangeText={setNote} multiline placeholder="توضیحات معامله"/></Field>
  </Card><Btn label={editing.kind === 'given' ? 'ثبت طلب جدید' : 'ثبت بدهی جدید'} icon="checkmark-circle" onPress={saveLoan} style={{marginTop:14,paddingVertical:14}}/>{editing && editing.id ? <Btn label={editing.kind === "given" ? `ثبت قرض جدید برای ${name.trim()}` : `ثبت قرض گرفتن جدید از ${name.trim()}`} icon="add-circle-outline" color={C.green} outline onPress={()=>startAdd(editing.kind,name.trim())} style={{marginTop:10,paddingVertical:13}}/> : null}</ScrollView><PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} /></View>;
  if (mode === 'detail') {
    const customerLoans = loanData.filter((x) => String(x.name || '').trim().toLowerCase() === selectedCustomer.trim().toLowerCase());
    const customerGiven = customerLoans.filter((x) => x.kind === 'given').reduce((s,x)=>s+remaining(x),0);
    const customerTaken = customerLoans.filter((x) => x.kind === 'taken').reduce((s,x)=>s+remaining(x),0);
    return <View style={{flex:1}}>{header(selectedCustomer)}<ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:120 + insets.bottom}} decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}>
      <View style={{flexDirection:ROW,gap:9}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>طلب باقی‌مانده</T><T style={{color:C.green,fontWeight:'900',fontSize:17}}>{fmt(customerGiven)}</T></Card><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>بدهی باقی‌مانده</T><T style={{color:C.red,fontWeight:'900',fontSize:17}}>{fmt(customerTaken)}</T></Card></View>
      <SectionTitle title={`ثبت معامله جدید برای ${selectedCustomer}`}/>
      {customerLoans.find(x=>x.phone)?.phone ? <T style={{color:C.muted,fontSize:12,marginBottom:8}}>شماره تماس: {customerLoans.find(x=>x.phone).phone}</T> : null}<View style={{flexDirection:ROW,gap:9}}><Btn label="ثبت قرض جدید" color={C.green} onPress={()=>startAdd('given',selectedCustomer)} style={{flex:1}}/><Btn label="قرض گرفتن جدید" color={C.primary} onPress={()=>startAdd('taken',selectedCustomer)} style={{flex:1}}/></View>
      <SectionTitle title={`تمام قرض‌ها و بازپرداخت‌های ${selectedCustomer}`}/>
      <Btn label={`گزارش PDF تاریخچه ${selectedCustomer}`} icon="document-text" onPress={exportCustomerHistory} disabled={busy} style={{marginBottom:12}}/>
      {customerLoans.map((loan)=>{const paid=loan.amount-remaining(loan);return <Card key={loan.id} style={{padding:13,marginBottom:10}}><View style={{flexDirection:ROW,justifyContent:'space-between',alignItems:'center'}}><T style={{fontWeight:'900',color:loan.kind==='given'?C.green:C.red}}>{loan.kind==='given'?'قرض داده‌شده / طلب ما':'قرض گرفته‌شده / بدهی ما'}</T><T style={{fontWeight:'900'}}>{fmt(loan.amount)} {cn(loan.currency||currency)}</T></View><T style={{color:C.muted,fontSize:11,marginTop:5}}>{faDate(loan.date)}{!personal?' • '+accountLabel(loan.account):''}</T><View style={{flexDirection:ROW,justifyContent:'space-between',marginTop:9}}><T style={{color:C.muted,fontSize:12}}>بازپرداخت: {fmt(paid)}</T><T style={{fontWeight:'900',fontSize:13}}>مانده: {fmt(remaining(loan))}</T></View>{loan.note?<T style={{color:C.muted,fontSize:12,marginTop:5}}>{loan.note}</T>:null}{(loan.payments||[]).length?<View style={{borderTopWidth:1,borderColor:C.border,marginTop:9,paddingTop:7}}><T style={{fontWeight:'800',fontSize:12,marginBottom:4}}>تاریخچه بازپرداخت‌ها</T>{loan.payments.map((p)=><T key={p.id} style={{fontSize:11.5,color:C.muted,marginTop:3}}>{faDate(p.date)} • {fmt(p.amount)} {cn(loan.currency||currency)}{!personal?' • '+accountLabel(p.account):''}{p.note?' • '+p.note:''}</T>)}</View>:null}<View style={{flexDirection:ROW,gap:8,marginTop:10,flexWrap:'wrap'}}>{remaining(loan)>0?<Btn small label="ثبت بازپرداخت" icon="cash-outline" color={C.green} onPress={()=>startPayment(loan)}/>:<T style={{color:C.green,fontWeight:'800',fontSize:12}}>تسویه شده</T>}<Btn small label="ویرایش" icon="create-outline" outline onPress={()=>startEdit(loan)}/></View></Card>;})}
    </ScrollView><PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} /></View>;
  }
  if (mode === 'payment') return <View style={{flex:1}}>{header('ثبت بازپرداخت')}<View style={{marginHorizontal:16,marginTop:12,marginBottom:2,padding:12,borderRadius:16,backgroundColor:C.card,borderWidth:1,borderColor:C.greenSoft,flexDirection:ROW,alignItems:'center',gap:11,shadowColor:'#14213D',shadowOpacity:0.07,shadowRadius:9,shadowOffset:{width:0,height:3},elevation:2}}><View style={{width:42,height:42,borderRadius:14,backgroundColor:C.greenSoft,alignItems:'center',justifyContent:'center'}}><Ionicons name="cash-outline" size={22} color={C.green}/></View><View style={{flex:1}}>{!(paying && paying.kind === 'given') ? <T style={{color:C.text,fontSize:14,fontWeight:'900',textAlign:'right'}}>ثبت بازپرداخت قرض</T> : null}<T style={{color:C.muted,fontSize:11,marginTop:3,textAlign:'right'}}>فرم ثبت مبلغ بازپرداخت</T></View><View style={{backgroundColor:C.greenSoft,paddingHorizontal:9,paddingVertical:5,borderRadius:20}}><T style={{color:C.green,fontSize:10,fontWeight:'900'}}>ثبت جدید</T></View></View><ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:120 + insets.bottom}} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}><Card style={{padding:14}}>
    <T style={{fontWeight:'900',fontSize:16}}>{paying && paying.name}</T><T style={{color:C.muted,marginTop:4,marginBottom:14}}>باقی‌مانده: {fmt(remaining(paying||{}))} {cn(currency)}</T>
    <Field label="مقدار پول"><View style={{flexDirection:ROW,alignItems:'center',gap:9}}><View style={{flex:1}}><Input value={toFa(payAmount)} onChangeText={(v)=>setPayAmount(toEn(v).replace(/[^0-9]/g, ''))} onFocus={() => { if (payAmount === '0' || payAmount === '.') setPayAmount(''); }} keyboardType="number-pad" placeholder=""/></View><CurrencyPicker currencies={data.currencies.filter(x=>x.code===(paying?.currency||'AFN'))} value={paying?.currency||'AFN'} onChange={()=>{}} disabled/></View></Field>
    <Field label="تاریخ بازپرداخت (سال/ماه/روز)"><Input value={toFa(payDate)} onChangeText={(v)=>setPayDate(toEn(v))} keyboardType="numbers-and-punctuation"/></Field>
    {!personal ? <Field label={paying && paying.kind === 'given' ? 'حساب دریافت پول' : 'حساب پرداخت پول'}><Chips options={LOAN_ACC_OPTS} value={payAccount} onChange={setPayAccount}/></Field> : null}
    <Field label="توضیحات (اختیاری)"><Input value={payNote} onChangeText={setPayNote} multiline placeholder="توضیحات بازپرداخت"/></Field>
  </Card><Btn label="ثبت بازپرداخت" icon="checkmark-circle" onPress={savePayment} style={{marginTop:14,paddingVertical:14}}/></ScrollView></View>;
  const reportHeading = (reportScope==='given'?'گزارش طلب‌ها':reportScope==='taken'?'گزارش بدهی‌ها':'گزارش کامل قرض و طلب') + (personal ? ' شخصی مدیر' : (String(companyName || '').trim() ? ' ' + String(companyName).trim() : ''));
  const reportHeader = <View style={[S.pageHead,{paddingTop:insets.top+7,paddingBottom:13,gap:0}]}>
    {showBismillah ? <T style={{color:'#FFFFFF',fontSize:15,fontWeight:'900',textAlign:'center',alignSelf:'center',marginBottom:9,textShadowColor:'rgba(0,0,0,0.8)',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بسم الله الرحمن الرحیم</T> : null}
    <View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',minHeight:76}}>
      <View style={{flex:1,alignItems:'flex-end',justifyContent:'center',paddingRight:8,paddingLeft:12}}>
        <T style={{color:'#FFFFFF',fontSize:19,lineHeight:27,fontWeight:'900',textAlign:'right',textShadowColor:'rgba(0,0,0,0.85)',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>گزارش‌گیری</T>
        <T numberOfLines={2} style={{color:'#FFFFFF',fontSize:11,marginTop:3,textAlign:'right',writingDirection:'rtl',alignSelf:'stretch',textShadowColor:'rgba(0,0,0,0.9)',textShadowOffset:{width:1,height:1},textShadowRadius:4}}>{reportHeading}</T>
      </View>
      <View style={{alignItems:'flex-start',justifyContent:'center',gap:3,minWidth:132,paddingLeft:5}}>
        <TouchableOpacity onPress={exportPdf} disabled={busy||customErr} activeOpacity={0.75} style={{flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,minWidth:126,paddingVertical:7,paddingHorizontal:9,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)',opacity:busy||customErr?0.55:1}}>
          <Ionicons name="document-text-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/>
          <T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900',textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>{busy?'در حال آماده‌سازی...':'دریافت گزارش PDF'}</T>
        </TouchableOpacity>
        <TouchableOpacity onPress={reportOnly ? onBack : ()=>setMode('list')} activeOpacity={0.75} style={{flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:7,minWidth:126,paddingVertical:7,paddingHorizontal:9,borderRadius:10,backgroundColor:'rgba(255,255,255,0.13)'}}>
          <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/>
          <T style={{color:'#FFFFFF',fontSize:11.5,fontWeight:'900',textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>بازگشت</T>
        </TouchableOpacity>
      </View>
    </View>
  </View>;
  if (mode === 'report') return <View style={{flex:1}}>{reportHeader}<ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:120 + insets.bottom}} decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}><Card style={{padding:14}}><View style={{flexDirection:ROW,gap:6,marginBottom:10}}>{[{v:'all',l:'گزارش کامل'},{v:'given',l:'فقط طلب‌ها'},{v:'taken',l:'فقط بدهی‌ها'}].map(o=><TouchableOpacity key={o.v} onPress={()=>setReportScope(o.v)} style={{flex:1,paddingVertical:9,paddingHorizontal:3,borderRadius:9,alignItems:'center',backgroundColor:reportScope===o.v?C.primary:C.bg,borderWidth:1,borderColor:reportScope===o.v?C.primary:C.border}}><T numberOfLines={1} adjustsFontSizeToFit style={{fontSize:11,fontWeight:'900',color:reportScope===o.v?'#FFFFFF':C.text}}>{o.l}</T></TouchableOpacity>)}</View><Field label="نام شخص (اختیاری)"><View style={[S.searchBox,{marginBottom:12}]}><Ionicons name="search" size={18} color={C.muted}/><TextInput value={toFa(reportNameFilter)} onChangeText={(v)=>setReportNameFilter(toEn(v))} placeholder="نام شخص را وارد کنید" placeholderTextColor="#94A3B8" style={{flex:1,textAlign:'right',color:C.text,paddingVertical:8}}/><TouchableOpacity onPress={()=>setReportNameFilter('')}><Ionicons name="close-circle" size={18} color={C.muted}/></TouchableOpacity></View></Field><Field label="بازه زمانی"><Chips options={PERIODS} value={period} onChange={(v)=>{setPeriod(v);setRangePicking(v==='custom'?'from':null);}}/></Field>{period==='custom'?(()=>{const [jy,jm]=calendarMonth.split('/').map(Number);const [gy,gm,gd]=j2g(jy,jm,1);const offset=(new Date(gy,gm-1,gd).getDay()+1)%7;const monthStart=j2g(jy,jm,1);const nextMonth=j2g(jm===12?jy+1:jy,jm===12?1:jm+1,1);const daysInMonth=Math.round((Date.UTC(nextMonth[0],nextMonth[1]-1,nextMonth[2])-Date.UTC(monthStart[0],monthStart[1]-1,monthStart[2]))/86400000);const days=Array.from({length:daysInMonth},(_,i)=>i+1);const cells=[...Array(offset).fill(null),...days];const startDate=parseJ(cf);const endDate=parseJ(ct);const changeMonth=(delta)=>{let y=jy,m=jm+delta;if(m<1){m=12;y--;}else if(m>12){m=1;y++;}setCalendarMonth(y+'/'+String(m).padStart(2,'0'));};const chooseDay=(day)=>{const value=jy+'/'+String(jm).padStart(2,'0')+'/'+String(day).padStart(2,'0');if(rangePicking==='from'){setCf(displayJ(value));setRangePicking('to');return;}if(rangePicking==='to'){if(value<startDate){notify('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.','error');return;}setCt(displayJ(value));setRangePicking(null);}};return <View style={{marginTop:8}}><View style={{flexDirection:ROW,gap:8}}><TouchableOpacity onPress={()=>setRangePicking('from')} activeOpacity={0.75} style={{flex:1,backgroundColor:rangePicking==='from'?C.primary:C.bg,borderRadius:10,borderWidth:1,borderColor:rangePicking==='from'?C.primary:C.border,padding:10}}><T style={{fontSize:10,color:rangePicking==='from'?'#FFFFFF':C.muted,textAlign:'right'}}>تاریخ شروع</T><T style={{fontWeight:'900',fontSize:13,color:rangePicking==='from'?'#FFFFFF':C.text,textAlign:'right',marginTop:3}}>{cf}</T></TouchableOpacity><TouchableOpacity onPress={()=>setRangePicking('to')} activeOpacity={0.75} style={{flex:1,backgroundColor:rangePicking==='to'?C.primary:C.bg,borderRadius:10,borderWidth:1,borderColor:rangePicking==='to'?C.primary:C.border,padding:10}}><T style={{fontSize:10,color:rangePicking==='to'?'#FFFFFF':C.muted,textAlign:'right'}}>تاریخ پایان</T><T style={{fontWeight:'900',fontSize:13,color:rangePicking==='to'?'#FFFFFF':C.text,textAlign:'right',marginTop:3}}>{ct}</T></TouchableOpacity></View>{rangePicking?<View style={{marginTop:12}}><View style={{flexDirection:ROW,alignItems:'center',justifyContent:'space-between',marginBottom:9}}><TouchableOpacity onPress={()=>changeMonth(-1)} activeOpacity={0.7} style={{width:34,height:32,borderRadius:9,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}><Ionicons name="chevron-forward" size={20} color={C.primary}/></TouchableOpacity><T style={{fontWeight:'900',fontSize:14,textAlign:'center'}}>{MONTHS[jm-1]} {toFa(jy)}</T><TouchableOpacity onPress={()=>changeMonth(1)} activeOpacity={0.7} style={{width:34,height:32,borderRadius:9,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}><Ionicons name="chevron-back" size={20} color={C.primary}/></TouchableOpacity></View><View style={{flexDirection:ROW,justifyContent:'space-between',marginBottom:6}}>{['ش','ی','د','س','چ','پ','ج'].map((d,i)=><View key={i} style={{width:'13.5%',alignItems:'center'}}><T style={{fontSize:10,color:C.muted,fontWeight:'800'}}>{d}</T></View>)}</View><View style={{flexDirection:ROW,flexWrap:'wrap',justifyContent:'flex-start',gap:5}}>{cells.map((day,i)=>{if(!day)return <View key={'blank'+i} style={{width:'13%',height:38}}/>;const value=jy+'/'+String(jm).padStart(2,'0')+'/'+String(day).padStart(2,'0');const selected=startDate&&endDate&&value>=startDate&&value<=endDate;const edge=value===startDate||value===endDate;return <TouchableOpacity key={day} onPress={()=>chooseDay(day)} activeOpacity={0.75} style={{width:'13%',height:38,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:edge?C.primary:selected?'rgba(37,99,235,0.13)':C.bg,borderWidth:edge?1:0,borderColor:C.primary}}><T style={{fontSize:12,fontWeight:edge?'900':'700',color:edge?'#FFFFFF':C.text}}>{toFa(day)}</T></TouchableOpacity>;})}</View><T style={{fontSize:10,color:C.muted,marginTop:8,textAlign:'center'}}>{rangePicking==='from'?'روز شروع را انتخاب کنید.':'روز پایان را انتخاب کنید.'}</T></View>:null}</View>;})():null}{customErr?<T style={{color:C.red}}>بازه تاریخ درست نیست.</T>:null}</Card>
    {reportScope !== 'taken' ? <View style={{flexDirection:ROW,gap:9,marginTop:12}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>طلب ثبت‌شده در بازه</T><T style={{color:C.green,fontWeight:'900',fontSize:16}}>{fmt(reportStats.given)}</T><T style={{color:C.muted,fontSize:10}}>مانده: {fmt(selectedReportLoans.filter(x=>x.kind==='given' && (x.currency||'AFN')===currency).reduce((s,x)=>s+remaining(x),0))}</T></Card></View> : null}{reportScope !== 'given' ? <View style={{flexDirection:ROW,gap:9,marginTop:12}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>بدهی ثبت‌شده در بازه</T><T style={{color:C.red,fontWeight:'900',fontSize:16}}>{fmt(reportStats.taken)}</T><T style={{color:C.muted,fontSize:10}}>مانده فعلی: {fmt(selectedReportLoans.filter(x=>x.kind==='taken' && (x.currency||'AFN')===currency).reduce((s,x)=>s+remaining(x),0))}</T></Card></View> : null}
    <SectionTitle title="خلاصه بازپرداخت‌ها در بازه انتخاب‌شده"/><Card style={{padding:14}}>{reportScope !== 'taken' ? <T>بازپرداخت‌های دریافت‌شده: {fmt(reportStats.givenPaid)} {cn(currency)}</T> : null}{reportScope !== 'given' ? <T style={{marginTop:8}}>بازپرداخت‌های پرداخت‌شده: {fmt(reportStats.takenPaid)} {cn(currency)}</T> : null}</Card>
  </ScrollView><PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} /></View>;
  return <View style={{flex:1}}>{header(personal ? managerTitle : 'قرض و طلب',<TouchableOpacity onPress={()=>setMode('report')} activeOpacity={0.75} style={{width:126,height:34,backgroundColor:'rgba(255,255,255,0.13)',borderRadius:9,paddingHorizontal:5,flexDirection:ROW,alignItems:'center',justifyContent:'center',gap:5}}><Ionicons name="bar-chart-outline" color="#FFFFFF" size={18} style={{textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}/><T style={{color:'#FFFFFF',fontWeight:'900',fontSize:11.5,textShadowColor:'#000',textShadowOffset:{width:1,height:1},textShadowRadius:3}}>گزارش‌گیری</T></TouchableOpacity>)}
    <ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:120 + insets.bottom}} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}>
      <View style={{flexDirection:ROW,gap:10}}><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>طلب باقی‌مانده</T><T style={{color:C.green,fontWeight:'900',fontSize:17}}>{fmt(totals.givenLeft)}</T><T style={{color:C.muted,fontSize:10}}>{cn(currency)}</T><T style={{color:C.muted,fontSize:11,marginTop:5}}>تعداد قرض‌دارها: {toFa(new Set(loanData.filter(x=>x.kind==='given').map(x=>String(x.name||'').normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ').trim().toLocaleLowerCase())).size)} نفر</T></Card><Card style={{flex:1,padding:12}}><T style={{color:C.muted,fontSize:11}}>بدهی باقی‌مانده</T><T style={{color:C.red,fontWeight:'900',fontSize:17}}>{fmt(totals.takenLeft)}</T><T style={{color:C.muted,fontSize:10}}>{cn(currency)}</T><T style={{color:C.muted,fontSize:11,marginTop:5}}>تعداد طلبکارها: {toFa(new Set(loanData.filter(x=>x.kind==='taken').map(x=>String(x.name||'').normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ').trim().toLocaleLowerCase())).size)} نفر</T></Card></View>
      <View style={{flexDirection:ROW,gap:9,marginTop:12}}><Btn label="ثبت طلب جدید" color={C.green} onPress={()=>startAdd('given')} style={{flex:1}}/><Btn label="ثبت بدهی جدید" color={C.primary} onPress={()=>startAdd('taken')} style={{flex:1}}/></View>
      <View style={[S.searchBox,{marginTop:14}]}><Ionicons name="search" size={18} color={C.muted}/><TextInput value={toFa(query)} onChangeText={(v)=>setQuery(toEn(v))} placeholder="جستجو بر اساس نام شخص" placeholderTextColor="#94A3B8" style={{flex:1,textAlign:'right',color:C.text,paddingVertical:8}}/></View>
      <View style={{marginTop:12}}><Chips options={[{v:'all',l:'همه'},{v:'given',l:'قرض‌های داده‌شده'},{v:'taken',l:'قرض‌های گرفته‌شده'}]} value={kindFilter} onChange={setKindFilter}/></View>
      <SectionTitle title="فهرست قرض‌ها و طلب‌ها"/>
      {!groupedRecords.length?<Empty icon="hand-left-outline" text="هنوز قرض یا طلبی ثبت نشده است."/>:groupedRecords.map((group)=>{const personGiven=group.loans.filter(x=>x.kind==='given').reduce((s,x)=>s+remaining(x),0);const personTaken=group.loans.filter(x=>x.kind==='taken').reduce((s,x)=>s+remaining(x),0);return <Card key={group.name.toLocaleLowerCase()} style={{padding:13,marginBottom:10}}>
        <TouchableOpacity onPress={()=>{setSelectedCustomer(group.name);setMode('detail');}}><T style={{fontWeight:'900',fontSize:16,color:C.primary}}>{group.name}</T></TouchableOpacity>
        {group.loans.find(x=>x.phone)?.phone ? <T style={{color:C.muted,fontSize:12,marginTop:4}}>شماره تماس: {group.loans.find(x=>x.phone).phone}</T> : null}
        <View style={{flexDirection:ROW,justifyContent:'space-between',marginTop:8,flexWrap:'wrap',gap:8}}><T style={{color:C.green,fontWeight:'800',fontSize:12}}>طلب باقی‌مانده: {fmt(personGiven)}</T><T style={{color:C.red,fontWeight:'800',fontSize:12}}>بدهی باقی‌مانده: {fmt(personTaken)}</T></View>
        <View style={{borderTopWidth:1,borderColor:C.border,marginTop:10,paddingTop:7}}>{group.loans.map((loan)=>{const paid=loan.amount-remaining(loan);return <View key={loan.id} style={{paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border}}>
          <View style={{flexDirection:ROW,justifyContent:'space-between',alignItems:'center'}}><T style={{fontWeight:'800',fontSize:12,color:loan.kind==='given'?C.green:C.red}}>{loan.kind==='given'?'قرض داده‌شده':'قرض گرفته‌شده'} • {faDate(loan.date)}{!personal?' • '+accountLabel(loan.account):''}</T><T style={{fontWeight:'900',fontSize:13}}>{fmt(loan.amount)} {cn(loan.currency||currency)}</T></View>
          <View style={{flexDirection:ROW,justifyContent:'space-between',marginTop:6}}><T style={{color:C.muted,fontSize:11}}>بازپرداخت: {fmt(paid)}</T><T style={{fontWeight:'800',fontSize:12}}>مانده: {fmt(remaining(loan))}</T></View>
          {loan.note?<T style={{color:C.muted,fontSize:11,marginTop:4}}>{loan.note}</T>:null}
          {(loan.payments||[]).length?<View style={{marginTop:5}}>{loan.payments.map(p=><T key={p.id} style={{fontSize:10.5,color:C.muted,marginTop:2}}>بازپرداخت {faDate(p.date)} • {fmt(p.amount)} {cn(loan.currency||currency)}{!personal?' • '+accountLabel(p.account):''}{p.note?' • '+p.note:''}</T>)}</View>:null}
          <View style={{flexDirection:ROW,flexWrap:'wrap',gap:7,marginTop:7}}>{remaining(loan)>0?<Btn small label="بازپرداخت" icon="cash-outline" color={C.green} onPress={()=>startPayment(loan)}/>:<T style={{color:C.green,fontWeight:'800',fontSize:11}}>تسویه شده</T>}<Btn small label={loan.kind==='given'?'قرض جدید':'طلب جدید'} icon="add-circle-outline" color={C.green} outline onPress={()=>startAdd(loan.kind,group.name)}/><Btn small label="ویرایش" icon="create-outline" outline onPress={()=>startEdit(loan)}/><Btn small label="حذف" icon="trash-outline" color={C.red} onPress={()=>removeLoan(loan)}/></View>
        </View>;})}</View>
        <View style={{flexDirection:ROW,justifyContent:'space-between',alignItems:'center',marginTop:10,flexWrap:'wrap',gap:8}}><T style={{fontWeight:'900',fontSize:12}}>مجموع معاملات: {toFa(group.loans.length)}</T><Btn small label={`گزارش مفصل ${group.name}`} icon="document-text" outline onPress={()=>{setSelectedCustomer(group.name);setMode('detail');}}/></View>
      </Card>;})}
    </ScrollView>
    <PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={savePendingPdf} />
  </View>;
}
export { Loans };
