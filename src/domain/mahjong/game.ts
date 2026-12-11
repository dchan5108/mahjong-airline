/**
 * 四人牌局：每局只儲存輸入及收付，莊家、連莊、圈風及累計輸贏全部由重播得出。
 * 撤銷上一局 = 刪除最後一局再重播。
 */
import type { MahjongCurrency } from '../../config/mahjong/currency';
import type { HkStakeId } from '../../config/mahjong/hk';
import { isBalanced, nextSeat, type RoundOutcome, zeroDeltas } from './common';
import { type HkRules, hkMultiPayout, hkNextDealer, hkPayout } from './hk';
import { type TwRules, twNextDealer, twPayout } from './tw';
import type { DealerState, Deltas, PayError, Seat } from './types';

export type GameRules =
  | { variant: 'hk'; currency: MahjongCurrency; stake: HkStakeId | 'custom'; hk: HkRules }
  | { variant: 'tw'; currency: MahjongCurrency; tw: TwRules };

/** points = 番（香港）或台（台灣）。 */
export type RoundInput =
  | { kind: 'win'; winner: Seat; selfDraw: boolean; discarder?: Seat; points: number }
  | { kind: 'multiWin'; discarder: Seat; winners: { seat: Seat; points: number }[] }
  | { kind: 'draw' };

export type Round = RoundInput & { deltas: Deltas };

export type Players = [string, string, string, string];

export interface Game {
  id: string;
  status: 'active' | 'finished';
  rules: GameRules;
  players: Players;
  /** 使用者本人的座位（選填）。 */
  me?: Seat;
  initialDealer: Seat;
  rounds: Round[];
  createdAt: number;
  updatedAt: number;
  finishedAt?: number;
}

export interface GameState {
  scores: Deltas;
  dealer: DealerState;
  /** 換莊次數；圈風 = floor(passes / 4) % 4（0 = 東圈）。 */
  passes: number;
  /** 下一局的局數（由 1 起）。 */
  roundNo: number;
}

export const initialGameState = (initialDealer: Seat): GameState => ({
  scores: zeroDeltas(),
  dealer: { dealer: initialDealer, streak: 0 },
  passes: 0,
  roundNo: 1,
});

/** 座位相對莊家的風位：0 東、1 南、2 西、3 北（莊家永遠是東）。 */
export const seatWind = (seat: Seat, dealer: Seat): number => (seat - dealer + 4) % 4;
export const circleWind = (state: GameState): number => Math.floor(state.passes / 4) % 4;

function outcomeOf(round: RoundInput): RoundOutcome {
  if (round.kind === 'draw') return { kind: 'draw' };
  if (round.kind === 'win') return { kind: 'win', winners: [round.winner] };
  return { kind: 'win', winners: round.winners.map((w) => w.seat) };
}

export function applyRound(rules: GameRules, state: GameState, round: Round): GameState {
  const outcome = outcomeOf(round);
  const dealer =
    rules.variant === 'hk'
      ? hkNextDealer(rules.hk, state.dealer, outcome)
      : twNextDealer(state.dealer, outcome);
  return {
    scores: state.scores.map((v, i) => v + (round.deltas[i] ?? 0)) as Deltas,
    dealer,
    passes: state.passes + (dealer.dealer === state.dealer.dealer ? 0 : 1),
    roundNo: state.roundNo + 1,
  };
}

export function replay(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>): GameState {
  return game.rounds.reduce(
    (state, round) => applyRound(game.rules, state, round),
    initialGameState(game.initialDealer),
  );
}

export type ScoreResult = { ok: true; round: Round } | { ok: false; error: PayError };

/** 按目前莊家狀態計算一局；結果一定加總為 0。 */
export function scoreRound(rules: GameRules, state: GameState, input: RoundInput): ScoreResult {
  const { dealer, streak } = state.dealer;
  if (input.kind === 'draw') return { ok: true, round: { kind: 'draw', deltas: zeroDeltas() } };
  let result: ReturnType<typeof hkPayout>;
  if (input.kind === 'multiWin') {
    if (rules.variant !== 'hk') return { ok: false, error: 'multiWinNotAllowed' };
    result = hkMultiPayout(rules.hk, {
      discarder: input.discarder,
      winners: input.winners.map((w) => ({ seat: w.seat, fan: w.points })),
      dealer,
    });
  } else if (rules.variant === 'hk') {
    result = hkPayout(rules.hk, { ...input, fan: input.points, dealer });
  } else {
    result = twPayout(rules.tw, { ...input, tai: input.points, dealer, streak });
  }
  if (!result.ok) return result;
  const round: Round =
    input.kind === 'multiWin'
      ? {
          kind: 'multiWin',
          discarder: input.discarder,
          winners: input.winners,
          deltas: result.deltas,
        }
      : {
          kind: 'win',
          winner: input.winner,
          selfDraw: input.selfDraw,
          ...(input.selfDraw ? {} : { discarder: input.discarder }),
          points: input.points,
          deltas: result.deltas,
        };
  return { ok: true, round };
}

/** 重新計算每一局並與已儲存收付比較（備份還原時使用，防止損壞資料）。 */
export function verifyRounds(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>): boolean {
  let state = initialGameState(game.initialDealer);
  for (const round of game.rounds) {
    if (!isBalanced(round.deltas)) return false;
    const r = scoreRound(game.rules, state, round);
    if (!r.ok || r.round.deltas.some((v, i) => v !== round.deltas[i])) return false;
    state = applyRound(game.rules, state, round);
  }
  return true;
}

/** 座位排列：本人在下，右邊是下家，上面是對家，左邊是上家。 */
export function tableLayout(me: Seat | undefined): {
  bottom: Seat;
  right: Seat;
  top: Seat;
  left: Seat;
} {
  const bottom = me ?? 0;
  return { bottom, right: nextSeat(bottom), top: nextSeat(bottom, 2), left: nextSeat(bottom, 3) };
}
