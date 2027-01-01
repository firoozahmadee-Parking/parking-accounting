import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, Modal, Image, TextInput, Platform, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, toFa, uid } from '../constants';
import { S } from '../styles';
import { T, Card, Btn, BackButton, Empty } from '../components';

const dateText = (value) => {
  try { return new Date(value).toLocaleString('fa-AF', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch (_) { return String(value || ''); }
};
const inputDate = (value) => {
  const d = new Date(value);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
};

function PhotoArchive({ data, setData, onBack, notify }) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [stamp, setStamp] = useState('');
  const [editingType, setEditingType] = useState('income');
  const [busy, setBusy] = useState(false);
  const photos = useMemo(() => [...(data.photos || [])].filter((p) => filter === 'all' || p.type === filter).sort((a,b) => Number(a.createdAt)-Number(b.createdAt)), [data.photos, filter]);
  const update = (id, patch) => setData((d) => ({ ...d, photos: (d.photos || []).map((p) => p.id === id ? { ...p, ...patch } : p) }));
  const addFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { notify('اجازهٔ دسترسی به گالری داده نشد.', 'error'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.82, base64: true, allowsMultipleSelection: true, selectionLimit: 30 });
      if (result.canceled) return;
      const records = result.assets.map((a) => ({ id: uid(), type: filter === 'expense' ? 'expense' : 'income', title: filter === 'expense' ? 'تصویر ثبت مصارف' : 'تصویر ثبت درآمد', uri: a.uri, base64: a.base64 || null, createdAt: Date.now() }));
      setData((d) => ({ ...d, photos: [...(d.photos || []), ...records] }));
      notify(records.length + ' تصویر اضافه شد.');
    } catch (e) { notify('افزودن تصویر ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
  };
  const replacePhoto = async (photo) => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { notify('اجازهٔ دسترسی به گالری داده نشد.', 'error'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.82, base64: true, allowsEditing: true });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      let uri = asset.uri, base64 = null;
      if (Platform.OS === 'web') { base64 = asset.base64 || null; if (base64) uri = 'data:image/jpeg;base64,' + base64; }
      else {
        const target = (FileSystem.documentDirectory || '') + 'accounting-photo-' + photo.id + '-replacement.jpg';
        await FileSystem.copyAsync({ from: asset.uri, to: target });
        uri = target;
      }
      if (photo.uri && !/^data:|^https?:/.test(photo.uri)) { try { await FileSystem.deleteAsync(photo.uri, { idempotent: true }); } catch (_) {} }
      update(photo.id, { uri, base64 });
      notify('تصویر جایگزین شد.');
    } catch (e) { notify('جایگزینی تصویر ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
  };
  const saveEdit = () => {
    const parsed = new Date(stamp.replace(' ', 'T') + (stamp.length === 16 ? ':00' : ''));
    if (!title.trim() || Number.isNaN(parsed.getTime())) { notify('عنوان و تاریخ/ساعت معتبر وارد کنید.', 'error'); return; }
    update(editing.id, { title: title.trim(), createdAt: parsed.getTime(), type: editingType });
    setEditing(null);
    notify('عنوان و تاریخ تصویر اصلاح شد.');
  };
  const removePhoto = async (photo) => {
    if (photo.uri && !/^data:|^https?:/.test(photo.uri)) { try { await FileSystem.deleteAsync(photo.uri, { idempotent: true }); } catch (_) {} }
    setData((d) => ({ ...d, photos: (d.photos || []).filter((p) => p.id !== photo.id) }));
    if (selected?.id === photo.id) setSelected(null);
    notify('تصویر حذف شد.');
  };
  const downloadPhoto = async (photo) => {
    try {
      if (Platform.OS === 'web') { window.open(photo.uri, '_blank'); return; }
      let uri = photo.uri;
      if (photo.base64 && /^data:/.test(uri)) {
        const temp = (FileSystem.cacheDirectory || FileSystem.documentDirectory) + 'photo-share-' + photo.id + '.jpg';
        await FileSystem.writeAsStringAsync(temp, photo.base64, { encoding: FileSystem.EncodingType.Base64 });
        uri = temp;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'ذخیره یا ارسال تصویر' });
    } catch (e) { notify('دریافت تصویر ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
  };
  const makePdf = async () => {
    if (!photos.length) { notify('تصویری برای گزارش وجود ندارد.', 'error'); return; }
    setBusy(true);
    try {
      const imageHtml = async (p) => {
        if (!p) return '<div class="empty">تصویری ثبت نشده است</div>';
        let src = p.base64 ? 'data:image/jpeg;base64,' + p.base64 : p.uri;
        if (p.uri && !p.base64 && !/^data:|^https?:/.test(p.uri)) {
          try { const b64 = await FileSystem.readAsStringAsync(p.uri, { encoding: FileSystem.EncodingType.Base64 }); src = 'data:image/jpeg;base64,' + b64; } catch (_) {}
        }
        return '<div class="photo"><img src="' + src + '"/><div class="caption"><b>' + String(p.type === 'income' ? 'درآمد' : 'مصارف') + '</b><br/>' + String(p.title || '') + '<br/>' + dateText(p.createdAt) + '</div></div>';
      };
      // Group by calendar date first. Never pair photos from different dates.
      const dayKey = (p) => {
        const d = new Date(p.createdAt);
        return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
      };
      const groups = new Map();
      [...photos].sort((a,b) => Number(a.createdAt)-Number(b.createdAt)).forEach((p) => {
        const key = dayKey(p);
        if (!groups.has(key)) groups.set(key, { income: [], expense: [] });
        groups.get(key)[p.type === 'expense' ? 'expense' : 'income'].push(p);
      });
      const pages = [];
      for (const [date, group] of groups) {
        const count = Math.max(1, Math.ceil(group.income.length / 2), Math.ceil(group.expense.length / 2));
        for (let part = 0; part < count; part++) {
          pages.push({
            date,
            income: group.income.slice(part*2, part*2+2),
            expense: group.expense.slice(part*2, part*2+2),
          });
        }
      }
      let body = '';
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const inc1 = await imageHtml(page.income[0]), exp1 = await imageHtml(page.expense[0]);
        const inc2 = await imageHtml(page.income[1]), exp2 = await imageHtml(page.expense[1]);
        body += '<section class="page"><div class="head"><h2>گزارش دفترچهٔ تصاویر</h2><span>تاریخ: ' + dateText(page.date + 'T12:00:00') + ' | صفحه ' + toFa(i+1) + '</span></div><div class="columns"><div class="col income"><h3>درآمد</h3>' + inc1 + inc2 + '</div><div class="col expense"><h3>مصارف</h3>' + exp1 + exp2 + '</div></div></section>';
      }
      const html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:9mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#172033}.page{height:279mm;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}.head{height:12mm;border-bottom:1px solid #94a3b8;display:flex;justify-content:space-between;align-items:center}.head h2{font-size:15px;margin:0}.columns{height:264mm;display:grid;grid-template-columns:1fr 1fr;gap:5mm;direction:rtl}.col{height:100%;display:flex;flex-direction:column;gap:4mm}.col h3{text-align:center;margin:3mm 0 0;padding:2mm;border:1px solid #94a3b8;border-radius:5px;font-size:13px}.photo{height:119mm;border:1.2px solid #64748b;border-radius:5px;padding:3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}.photo img{max-width:100%;max-height:94mm;object-fit:contain}.caption{text-align:center;font-size:9px;line-height:1.7;margin-top:2mm;overflow-wrap:anywhere}.empty{height:119mm;border:1px dashed #cbd5e1;border-radius:5px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:10px}</style></head><body>' + body + '</body></html>';
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank');
        if (!w) throw new Error('اجازهٔ بازشدن پنجرهٔ جدید را در مرورگر فعال کنید.');
        w.document.open(); w.document.write(html); w.document.close(); w.onload = () => w.print();
      } else {
        const file = await Print.printToFileAsync({ html });
        if (Platform.OS === 'android') {
          const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
          if (permission.granted) {
            const b64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
            const target = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, 'گزارش-تصاویر.pdf', 'application/pdf');
            await FileSystem.writeAsStringAsync(target, b64, { encoding: FileSystem.EncodingType.Base64 });
            notify('گزارش تصاویر ذخیره شد.');
          }
        } else if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf' });
      }
    } catch (e) { notify('ساخت گزارش تصاویر ناموفق بود: ' + (e.message || 'خطا'), 'error'); }
    finally { setBusy(false); }
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[S.pageHead, { paddingTop: insets.top + 7, paddingBottom: 13 }]}>
        <T style={{ color: '#fff', fontSize: 17, fontWeight: '900' }}>دفترچهٔ تصاویر روزانه</T>
        <T style={{ color: '#fff', fontSize: 11, marginTop: 4 }}>{toFa(photos.length)} تصویر</T>
        <View style={{ flexDirection: ROW, gap: 8, marginTop: 10 }}>
          <TouchableOpacity onPress={onBack} style={{ padding: 9, borderRadius: 9, backgroundColor: 'rgba(255,255,255,.16)' }}><Ionicons name="arrow-forward" size={20} color="#fff" /></TouchableOpacity>
          <TouchableOpacity onPress={addFromGallery} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: 'rgba(255,255,255,.16)', flexDirection: ROW, gap: 6 }}><Ionicons name="add-circle-outline" size={18} color="#fff"/><T style={{ color: '#fff', fontWeight: '800' }}>افزودن تصویر</T></TouchableOpacity>
          <TouchableOpacity disabled={busy || !photos.length} onPress={makePdf} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#fff', opacity: busy || !photos.length ? .55 : 1, flexDirection: ROW, gap: 6 }}><Ionicons name="document-text-outline" size={18} color={C.primary}/><T style={{ color: C.primary, fontWeight: '900' }}>{busy ? 'در حال ساخت...' : 'PDF تصاویر'}</T></TouchableOpacity>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 35 }}>
        <View style={{ flexDirection: ROW, gap: 7, marginBottom: 12 }}>
          {[{v:'all',l:'همه'},{v:'income',l:'درآمد'},{v:'expense',l:'مصارف'}].map((x) => <TouchableOpacity key={x.v} onPress={() => setFilter(x.v)} style={{ flex: 1, padding: 10, borderRadius: 9, backgroundColor: filter === x.v ? C.primary : C.card, alignItems: 'center' }}><T style={{ color: filter === x.v ? '#fff' : C.text, fontWeight: '800' }}>{x.l}</T></TouchableOpacity>)}
        </View>
        {photos.length ? photos.map((p) => <Card key={p.id} style={{ padding: 10, marginBottom: 10 }}>
          <TouchableOpacity onPress={() => { setSelected(p); setZoom(1); }} activeOpacity={.85}>
            <Image source={{ uri: p.uri }} style={{ width: '100%', height: 170, borderRadius: 8, backgroundColor: C.bg }} resizeMode="contain"/>
          </TouchableOpacity>
          <View style={{ flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <T style={{ color: p.type === 'income' ? C.green : C.red, fontWeight: '900' }}>{p.type === 'income' ? 'درآمد' : 'مصارف'}</T>
            <T style={{ color: C.muted, fontSize: 11 }}>{dateText(p.createdAt)}</T>
          </View>
          <T style={{ color: C.text, fontWeight: '800', marginTop: 4 }}>{p.title}</T>
          <View style={{ flexDirection: ROW, gap: 7, marginTop: 9 }}>
            <TouchableOpacity onPress={() => downloadPhoto(p)} style={{ flex: 1, padding: 9, borderRadius: 8, backgroundColor: C.primarySoft, alignItems: 'center' }}><T style={{ color: C.primary, fontWeight: '800', fontSize: 12 }}>دریافت</T></TouchableOpacity>
            <TouchableOpacity onPress={() => { setEditing(p); setTitle(p.title || ''); setStamp(inputDate(p.createdAt)); setEditingType(p.type); }} style={{ flex: 1, padding: 9, borderRadius: 8, backgroundColor: C.primarySoft, alignItems: 'center' }}><T style={{ color: C.primary, fontWeight: '800', fontSize: 12 }}>ویرایش</T></TouchableOpacity>
            <TouchableOpacity onPress={() => replacePhoto(p)} style={{ flex: 1, padding: 9, borderRadius: 8, backgroundColor: C.primarySoft, alignItems: 'center' }}><T style={{ color: C.primary, fontWeight: '800', fontSize: 12 }}>تعویض عکس</T></TouchableOpacity>
            <TouchableOpacity onPress={() => removePhoto(p)} style={{ flex: 1, padding: 9, borderRadius: 8, backgroundColor: C.redSoft, alignItems: 'center' }}><T style={{ color: C.red, fontWeight: '800', fontSize: 12 }}>حذف</T></TouchableOpacity>
          </View>
        </Card>) : <Empty icon="images-outline" text="هنوز تصویری ثبت نشده است."/>}
      </ScrollView>
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.94)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
          {selected ? <Image source={{ uri: selected.uri }} resizeMode="contain" style={{ width: '100%', height: '78%', transform: [{ scale: zoom }] }}/> : null}
          <View style={{ flexDirection: ROW, gap: 20, marginTop: 16, alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setZoom((z) => Math.max(.6, z-.2))}><Ionicons name="remove-circle-outline" size={30} color="#fff"/></TouchableOpacity>
            <T style={{ color: '#fff' }}>{Math.round(zoom*100)}٪</T>
            <TouchableOpacity onPress={() => setZoom((z) => Math.min(3, z+.2))}><Ionicons name="add-circle-outline" size={30} color="#fff"/></TouchableOpacity>
            <TouchableOpacity onPress={() => setSelected(null)}><Ionicons name="close-circle" size={30} color="#fff"/></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.5)', justifyContent: 'center', padding: 18 }}>
          <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 16 }}>
            <T style={{ fontWeight: '900', fontSize: 16, marginBottom: 12 }}>ویرایش تصویر</T>
            <T style={{ color: C.muted, fontSize: 12, marginBottom: 5 }}>عنوان تصویر</T>
            <TextInput value={title} onChangeText={setTitle} textAlign="right" style={{ borderWidth: 1, borderColor: C.border, borderRadius: 9, padding: 11, color: C.text, marginBottom: 10 }}/>
            <T style={{ color: C.muted, fontSize: 12, marginBottom: 5 }}>تاریخ و ساعت (میلادی: YYYY-MM-DD HH:mm)</T>
            <TextInput value={stamp} onChangeText={setStamp} textAlign="center" placeholder="2027-01-01 14:30" style={{ borderWidth: 1, borderColor: C.border, borderRadius: 9, padding: 11, color: C.text, marginBottom: 12 }}/>
            <T style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>بخش تصویر</T>
            <View style={{ flexDirection: ROW, gap: 8, marginBottom: 12 }}>
              <TouchableOpacity onPress={() => setEditingType('income')} style={{ flex: 1, padding: 9, borderRadius: 8, alignItems: 'center', backgroundColor: editingType === 'income' ? C.green : C.primarySoft }}><T style={{ color: editingType === 'income' ? '#fff' : C.text, fontWeight: '800' }}>درآمد</T></TouchableOpacity>
              <TouchableOpacity onPress={() => setEditingType('expense')} style={{ flex: 1, padding: 9, borderRadius: 8, alignItems: 'center', backgroundColor: editingType === 'expense' ? C.red : C.primarySoft }}><T style={{ color: editingType === 'expense' ? '#fff' : C.text, fontWeight: '800' }}>مصارف</T></TouchableOpacity>
            </View>
            <View style={{ flexDirection: ROW, gap: 8 }}>
              <Btn label="ذخیره" onPress={saveEdit} style={{ flex: 1 }}/>
              <Btn label="انصراف" onPress={() => setEditing(null)} color={C.muted} style={{ flex: 1 }}/>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
export { PhotoArchive };
