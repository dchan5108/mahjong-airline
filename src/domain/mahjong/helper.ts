/**
 * 計番／計台助手：按勾選合計番（台）數，並找出因互斥而不可選的項目。
 * 番種資料在 config/mahjong/hkFan.ts、twTai.ts；只收錄 docs/phase0/v1-design.md §3.3、§3.4 已核實的內容。
 */

export interface HelperItem {
  id: string;
  points: number;
  group: string;
  /** 可重複計算的上限（例如三元牌每副 1 台）；未設定 = 1。 */
  max?: number;
  /** 互斥：揀咗其中一個，另一個不可選（雙向）。 */
  excludes?: readonly string[];
  /** 已包含（例如槓上開花已包括自摸）：同互斥一樣不可同時揀，但提示「已計入」。 */
  includes?: readonly string[];
  /** 揀咗此項時，整組不再計（例如例牌不加風、三元、花番）。 */
  blocksGroups?: readonly string[];
  /** 枱規各異，須標示 ⚠️。 */
  warn?: boolean;
}

/** 已揀項目 → 次數（0 或不存在 = 未揀）。 */
export type HelperSelection = Readonly<Record<string, number>>;

export function helperTotal(items: readonly HelperItem[], selection: HelperSelection): number {
  return items.reduce((sum, item) => sum + item.points * (selection[item.id] ?? 0), 0);
}

/** 不可選的項目 → 令佢不可選的已揀項目 id。已揀項目本身不會被封鎖。 */
export function blockedItems(
  items: readonly HelperItem[],
  selection: HelperSelection,
): Map<string, string> {
  const blocked = new Map<string, string>();
  const chosen = items.filter((i) => (selection[i.id] ?? 0) > 0);
  for (const item of items) {
    if ((selection[item.id] ?? 0) > 0) continue;
    const by = chosen.find(
      (c) =>
        c.excludes?.includes(item.id) ||
        item.excludes?.includes(c.id) ||
        c.includes?.includes(item.id) ||
        item.includes?.includes(c.id) ||
        c.blocksGroups?.includes(item.group) ||
        (item.blocksGroups ?? []).some((g) => g === c.group),
    );
    if (by) blocked.set(item.id, by.id);
  }
  return blocked;
}

/**
 * 不可選的原因：by 已包含 blocked（或 by 係例牌，整組不再計）= 'included'；
 * 其他（互斥、或 blocked 包含／整組封鎖 by）= 'exclusive'。
 */
export function blockReason(
  items: readonly HelperItem[],
  blockedId: string,
  byId: string,
): 'included' | 'exclusive' {
  const by = items.find((i) => i.id === byId);
  const blocked = items.find((i) => i.id === blockedId);
  if (by?.includes?.includes(blockedId)) return 'included';
  if (blocked && by?.blocksGroups?.includes(blocked.group)) return 'included';
  return 'exclusive';
}
