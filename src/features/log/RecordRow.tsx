import { MahjongTile, type TileFace } from '../../components/TicketArt';
import { t } from '../../content/zh-HK';
import { signedAmount } from '../../domain/calc';
import { formatHKD } from '../../domain/money';
import type { MahjongRecord, ResultType } from '../../domain/types';

const RESULT_TILE: Record<ResultType, TileFace> = { loss: 'red', win: 'green', draw: 'white' };
const ROW_TILE_HEIGHT = 34;

export function amountClass(cents: number): string {
  return cents < 0 ? 'loss' : cents > 0 ? 'win' : '';
}

/** 首頁「最近紀錄」及記帳頁共用。有 onSelect 時可點擊修改。 */
export function RecordRow({
  record,
  onSelect,
}: {
  record: MahjongRecord;
  onSelect?: (record: MahjongRecord) => void;
}) {
  const amount = signedAmount(record);
  const content = (
    <>
      <span className="row-tile">
        <MahjongTile face={RESULT_TILE[record.result]} height={ROW_TILE_HEIGHT} />
        <span className="sr-only">{t.result[record.result]}</span>
      </span>
      <span>
        {record.date}
        {record.note && <span className="muted"> · {record.note}</span>}
      </span>
      <span className={amountClass(amount)}>{formatHKD(amount, { signed: true })}</span>
    </>
  );
  return onSelect ? (
    <button type="button" className="list-row" onClick={() => onSelect(record)}>
      {content}
    </button>
  ) : (
    <div className="list-row">{content}</div>
  );
}
