import { useState } from 'react';
import { HK_FAN_GROUPS, HK_FAN_ITEMS } from '../../config/mahjong/hkFan';
import { HK_TILE_EXAMPLES, TW_TILE_EXAMPLES } from '../../config/mahjong/tileExamples';
import { TW_TAI_GROUPS, TW_TAI_ITEMS } from '../../config/mahjong/twTai';
import { t } from '../../content/zh-HK';
import type { GameRules } from '../../domain/mahjong/game';
import {
  blockedItems,
  blockReason,
  type HelperItem,
  type HelperSelection,
  helperTotal,
} from '../../domain/mahjong/helper';
import { Segmented, Stepper } from './controls';
import { PayoutTable } from './RulesForm';
import type { Variant } from './rulesDraft';
import { SheetHead } from './Sheet';
import { TileRow } from './TileRow';
import { useSheet } from './useSheet';

const h = t.game.helper;

const DATA: Record<
  Variant,
  {
    groups: readonly string[];
    items: readonly HelperItem[];
    examples: Readonly<Record<string, string>>;
  }
> = {
  hk: { groups: HK_FAN_GROUPS, items: HK_FAN_ITEMS, examples: HK_TILE_EXAMPLES },
  tw: { groups: TW_TAI_GROUPS, items: TW_TAI_ITEMS, examples: TW_TILE_EXAMPLES },
};

/**
 * 計番／計台助手；「參考表」為同一份資料的唯讀模式；「賠付表」按傳入規則列出每番／台收付。
 * onApply：帶入合計（食糊表格、快速計數）。rules：目前牌局或開局揀緊的規則（無效時唔顯示賠付表）。
 */
export function HelperSheet({
  variant,
  rules,
  onApply,
  onClose,
}: {
  variant: Variant;
  rules?: GameRules | null;
  onApply?: (points: number) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'calc' | 'ref' | 'pay'>(onApply ? 'calc' : 'ref');
  const [selection, setSelection] = useState<HelperSelection>({});
  const sheet = useSheet(onClose);

  const { groups, items, examples } = DATA[variant];
  const names: Record<string, string> = h.names[variant];
  const notes = h.notes[variant];
  const groupNames: Record<string, string> = h.groups[variant];
  const unit = t.game.unit[variant];
  const total = helperTotal(items, selection);
  const blocked = blockedItems(items, selection);
  const set = (id: string, count: number) => setSelection({ ...selection, [id]: count });

  return (
    <dialog ref={sheet.ref} className="sheet" aria-label={h.title[variant]} onClose={sheet.onClose}>
      <div className="sheet-body">
        <SheetHead
          title={
            mode === 'calc'
              ? h.title[variant]
              : mode === 'pay'
                ? t.game.table.title
                : h.reference[variant]
          }
          onClose={sheet.close}
        />
        <Segmented
          label={h.title[variant]}
          value={mode}
          options={[
            { value: 'calc', label: h.modeCalc },
            { value: 'ref', label: h.modeRef },
            ...(rules ? [{ value: 'pay' as const, label: t.game.table.title }] : []),
          ]}
          onChange={setMode}
        />
        {mode === 'pay' && rules && <PayoutTable rules={rules} />}
        {mode !== 'pay' &&
          groups.map((group) => (
            <section key={group} className="helper-group" aria-label={groupNames[group]}>
              <h3 className="stepper-label">{groupNames[group]}</h3>
              <ul className="list card helper-list">
                {items
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const count = selection[item.id] ?? 0;
                    const by = blocked.get(item.id);
                    const note = by
                      ? blockReason(items, item.id, by) === 'included'
                        ? h.blockedBy(names[by] ?? '')
                        : h.exclusiveWith(names[by] ?? '')
                      : notes[item.id];
                    const label = (
                      <span className="helper-name">
                        <span>
                          {names[item.id]}
                          {item.warn && <span className="helper-warn"> {h.warn}</span>}
                        </span>
                        {note && <span className="muted">{note}</span>}
                      </span>
                    );
                    return (
                      <li key={item.id} className="helper-row">
                        {mode === 'ref' ? (
                          <div className="helper-item">
                            <span className="helper-name">
                              {label}
                              {examples[item.id] && (
                                <TileRow
                                  example={examples[item.id] ?? ''}
                                  label={t.game.tiles.example(names[item.id] ?? '')}
                                />
                              )}
                            </span>
                          </div>
                        ) : (item.max ?? 1) > 1 ? (
                          <div className="helper-item">
                            {label}
                            <Stepper
                              label={names[item.id] ?? ''}
                              value={count}
                              min={0}
                              max={by ? count : (item.max ?? 1)}
                              onChange={(v) => set(item.id, v)}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="helper-item"
                            aria-pressed={count > 0}
                            disabled={!!by}
                            onClick={() => set(item.id, count > 0 ? 0 : 1)}
                          >
                            {label}
                          </button>
                        )}
                        <strong className="helper-points">{item.points}</strong>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        {mode !== 'pay' && <p className="muted game-detail">{h.source[variant]}</p>}
        {mode === 'calc' && (
          <div className="helper-footer">
            <strong>{h.total(total, unit)}</strong>
            <button type="button" className="btn" onClick={() => setSelection({})}>
              {h.clear}
            </button>
            {onApply && (
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  onApply(total);
                  sheet.close();
                }}
              >
                {h.apply}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
