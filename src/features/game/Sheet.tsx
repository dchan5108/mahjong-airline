import { t } from '../../content/zh-HK';

/** Bottom sheet 標題列：標題＋關閉（所有牌局 sheet 共用，保持一致）。 */
export function SheetHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sheet-head">
      <h2 className="sheet-title">{title}</h2>
      <button type="button" className="link" onClick={onClose}>
        {t.game.close}
      </button>
    </div>
  );
}
