import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';

export default function PdfDocumentPreview({ blob }) {
  const [pdfUrl, setPdfUrl] = useState('');

  useEffect(() => {
    if (!blob) {
      setPdfUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(blob);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  if (!pdfUrl) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}><Text style={{ color: '#475569' }}>در حال آماده‌سازی پیش‌نمایش PDF...</Text></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <iframe title="پیش‌نمایش گزارش PDF" src={pdfUrl} style={{ width: '100%', height: '100%', border: 0, backgroundColor: '#FFFFFF' }} />
    </View>
  );
}
