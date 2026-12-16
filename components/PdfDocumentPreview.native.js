import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import Pdf from 'react-native-pdf';

export default function PdfDocumentPreview({ uri }) {
  if (!uri) {
    return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Pdf
        source={{ uri, cache: true }}
        style={{ flex: 1, width: '100%', backgroundColor: '#FFFFFF' }}
        trustAllCerts={false}
        enablePaging={false}
        fitPolicy={0}
        renderActivityIndicator={() => (
          <ActivityIndicator size="large" color="#2563EB" />
        )}
        onError={(error) => console.warn('PDF preview error:', error)}
      />
    </View>
  );
}
