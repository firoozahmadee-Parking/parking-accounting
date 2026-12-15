import { C, ROW } from './constants';

const S = {};
function refreshStyles() {
  Object.assign(S, {
    card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, shadowColor: C.primaryDark, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
    btn: { flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12, shadowColor: C.primaryDark, shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
    chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, shadowColor: C.primaryDark, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.isDark ? '#0F1A2B' : '#F8FAFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.text, textAlign: 'right', writingDirection: 'rtl' },
    overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.62)', justifyContent: 'center', padding: 24, zIndex: 100, elevation: 100 },
    dialog: { backgroundColor: C.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: C.border },
    sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 30, borderTopWidth: 1, borderColor: C.border },
    sheetItem: { width: '48%', borderRadius: 16, padding: 14, alignItems: 'flex-end', borderWidth: 1, borderColor: C.border, shadowColor: C.primaryDark, shadowOpacity: 0.14, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
    hero: { backgroundColor: C.primary, paddingHorizontal: 18, paddingBottom: 30, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden', shadowColor: C.primaryDark, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 9 },
    heroIdentity: { flexDirection: ROW, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    heroTitleWrap: { flex: 1, alignItems: 'flex-end' },
    datePill: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
    logo: { width: 112, height: 102, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.17)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', shadowColor: '#071D50', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6 },
    logoGlow: { position: 'absolute', width: 68, height: 9, borderRadius: 20, bottom: 12, backgroundColor: 'rgba(255,255,255,0.18)' },
    bismillah: { color: '#EAF1FF', fontSize: 15, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
    totalBox: { marginTop: 18, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 16, padding: 14 },
    smallIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    quick: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.border, shadowColor: C.primaryDark, shadowOpacity: 0.14, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
    txItem: { backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
    txIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    txActions: { flexDirection: ROW, gap: 10, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: C.border },
    miniBtn: { flexDirection: ROW, alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, shadowColor: C.primaryDark, shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    pageHead: { backgroundColor: C.primary, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, gap: 6 },
    pageTitle: { color: '#fff', fontSize: 21, fontWeight: '800' },
    searchBox: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, marginTop: 6, borderWidth: 1, borderColor: C.border },
    tabBar: { flexDirection: ROW, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.border, paddingTop: 6, alignItems: 'center', shadowColor: C.primaryDark, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: -3 }, elevation: 8 },
    fab: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', marginTop: -26, borderWidth: 4, borderColor: C.card, shadowColor: C.primary, shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
    formHead: { flexDirection: ROW, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 14 },
    closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', shadowColor: '#0B1E4B', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
    seg: { flex: 1, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card, borderRadius: 12, paddingVertical: 9, alignItems: 'center', gap: 3, shadowColor: C.primaryDark, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    stepBtn: { width: 40, height: 44, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', shadowColor: C.primaryDark, shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    preview: { color: C.primary, fontSize: 12.5, marginTop: 4, fontWeight: '700' },
    rateBox: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: C.violetSoft, borderRadius: 12, padding: 12, marginBottom: 14 },
    errBox: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: C.redSoft, borderRadius: 12, padding: 12, marginTop: 12 },
    barBg: { height: 8, borderRadius: 4, backgroundColor: C.border, marginTop: 5, overflow: 'hidden' },
    tag: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: C.primarySoft, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
    toast: { position: 'absolute', left: 16, right: 16, bottom: 96, flexDirection: ROW, alignItems: 'center', gap: 8, borderRadius: 14, padding: 14, zIndex: 200, elevation: 200 },
  });
}
refreshStyles();

export { S, refreshStyles };
