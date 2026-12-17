import React from 'react';
import { View } from 'react-native';

export default function PdfDocumentPreview({ html }) {
  if (!html) {
    return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  }

  // Keep the previously working HTML report preview for mobile web browsers.
  return (
    <View style={{ flex: 1, backgroundColor: '#E8EEF5' }}>
      <iframe
        title="پیش‌نمایش گزارش"
        srcDoc={html}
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
