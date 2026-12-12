import { type ReactNode, useState } from 'react';
import { BookIcon, CalcIcon, HistoryIcon } from '../../components/icons';
import { t } from '../../content/zh-HK';
import { GameHistoryList } from './GameHistory';
import { HelperSheet } from './HelperSheet';
import { QuickCalcSheet } from './QuickCalcSheet';
import { draftToRules, type RulesDraft, type Variant } from './rulesDraft';
import { SheetHead } from './Sheet';
import { useSheet } from './useSheet';

/** 牌局工具掣：圖示＋文字，未開局工具列及牌桌底部列共用。 */
export function ToolButton({
  icon,
  label,
  onClick,
  href,
}: {
  icon: ReactNode;
  label: string;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never })) {
  const body = (
    <>
      {icon}
      <span>{label}</span>
    </>
  );
  return href ? (
    <a className="tool-btn" href={href}>
      {body}
    </a>
  ) : (
    <button type="button" className="tool-btn" onClick={onClick}>
      {body}
    </button>
  );
}

type Tool = 'quick' | 'reference' | 'history';

/**
 * 牌局工具（快速計數、番數表／台數表、過往牌局）的掣及 sheet。
 * 番數表／台數表一撳直達參考表（含牌型圖及賠付表）；香港／台灣及賠付跟隨傳入的規則。
 */
export function useGameTools(draft: RulesDraft) {
  const [open, setOpen] = useState<Tool | null>(null);
  const close = () => setOpen(null);
  const variant: Variant = draft.variant;
  const buttons = {
    quick: <ToolButton icon={<CalcIcon />} label={t.game.quick} onClick={() => setOpen('quick')} />,
    reference: (
      <ToolButton
        icon={<BookIcon />}
        label={t.game.helper.reference[variant]}
        onClick={() => setOpen('reference')}
      />
    ),
    history: (
      <ToolButton
        icon={<HistoryIcon />}
        label={t.game.history.title}
        onClick={() => setOpen('history')}
      />
    ),
  };
  const sheet =
    open === 'quick' ? (
      <QuickCalcSheet initial={draft} onClose={close} />
    ) : open === 'reference' ? (
      <HelperSheet variant={variant} rules={draftToRules(draft)} onClose={close} />
    ) : open === 'history' ? (
      <HistorySheet onClose={close} />
    ) : null;
  return { buttons, sheet };
}

function HistorySheet({ onClose }: { onClose: () => void }) {
  const sheet = useSheet(onClose);
  return (
    <dialog
      ref={sheet.ref}
      className="sheet"
      aria-label={t.game.history.title}
      onClose={sheet.onClose}
    >
      <div className="sheet-body">
        <SheetHead title={t.game.history.title} onClose={sheet.close} />
        <GameHistoryList />
      </div>
    </dialog>
  );
}
