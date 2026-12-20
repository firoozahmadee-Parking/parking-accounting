import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, ROW } from '../constants';
import { T } from '../components';

const chapters = [
  { title: 'مدیریت کاربران و یوزرها', icon: 'people-outline', points: [
    'ایجاد حساب کاربری با ایمیل و رمز عبور؛ ثبت‌نام عمومی تنها پس از فعال‌شدن سیاست تأیید مدیر مجاز است.',
    'مشاهده فهرست کاربران، جست‌وجو و بررسی وضعیت هر حساب.',
    'تعیین نقش و سطح دسترسی؛ مدیر اصلی و کاربر عادی نباید دسترسی یکسان داشته باشند.',
    'فعال یا غیرفعال‌کردن حساب و تعیین تاریخ شروع، پایان و تمدید اعتبار.',
    'راهنمای بازیابی رمز عبور از مسیر امن؛ مدیر نباید رمز فعلی کاربران را مشاهده کند.',
    'حذف حساب فقط با تأیید هویت، هشدار روشن و رعایت سیاست نگهداری/بازیابی اطلاعات.',
    'اطلاعات مالی هر کاربر باید جدا و فقط در اختیار صاحب حساب و نقش‌های مجاز باشد.'
  ]},
  { title: 'امنیت حساب مدیر', icon: 'shield-checkmark-outline', points: [
    'برای حساب مدیر از رمز قوی و منحصربه‌فرد استفاده کنید.',
    'ایمیل حساب را به‌روز نگه دارید و پیام‌های تأیید تغییر ایمیل را بررسی کنید.',
    'رمز عبور را با هیچ‌کس به اشتراک نگذارید و آن را در برنامه قابل مشاهده یا ذخیره متنی نکنید.'
  ]},
  { title: 'پشتیبان‌گیری و بازیابی', icon: 'cloud-upload-outline', points: [
    'پشتیبان ابری به حساب واردشده تعلق دارد؛ پیش از بازیابی، تاریخ و محتوای نسخه را بررسی کنید.',
    'ذخیره خودکار فقط زمانی انجام می‌شود که برنامه فعال و اتصال اینترنت در دسترس باشد.',
    'پیش از حذف حساب یا تغییرات مهم، نسخه پشتیبان تازه تهیه کنید.'
  ]},
  { title: 'اعتبار و دسترسی کاربران', icon: 'calendar-outline', points: [
    'برای هر کاربر تاریخ اعتبار و وضعیت فعال/غیرفعال تعریف می‌شود.',
    'پس از پایان اعتبار، دسترسی باید طبق سیاست مدیر محدود شود؛ داده‌ها نباید خودکار پاک شوند.',
    'تمدید اعتبار باید ثبت و قابل پیگیری باشد.'
  ]},
  { title: 'اطلاعات مالی و محرمانگی', icon: 'lock-closed-outline', points: [
    'اطلاعات مالی کاربران محرمانه است و نباید بین حساب‌ها مخلوط شود.',
    'هر کاربر فقط داده‌های متعلق به حساب خودش را مشاهده و تغییر دهد.',
    'دسترسی مدیریتی به اطلاعات مالی باید محدود، مجاز و قابل ثبت باشد.'
  ]},
  { title: 'تنظیمات برنامه', icon: 'settings-outline', points: [
    'نام شرکت، زبان، واحد پول، شیوه نمایش ارقام و ظاهر برنامه از تنظیمات مدیریت می‌شوند.',
    'پس از تغییر تنظیمات مهم، ذخیره‌شدن آن‌ها را بررسی کنید.'
  ]},
  { title: 'راهنمای خطاها', icon: 'help-circle-outline', points: [
    'در صورت مشکل ورود، ایمیل، رمز عبور و اتصال اینترنت را بررسی کنید.',
    'اگر وضعیت پشتیبان نامشخص است، از حذف یا جایگزینی اطلاعات خودداری کنید تا نسخه موجود بررسی شود.',
    'پیام خطا و زمان وقوع آن را برای بررسی فنی نگه دارید.'
  ]}
];

function GuideScreen({ onBack }) {
  const [opened, setOpened] = useState(0);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: ROW, alignItems: 'center', paddingHorizontal: 15, paddingVertical: 13, borderBottomWidth: 1, borderColor: C.border }}>
        <TouchableOpacity onPress={onBack} style={{ padding: 7 }}><Ionicons name="arrow-forward" size={23} color={C.primary} /></TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T style={{ fontSize: 17, fontWeight: '900', color: C.text }}>راهنمای مدیریت حسابداری آسان</T>
          <T style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>کتابچه راهنمای مدیر</T>
        </View>
        <Ionicons name="book-outline" size={23} color={C.primary} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 13, paddingBottom: 35 }}>
        <View style={{ backgroundColor: C.primarySoft, padding: 14, borderRadius: 14, marginBottom: 12 }}>
          <T style={{ color: C.text, fontSize: 13, lineHeight: 23, textAlign: 'right' }}>این راهنما برای آشنایی مدیر با امکانات و اصول امنیتی برنامه است. فقط قابلیت‌هایی که واقعاً در نسخه برنامه فعال و آزمایش شده‌اند، آماده استفاده محسوب می‌شوند؛ موارد در حال توسعه در این راهنما به‌عنوان امکانات قطعی معرفی نشده‌اند.</T>
        </View>
        {chapters.map((chapter, index) => {
          const active = opened === index;
          return (
            <View key={chapter.title} style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 14, marginBottom: 9, overflow: 'hidden' }}>
              <TouchableOpacity onPress={() => setOpened(active ? -1 : index)} activeOpacity={0.75} style={{ flexDirection: ROW, alignItems: 'center', padding: 13, gap: 10 }}>
                <Ionicons name={chapter.icon} size={22} color={C.primary} />
                <T style={{ flex: 1, color: C.text, fontSize: 13, fontWeight: '900', textAlign: 'right' }}>{chapter.title}</T>
                <Ionicons name={active ? 'chevron-up' : 'chevron-down'} size={19} color={C.muted} />
              </TouchableOpacity>
              {active ? <View style={{ paddingHorizontal: 14, paddingBottom: 13, borderTopWidth: 1, borderColor: C.border }}>
                {chapter.points.map((point, i) => (
                  <View key={i} style={{ flexDirection: ROW, alignItems: 'flex-start', marginTop: 10, gap: 8 }}>
                    <T style={{ color: C.primary, fontWeight: '900' }}>•</T>
                    <T style={{ flex: 1, color: C.text, fontSize: 12, lineHeight: 22, textAlign: 'right' }}>{point}</T>
                  </View>
                ))}
              </View> : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
export { GuideScreen };
