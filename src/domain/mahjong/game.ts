/**
 * 四人牌局：每局只儲存輸入及收付，莊家、連莊、圈風、座位及累計輸贏全部由重播得出。
 * 撤銷上一局 = 刪除最後一項紀錄（包括換位）再重播。
 *
 * 座位（Seat）與玩家（players 的 index）分開：
 * - 每局的輸入及 deltas 以「當時座位」記錄；累計輸贏按「玩家」記錄。
 * - 換位只交換兩位玩家的座位，不改變玩家身份及累計輸贏。
 * - 莊家及風位跟座位，不跟玩家：換位後莊家位、圈風、局數不變；
 *   如換位涉及莊家位，新坐上莊家位的玩家由連莊 0 開始（連莊不會轉移）。
 * - 詐糊：收付見 hk／tw；莊家及局數按 rules.falseWinDealer（見 config/mahjong/falseWin.ts）。
 */
import type { MahjongCurrency } from '../../config/mahjong/currency';
import { FALSE_WIN_DEALER_DEFAULT, type FalseWinDealer } from '../../config/mahjong/falseWin';
import type { HkStakeId } from '../../config/mahjong/hk';
import { advanceDealer, isBalanced, nextSeat, type RoundOutcome, zeroDeltas } from './common';
import { type HkRules, hkFalseWinPayout, hkMultiPayout, hkNextDealer, hkPayout } from './hk';
import { type TwRules, twFalseWinPayout, twNextDealer, twPayout } from './tw';
import type { DealerState, Deltas, PayError, Seat } from './types';

export type GameRules = (
  | { variant: 'hk'; currency: MahjongCurrency; stake: HkStakeId | 'custom'; hk: HkRules }
  | { variant: 'tw'; currency: MahjongCurrency; tw: TwRules }
) & {
  /** 詐糊後莊家點計；舊牌局未有此欄 → 預設。 */
  falseWinDealer?: FalseWinDealer;
};

/** points = 番（香港）或台（台灣）。 */
export type RoundInput =
  | { kind: 'win'; winner: Seat; selfDraw: boolean; discarder?: Seat; points: number }
  | { kind: 'multiWin'; discarder: Seat; winners: { seat: Seat; points: number }[] }
  | { kind: 'draw' }
  /** 詐糊：seat = 詐糊者（座位）。 */
  | { kind: 'falseWin'; seat: Seat }
  /** 換位：交換兩個座位上的玩家；不算一局，收付為 0。 */
  | { kind: 'swap'; a: Seat; b: Seat };

export type Round = RoundInput & { deltas: Deltas };

/** 玩家編號（players 的 index），與座位同為 0–3。 */
export type PlayerIndex = Seat;

export type Players = [string, string, string, string];

export interface Game {
  id: string;
  status: 'active' | 'finished';
  rules: GameRules;
  players: Players;
  /** 使用者本人（players 的 index，選填）。 */
  me?: PlayerIndex;
  /** 開局時的莊家座位（開局時座位 = 玩家編號）。 */
  initialDealer: Seat;
  rounds: Round[];
  createdAt: number;
  updatedAt: number;
  finishedAt?: number;
}

export interface GameState {
  /** 每位玩家（按 players 次序）的累計輸贏。 */
  scores: Deltas;
  /** 每個座位上的玩家編號。 */
  playerAt: [PlayerIndex, PlayerIndex, PlayerIndex, PlayerIndex];
  dealer: DealerState;
  /** 換莊次數；圈風 = floor(passes / 4) % 4（0 = 東圈）。 */
  passes: number;
  /** 下一局的局數（由 1 起）。 */
  roundNo: number;
}

export const initialGameState = (initialDealer: Seat): GameState => ({
  scores: zeroDeltas(),
  playerAt: [0, 1, 2, 3],
  dealer: { dealer: initialDealer, streak: 0 },
  passes: 0,
  roundNo: 1,
});

export const seatOf = (state: GameState, player: PlayerIndex): Seat =>
  state.playerAt.indexOf(player) as Seat;

/** 座位相對莊家的風位：0 東、1 南、2 西、3 北（莊家永遠是東）。 */
export const seatWind = (seat: Seat, dealer: Seat): number => (seat - dealer + 4) % 4;
export const circleWind = (state: GameState): number => Math.floor(state.passes / 4) % 4;

function outcomeOf(round: Exclude<RoundInput, { kind: 'swap' | 'falseWin' }>): RoundOutcome {
  if (round.kind === 'draw') return { kind: 'draw' };
  if (round.kind === 'win') return { kind: 'win', winners: [round.winner] };
  return { kind: 'win', winners: round.winners.map((w) => w.seat) };
}

export function applyRound(rules: GameRules, state: GameState, round: Round): GameState {
  if (round.kind === 'swap') {
    const playerAt = [...state.playerAt] as GameState['playerAt'];
    [playerAt[round.a], playerAt[round.b]] = [playerAt[round.b], playerAt[round.a]];
    const dealerMoved = round.a === state.dealer.dealer || round.b === state.dealer.dealer;
    return {
      ...state,
      playerAt,
      dealer: dealerMoved ? { dealer: state.dealer.dealer, streak: 0 } : state.dealer,
    };
  }
  if (round.kind === 'falseWin') {
    const mode = rules.falseWinDealer ?? FALSE_WIN_DEALER_DEFAULT;
    if (mode === 'asDraw') return nextState(rules, state, round.deltas, { kind: 'draw' });
    if (mode === 'dealerPasses' && round.seat === state.dealer.dealer)
      return advance(state, round.deltas, advanceDealer(state.dealer, false));
    // replay（或閒家詐糊）：莊家、連莊、局數不變，只計收付。
    return { ...state, scores: addBySeat(state, round.deltas) };
  }
  return nextState(rules, state, round.deltas, outcomeOf(round));
}

function nextState(
  rules: GameRules,
  state: GameState,
  deltas: Deltas,
  outcome: RoundOutcome,
): GameState {
  const dealer =
    rules.variant === 'hk'
      ? hkNextDealer(rules.hk, state.dealer, outcome)
      : twNextDealer(state.dealer, outcome);
  return advance(state, deltas, dealer);
}

/** 計收付並進入下一局。 */
function advance(state: GameState, deltas: Deltas, dealer: DealerState): GameState {
  return {
    scores: addBySeat(state, deltas),
    playerAt: state.playerAt,
    dealer,
    passes: state.passes + (dealer.dealer === state.dealer.dealer ? 0 : 1),
    roundNo: state.roundNo + 1,
  };
}

/** 座位收付 → 玩家累計。 */
function addBySeat(state: GameState, deltas: Deltas): Deltas {
  const scores = [...state.scores] as Deltas;
  for (let seat = 0; seat < 4; seat++) {
    const player = state.playerAt[seat] as PlayerIndex;
    scores[player] += deltas[seat] ?? 0;
  }
  return scores;
}

export function replay(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>): GameState {
  return game.rounds.reduce(
    (state, round) => applyRound(game.rules, state, round),
    initialGameState(game.initialDealer),
  );
}

/** 每一項紀錄之前的狀態（用於顯示紀錄當時的玩家名稱）。 */
export function replaySteps(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>): GameState[] {
  const states: GameState[] = [];
  let state = initialGameState(game.initialDealer);
  for (const round of game.rounds) {
    states.push(state);
    state = applyRound(game.rules, state, round);
  }
  return states;
}

/** 本場紀錄一行：該局之前的狀態，及按玩家（players 次序）計的本局收付；換位為 null。 */
export interface RoundLogRow {
  index: number;
  round: Round;
  before: GameState;
  byPlayer: Deltas | null;
}

/** 逐局紀錄（舊到新）：座位收付換算成玩家收付，方便按玩家列表。 */
export function roundLog(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>): RoundLogRow[] {
  const steps = replaySteps(game);
  return game.rounds.map((round, index) => {
    const before = steps[index] as GameState;
    if (round.kind === 'swap') return { index, round, before, byPlayer: null };
    const byPlayer = zeroDeltas();
    for (let seat = 0; seat < 4; seat++)
      byPlayer[before.playerAt[seat] as PlayerIndex] = round.deltas[seat] ?? 0;
    return { index, round, before, byPlayer };
  });
}

/** 已打局數（不計換位）。 */
export const playedRounds = (rounds: readonly Round[]): number =>
  rounds.filter((r) => r.kind !== 'swap').length;

export type ScoreResult = { ok: true; round: Round } | { ok: false; error: PayError };

/** 按目前莊家狀態計算一局；結果一定加總為 0。 */
export function scoreRound(rules: GameRules, state: GameState, input: RoundInput): ScoreResult {
  const { dealer, streak } = state.dealer;
  if (input.kind === 'draw') return { ok: true, round: { kind: 'draw', deltas: zeroDeltas() } };
  if (input.kind === 'falseWin') {
    const r =
      rules.variant === 'hk'
        ? hkFalseWinPayout(rules.hk, input.seat)
        : twFalseWinPayout(rules.tw, { faulty: input.seat, dealer, streak });
    return r.ok ? { ok: true, round: { kind: 'falseWin', seat: input.seat, deltas: r.deltas } } : r;
  }
  if (input.kind === 'swap')
    return input.a === input.b
      ? { ok: false, error: 'invalidSeats' }
      : { ok: true, round: { kind: 'swap', a: input.a, b: input.b, deltas: zeroDeltas() } };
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

/** 座位排列：本人（目前座位）在下，右邊是下家，上面是對家，左邊是上家。 */
export function tableLayout(me: Seat | undefined): {
  bottom: Seat;
  right: Seat;
  top: Seat;
  left: Seat;
} {
  const bottom = me ?? 0;
  return { bottom, right: nextSeat(bottom), top: nextSeat(bottom, 2), left: nextSeat(bottom, 3) };
}
