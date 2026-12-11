import type { MahjongCurrency } from '../../config/mahjong/currency';
import { t } from '../../content/zh-HK';
import { formatMinor } from '../../domain/mahjong/money';
import { type Deltas, SEATS, type Seat } from '../../domain/mahjong/types';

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

/** 確認前預覽四家收付（食糊、詐糊共用）；deltas = null 時顯示「—」。 */
export function DeltaPreview({
  name,
  deltas,
  currency,
}: {
  name: (seat: Seat) => string;
  deltas: Deltas | null;
  currency: MahjongCurrency;
}) {
  return (
    <dl className="sheet-preview">
      {SEATS.map((seat) => {
        const d = deltas?.[seat] ?? 0;
        return (
          <div key={seat}>
            <dt>{name(seat)}</dt>
            <dd className={d > 0 ? 'win' : d < 0 ? 'loss' : 'muted'}>
              {deltas ? formatMinor(d, currency, { signed: true }) : '—'}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
