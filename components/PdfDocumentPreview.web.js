import React from 'react';
import { View } from 'react-native';

export default function PdfDocumentPreview({ html }) {
  if (!html) {
    return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  }

  // Render the report HTML directly in the preview. Embedded PDF viewers are
  // unreliable in mobile browsers and can show a blank/error screen.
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
