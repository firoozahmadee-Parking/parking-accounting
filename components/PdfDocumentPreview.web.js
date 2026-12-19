import React from 'react';
import { View } from 'react-native';

export default function PdfDocumentPreview({ html }) {
  if (!html) {
    return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  }

  // Screen-only layout correction: keep report columns inside the phone preview.
  // The original HTML (and therefore the downloaded/printed PDF) remains unchanged.
  const previewHtml = html.includes('</head>')
    ? html.replace('</head>', `<style>
      @media screen {
        html, body {
          width: 100% !important;
          min-width: 0 !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow-x: hidden !important;
          box-sizing: border-box !important;
        }
        body { padding: 8px !important; font-size: 13px !important; }
        header {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
          padding: 8px 6px !important;
          text-align: center !important;
          overflow-wrap: anywhere !important;
        }
        header > div { overflow-wrap: anywhere !important; }
        table.report-table {
          width: 100% !important;
          max-width: 100% !important;
          table-layout: fixed !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
        }
        table.transactions-table {
          width: 100% !important;
          min-width: 0 !important;
          max-width: 100% !important;
          table-layout: fixed !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
        }
        table.transactions-table th,
        table.transactions-table td {
          box-sizing: border-box !important;
          width: auto !important;
          min-width: 0 !important;
          max-width: 0 !important;
          padding: 5px 2px !important;
          font-size: 11px !important;
          line-height: 1.4 !important;
          white-space: normal !important;
          overflow: hidden !important;
          overflow-wrap: anywhere !important;
          word-break: normal !important;
        }
        table.transactions-table th:nth-child(1),
        table.transactions-table td:nth-child(1) { width: 17% !important; white-space: nowrap !important; }
        table.transactions-table th:nth-child(2),
        table.transactions-table td:nth-child(2) { width: 19% !important; direction: rtl !important; text-align: center !important; white-space: normal !important; }
        table.transactions-table th:nth-child(3),
        table.transactions-table td:nth-child(3) { width: 17% !important; }
        table.transactions-table th:nth-child(4),
        table.transactions-table td:nth-child(4) { width: 20% !important; }
        table.transactions-table th:nth-child(5),
        table.transactions-table td:nth-child(5) { width: 27% !important; }
        table.transactions-table td.details {
          white-space: normal !important;
          overflow-wrap: anywhere !important;
          word-break: normal !important;
        }
        table.transactions-table th[colspan] {
          width: 100% !important;
          max-width: none !important;
        }
        table.report-table th,
        table.report-table td {
          box-sizing: border-box !important;
          min-width: 0 !important;
          max-width: 0 !important;
          padding: 5px 3px !important;
          font-size: 12px !important;
          line-height: 1.45 !important;
          white-space: normal !important;
          overflow-wrap: anywhere !important;
          word-break: normal !important;
          vertical-align: middle !important;
        }
        table.report-table th:nth-child(1),
        table.report-table td:nth-child(1) { width: 16% !important; }
        table.report-table th:nth-child(2),
        table.report-table td:nth-child(2) { width: 18% !important; }
        table.report-table th:nth-child(3),
        table.report-table td:nth-child(3) { width: 23% !important; }
        table.report-table th:nth-child(4),
        table.report-table td:nth-child(4) { width: 43% !important; }
        table.report-table td.details {
          white-space: normal !important;
          overflow-wrap: anywhere !important;
          word-break: normal !important;
        }
        table.summary {
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          table-layout: fixed !important;
        }
        table.summary td:first-child { min-width: 0 !important; }
        table.summary td {
          min-width: 0 !important;
          white-space: normal !important;
          overflow-wrap: anywhere !important;
          word-break: normal !important;
          padding: 5px 6px !important;
          font-size: 12px !important;
        }
        .footer { overflow-wrap: anywhere !important; }
      }
    </style></head>`)
    : html;

  return (
    <View style={{ flex: 1, backgroundColor: '#E8EEF5' }}>
      <iframe
        title="پیش‌نمایش گزارش"
        srcDoc={previewHtml}
        sandbox="allow-same-origin"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          border: 0,
          backgroundColor: '#FFFFFF',
        }}
      />
    </View>
  );
}
