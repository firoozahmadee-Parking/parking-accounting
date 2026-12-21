import React from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ROW, CurCtx, useCur, TYPE_META, txInfo, faDate } from './constants';
import { S } from './styles';
import { useLanguage, translate } from './i18n';

const T = ({ style, children, ...p }) => {
  const language = useLanguage();
  const content = React.Children.map(children, (child) => typeof child === 'string' ? translate(child, language) : child);
  return (
    <Text {...p} style={[{ color: C.text, textAlign: language === 'en' ? 'left' : 'right', writingDirection: language === 'en' ? 'ltr' : 'rtl', fontSize: 14 }, style]}>
      {content}
    </Text>
  );
};
const Card = ({ style, children, ...viewProps }) => <View {...viewProps} style={[S.card, style]}>{children}</View>;

function Btn({ label, onPress, icon, color = C.primary, outline, small, disabled, style }) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={disabled}
      onPress={onPress}
      style={[
        S.btn,
        small && { paddingVertical: 8, paddingHorizontal: 12 },
        outline ? { backgroundColor: C.card, borderWidth: 1.5, borderColor: color } : { backgroundColor: color },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={outline ? color : '#fff'} /> : null}
      <T style={{ color: outline ? color : '#fff', fontWeight: '700', fontSize: small ? 12 : 14 }}>{label}</T>
    </TouchableOpacity>
  );
}

function BackButton({ onPress, label = 'بازگشت' }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 40, paddingHorizontal: 14, borderRadius: 13, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, shadowColor: '#0F172A', shadowOpacity: 0.07, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
    >
      <Ionicons name="arrow-forward" size={19} color={C.primary} />
      <T style={{ color: C.primary, fontWeight: '800', fontSize: 12.5 }}>{label}</T>
    </TouchableOpacity>
  );
}

function Chips({ options, value, onChange, color = C.primary }) {
  return (
    <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <TouchableOpacity
            key={String(o.v)}
            onPress={() => onChange(o.v)}
            activeOpacity={0.8}
            style={[S.chip, on && { backgroundColor: color, borderColor: color }]}
          >
            <T style={{ color: on ? '#fff' : C.text, fontSize: 13, fontWeight: on ? '700' : '500' }}>{o.l}</T>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Field({ label, children, hint }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <T style={{ color: C.muted, fontSize: 12, marginBottom: 6, fontWeight: '600' }}>{label}</T> : null}
      {children}
      {hint ? <T style={{ color: C.primary, fontSize: 12, marginTop: 4 }}>{hint}</T> : null}
    </View>
  );
}
const Input = (props) => {
  const language = useLanguage();
  return (
  <TextInput
    placeholderTextColor="#94A3B8"
    {...props}
    placeholder={props.placeholder ? translate(props.placeholder, language) : props.placeholder}
    style={[S.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, props.style]}
  />
  );
};


function CurrencyPicker({ currencies = [], value = 'AFN', onChange, disabled = false }) {
  const [visible, setVisible] = React.useState(false);
  const options = currencies.some(x=>x.code==='AFN') ? currencies : [{code:'AFN',name:'افغانی'}, ...currencies];
  const selected = options.find(x => x.code === value) || options.find(x => x.code === 'AFN') || options[0];
  return (
    <>
      <TouchableOpacity disabled={disabled} activeOpacity={0.8} onPress={() => setVisible(true)} style={{minHeight:42,minWidth:112,paddingHorizontal:11,borderRadius:10,borderWidth:1,borderColor:C.border,backgroundColor:disabled?C.bg:C.card,flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between',gap:8}}>
        <T style={{fontSize:13,fontWeight:'900',color:C.primary}}>{selected ? selected.name : 'افغانی'}</T>
        <Ionicons name="chevron-down" size={17} color={C.primary}/>
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={()=>setVisible(false)}>
        <TouchableOpacity activeOpacity={1} onPress={()=>setVisible(false)} style={{flex:1,backgroundColor:'rgba(15,23,42,.42)',justifyContent:'center',padding:26}}>
          <View style={{backgroundColor:C.card,borderRadius:16,padding:12,maxHeight:'70%',borderWidth:1,borderColor:C.border}}>
            <T style={{fontSize:15,fontWeight:'900',marginBottom:10,textAlign:'center'}}>انتخاب واحد پولی</T>
            <ScrollView keyboardShouldPersistTaps="handled">
              {options.map(item=><TouchableOpacity key={item.code} onPress={()=>{onChange(item.code);setVisible(false);}} style={{minHeight:46,paddingHorizontal:12,borderRadius:10,marginBottom:5,backgroundColor:item.code===value?C.primarySoft:C.bg,flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between'}}>
                <T style={{fontSize:14,fontWeight:item.code===value?'900':'600',color:item.code===value?C.primary:C.text}}>{item.name}</T>
                {item.code===value?<Ionicons name="checkmark-circle" size={19} color={C.primary}/>:null}
              </TouchableOpacity>)}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function Empty({ icon = 'document-text-outline', text }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, gap: 10 }}>
      <Ionicons name={icon} size={46} color="#B6C4DA" />
      <T style={{ color: C.muted, textAlign: 'center' }}>{text}</T>
    </View>
  );
}

function SectionTitle({ title, action, onAction, color = C.text }) {
  return (
    <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 10 }}>
      <T style={{ fontSize: 16, fontWeight: '800', color }}>{title}</T>
      {action ? (
        <TouchableOpacity onPress={onAction}>
          <T style={{ color: C.primary, fontWeight: '700', fontSize: 13 }}>{action}</T>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function ConfirmOverlay({ dlg, onClose }) {
  if (!dlg) return null;
  return (
    <View style={S.overlay}>
      <View style={S.dialog}>
        <T style={{ fontSize: 17, fontWeight: '800', marginBottom: 8 }}>{dlg.title || 'تأیید'}</T>
        <T style={{ color: C.muted, lineHeight: 24, marginBottom: 18 }}>{dlg.message}</T>
        <View style={{ flexDirection: ROW, gap: 10 }}>
          <Btn
            label={dlg.confirmText || 'تأیید'}
            color={dlg.danger ? C.red : C.primary}
            style={{ flex: 1 }}
            onPress={() => {
              onClose();
              dlg.onConfirm && dlg.onConfirm();
            }}
          />
          <Btn label="لغو" outline color={C.muted} style={{ flex: 1 }} onPress={onClose} />
        </View>
      </View>
    </View>
  );
}

// ------------------------------- آیتم معامله --------------------------------
function TxItem({ t, onEdit, onDelete, hideSigns = false }) {
  const cn = useCur();
  const meta = TYPE_META[t.type] || TYPE_META.income;
  const info = txInfo(t, cn);
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={() => { if (t.type !== 'opening') onEdit(t); }} style={S.txItem}>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10 }}>
        <View style={[S.txIcon, { backgroundColor: meta.soft }]}>
          <Ionicons name={meta.icon} size={22} color={meta.color} />
        </View>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
            {info.title}
          </T>
          <T style={{ color: C.muted, fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
            {faDate(t.date)} • {info.acc}
          </T>
          {info.extra ? <T style={{ color: C.violet, fontSize: 11.5, marginTop: 1 }}>{info.extra}</T> : null}
          {t.note ? (
            <T style={{ color: C.muted, fontSize: 11.5, marginTop: 1 }} numberOfLines={1}>
              {t.note}
            </T>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-start', maxWidth: 130 }}>
          {info.lines.map((l, i) => (
            <T key={i} style={{ color: l.c, fontWeight: '800', fontSize: 13, textAlign: 'left' }}>
              {hideSigns ? l.t.replace(/^\u200E?[+-]/, '') : l.t}
            </T>
          ))}
        </View>
      </View>
      <View style={S.txActions}>
        {t.type !== 'opening' ? <TouchableOpacity style={S.miniBtn} onPress={() => onEdit(t)}>
          <Ionicons name="create-outline" size={16} color={C.primary} />
          <T style={{ color: C.primary, fontSize: 12, fontWeight: '700' }}>ویرایش</T>
        </TouchableOpacity> : null}
        <TouchableOpacity style={S.miniBtn} onPress={() => onDelete(t)}>
          <Ionicons name="trash-outline" size={16} color={C.red} />
          <T style={{ color: C.red, fontSize: 12, fontWeight: '700' }}>حذف</T>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}


function TabBar({ tab, setTab, onPlus, onManagement, onBackup }) {
  const insets = useSafeAreaInsets();
  const items = [
    { k: 'management', l: 'مدیریت', i: 'menu' },
    { k: 'rep', l: 'گزارشات', i: 'bar-chart' },
    { k: 'home', l: 'خانه', i: 'home' },
    { k: 'backup', l: 'پشتیبان', i: 'cloud-upload' },
    { k: 'set', l: 'تنظیمات', i: 'settings' },
  ];
  return (
    <View style={[S.tabBar, { position: Platform.OS === 'web' ? 'fixed' : 'absolute', left: 12, right: 12, bottom: Platform.OS === 'web' ? 8 : Math.max(insets.bottom, 18) + 12, paddingBottom: 8, paddingTop: 8, marginBottom: 0, borderRadius: 26, borderWidth: 1, borderColor: C.isDark ? 'rgba(71,85,105,0.85)' : 'rgba(255,255,255,0.92)', backgroundColor: C.isDark ? 'rgba(23,32,51,0.92)' : 'rgba(255,255,255,0.88)', shadowColor: '#102A43', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 12 }]}>
      {items.map((it) => {
        const active = it.k === 'management' ? false : tab === it.k;
        return (
          <TouchableOpacity key={it.k} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }} onPress={() => it.k === 'management' ? (onManagement && onManagement()) : it.k === 'backup' ? (onBackup && onBackup()) : setTab(it.k)}>
            <Ionicons name={active ? it.i : it.i + '-outline'} size={23} color={active ? C.primary : '#94A3B8'} />
            <T style={{ fontSize: 10.5, textAlign: 'center', marginTop: 3, color: active ? C.primary : '#94A3B8', fontWeight: active ? '800' : '500' }}>{it.l}</T>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}


function PdfNameDialog({ visible, value, onChange, onCancel, onSave }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', padding: 22 }}>
        <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.border, elevation: 16 }}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 9, marginBottom: 12 }}>
            <Ionicons name="document-text" size={22} color={C.primary} />
            <T style={{ color: C.text, fontSize: 16, fontWeight: '900' }}>نام فایل گزارش</T>
          </View>
          <TextInput value={value} onChangeText={onChange} placeholder="نام فایل PDF" placeholderTextColor={C.muted} autoFocus selectTextOnFocus style={{ borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, color: C.text, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, textAlign: 'right', writingDirection: 'rtl', fontSize: 14 }} />
          <View style={{ flexDirection: ROW, gap: 9, marginTop: 16 }}>
            <Btn label="ذخیره" icon="download-outline" onPress={onSave} style={{ flex: 1 }} />
            <Btn label="انصراف" outline color={C.muted} onPress={onCancel} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}



export { T, Card, Btn, BackButton, Chips, Field, Input, CurrencyPicker, Empty, SectionTitle, ConfirmOverlay, TxItem, TabBar, PdfNameDialog };
