import { useEffect } from 'react';
import { setFormDirty } from '../data/formGuard';

/** 將表單是否有未儲存內容同步到 formGuard；表單卸載時自動清除。 */
export function useFormGuard(formId: string, dirty: boolean): void {
  useEffect(() => {
    setFormDirty(formId, dirty);
    return () => setFormDirty(formId, false);
  }, [formId, dirty]);
}
