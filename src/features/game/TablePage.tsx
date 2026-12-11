import { useRef, useState } from 'react';
import {
  DiceIcon,
  LogIcon,
  MoreIcon,
  PlusIcon,
  SettleIcon,
  SwapIcon,
  UndoIcon,
} from '../../components/icons';
import { SEAT_ANIMALS } from '../../config/mahjong/seats';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import {
  circleWind,
  type Game,
  type GameState,
  type Round,
  replay,
  replaySteps,
  seatOf,
  seatWind,
  tableLayout,
} from '../../domain/mahjong/game';
import { formatMinor } from '../../domain/mahjong/money';
import type { Seat } from '../../domain/mahjong/types';
import { href } from '../../route';
import { DiceSheet } from './Dice';
import { FalseWinSheet } from './FalseWinSheet';
import { ToolButton, useGameTools } from './GameTools';
import { type KeepChoice, NewGameSheet } from './NewGameSheet';
import { draftFromRules } from './rulesDraft';
import { SheetHead } from './Sheet';
import { SwapSheet } from './SwapSheet';
import { rulesSummary, windName } from './summary';
import { useSheet } from './useSheet';
import { WinSheet } from './WinSheet';

const g = t.game;
const tb = g.board;

/** 紀錄文字；名稱按該局當時的座位。 */
function roundText(round: Round, game: Game, before: GameState): string {
  const name = (s: Seat) => game.players[before.playerAt[s]];
  const unit = g.unit[game.rules.variant];
  if (round.kind === 'draw') return tb.logDraw;
  if (round.kind === 'swap') return tb.logSwap(name(round.a), name(round.b));
  if (round.kind === 'falseWin')
    return g.falseWin.log(name(round.seat), g.falseWin.name[game.rules.variant]);
  if (round.kind === 'multiWin')
    return tb.logMulti(round.winners.map((w) => name(w.seat)).join('、'), name(round.discarder));
  return round.selfDraw || round.discarder === undefined
    ? tb.logSelf(name(round.winner), round.points, unit)
    : tb.logWin(name(round.winner), name(round.discarder), round.points, unit);
}

function SeatCard({
  seat,
  game,
  state,
  delta,
  onPick,
}: {
  seat: Seat;
  game: Game;
  state: GameState;
  /** 上一局（食糊／流局）此玩家的收付。 */
  delta: number;
  onPick: (seat: Seat) => void;
}) {
  const player = state.playerAt[seat];
  const score = state.scores[player];
  const isDealer = state.dealer.dealer === seat;
  const wind = windName(seatWind(seat, state.dealer.dealer));
  const fmt = (minor: number) =>
    formatMinor(minor, game.rules.currency, { signed: true, symbol: false });
  return (
    <button
      type="button"
      className="seat"
      data-dealer={isDealer || undefined}
      aria-label={`${wind} ${game.players[player]}${isDealer ? ` ${tb.dealerTag}` : ''} ${fmt(score)}`}
      onClick={() => onPick(seat)}
    >
      <span className="seat-wind">{wind}</span>
      {isDealer && <span className="seat-dealer">{tb.dealerTag}</span>}
      <span className="seat-name">
        <span className="seat-animal">{SEAT_ANIMALS[seat]}</span>
        {game.players[player]}
        {game.me === player && <span className="seat-me">{g.setup.me}</span>}
      </span>
      <strong className={score > 0 ? 'win' : score < 0 ? 'loss' : undefined}>{fmt(score)}</strong>
      <span className="seat-delta">{fmt(delta)}</span>
      <span className="seat-action">{tb.winAction[game.rules.variant]}</span>
    </button>
  );
}

export function Table({ game, onNewGame }: { game: Game; onNewGame: (keep: KeepChoice) => void }) {
  const [winner, setWinner] = useState<Seat | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [newGame, setNewGame] = useState(false);
  const [falseWin, setFalseWin] = useState(false);
  const [dice, setDice] = useState(false);
  const tools = useGameTools(draftFromRules(game.rules));
  /** 頂列「⋯」選單（popover，撳外面自動收埋）。 */
  const menuRef = useRef<HTMLDivElement>(null);
  const fromMenu = (action: () => void) => () => {
    menuRef.current?.hidePopover?.();
    action();
  };
  const state = replay(game);
  const steps = replaySteps(game);
  const layout = tableLayout(game.me === undefined ? undefined : seatOf(state, game.me));
  // 局數跟重播（換位不計局；詐糊按開局選項可能不計局）。
  const log = game.rounds.map((round, i) => {
    const before = steps[i] ?? state;
    return {
      key: i,
      label: round.kind === 'swap' ? '' : tb.round(before.roundNo),
      text: roundText(round, game, before),
    };
  });
  // 上一局收付 = 目前累計 − 該局之前累計（之後的換位不影響分數）。
  const lastIndex = game.rounds.findLastIndex((r) => r.kind !== 'swap');
  const beforeLast = steps[lastIndex]?.scores ?? state.scores;
  const card = (seat: Seat) => {
    const player = state.playerAt[seat];
    return (
      <SeatCard
        seat={seat}
        game={game}
        state={state}
        delta={state.scores[player] - beforeLast[player]}
        onPick={setWinner}
      />
    );
  };

  return (
    <main className="page game-ui game-table-page">
      <header className="table-bar">
        <div className="table-heading">
          <h1 className="table-title">{g.title}</h1>
          <span className="table-pill">{rulesSummary(game.rules)}</span>
        </div>
        <button
          type="button"
          className="table-chip"
          aria-label={tb.more}
          popoverTarget="table-menu"
        >
          <MoreIcon />
        </button>
        <div id="table-menu" ref={menuRef} popover="auto" className="table-menu">
          <button
            type="button"
            disabled={!game.rounds.length}
            onClick={fromMenu(() => {
              if (confirm(tb.undoConfirm)) void repo.undoLastRound(game.id);
            })}
          >
            <UndoIcon />
            {tb.undo}
          </button>
          <button type="button" onClick={fromMenu(() => setSwapping(true))}>
            <SwapIcon />
            {tb.swap}
          </button>
          <button type="button" onClick={fromMenu(() => setNewGame(true))}>
            <PlusIcon />
            {g.newGame.confirm}
          </button>
        </div>
      </header>

      <div className="felt-grid">
        <div className="felt-top">{card(layout.top)}</div>
        <div className="felt-left">{card(layout.left)}</div>
        <div className="felt-center">
          <strong>
            {g.circle(windName(circleWind(state)))}{' '}
            <span className="felt-round">{tb.round(state.roundNo)}</span>
          </strong>
          {state.dealer.streak > 0 && (
            <span className="table-pill">{tb.streak(state.dealer.streak)}</span>
          )}
          <div className="felt-actions">
            <button
              type="button"
              className="table-chip felt-action"
              onClick={() => repo.addRound(game.id, { kind: 'draw' })}
            >
              {tb.draw}
            </button>
            <button
              type="button"
              className="table-chip felt-action"
              onClick={() => setFalseWin(true)}
            >
              {g.falseWin.name[game.rules.variant]}
            </button>
          </div>
          <button type="button" className="table-chip" onClick={() => setDice(true)}>
            <DiceIcon />
            {g.dice.roll}
          </button>
        </div>
        <div className="felt-right">{card(layout.right)}</div>
        <div className="felt-bottom">{card(layout.bottom)}</div>
      </div>

      <nav className="tool-row" aria-label={g.tools}>
        <ToolButton icon={<LogIcon />} label={tb.log} onClick={() => setShowLog(true)} />
        {tools.buttons.quick}
        {tools.buttons.reference}
        <ToolButton icon={<SettleIcon />} label={tb.settle} href={href('game/settle')} />
      </nav>

      {showLog && (
        <LogSheet
          summary={rulesSummary(game.rules)}
          log={log.reverse()}
          onClose={() => setShowLog(false)}
        />
      )}
      {newGame && <NewGameSheet onConfirm={onNewGame} onClose={() => setNewGame(false)} />}
      {tools.sheet}
      {falseWin && <FalseWinSheet game={game} state={state} onClose={() => setFalseWin(false)} />}
      {dice && (
        <DiceSheet
          dealer={state.dealer.dealer}
          label={(seat) =>
            g.dice.breakFrom(
              windName(seatWind(seat, state.dealer.dealer)),
              game.players[state.playerAt[seat]],
            )
          }
          onClose={() => setDice(false)}
        />
      )}
      {swapping && <SwapSheet game={game} state={state} onClose={() => setSwapping(false)} />}
      {winner !== null && (
        <WinSheet game={game} state={state} winner={winner} onClose={() => setWinner(null)} />
      )}
    </main>
  );
}

/** 本場紀錄（由底部快捷列打開）。 */
function LogSheet({
  summary,
  log,
  onClose,
}: {
  summary: string;
  log: { key: number; label: string; text: string }[];
  onClose: () => void;
}) {
  const sheet = useSheet(onClose);
  return (
    <dialog ref={sheet.ref} className="sheet" aria-label={tb.log} onClose={sheet.onClose}>
      <div className="sheet-body">
        <SheetHead title={tb.log} onClose={sheet.close} />
        <p className="muted">{summary}</p>
        {log.length ? (
          <ol className="list game-log">
            {log.map((entry) => (
              <li key={entry.key} className="game-log-row">
                <span>
                  {entry.label} {entry.text}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">{tb.logEmpty}</p>
        )}
      </div>
    </dialog>
  );
}
