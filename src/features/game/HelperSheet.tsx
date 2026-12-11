import { useState } from 'react';
import { HK_FAN_GROUPS, HK_FAN_ITEMS } from '../../config/mahjong/hkFan';
import { HK_TILE_EXAMPLES, TW_TILE_EXAMPLES } from '../../config/mahjong/tileExamples';
import { TW_TAI_GROUPS, TW_TAI_ITEMS } from '../../config/mahjong/twTai';
import { t } from '../../content/zh-HK';
import {
  blockedItems,
  type HelperItem,
  type HelperSelection,
  helperTotal,
} from '../../domain/mahjong/helper';
import { Segmented, Stepper } from './controls';
import type { Variant } from './rulesDraft';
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
 * 計番／計台助手；「參考表」為同一份資料的唯讀模式。
 * onApply：帶入合計（食糊表格、快速計數）。
 */
export function HelperSheet({
  variant,
  onApply,
  onClose,
}: {
  variant: Variant;
  onApply?: (points: number) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'calc' | 'ref'>(onApply ? 'calc' : 'ref');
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
        <div className="sheet-head">
          <h2 className="sheet-title">
            {mode === 'calc' ? h.title[variant] : h.reference[variant]}
          </h2>
          <button type="button" className="link" onClick={() => sheet.close()}>
            {t.game.close}
          </button>
        </div>
        <Segmented
          label={h.title[variant]}
          value={mode}
          options={[
            { value: 'calc', label: h.modeCalc },
            { value: 'ref', label: h.modeRef },
          ]}
          onChange={setMode}
        />
        {groups.map((group) => (
          <section key={group} className="helper-group" aria-label={groupNames[group]}>
            <h3 className="stepper-label">{groupNames[group]}</h3>
            <ul className="list card helper-list">
              {items
                .filter((item) => item.group === group)
                .map((item) => {
                  const count = selection[item.id] ?? 0;
                  const by = blocked.get(item.id);
                  const note = by ? h.blockedBy(names[by] ?? '') : notes[item.id];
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
        <p className="muted game-detail">{h.source[variant]}</p>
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
