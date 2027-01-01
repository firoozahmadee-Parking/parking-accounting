import { Filesystem, Directory } from '@capacitor/filesystem';

window.SidaBackup = {
  async save({ name, data }) {
    if (!name || typeof data !== 'string') throw new Error('اطلاعات پشتیبان معتبر نیست.');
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
