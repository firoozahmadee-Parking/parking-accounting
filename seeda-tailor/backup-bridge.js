import { Filesystem, Directory } from '@capacitor/filesystem';

window.SidaBackup = {
  async save({ name, data }) {
    if (!name || typeof data !== 'string') throw new Error('اطلاعات پشتیبان معتبر نیست.');
    if (Filesystem.requestPermissions) {
      const current = await Filesystem.checkPermissions();
      if (current.publicStorage !== 'granted') {
        const requested = await Filesystem.requestPermissions();
        if (requested.publicStorage !== 'granted') {
          throw new Error('اجازهٔ ذخیره‌سازی تلفن داده نشد. از تنظیمات گوشی اجازهٔ فایل‌ها را فعال کن.');
        }
      }
    }
    const path = 'خیاطی سیدا/' + name;
    const result = await Filesystem.writeFile({
      path,
      data,
      directory: Directory.Documents,
      encoding: 'utf8',
      recursive: true
    });
    return result;
  }
};
