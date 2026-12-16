import React from 'react';
import { View, Text } from 'react-native';

export default function PdfDocumentPreview() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FFFFFF' }}>
      <Text style={{ color: '#475569', textAlign: 'center' }}>
        پیش‌نمایش داخلی PDF در نسخه اندروید فعال است.
      </Text>
    </View>
  );
}
