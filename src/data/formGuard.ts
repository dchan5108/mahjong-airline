/**
 * 記錄是否有未儲存的表單。PWA 更新前檢查，避免 reload 令輸入內容遺失。
 * 以表單 id 計算，容許多個表單同時存在。
 */
const dirtyForms = new Set<string>();

export function setFormDirty(formId: string, dirty: boolean): void {
  if (dirty) dirtyForms.add(formId);
  else dirtyForms.delete(formId);
}

export function hasUnsavedForm(): boolean {
  return dirtyForms.size > 0;
}
