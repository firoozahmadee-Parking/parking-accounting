import React, { useMemo, useState } from 'react';
import { View, TextInput, TouchableOpacity, ScrollView, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, TYPE_META, ACC_OPTS, toEn, toFa, txInfo, faDate, useCur } from '../constants';
import { S } from '../styles';
import { T, Empty, TxItem } from '../components';
import { useLanguage, translate } from '../i18n';

function Transactions({ data, sorted, onEdit, onDelete, initialFilter = 'all', onBack }) {
  const cn = useCur();
  const language = useLanguage();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [typeF, setTypeF] = useState(initialFilter);
  const [accF, setAccF] = useState('all');

  const filtered = useMemo(() => {
    const s = toEn(q).trim().toLowerCase();
    return sorted.filter((t) => {
      if (typeF !== 'all' && t.type !== typeF) return false;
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

  return (
    <View style={{ flex: 1 }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={onBack} style={{ alignSelf: 'flex-start', padding: 9, backgroundColor: '#EAF1FF', borderRadius: 10, marginBottom: 8 }}><T style={{ color: C.primary, fontWeight: '800' }}>↩ برگشت به خانه</T></TouchableOpacity>
        <T style={S.bismillah}>بسم الله الرحمن الرحیم</T>
        <T style={S.pageTitle}>معاملات</T>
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
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <TxItem t={item} onEdit={onEdit} onDelete={onDelete} />}
        contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: 30 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Empty icon="search-outline" text={sorted.length ? 'نتیجه‌ای برای این جستجو پیدا نشد.' : 'هنوز معامله‌ای ثبت نشده است.'} />}
      />
    </View>
  );
}


export { Transactions };
