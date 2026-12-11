import { useEffect, useRef, useState } from 'react';
import { CalcIcon, LogIcon, SettleIcon, SwapIcon, UndoIcon } from '../../components/icons';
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
import { QuickCalcSheet } from './QuickCalcSheet';
import { draftFromRules } from './rulesDraft';
import { SwapSheet } from './SwapSheet';
import { rulesSummary, windName } from './summary';
import { WinSheet } from './WinSheet';

const g = t.game;
const tb = g.board;

/** 紀錄文字；名稱按該局當時的座位。 */
function roundText(round: Round, game: Game, before: GameState): string {
  const name = (s: Seat) => game.players[before.playerAt[s]];
  const unit = g.unit[game.rules.variant];
  if (round.kind === 'draw') return tb.logDraw;
  if (round.kind === 'swap') return tb.logSwap(name(round.a), name(round.b));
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
  onPick,
}: {
  seat: Seat;
  game: Game;
  state: GameState;
  onPick: (seat: Seat) => void;
}) {
  const player = state.playerAt[seat];
  const score = state.scores[player];
  const isDealer = state.dealer.dealer === seat;
  return (
    <button
      type="button"
      className="seat"
      data-dealer={isDealer || undefined}
      onClick={() => onPick(seat)}
    >
      <span className="seat-name">
        {windName(seatWind(seat, state.dealer.dealer))} {game.players[player]}
        {game.me === player && <span className="seat-me">{g.setup.me}</span>}
      </span>
      <strong className={score > 0 ? 'win' : score < 0 ? 'loss' : 'muted'}>
        {formatMinor(score, game.rules.currency, { signed: true, symbol: false })}
      </strong>
      <span className="seat-tag">
        {isDealer &&
          (state.dealer.streak
            ? `${tb.dealerTag} · ${tb.streak(state.dealer.streak)}`
            : tb.dealerTag)}
      </span>
    </button>
  );
}

export function Table({ game }: { game: Game }) {
  const [winner, setWinner] = useState<Seat | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [quick, setQuick] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const state = replay(game);
  const steps = replaySteps(game);
  const layout = tableLayout(game.me === undefined ? undefined : seatOf(state, game.me));
  // 局數只計食糊及流局，不計換位。
  let no = 0;
  const log = game.rounds.map((round, i) => {
    if (round.kind !== 'swap') no++;
    const before = steps[i] ?? state;
    return {
      key: i,
      label: round.kind === 'swap' ? '' : tb.round(no),
      text: roundText(round, game, before),
    };
  });
  const card = (seat: Seat) => (
    <SeatCard seat={seat} game={game} state={state} onPick={setWinner} />
  );

  return (
    <main className="page game-ui game-table-page">
      <nav className="game-panel" aria-label={g.title}>
        <button
          type="button"
          disabled={!game.rounds.length}
          onClick={() => {
            if (confirm(tb.undoConfirm)) void repo.undoLastRound(game.id);
          }}
        >
          <UndoIcon />
          {tb.undo}
        </button>
        <button type="button" onClick={() => setSwapping(true)}>
          <SwapIcon />
          {tb.swap}
        </button>
        <button type="button" onClick={() => setQuick(true)}>
          <CalcIcon />
          {g.quick}
        </button>
        <button type="button" onClick={() => setShowLog(true)}>
          <LogIcon />
          {tb.log}
        </button>
        <a href={href('game/settle')}>
          <SettleIcon />
          {tb.settle}
        </a>
      </nav>

      <div className="felt">
        <div className="felt-grid">
          <div className="felt-top">{card(layout.top)}</div>
          <div className="felt-left">{card(layout.left)}</div>
          <div className="felt-center">
            <strong>{g.circle(windName(circleWind(state)))}</strong>
            <span>{tb.round(state.roundNo)}</span>
            <button
              type="button"
              className="btn felt-btn"
              onClick={() => repo.addRound(game.id, { kind: 'draw' })}
            >
              {tb.draw}
            </button>
          </div>
          <div className="felt-right">{card(layout.right)}</div>
          <div className="felt-bottom">{card(layout.bottom)}</div>
        </div>
      </div>

      {showLog && (
        <LogSheet
          summary={rulesSummary(game.rules)}
          log={log.reverse()}
          onClose={() => setShowLog(false)}
        />
      )}
      {quick && (
        <QuickCalcSheet initial={draftFromRules(game.rules)} onClose={() => setQuick(false)} />
      )}
      {swapping && <SwapSheet game={game} state={state} onClose={() => setSwapping(false)} />}
      {winner !== null && (
        <WinSheet game={game} state={state} winner={winner} onClose={() => setWinner(null)} />
      )}
    </main>
  );
}

/** 本場紀錄（收埋喺功能面板）。 */
function LogSheet({
  summary,
  log,
  onClose,
}: {
  summary: string;
  log: { key: number; label: string; text: string }[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={tb.log} onClose={onClose}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 className="sheet-title">{tb.log}</h2>
          <button type="button" className="link" onClick={() => ref.current?.close()}>
            {g.close}
          </button>
        </div>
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
