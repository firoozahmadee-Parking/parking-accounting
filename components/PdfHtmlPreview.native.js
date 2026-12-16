import React from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';

export default function PdfHtmlPreview({ html }) {
  if (!html) return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html }}
      javaScriptEnabled={false}
      domStorageEnabled={false}
      setSupportMultipleWindows={false}
      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
      startInLoadingState
    />
  );
}
