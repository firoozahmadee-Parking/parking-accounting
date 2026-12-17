import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';

export default function PdfDocumentPreview({ blob }) {
  const [pdfUrl, setPdfUrl] = useState(null);

  useEffect(() => {
    if (!blob) {
      setPdfUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(blob);
    setPdfUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  if (!pdfUrl) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  // Show the actual generated PDF blob, not an HTML imitation of the report.
  return (
    <View style={{ flex: 1, backgroundColor: '#E8EEF5' }}>
      <iframe
        title="پیش‌نمایش فایل PDF"
        src={pdfUrl}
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
