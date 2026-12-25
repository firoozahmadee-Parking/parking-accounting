import React, { useMemo, useState } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform, useWindowDimensions } from 'react-native';
import PdfDocumentPreview from '../components/PdfDocumentPreview';
import { View, TextInput, TouchableOpacity, ScrollView, FlatList, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, ACC_OPTS, toEn, toFa, txInfo, faDate, todayJ, longDate, fmt, esc, useCur, addDaysJ, MONTHS, parseJ, j2g } from '../constants';
import { S } from '../styles';
import { T, Empty, TxItem, BackButton, PdfNameDialog } from '../components';
import { useLanguage, translate } from '../i18n';

function Transactions({ showBismillah = true, companyName = 'پارکینگ', data, sorted, onEdit, onDelete, initialFilter = 'all', listType = null, onBack, notify, allTransactions = false, balances }) {
  const cn = useCur();
  const transferTitle = (tx) => { const from = tx.account || 'cash'; const to = tx.toAccount || (from === 'cash' ? 'exchange' : 'cash'); return ({ 'cash:exchange': 'پرداخت به صرافی', 'exchange:cash': 'دریافت از صرافی', 'cash:bank': 'واریز به بانک', 'bank:cash': 'برداشت از بانک' })[from + ':' + to] || 'انتقال مالی'; };
  const language = useLanguage();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [q, setQ] = useState('');
  const [typeF, setTypeF] = useState(initialFilter);
  const [accF, setAccF] = useState('all');
  const [page, setPage] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rangeMode, setRangeMode] = useState('all');
  const [showDateCalendar, setShowDateCalendar] = useState(false);
  const [calendarField, setCalendarField] = useState('start');
  const [calendarMonth, setCalendarMonth] = useState(() => todayJ().slice(0, 7));
  const [pendingPdf, setPendingPdf] = useState(null);
  const [pdfActionsVisible, setPdfActionsVisible] = useState(false);
  const [pdfPreviewVisible, setPdfPreviewVisible] = useState(false);
  const [pdfNameOpen, setPdfNameOpen] = useState(false);
  const [pdfName, setPdfName] = useState('');
  const [pdfNameBusy, setPdfNameBusy] = useState(false);
  const pageSize = 15;
  const openPrintableReport = (reportHtml, printWindow) => {
    if (Platform.OS !== 'web' || !printWindow) return false;
    try {
      printWindow.document.open();
      printWindow.document.write(reportHtml);
      printWindow.document.close();
      const installPrintControl = () => {
        if (!printWindow.document.body || printWindow.document.getElementById('pdf-save-toolbar')) return;
        const style = printWindow.document.createElement('style');
        style.textContent = `
          #pdf-save-toolbar {
            position: sticky; top: 0; z-index: 99; width: 100%;
            display: flex; flex-direction: column; align-items: center; gap: 6px;
            padding: 10px; margin: 0 0 8px; box-sizing: border-box;
            background: #102f55; font-family: Tahoma, Arial, sans-serif;
          }
          #pdf-save-toolbar button {
            border: 0; border-radius: 8px; padding: 11px 24px; color: #fff;
            background: #1769d2; font-size: 15px; font-weight: 700; cursor: pointer;
          }
          #pdf-save-toolbar span { color: #fff; font-size: 12px; text-align: center; }
          @media print { #pdf-save-toolbar { display: none !important; } }
        `;
        printWindow.document.head.appendChild(style);
        const toolbar = printWindow.document.createElement('div');
        toolbar.id = 'pdf-save-toolbar';
        const button = printWindow.document.createElement('button');
        button.type = 'button';
        button.textContent = 'چاپ / ذخیره PDF';
        button.addEventListener('click', () => {
          if (printWindow.document.getElementById('pdf-name-dialog')) return;
          const overlay = printWindow.document.createElement('div');
          overlay.id = 'pdf-name-dialog';
          overlay.style.cssText = 'position:fixed;inset:0;z-index:1000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Tahoma,Arial,sans-serif;direction:rtl';
          const panel = printWindow.document.createElement('div');
          panel.style.cssText = 'width:min(420px,100%);background:#fff;border-radius:12px;padding:18px;box-shadow:0 12px 36px rgba(0,0,0,.25);color:#172033';
          const label = printWindow.document.createElement('label');
          label.textContent = 'نام فایل PDF';
          label.style.cssText = 'display:block;font-size:15px;font-weight:700;margin-bottom:10px';
          const input = printWindow.document.createElement('input');
          input.type = 'text';
          input.value = printWindow.document.title || 'گزارش';
          input.dir = 'auto';
          input.style.cssText = 'width:100%;box-sizing:border-box;padding:11px;border:1px solid #aebdcd;border-radius:7px;font:14px Tahoma;margin-bottom:14px';
          const actions = printWindow.document.createElement('div');
          actions.style.cssText = 'display:flex;gap:8px;justify-content:flex-start';
          const save = printWindow.document.createElement('button');
          save.type = 'button';
          save.textContent = 'ادامه و ذخیره';
          save.style.cssText = 'background:#1769d2;color:#fff;border:0;border-radius:7px;padding:10px 16px;font-weight:700';
          const cancel = printWindow.document.createElement('button');
          cancel.type = 'button';
          cancel.textContent = 'انصراف';
          cancel.style.cssText = 'background:#e8edf3;color:#172033;border:0;border-radius:7px;padding:10px 16px';
          save.addEventListener('click', () => {
            const name = input.value.trim()
              .replaceAll('/', '-').split(String.fromCharCode(92)).join('-')
              .replaceAll(':', '-').replaceAll('*', '-').replaceAll('?', '-')
              .replaceAll('"', '-').replaceAll('<', '-').replaceAll('>', '-').replaceAll('|', '-');
            if (!name) { input.focus(); return; }
            printWindow.document.title = name.toLowerCase().endsWith('.pdf') ? name.slice(0, -4) : name;
            overlay.remove();
            printWindow.focus();
            printWindow.print();
          });
          cancel.addEventListener('click', () => overlay.remove());
          label.appendChild(input);
          actions.appendChild(save);
          actions.appendChild(cancel);
          panel.appendChild(label);
          panel.appendChild(actions);
          overlay.appendChild(panel);
          printWindow.document.body.appendChild(overlay);
          input.focus();
          input.select();
        });
        const note = printWindow.document.createElement('span');
        note.textContent = 'برای دریافت فایل، دکمه را بزنید و گزینه «ذخیره به‌صورت PDF» را انتخاب کنید.';
        toolbar.appendChild(button);
        toolbar.appendChild(note);
        printWindow.document.body.insertBefore(toolbar, printWindow.document.body.firstChild);
      };
      if (printWindow.document.readyState === 'complete') installPrintControl();
      else {
        printWindow.addEventListener('load', installPrintControl, { once: true });
        setTimeout(installPrintControl, 300);
      }
      return true;
    } catch (e) {
      if (notify) notify('بازکردن صفحه گزارش ناموفق بود: ' + (e.message || 'خطا'), 'error');
      return false;
    }
  };
  const exportPdf = async () => {
    // Dedicated four-column PDF for the three management lists.
    if (listType) {
      let printWindow = null;
      if (Platform.OS === 'web') {
        try {
          printWindow = window.open('', '_blank');
          if (!printWindow) { if (notify) notify('مرورگر بازشدن صفحه گزارش را مسدود کرد؛ اجازه بازشدن پنجره را بدهید و دوباره بزنید.', 'error'); return; }
        } catch (e) { if (notify) notify('بازکردن صفحه گزارش ممکن نشد: ' + (e.message || 'خطا'), 'error'); return; }
      }
      try {
        const exportRows = reportRowsFiltered;
        const organization = String(companyName || '').trim();
        const titleText = listType === 'income' ? ('لیست کامل درآمد' + (organization ? ' ' + organization : '')) : listType === 'expense' ? ('لیست کامل مصارف' + (organization ? ' ' + organization : '')) : ('لیست انتقالات مالی' + (organization ? ' ' + organization : ''));
        const rows = exportRows.map((tx, index) => {
          const amount = fmt(tx.amount) + ' ' + cn(tx.currency || 'AFN');
          const topic = listType === 'transfer' ? transferTitle(tx) : (tx.category || (listType === 'income' ? 'درآمد' : 'مصارف'));
          return '<tr><td>' + faDate(tx.date) + '</td><td>' + esc(amount) + '</td><td>' + esc(topic) + '</td><td class="details">' + esc(tx.note || '—') + '</td></tr>';
        }).join('');
        const cur = cn(data.mainCurrency);
        const totalLabel = listType === 'income' ? 'مجموع درآمد' : listType === 'expense' ? 'مجموع مصارف' : 'مجموع انتقالات';
        const totalValue = exportRows.reduce((sum, tx) => sum + (((tx.currency || 'AFN') === data.mainCurrency) ? (Number(tx.amount) || 0) : 0), 0);
        const groupedTotals = new Map();
        exportRows.forEach((tx) => {
          if ((tx.currency || 'AFN') !== data.mainCurrency) return;
          let label;
          if (listType === 'transfer') {
            if (tx.type !== 'transfer' && tx.type !== 'exchange') return;
            label = transferTitle(tx);
          } else {
            if (tx.type !== listType) return;
            label = String(tx.category || (listType === 'income' ? 'درآمد' : 'مصارف')).trim();
          }
          groupedTotals.set(label, (groupedTotals.get(label) || 0) + (Number(tx.amount) || 0));
        });
        const groupedSummaryHtml = Array.from(groupedTotals.entries()).sort((a,b) => a[0].localeCompare(b[0], 'fa')).map(([label,value]) => '<tr class="summary-category"><td>' + esc(label) + '</td><td>' + fmt(value) + ' ' + cur + '</td></tr>').join('');
        const title = reportPeriodTitle;
        const reportTheme = { accent: '#244b78', pale: '#ffffff', stripe: '#ffffff', border: '#aebdcd' };
        const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title><style>@page{size:A4 portrait;margin:10mm 10mm 14mm;@bottom-center{content:"صفحه " counter(page) " از " counter(pages);font-family:"B Nazanin","BNazanin",Tahoma,serif;font-size:9pt;color:#334155;direction:rtl}}*{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;max-width:none;font-family:"B Nazanin","BNazanin",Tahoma,serif;color:#172033;direction:rtl;font-size:14px}body{padding:0}header{background:linear-gradient(135deg,#123b68,#245b9b);color:#fff;text-align:center;padding:10px 9px 11px;margin-bottom:8px;border-radius:8px;border-bottom:3px solid #e0ad45;direction:rtl;unicode-bidi:plaintext}header>div{color:#e8f1ff;font-size:12px}h2{margin:0 0 3px;font-size:20px;line-height:1.4;color:#fff;font-weight:900;text-align:center}table{width:100%;border-collapse:collapse;margin-top:7px;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.page-break-after{break-after:page;page-break-after:always}th,td{border:1px solid #aebdcd;padding:2px 3px;text-align:right;vertical-align:middle;line-height:1.4;font-size:12px;direction:rtl;unicode-bidi:plaintext;white-space:normal;overflow-wrap:normal;word-break:normal}table.report-table{table-layout:fixed}table.report-table th:nth-child(1),table.report-table td:nth-child(1){width:16%;white-space:nowrap}table.report-table th:nth-child(2),table.report-table td:nth-child(2){width:18%;white-space:nowrap}table.report-table th:nth-child(3),table.report-table td:nth-child(3){width:23%;white-space:normal;overflow-wrap:anywhere}table.report-table th:nth-child(4),table.report-table td:nth-child(4){width:43%;white-space:normal;overflow-wrap:anywhere;word-break:normal}th{background:#1d4ed8;color:#fff;font-weight:900;white-space:normal}td:nth-child(2){text-align:center;direction:rtl}tbody tr{background:#fff!important}.summary{margin-top:12px;width:auto;max-width:100%;margin-left:auto;margin-right:0;table-layout:auto;border-collapse:collapse}.summary td{font-weight:700;text-align:right;background:#fff;border:1px solid #aebdcd;padding:3px 7px;white-space:nowrap;font-size:12px}.summary td:first-child{min-width:145px}.summary tr.summary-section td{background:#174b86!important;font-weight:900!important;color:#fff!important;border-color:#174b86!important}.summary tr.summary-category td{background:#fff!important;color:#475569;font-weight:600}.summary tr.summary-category td:first-child{padding-right:20px}.footer{margin-top:8px;text-align:right;color:#475569;font-size:10px}@media print{#pdf-save-toolbar{display:none!important}.page-break-after{break-after:page}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><header>'+(showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '')+'<h2>' + titleText + '</h2><div>بازه گزارش: ' + rangeLabel + ' | تعداد: ' + toFa(exportRows.length) + ' | تاریخ گزارش: ' + longDate(todayJ()) + '</div></header><table class="report-table"><thead><tr><th>تاریخ</th><th>مقدار پول</th><th>' + (listType === 'transfer' ? 'نوع انتقال' : listType === 'income' ? 'نوع درآمد' : 'نوع مصرف') + '</th><th>توضیحات</th></tr></thead><tbody>' + rows + '</tbody></table><table class="summary"><tbody><tr class="summary-section"><td>' + totalLabel + '</td><td>' + fmt(totalValue) + ' ' + cur + '</td></tr>' + groupedSummaryHtml + (listType === 'transfer' ? '<tr><td>موجودی صرافی</td><td>' + fmt(reportTotals.exchangeBalance) + ' ' + cur + '</td></tr><tr><td>موجودی بانک</td><td>' + fmt(reportTotals.bankBalance) + ' ' + cur + '</td></tr>' : '') + '</tbody></table><div class="footer">تاریخ گزارش‌گیری: ' + longDate(todayJ()) + '</div></body></html>';
        if (Platform.OS === 'web') {
          if (!openPrintableReport(html, printWindow)) { try { printWindow.close(); } catch (_) {} return; }
        } else {
          setPendingPdf({ html, title: titleText, fileName: titleText });
          setPdfName(titleText);
          setPdfNameOpen(true);
          return;
        }
      } catch (e) {
        if (printWindow && !printWindow.closed) { try { printWindow.close(); } catch (_) {} }
        if (notify) notify('ساخت گزارش PDF ناموفق بود: ' + (e.message || 'خطا'), 'error');
      }
      return;
    }
    // Open the tab immediately inside the user's tap so mobile browsers do not block it.
    let printWindow = null;
    if (Platform.OS === 'web') {
      try {
        printWindow = window.open('', '_blank');
        if (!printWindow) {
          if (notify) notify('مرورگر بازشدن صفحه گزارش را مسدود کرد؛ اجازه بازشدن پنجره را بدهید و دوباره بزنید.', 'error');
          return;
        }
      } catch (e) {
        if (notify) notify('بازکردن صفحه گزارش ممکن نشد: ' + (e.message || 'خطا'), 'error');
        return;
      }
    }
    try {
      const exportRows = reportRowsFiltered;
      const rows = exportRows.map((tx, index) => {
        const type = tx.type === 'transfer' || tx.type === 'exchange' ? 'انتقالات مالی' : tx.type === 'income' ? 'درآمد' : 'مصارف';
        const topic = tx.type === 'transfer' || tx.type === 'exchange' ? transferTitle(tx) : (tx.category || (tx.type === 'income' ? 'درآمد' : 'مصرف'));
        return '<tr' + (((index + 1) % 30 === 0 && index < exportRows.length - 1) ? ' class="page-break-after"' : '') + '><td>' + faDate(tx.date) + '</td><td>' + esc(fmt(tx.amount) + ' ' + cn(tx.currency || 'AFN')) + '</td><td>' + esc(type) + '</td><td>' + esc(topic) + '</td><td class="details">' + esc(tx.note || '—') + '</td></tr>';
      }).join('');
      const title = reportPeriodTitle;
      const fileName = reportFileName;
      const cur = cn(data.mainCurrency);
      const summaryItems = [
        ['مجموع درآمد', reportTotals.income, '#eaf7ef'],
        ['مجموع مصارف', reportTotals.expense, '#fff0ef'],
        ['دریافت از صرافی', reportTotals.received, '#f1edff'],
        ['پرداخت به صرافی', reportTotals.paid, '#fff6e8'],
        ['موجودی صرافی', reportTotals.exchangeBalance, '#eaf3ff'],
      ];
      const totals = '';
      const incomeGroups = new Map(), expenseGroups = new Map();
      let exchangeReceived = 0, exchangePaid = 0, bankDeposits = 0, bankWithdrawals = 0;
      exportRows.forEach((tx) => {
        if ((tx.currency || 'AFN') !== data.mainCurrency) return;
        const amount = Number(tx.amount) || 0;
        if (tx.type === 'income') { const key = String(tx.category || 'سایر درآمدها').trim(); incomeGroups.set(key, (incomeGroups.get(key) || 0) + amount); }
        else if (tx.type === 'expense') { const key = String(tx.category || 'سایر مصارف').trim(); expenseGroups.set(key, (expenseGroups.get(key) || 0) + amount); }
        else if (tx.type === 'transfer') { const from = tx.account || 'cash'; const to = tx.toAccount || (from === 'cash' ? 'exchange' : 'cash'); if (from === 'cash' && to === 'exchange') exchangePaid += amount; else if (from === 'exchange' && to === 'cash') exchangeReceived += amount; else if (from === 'cash' && to === 'bank') bankDeposits += amount; else if (from === 'bank' && to === 'cash') bankWithdrawals += amount; }
      });
      const groupRows = (heading, total, map, prefix) => '<tr class="summary-section"><td>' + heading + '</td><td>' + fmt(total) + ' ' + cur + '</td></tr>' + Array.from(map.entries()).sort((a,b)=>a[0].localeCompare(b[0],'fa')).map(([name,value]) => '<tr class="summary-category"><td>' + prefix + esc(name) + '</td><td>' + fmt(value) + ' ' + cur + '</td></tr>').join('');
      const detailedTotals = groupRows('مجموع درآمد', reportTotals.income, incomeGroups, '      ') + groupRows('مجموع مصارف', reportTotals.expense, expenseGroups, '      ') + '<tr class="summary-section"><td>مجموع انتقالات مالی</td><td>' + fmt(exchangeReceived + exchangePaid + bankDeposits + bankWithdrawals) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      پرداخت به صرافی</td><td>' + fmt(exchangePaid) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      دریافت از صرافی</td><td>' + fmt(exchangeReceived) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      واریز به بانک</td><td>' + fmt(bankDeposits) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      برداشت از بانک</td><td>' + fmt(bankWithdrawals) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      موجودی صرافی</td><td>' + fmt(reportTotals.exchangeBalance) + ' ' + cur + '</td></tr><tr class="summary-category"><td>      موجودی بانک</td><td>' + fmt(reportTotals.bankBalance) + ' ' + cur + '</td></tr>';
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>' + title + '</title><style>@page{size:A4 portrait;margin:10mm 10mm 14mm}*{box-sizing:border-box}body{font-family:"B Nazanin","Nazanin",Tahoma,Arial,sans-serif;color:#172033;font-size:14px}header{background:linear-gradient(135deg,#123b68,#245b9b);color:#fff;text-align:center;padding:10px 9px 11px;border-radius:8px;border-bottom:3px solid #e0ad45;direction:rtl;unicode-bidi:plaintext}header h2{margin:5px 0;font-size:20px;line-height:1.4;color:#fff;font-weight:900;direction:rtl;unicode-bidi:plaintext;text-align:center}table{width:100%;border-collapse:collapse;margin-top:6px;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.page-break-after{break-after:page;page-break-after:always}th{background:#1d4ed8;color:white;font-size:12px;padding:4px 4px;line-height:1.4}td,th{border:1px solid #ccd5e1;padding:2px 4px;text-align:right;vertical-align:middle;line-height:1.4;font-size:12px;direction:rtl;unicode-bidi:plaintext;overflow:hidden}.transactions-table th:nth-child(1),.transactions-table td:nth-child(1){white-space:nowrap}.transactions-table th:nth-child(2),.transactions-table td:nth-child(2){white-space:normal;direction:ltr;text-align:center;overflow-wrap:normal;word-break:keep-all}.transactions-table th:nth-child(3),.transactions-table td:nth-child(3),.transactions-table th:nth-child(4),.transactions-table td:nth-child(4){white-space:normal;word-break:normal;overflow-wrap:normal}.transactions-table td.details{white-space:normal;overflow-wrap:anywhere;word-break:normal}.transactions-table td:not(.details){overflow-wrap:normal;word-break:keep-all}tr:nth-child(even){background:#f1f6fc}.summary{margin-top:14px;margin-left:auto;margin-right:0;width:50%;max-width:50%;table-layout:auto;border-collapse:collapse;border-spacing:0}.summary td{padding:4px 12px;text-align:right;vertical-align:middle;border:1px solid #dce4ef;font-size:12px;line-height:1.4;white-space:nowrap}.summary td:first-child{min-width:160px}.summary tr.summary-section td{background:#174b86!important;color:#fff!important;border-color:#174b86!important;font-weight:900!important}.summary tr.summary-category td{background:#fff!important;color:#475569;font-weight:600}.summary tr.summary-category td:first-child{padding-right:28px}.summary tr.summary-category td:last-child{font-weight:700}.report-date{text-align:right;margin-top:16px;color:#526078;font-size:12px}.page-footer{position:fixed;bottom:-12mm;left:0;right:0;text-align:center;color:#526078;font-size:14px}.page-footer:after{content:"صفحه " counter(page) " از " counter(pages)}</style></head><body><header>'+(showBismillah ? '<div>بسم الله الرحمن الرحیم</div>' : '')+'<h2>' + title + '</h2></header><table class="transactions-table"><colgroup><col style="width:12%"><col style="width:14%"><col style="width:14%"><col style="width:13%"><col style="width:47%"></colgroup><thead><tr><th colspan="5" style="background:#eef3fa;color:#24344d;text-align:right;font-size:14px;line-height:1.2;padding:3px 5px">بازه گزارش: ' + title + ' | تعداد معاملات: ' + toFa(exportRows.length) + ' | تاریخ گزارش‌گیری: ' + longDate(todayJ()) + '</th></tr><tr><th>تاریخ</th><th>مقدار پول</th><th>نوع انتقال</th><th>موضوع انتقال</th><th>توضیحات</th></tr></thead><tbody>' + rows + '</tbody></table><table class="summary"><tbody>' + detailedTotals + '</tbody></table><div class="report-date">تاریخ گزارش‌گیری: ' + longDate(todayJ()) + '</div><div class="page-footer"></div></body></html>';
      if (Platform.OS === 'web') {
        const opened = openPrintableReport(html, printWindow);
        if (!opened) { try { printWindow.close(); } catch (_) {} return; }
      } else {
        setPendingPdf({ html, title, fileName });
        setPdfName(fileName || title || 'گزارش تمام معاملات');
        setPdfNameOpen(true);
        return;
      }
    } catch (e) {
      if (printWindow && !printWindow.closed) { try { printWindow.close(); } catch (_) {} }
      if (notify) notify('ساخت گزارش PDF ناموفق بود: ' + (e.message || 'خطا'), 'error');
    }
  };


  // Dedicated save flow for income, expense and transaction-list PDFs.
  const saveListPdf = async () => {
    const cleanName = String(pdfName || '').trim().replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '-');
    if (!cleanName || !pendingPdf?.html) { if (notify) notify('نام فایل را وارد کنید.', 'error'); return; }
    setPdfNameOpen(false);
    setPdfNameBusy(true);
    try {
      const namedHtml = pendingPdf.html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + esc(cleanName) + '</title>');
      if (Platform.OS === 'android') {
        const file = await Print.printToFileAsync({ html: namedHtml });
        const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
        const fileName = cleanName + '.pdf';
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) return;
        const targetUri = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, fileName, 'application/pdf');
        await FileSystem.writeAsStringAsync(targetUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        if (notify) notify('گزارش با نام «' + fileName + '» ذخیره شد.', 'success');
      } else {
        await Print.printAsync({ html: namedHtml });
      }
      setPendingPdf(null);
    } catch (e) {
      if (notify) notify('ذخیره PDF ناموفق بود: ' + (e.message || 'خطا'), 'error');
    } finally {
      setPdfNameBusy(false);
    }
  };

  // Actions available directly from the report preview.
  const savePreviewPdf = async () => {
    if (!pendingPdf) return;
    try {
      if (Platform.OS === 'web' && pendingPdf.blob) {
        const pdfBlob = pendingPdf.blob;
        if (!(pdfBlob instanceof Blob) || pdfBlob.size < 1000) {
          throw new Error('فایل PDF معتبر یا کامل نیست؛ گزارش را دوباره بسازید.');
        }
        const fileName = (pendingPdf.fileName || 'parking-report').replace(/\.pdf$/i, '') + '.pdf';
        const url = URL.createObjectURL(pdfBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.type = 'application/pdf';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
        if (notify) notify('دانلود فایل PDF آغاز شد؛ پوشه دانلودها را بررسی کن.', 'success');
      } else if (pendingPdf.uri && Platform.OS === 'android') {
        const baseName = String(pendingPdf.fileName || pendingPdf.title || 'گزارش').trim().replace(/\.pdf$/i, '').replace(/[\\\\/:*?\"<>|]/g, '-');
        const fileName = (baseName || 'گزارش') + '.pdf';
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) return;
        const base64 = await FileSystem.readAsStringAsync(pendingPdf.uri, { encoding: FileSystem.EncodingType.Base64 });
        const targetUri = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, fileName, 'application/pdf');
        await FileSystem.writeAsStringAsync(targetUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        if (notify) notify('فایل PDF با نام «' + fileName + '» ذخیره شد.', 'success');
      } else if (pendingPdf.uri) {
        await Sharing.shareAsync(pendingPdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'ذخیره گزارش PDF' });
      } else if (notify) {
        notify('فایل PDF برای ذخیره آماده نیست.', 'error');
      }
    } catch (e) {
      if (notify) notify('ذخیره گزارش ناموفق بود: ' + (e.message || 'خطا'), 'error');
    }
  };

  const sharePreviewPdf = async () => {
    if (!pendingPdf) return;
    try {
      if (Platform.OS === 'web' && pendingPdf.blob) {
        const fileName = (pendingPdf.fileName || 'parking-report') + '.pdf';
        const canShareFile = typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          typeof File !== 'undefined';
        const file = new File([pendingPdf.blob], fileName, { type: 'application/pdf' });
        if (canShareFile && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: pendingPdf.title || fileName });
        } else {
          const url = URL.createObjectURL(pendingPdf.blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          if (notify) notify('ارسال مستقیم فایل پشتیبانی نمی‌شود؛ PDF دانلود شد. آن را از پوشه دانلودها در واتساپ پیوست کن.', 'info');
        }
      } else if (pendingPdf.uri && await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pendingPdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'اشتراک‌گذاری گزارش PDF' });
      } else if (notify) {
        notify('فایل PDF برای اشتراک‌گذاری آماده نیست.', 'error');
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      if (notify) notify('اشتراک‌گذاری انجام نشد: ' + (e.message || 'خطا'), 'error');
    }
  };


  const filtered = useMemo(() => {
    const s = toEn(q).trim().toLowerCase();
    return sorted.filter((t) => {
      if (typeF !== 'all' && t.type !== typeF && !(typeF === 'transfer' && t.type === 'exchange')) return false;
      if (accF !== 'all' && t.account !== accF && t.toAccount !== accF) return false;
      if (!s) return true;
      const info = txInfo(t, cn);
      const amounts = [t.amount, t.giveAmount, t.getAmount].filter((x) => x != null).map(String);
      const hay = [t.note, t.category, t.date, faDate(t.date), info.title, info.acc, (TYPE_META[t.type] ? TYPE_META[t.type].label : 'معامله'), ...amounts, t.currency, t.giveCurrency, t.getCurrency]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return toEn(hay).includes(s);
    });
  }, [sorted, q, typeF, accF, cn]);
  const reportRows = useMemo(() => sorted.filter((tx) => {
    if (!['income', 'expense', 'transfer', 'exchange'].includes(tx.type)) return false;
    if (listType === 'income' && tx.type !== 'income') return false;
    if (listType === 'expense' && tx.type !== 'expense') return false;
    if (listType === 'transfer' && tx.type !== 'transfer' && tx.type !== 'exchange') return false;
    if (!listType && typeF !== 'all' && tx.type !== typeF && !(typeF === 'transfer' && tx.type === 'exchange')) return false;
    return (!fromDate || tx.date >= toEn(fromDate).replace(/-/g,'/')) && (!toDate || tx.date <= toEn(toDate).replace(/-/g,'/'));
  }), [sorted, fromDate, toDate, typeF, listType]);
  const reportRowsFiltered = useMemo(() => reportRows.filter((tx) => { if (!q.trim()) return true; const info=txInfo(tx,cn); return toEn([tx.note,tx.category,tx.date,faDate(tx.date),tx.amount,tx.currency,info.title].join(' ')).toLowerCase().includes(toEn(q).trim().toLowerCase()); }), [reportRows,q,cn]);
  const pageCount = Math.max(1, Math.ceil(reportRowsFiltered.length / pageSize));
  const pageRows = reportRowsFiltered.slice(page * pageSize, (page + 1) * pageSize);
  const visiblePageRows = pageRows;
  const reportDateBounds = reportRows.map((tx) => toEn(tx.date).replace(/-/g, '/')).filter(Boolean).sort();
  const periodFrom = fromDate || reportDateBounds[0] || todayJ();
  const periodTo = toDate || reportDateBounds[reportDateBounds.length - 1] || todayJ();
  const rangeLabel = rangeMode === 'today' ? ('امروز ' + faDate(todayJ())) : rangeMode === 'week' ? ('هفتگی ماه ' + MONTHS[Number(periodTo.split('/')[1]) - 1]) : rangeMode === 'month' ? ('ماه ' + MONTHS[Number(todayJ().split('/')[1]) - 1] + ' ' + toFa(todayJ().split('/')[0])) : rangeMode === 'custom' ? ('از تاریخ ' + faDate(periodFrom) + ' تا تاریخ ' + faDate(periodTo)) : 'تمام دوره';
  const reportTypeLabel = typeF === 'income' ? 'درآمد' : typeF === 'expense' ? 'مصارف' : typeF === 'transfer' ? 'انتقالات مالی' : 'تمام معاملات';
  const reportPeriodTitle = 'گزارش ' + reportTypeLabel + (String(companyName || '').trim() ? ' ' + String(companyName).trim() : '') + ' - ' + rangeLabel;
  const reportFileName = reportPeriodTitle.replace(/[\\/:*?\"<>|]/g, '-');
  const reportTotals = useMemo(() => { const cur=data.mainCurrency; let income=0,expense=0,paid=0,received=0,bankDeposits=0,bankWithdrawals=0; reportRows.forEach((tx)=>{ if((tx.currency||'AFN')!==cur)return; const amount=Number(tx.amount)||0; if(tx.type==='income')income+=amount; if(tx.type==='expense')expense+=amount; if(tx.type==='transfer'){ const from=tx.account||'cash'; const to=tx.toAccount||(from==='cash'?'exchange':'cash'); if(from==='cash'&&to==='exchange')paid+=amount; else if(from==='exchange'&&to==='cash')received+=amount; else if(from==='cash'&&to==='bank')bankDeposits+=amount; else if(from==='bank'&&to==='cash')bankWithdrawals+=amount; } }); return {income,expense,paid,received,bankDeposits,bankWithdrawals,exchangeBalance:balances?.exchange?.[cur]||0,bankBalance:balances?.bank?.[cur]||0,currency:cn(cur)}; },[reportRows,data.mainCurrency,balances,cn]);
  const reportCategoryTotals = useMemo(() => {
    if (!listType) return [];
    const grouped = new Map();
    reportRowsFiltered.forEach((tx) => {
      if ((tx.currency || 'AFN') !== data.mainCurrency) return;
      let label;
      if (listType === 'transfer') {
        if (tx.type !== 'transfer' && tx.type !== 'exchange') return;
        label = transferTitle(tx);
      } else {
        if (tx.type !== listType) return;
        label = String(tx.category || (listType === 'income' ? 'درآمد' : 'مصارف')).trim();
      }
      grouped.set(label, (grouped.get(label) || 0) + (Number(tx.amount) || 0));
    });
    return Array.from(grouped.entries()).sort((a,b) => a[0].localeCompare(b[0], 'fa'));
  }, [listType, reportRowsFiltered, data.mainCurrency]);
  const fullReportBreakdown = useMemo(() => {
    const income = new Map(), expense = new Map();
    let received = 0, paid = 0, bankDeposits = 0, bankWithdrawals = 0;
    reportRowsFiltered.forEach((tx) => {
      if ((tx.currency || 'AFN') !== data.mainCurrency) return;
      const amount = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        const name = String(tx.category || 'سایر درآمدها').trim();
        income.set(name, (income.get(name) || 0) + amount);
      } else if (tx.type === 'expense') {
        const name = String(tx.category || 'سایر مصارف').trim();
        expense.set(name, (expense.get(name) || 0) + amount);
      } else if (tx.type === 'transfer' || tx.type === 'exchange') {
        const from = tx.account || 'cash'; const to = tx.toAccount || (from === 'cash' ? 'exchange' : 'cash');
        if (from === 'cash' && to === 'exchange') paid += amount;
        else if (from === 'exchange' && to === 'cash') received += amount;
        else if (from === 'cash' && to === 'bank') bankDeposits += amount;
        else if (from === 'bank' && to === 'cash') bankWithdrawals += amount;
      }
    });
    const sort = (map) => Array.from(map.entries()).sort((a,b) => a[0].localeCompare(b[0], 'fa'));
    return { income: sort(income), expense: sort(expense), received, paid, bankDeposits, bankWithdrawals };
  }, [reportRowsFiltered, data.mainCurrency]);


  const setQuickRange = (mode) => { setRangeMode(mode); setShowDateCalendar(mode === 'custom'); setPage(0); if (mode === 'all') { setFromDate(''); setToDate(''); } if (mode === 'today') { setFromDate(todayJ()); setToDate(todayJ()); } if (mode === 'week') { setFromDate(addDaysJ(todayJ(), -6)); setToDate(todayJ()); } if (mode === 'month') { const p=todayJ().split('/'); setFromDate(p[0]+'/'+p[1]+'/01'); setToDate(todayJ()); } if (mode === 'custom') { setFromDate(''); setToDate(''); } };
  const monthParts = calendarMonth.split('/').map(Number);
  const calendarYear = monthParts[0], calendarMonthNumber = monthParts[1];
  const calendarMonthTitle = MONTHS[calendarMonthNumber - 1] + ' ' + toFa(calendarYear);
  const shiftCalendarMonth = (delta) => {
    let y = calendarYear, m = calendarMonthNumber + delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setCalendarMonth(y + '/' + String(m).padStart(2, '0'));
  };
  const calendarDays = Array.from({ length: 31 }, (_, i) => i + 1).filter((day) => !!parseJ(calendarYear + '/' + String(calendarMonthNumber).padStart(2, '0') + '/' + String(day).padStart(2, '0')));
  const firstGregorian = j2g(calendarYear, calendarMonthNumber, 1);
  const firstWeekday = firstGregorian ? (new Date(firstGregorian[0], firstGregorian[1] - 1, firstGregorian[2]).getDay() + 1) % 7 : 0;
  const weekDays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  const openRangeCalendar = (field) => {
    setCalendarField(field);
    const current = field === 'start' ? fromDate : toDate;
    setCalendarMonth((current || todayJ()).slice(0, 7));
    setShowDateCalendar(true);
  };
  const chooseCalendarDay = (day) => {
    const selected = calendarYear + '/' + String(calendarMonthNumber).padStart(2, '0') + '/' + String(day).padStart(2, '0');
    if (calendarField === 'start') {
      setFromDate(selected);
      if (toDate && toDate < selected) setToDate('');
      setShowDateCalendar(false);
      setCalendarField('end');
      setTimeout(() => {
        setCalendarMonth(selected.slice(0, 7));
        setShowDateCalendar(true);
      }, 220);
    } else {
      if (fromDate && selected < fromDate) {
        if (notify) notify('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', 'error');
        return;
      }
      setToDate(selected);
      setShowDateCalendar(false);
    }
    setPage(0);
  };

  const typeLabel = (tx) => tx.type === 'transfer' || tx.type === 'exchange' ? 'انتقالات مالی' : tx.type === 'income' ? 'درآمد' : 'مصارف';
  const topicLabel = (tx) => tx.type === 'transfer' || tx.type === 'exchange' ? transferTitle(tx) : (tx.category || (tx.type === 'income' ? 'درآمد' : 'مصرف'));

  if (allTransactions || listType) {
    const listTableWidth = Math.max(280, screenWidth - 20);
    const widths = listType ? (() => {
      const rows = reportRowsFiltered;
      const dateNeed = Math.max(8, ...rows.map(tx => String(faDate(tx.date)).length), 'تاریخ'.length) * 7 + 12;
      const amountNeed = Math.max(11, ...rows.map(tx => String(fmt(tx.amount) + ' ' + cn(tx.currency || 'AFN')).length), 'مقدار پول'.length) * 6.5 + 12;
      const categoryNeed = Math.max(10, ...rows.map(tx => String(listType === 'transfer' ? transferTitle(tx) : (tx.category || (listType === 'income' ? 'درآمد' : 'مصارف'))).length), 10) * 6.5 + 12;
      const requested = [dateNeed, amountNeed, categoryNeed];
      const maxFirstThree = listTableWidth * 0.76;
      const factor = requested.reduce((a,b)=>a+b,0) > maxFirstThree ? maxFirstThree / requested.reduce((a,b)=>a+b,0) : 1;
      const first = requested.map(v=>Math.max(48,Math.floor(v*factor)));
      first[2] += Math.round(maxFirstThree - first.reduce((a,b)=>a+b,0));
      return [...first, listTableWidth - first.reduce((a,b)=>a+b,0)];
    })() : (() => {
      const rows = reportRowsFiltered;
      const dateNeed = Math.max(8, ...rows.map(tx => String(faDate(tx.date)).length), 'تاریخ'.length) * 6.2 + 10;
      const amountNeed = Math.max(10, ...rows.map(tx => String(fmt(tx.amount) + ' ' + cn(tx.currency || 'AFN')).length), 'مقدار پول'.length) * 5.7 + 10;
      const typeNeed = Math.max(7, ...rows.map(tx => String(typeLabel(tx)).length), 'نوع انتقال'.length) * 5.8 + 10;
      const topicNeed = Math.max(9, ...rows.map(tx => String(topicLabel(tx)).length), 'موضوع انتقال'.length) * 5.5 + 10;
      const available = listTableWidth * 0.78;
      const requested = [dateNeed, amountNeed, typeNeed];
      const sum = requested.reduce((a,b)=>a+b,0);
      const scale = sum > available * 0.72 ? (available * 0.72) / sum : 1;
      const first = requested.map(v=>Math.max(42,Math.floor(v*scale)));
      const topicWidth = Math.min(Math.max(52,topicNeed), available - first.reduce((a,b)=>a+b,0) - 45);
      const notesWidth = listTableWidth - first.reduce((a,b)=>a+b,0) - topicWidth;
      return [...first, topicWidth, notesWidth];
    })();
    const cell = (value, width, extra = {}) => <View style={{ width, minHeight: 48, paddingHorizontal: listType ? 3 : 2, paddingVertical: 6, justifyContent: 'center', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: C.border }}><T style={{ color: extra.color || C.text, fontSize: listType ? 9.5 : 8.5, lineHeight: listType ? 15 : 13, fontWeight: extra.fontWeight || '500', textAlign: 'center' }}>{value || '—'}</T></View>;
    const headerCell = (label, width) => <View style={{ width, minHeight: 43, paddingHorizontal: listType ? 2 : 2, justifyContent: 'center', backgroundColor: C.primary, borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}><T style={{ color: '#fff', fontSize: listType ? 9.5 : 8.5, fontWeight: '900', textAlign: 'center' }}>{label}</T></View>;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={saveListPdf} />
        <View style={[S.pageHead, { paddingTop: insets.top + 7, paddingBottom: 13, gap: 0 }]}>
          {showBismillah ? <T style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900', textAlign: 'center', alignSelf: 'center', marginBottom: 9, textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>بسم الله الرحمن الرحیم</T> : null}
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', minHeight: 76 }}>
            <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 8 }}>
              <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 22, fontWeight: '900', textAlign: 'right', includeFontPadding: false, textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>{listType === 'income' ? 'لیست کامل درآمد' : listType === 'expense' ? 'لیست کامل مصارف' : listType === 'transfer' ? 'لیست انتقالات مالی' : 'لیست کامل معاملات'}</T>
              <T style={{ color: '#FFFFFF', fontSize: 10.5, marginTop: 2, textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>{listType ? 'فهرست تفکیکی با جزئیات کامل' : 'درآمد، مصارف و انتقالات مالی'}</T>
            </View>
            <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6 }}>
              <TouchableOpacity onPress={exportPdf} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 94, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.13)' }}>
                <Ionicons name="document-text-outline" size={18} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
                <T style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>گزارش PDF</T>
              </TouchableOpacity>
              <TouchableOpacity onPress={onBack} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 88, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.13)' }}>
                <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" style={{ textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }} />
                <T style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>بازگشت</T>
              </TouchableOpacity>
            </View>
          </View>
          <View style={{ flexDirection: ROW, gap: 10, marginTop: 9, flexWrap: 'wrap', alignItems: 'center' }}>{[['all','تمام دوره'],['today','امروز'],['week','هفتگی'],['month','ماه جاری'],['custom','بازه دلخواه']].map(([v,label]) => { const selected = rangeMode === v; return <TouchableOpacity key={v} onPress={() => setQuickRange(v)} activeOpacity={0.75} style={{ paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, backgroundColor: selected ? C.primary : 'transparent', borderWidth: selected ? 1 : 0, borderColor: selected ? '#FFFFFF' : 'transparent' }}><T style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: selected ? '900' : '600' }}>{label}</T></TouchableOpacity>; })}</View>
          {rangeMode === 'custom' ? <View style={{ marginTop: 10, gap: 8 }}><TouchableOpacity onPress={() => openRangeCalendar('start')} style={{ minHeight: 52, paddingHorizontal: 12, borderRadius: 11, borderWidth: 1, borderColor: calendarField === 'start' && showDateCalendar ? C.primary : C.border, backgroundColor: C.card, flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}><View><T style={{ color: C.primary, fontSize: 11, fontWeight: '900' }}>از تاریخ</T><T style={{ color: C.text, fontSize: 13, fontWeight: '800', marginTop: 3 }}>{fromDate ? faDate(fromDate) : 'برای انتخاب تاریخ شروع کلیک کنید'}</T></View><Ionicons name="calendar-outline" size={21} color={C.primary}/></TouchableOpacity><TouchableOpacity onPress={() => { if (!fromDate) { if (notify) notify('ابتدا تاریخ شروع را انتخاب کنید.', 'error'); return; } openRangeCalendar('end'); }} style={{ minHeight: 52, paddingHorizontal: 12, borderRadius: 11, borderWidth: 1, borderColor: calendarField === 'end' && showDateCalendar ? C.green : C.border, backgroundColor: C.card, flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}><View><T style={{ color: C.green, fontSize: 11, fontWeight: '900' }}>تا تاریخ</T><T style={{ color: C.text, fontSize: 13, fontWeight: '800', marginTop: 3 }}>{toDate ? faDate(toDate) : 'برای انتخاب تاریخ پایان کلیک کنید'}</T></View><Ionicons name="calendar-outline" size={21} color={C.green}/></TouchableOpacity><TouchableOpacity onPress={() => { setFromDate(''); setToDate(''); setPage(0); openRangeCalendar('start'); }} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}><T style={{ color: C.red, fontSize: 11, fontWeight: '800' }}>پاک‌کردن بازه</T></TouchableOpacity></View> : null}
          <View style={S.searchBox}><Ionicons name="search" size={18} color={C.muted} /><TextInput value={toFa(q)} onChangeText={(v) => { setQ(toEn(v)); setPage(0); }} placeholder="جستجو در معاملات..." placeholderTextColor="#94A3B8" style={{ flex: 1, textAlign: 'right', color: C.text, paddingVertical: 8, fontSize: 13.5 }} />{q ? <TouchableOpacity onPress={() => { setQ(''); setPage(0); }}><Ionicons name="close-circle" size={18} color={C.muted} /></TouchableOpacity> : null}</View>
        </View>
        
        
        <Modal visible={rangeMode === 'custom' && showDateCalendar} transparent animationType="fade" onRequestClose={() => setShowDateCalendar(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.48)', justifyContent: 'center', padding: 16 }}>
            <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, maxHeight: '92%' }}>
              <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <TouchableOpacity onPress={() => shiftCalendarMonth(-1)} style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-forward" size={22} color={C.primary}/></TouchableOpacity>
                <View style={{ alignItems: 'center' }}><T style={{ fontSize: 17, color: C.text, fontWeight: '900' }}>{calendarMonthTitle}</T><T style={{ color: calendarField === 'start' ? C.primary : C.green, fontSize: 12, fontWeight: '900', marginTop: 3 }}>{calendarField === 'start' ? 'انتخاب تاریخ شروع' : 'انتخاب تاریخ پایان'}</T></View>
                <TouchableOpacity onPress={() => shiftCalendarMonth(1)} style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={22} color={C.primary}/></TouchableOpacity>
              </View>
              <View style={{ flexDirection: ROW, marginBottom: 5 }}>{weekDays.map(day => <View key={day} style={{ flex: 1, alignItems: 'center', paddingVertical: 7 }}><T style={{ color: C.muted, fontSize: 10, fontWeight: '800' }}>{day}</T></View>)}</View>
              <ScrollView contentContainerStyle={{ paddingBottom: 4 }} keyboardShouldPersistTaps="handled" decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}><View style={{ flexDirection: ROW, flexWrap: 'wrap' }}>{Array.from({ length: firstWeekday }, (_, i) => <View key={'blank-'+i} style={{ width: '14.2857%', height: 46 }}/>) }{calendarDays.map(day => { const value=calendarYear+'/'+String(calendarMonthNumber).padStart(2,'0')+'/'+String(day).padStart(2,'0'); const selected=calendarField==='start' ? value===fromDate : value===toDate; return <TouchableOpacity key={day} onPress={() => chooseCalendarDay(day)} style={{ width:'14.2857%',height:46,alignItems:'center',justifyContent:'center' }}><View style={{ width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:selected?C.primary:C.bg,borderWidth:1,borderColor:selected?C.primary:C.border }}><T style={{ color:selected?'#fff':C.text,fontSize:13,fontWeight:selected?'900':'700' }}>{toFa(day)}</T></View></TouchableOpacity>; })}</View></ScrollView>
              <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><TouchableOpacity onPress={() => { const t=todayJ(); const p=t.split('/').map(Number); setCalendarMonth(t.slice(0,7)); chooseCalendarDay(p[2]); }}><T style={{ color: C.primary, fontWeight: '900' }}>امروز</T></TouchableOpacity><TouchableOpacity onPress={() => setShowDateCalendar(false)}><T style={{ color: C.muted, fontWeight: '800' }}>بستن</T></TouchableOpacity></View>
            </View>
          </View>
        </Modal>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 10, paddingBottom: 20 }} decelerationRate="normal" nestedScrollEnabled overScrollMode="never" removeClippedSubviews={false}>
          <ScrollView horizontal={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: listTableWidth }}>
            <View style={{ borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: 'hidden', borderTopWidth: 1, borderRightWidth: 1, borderColor: C.border }}>
              <View style={{ flexDirection: 'row-reverse' }}>{(listType ? ['تاریخ','مقدار پول',listType === 'income' ? 'نوع درآمد' : listType === 'expense' ? 'نوع مصرف' : 'نوع انتقال','توضیحات'] : ['تاریخ','مقدار پول','نوع انتقال','موضوع انتقال','توضیحات']).map((x,i) => headerCell(x,widths[i]))}</View>
              {visiblePageRows.map((tx) => { const meta=TYPE_META[tx.type]||TYPE_META.transfer; const amount=fmt(tx.amount)+' '+cn(tx.currency||'AFN'); const topic=listType ? (listType === 'transfer' ? transferTitle(tx) : (tx.category || (listType === 'income' ? 'درآمد' : 'مصارف'))) : topicLabel(tx); return <View key={tx.id} style={{ flexDirection:'row-reverse',backgroundColor:C.card }}>{cell(faDate(tx.date),widths[0])}{cell(amount,widths[1],{color:meta.color,fontWeight:'800'})}{cell(listType ? topic : typeLabel(tx),widths[2],{color:meta.color,fontWeight:'800'})}{listType ? <View style={{width:widths[3],minHeight:48,paddingHorizontal:listType ? 3 : 8,paddingVertical:7,borderLeftWidth:1,borderBottomWidth:1,borderColor:C.border,justifyContent:'center'}}><T style={{color:C.text,fontSize:listType ? 9.5 : 11.5,lineHeight:listType ? 15 : 18}}>{tx.note||'—'}</T><View style={{flexDirection:ROW,alignItems:'center',justifyContent:'flex-start',gap:14,marginTop:5}}><TouchableOpacity onPress={()=>onEdit(tx)} hitSlop={6} style={{flexDirection:ROW,alignItems:'center',gap:4,paddingVertical:2}}><Ionicons name="create-outline" size={14} color={C.primary}/><T style={{fontSize:10.5,color:C.primary,fontWeight:'800'}}>ویرایش</T></TouchableOpacity><TouchableOpacity onPress={()=>onDelete(tx)} hitSlop={6} style={{flexDirection:ROW,alignItems:'center',gap:4,paddingVertical:2}}><Ionicons name="trash-outline" size={14} color={C.red}/><T style={{fontSize:10.5,color:C.red,fontWeight:'800'}}>حذف</T></TouchableOpacity></View></View> : <>{cell(topic,widths[3])}<View style={{width:widths[4],minHeight:48,paddingHorizontal:2,paddingVertical:6,borderLeftWidth:1,borderBottomWidth:1,borderColor:C.border,justifyContent:'center'}}><T style={{color:C.text,fontSize:8.5,lineHeight:13}}>{tx.note||'—'}</T><View style={{flexDirection:ROW,alignItems:'center',justifyContent:'flex-start',gap:14,marginTop:5}}><TouchableOpacity onPress={()=>onEdit(tx)} hitSlop={6} style={{flexDirection:ROW,alignItems:'center',gap:4,paddingVertical:2}}><Ionicons name="create-outline" size={14} color={C.primary}/><T style={{fontSize:10.5,color:C.primary,fontWeight:'800'}}>ویرایش</T></TouchableOpacity><TouchableOpacity onPress={()=>onDelete(tx)} hitSlop={6} style={{flexDirection:ROW,alignItems:'center',gap:4,paddingVertical:2}}><Ionicons name="trash-outline" size={14} color={C.red}/><T style={{fontSize:10.5,color:C.red,fontWeight:'800'}}>حذف</T></TouchableOpacity></View></View></>}</View>; })}
            </View>
          </ScrollView>
          {visiblePageRows.length===0 ? <Empty icon="search-outline" text="در این صفحه معامله‌ای پیدا نشد." /> : null}
          <View style={{ flexDirection:ROW,alignItems:'center',justifyContent:'space-between',padding:11,marginTop:9,backgroundColor:C.card,borderRadius:12,borderWidth:1,borderColor:C.border }}>
            <TouchableOpacity disabled={page===0} onPress={()=>setPage((p)=>Math.max(0,p-1))} style={{padding:8,opacity:page===0?0.35:1}}><T style={{color:C.primary,fontWeight:'800'}}>صفحه قبل</T></TouchableOpacity>
            <T style={{color:C.text,fontWeight:'900'}}>صفحه {toFa(page+1)} از {toFa(pageCount)}</T>
            <TouchableOpacity disabled={page>=pageCount-1} onPress={()=>setPage((p)=>Math.min(pageCount-1,p+1))} style={{padding:8,opacity:page>=pageCount-1?0.35:1}}><T style={{color:C.primary,fontWeight:'800'}}>صفحه بعد</T></TouchableOpacity>
          </View>
          <T style={{color:C.muted,fontSize:11,marginTop:5,textAlign:'center'}}>تعداد معاملات: {toFa(reportRowsFiltered.length)}</T>
          <View style={{marginTop:14,padding:13,borderRadius:15,backgroundColor:C.card,borderWidth:1,borderColor:C.border}}>
            <T style={{fontSize:15,fontWeight:'900',marginBottom:10}}>{listType ? 'خلاصه گزارش' : 'خلاصه مجموع معاملات'}</T>
            {listType ? <>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.text,fontSize:12,fontWeight:'700'}}>{listType === 'income' ? 'مجموع درآمد' : listType === 'expense' ? 'مجموع مصارف' : 'مجموع انتقالات'}</T><T style={{color:listType === 'income' ? C.green : listType === 'expense' ? C.red : C.violet,fontSize:13,fontWeight:'900'}}>{fmt(reportRowsFiltered.reduce((sum,tx)=>sum+(((tx.currency||'AFN')===data.mainCurrency)?(Number(tx.amount)||0):0),0))} {cn(data.mainCurrency)}</T></View>
              {reportCategoryTotals.map(([label,value]) => <View key={label} style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:7,paddingHorizontal:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11,fontWeight:'700'}}>مجموع {label}</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(value)} {cn(data.mainCurrency)}</T></View>)}
              {listType === 'transfer' ? <><View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.text,fontSize:12,fontWeight:'700'}}>موجودی صرافی</T><T style={{color:C.primary,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.exchangeBalance)} {reportTotals.currency}</T></View><View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.text,fontSize:12,fontWeight:'700'}}>موجودی بانک</T><T style={{color:C.primary,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.bankBalance)} {reportTotals.currency}</T></View></> : null}

            </> : <>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.green,fontSize:13,fontWeight:'900'}}>مجموع درآمد</T><T style={{color:C.green,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.income)} {reportTotals.currency}</T></View>
              {fullReportBreakdown.income.map(([label,value])=><View key={'income-'+label} style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>مجموع درآمد {label}</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(value)} {reportTotals.currency}</T></View>)}
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.red,fontSize:13,fontWeight:'900'}}>مجموع مصارف</T><T style={{color:C.red,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.expense)} {reportTotals.currency}</T></View>
              {fullReportBreakdown.expense.map(([label,value])=><View key={'expense-'+label} style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>مجموع مصرف {label}</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(value)} {reportTotals.currency}</T></View>)}
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.violet,fontSize:13,fontWeight:'900'}}>مجموع انتقالات مالی</T><T style={{color:C.violet,fontSize:13,fontWeight:'900'}}>{fmt(fullReportBreakdown.received+fullReportBreakdown.paid+fullReportBreakdown.bankDeposits+fullReportBreakdown.bankWithdrawals)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>دریافت از صرافی</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(fullReportBreakdown.received)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>پرداخت به صرافی</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(fullReportBreakdown.paid)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>واریز به بانک</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(fullReportBreakdown.bankDeposits)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:6,paddingHorizontal:14,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.muted,fontSize:11}}>برداشت از بانک</T><T style={{color:C.text,fontSize:12,fontWeight:'800'}}>{fmt(fullReportBreakdown.bankWithdrawals)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.primary,fontSize:12,fontWeight:'900'}}>موجودی صرافی</T><T style={{color:C.primary,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.exchangeBalance)} {reportTotals.currency}</T></View>
              <View style={{flexDirection:ROW,justifyContent:'space-between',paddingVertical:8,borderTopWidth:1,borderColor:C.border}}><T style={{color:C.primary,fontSize:12,fontWeight:'900'}}>موجودی بانک</T><T style={{color:C.primary,fontSize:13,fontWeight:'900'}}>{fmt(reportTotals.bankBalance)} {reportTotals.currency}</T></View>
            </>}
          </View>
          <T style={{color:C.muted,fontSize:11,textAlign:'right',writingDirection:'rtl',marginTop:12}}>بازه گزارش: {reportPeriodTitle} • تاریخ گزارش‌گیری: {longDate(todayJ())}</T>
        </ScrollView>
      </View>
    );
  }

  return (
    <>
      <PdfNameDialog visible={pdfNameOpen} value={pdfName} onChange={setPdfName} onCancel={() => { setPdfNameOpen(false); setPendingPdf(null); }} onSave={saveListPdf} />
      {pdfNameBusy ? <Modal visible transparent animationType="fade"><View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.35)', alignItems: 'center', justifyContent: 'center' }}><View style={{ backgroundColor: C.card, borderRadius: 12, padding: 18 }}><T style={{ color: C.text, fontWeight: '800' }}>در حال ساخت و ذخیره PDF...</T></View></View></Modal> : null}
      <Modal visible={pdfActionsVisible} transparent animationType="fade" onRequestClose={() => setPdfActionsVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 22 }}>
            <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: C.border }}>
              <View style={{ alignItems: 'center', marginBottom: 15 }}><Ionicons name="document-text" size={42} color={C.primary}/><T style={{ color: C.text, fontSize: 16, fontWeight: '900', marginTop: 8 }}>گزارش PDF آماده است</T><T style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 5 }}>{pendingPdf?.title || 'گزارش معاملات'}</T></View>
              <TouchableOpacity onPress={savePreviewPdf} style={{ minHeight: 48, borderRadius: 11, backgroundColor: C.primary, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9, marginBottom: 10 }}><Ionicons name="download-outline" size={19} color="#fff"/><T style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>ذخیره PDF</T></TouchableOpacity>
              <TouchableOpacity onPress={() => { if (!pendingPdf) return; if ((Platform.OS === 'web' && pendingPdf.blob) || (Platform.OS !== 'web' && pendingPdf.uri)) { setPdfActionsVisible(false); setPdfPreviewVisible(true); } else if (notify) notify('فایل PDF برای پیش‌نمایش آماده نیست.', 'error'); }} style={{ minHeight: 48, borderRadius: 11, backgroundColor: C.card, borderWidth: 1, borderColor: C.primary, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9, marginBottom: 10 }}><Ionicons name="eye-outline" size={19} color={C.primary}/><T style={{ color: C.primary, fontSize: 13, fontWeight: '900' }}>پیش‌نمایش PDF</T></TouchableOpacity>
              <TouchableOpacity onPress={async () => { if (!pendingPdf) return; try { if (Platform.OS === 'web' && pendingPdf.blob) { const fileName = (pendingPdf.fileName || 'parking-report') + '.pdf'; const canShareFile = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined' && typeof navigator.canShare === 'function'; const file = new File([pendingPdf.blob], fileName, { type: 'application/pdf' }); if (canShareFile && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: pendingPdf.title || fileName }); } else { const url = URL.createObjectURL(pendingPdf.blob); const link = document.createElement('a'); link.href = url; link.download = fileName; link.style.display = 'none'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); if (notify) notify('مرورگر ارسال مستقیم فایل به واتساپ را پشتیبانی نمی‌کند. PDF دانلود شد؛ آن را از پوشه دانلودها در واتساپ پیوست کن.', 'info'); } } else if (pendingPdf.uri && await Sharing.isAvailableAsync()) { await Sharing.shareAsync(pendingPdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'اشتراک‌گذاری گزارش PDF' }); } else if (notify) notify('گزارش برای اشتراک‌گذاری آماده نیست.', 'error'); } catch (e) { if (e && e.name === 'AbortError') return; if (Platform.OS === 'web' && pendingPdf.blob) { if (notify) notify('اشتراک‌گذاری انجام نشد: ' + (e.message || 'خطا') + '؛ فایل PDF را با دکمه ذخیره دریافت کن.', 'error'); } else if (notify) notify('اشتراک‌گذاری انجام نشد: ' + (e.message || 'خطا'), 'error'); } }} style={{ minHeight: 48, borderRadius: 11, backgroundColor: C.green, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9 }}><Ionicons name="share-social-outline" size={19} color="#fff"/><T style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>اشتراک‌گذاری در واتساپ و برنامه‌ها</T></TouchableOpacity>
              <TouchableOpacity onPress={() => setPdfActionsVisible(false)} style={{ alignItems: 'center', paddingTop: 14 }}><T style={{ color: C.muted, fontSize: 12, fontWeight: '800' }}>بستن</T></TouchableOpacity>
            </View>
          </View>
        </Modal>
        <Modal visible={pdfPreviewVisible} animationType="slide" onRequestClose={() => setPdfPreviewVisible(false)}>
          <View style={{ flex: 1, backgroundColor: '#F1F5F9', paddingTop: insets.top, paddingBottom: insets.bottom }}>
            <View style={{ minHeight: 54, paddingHorizontal: 14, flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.border }}>
              <TouchableOpacity onPress={() => setPdfPreviewVisible(false)} style={{ flexDirection: ROW, alignItems: 'center', gap: 6, padding: 8 }}>
                <Ionicons name="close" size={22} color={C.text}/><T style={{ color: C.text, fontWeight: '800' }}>بستن</T>
              </TouchableOpacity>
              <T style={{ color: C.text, fontSize: 14, fontWeight: '900', flex: 1, textAlign: 'right' }}>پیش‌نمایش گزارش PDF</T>
            </View>
            {(Platform.OS === 'web' && pendingPdf?.html) ? <PdfDocumentPreview html={pendingPdf.html} /> : (pendingPdf?.uri ? <PdfDocumentPreview uri={pendingPdf.uri} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: C.text }}>فایل PDF برای نمایش آماده نیست.</T></View>)}
            <View style={{ padding: 10, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.border, gap: 9 }}>
              <View style={{ flexDirection: ROW, gap: 9 }}>
                <TouchableOpacity onPress={savePreviewPdf} style={{ flex: 1, minHeight: 46, borderRadius: 10, backgroundColor: C.primary, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="download-outline" size={18} color="#fff"/><T style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>ذخیره PDF</T>
                </TouchableOpacity>
                <TouchableOpacity onPress={sharePreviewPdf} style={{ flex: 1, minHeight: 46, borderRadius: 10, backgroundColor: C.green, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="share-social-outline" size={18} color="#fff"/><T style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>اشتراک‌گذاری</T>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => setPdfPreviewVisible(false)} style={{ minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
                <T style={{ color: C.primary, fontWeight: '900' }}>بازگشت به گزینه‌ها</T>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
          <BackButton onPress={onBack} />
        </View>
        <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between' }}><T style={S.pageTitle}>معاملات</T><TouchableOpacity onPress={exportPdf} style={{ padding: 9, backgroundColor: C.primary, borderRadius: 9 }}><T style={{ color: '#fff', fontWeight: '800' }}>دریافت گزارش چاپی</T></TouchableOpacity></View>
        <View style={S.searchBox}>
          <Ionicons name="search" size={18} color={C.muted} />
          <TextInput
            value={toFa(q)}
            onChangeText={(v) => setQ(toEn(v))}
            placeholder={translate("جستجو در جزئیات، دسته، مبلغ، تاریخ...", language)}
            placeholderTextColor="#94A3B8"
            style={{ flex: 1, textAlign: 'right', color: C.text, paddingVertical: 8, fontSize: 13.5 }}
          />
          {q ? (
            <TouchableOpacity onPress={() => setQ('')}>
              <Ionicons name="close-circle" size={18} color={C.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: ROW, gap: 8 }}>
          {[{ v: 'all', l: 'همه' }, ...['income', 'expense', 'transfer', ...(sorted.some((t) => t.type === 'exchange') ? ['exchange'] : [])].map((k) => ({ v: k, l: TYPE_META[k].label }))].map((o) => (
            <TouchableOpacity key={o.v} onPress={() => setTypeF(o.v)} style={[S.chip, typeF === o.v && { backgroundColor: C.primary, borderColor: C.primary }]}>
              <T style={{ color: typeF === o.v ? '#fff' : C.text, fontSize: 13, fontWeight: typeF === o.v ? '700' : '500' }}>{o.l}</T>
            </TouchableOpacity>
          ))}
          <View style={{ width: 1, backgroundColor: C.border, marginHorizontal: 4 }} />
          {[{ v: 'all', l: 'هر دو حساب' }, ...ACC_OPTS].map((o) => (
            <TouchableOpacity key={'a' + o.v} onPress={() => setAccF(o.v)} style={[S.chip, accF === o.v && { backgroundColor: C.violet, borderColor: C.violet }]}>
              <T style={{ color: accF === o.v ? '#fff' : C.text, fontSize: 13, fontWeight: accF === o.v ? '700' : '500' }}>{o.l}</T>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <T style={{ color: C.muted, fontSize: 12 }}>{toFa(filtered.length)} معامله پیدا شد</T>
      </View>
      <FlatList
        data={filtered}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={40}
        windowSize={7}
        removeClippedSubviews={false}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <TxItem t={item} onEdit={onEdit} onDelete={onDelete} />}
        contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: 30 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Empty icon="search-outline" text={sorted.length ? 'نتیجه‌ای برای این جستجو پیدا نشد.' : 'هنوز معامله‌ای ثبت نشده است.'} />}
      />
      </View>
    </>
  );
}


export { Transactions };
