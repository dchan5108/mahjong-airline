import { useRegisterSW } from 'virtual:pwa-register/react';
import { useState } from 'react';
import { t } from '../content/zh-HK';
import { hasUnsavedForm } from '../data/formGuard';

/** 有新版本時由使用者決定何時更新；有未儲存表單時不 reload。 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const [blocked, setBlocked] = useState(false);

  if (!needRefresh) return null;

  const onUpdate = () => {
    if (hasUnsavedForm()) {
      setBlocked(true);
      return;
    }
    void updateServiceWorker(true);
  };

  return (
    <div className="update-banner" role="status">
      <span>{blocked ? t.update.unsavedForm : t.update.available}</span>
      <button type="button" className="btn primary" onClick={onUpdate}>
        {t.update.reload}
      </button>
    </div>
  );
}
