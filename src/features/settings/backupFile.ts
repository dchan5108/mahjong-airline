import { APP_ID } from '../../config/app';
import { repo } from '../../data/repo';
import { createBackup } from '../../domain/backup';
import { todayHK } from '../../domain/dates';

/**
 * 匯出 JSON 備份。iPhone 上優先用分享選單（可存到「檔案」），否則下載。
 * 成功（或已觸發下載）回傳 true；使用者取消分享回傳 false。
 */
export async function exportBackupFile(): Promise<boolean> {
  const backup = createBackup(await repo.readBackupData());
  const name = `${APP_ID}-backup-${todayHK()}.json`;
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      throw error;
    }
  } else {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }
  await repo.updateSettings({ lastBackupAt: Date.now() });
  return true;
}
