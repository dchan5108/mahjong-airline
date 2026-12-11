/** 驗證外部（備份）牌局資料。只接受完整、一致的牌局；逐欄重建，避免多餘欄位。 */
import { MAX_PLAYER_NAME_LENGTH } from '../../config/app';
import { MAHJONG_CURRENCIES, type MahjongCurrency } from '../../config/mahjong/currency';
import { FALSE_WIN_DEALER_OPTIONS, type FalseWinDealer } from '../../config/mahjong/falseWin';
import {
  HK_MAX_DEALER_BONUS_FAN,
  HK_MAX_FAN,
  HK_STAKES,
  type HkStakeId,
} from '../../config/mahjong/hk';
import { TW_MAX_TAI } from '../../config/mahjong/tw';
import type { Game, GameRules, Players, Round } from './game';
import { verifyRounds } from './game';
import type { Deltas, Seat } from './types';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
export const isSeat = (v: unknown): v is Seat => isInt(v, 0, 3);
const isTimestamp = (v: unknown): v is number => isInt(v, 0, Number.MAX_SAFE_INTEGER);
const MAX_MINOR = 1_000_000_000;

export function isValidPlayerName(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_PLAYER_NAME_LENGTH;
}

export function parseRules(v: unknown): GameRules | null {
  if (!isObj(v)) return null;
  const falseWinDealer = v.falseWinDealer;
  if (
    falseWinDealer !== undefined &&
    !FALSE_WIN_DEALER_OPTIONS.includes(falseWinDealer as FalseWinDealer)
  )
    return null;
  const base = parseVariantRules(v);
  if (!base) return null;
  return falseWinDealer === undefined
    ? base
    : { ...base, falseWinDealer: falseWinDealer as FalseWinDealer };
}

function parseVariantRules(v: Obj): GameRules | null {
  const currency = v.currency as MahjongCurrency;
  if (!MAHJONG_CURRENCIES.includes(currency)) return null;
  if (v.variant === 'hk') {
    const h = v.hk;
    const stake = v.stake;
    if (!isObj(h)) return null;
    if (stake !== 'custom' && !HK_STAKES.some((s) => s.id === stake)) return null;
    if (!isInt(h.unitMinor, 1, MAX_MINOR) || !isInt(h.minFan, 0, HK_MAX_FAN)) return null;
    if (!isInt(h.capFan, h.minFan, HK_MAX_FAN)) return null;
    if (h.scale !== 'half' && h.scale !== 'full') return null;
    if (h.pay !== 'half' && h.pay !== 'full') return null;
    if (!isBool(h.multiWin) || !isBool(h.drawKeepsDealer)) return null;
    if (!isInt(h.dealerBonusFan, 0, HK_MAX_DEALER_BONUS_FAN)) return null;
    return {
      variant: 'hk',
      currency,
      stake: stake as HkStakeId | 'custom',
      hk: {
        unitMinor: h.unitMinor,
        minFan: h.minFan,
        capFan: h.capFan,
        scale: h.scale,
        pay: h.pay,
        multiWin: h.multiWin,
        drawKeepsDealer: h.drawKeepsDealer,
        dealerBonusFan: h.dealerBonusFan,
      },
    };
  }
  if (v.variant === 'tw') {
    const w = v.tw;
    if (!isObj(w)) return null;
    if (!isInt(w.baseMinor, 0, MAX_MINOR) || !isInt(w.perTaiMinor, 1, MAX_MINOR)) return null;
    if (!isInt(w.capTai, 0, TW_MAX_TAI)) return null;
    if (w.falseWinTai !== undefined && !isInt(w.falseWinTai, 0, TW_MAX_TAI)) return null;
    return {
      variant: 'tw',
      currency,
      tw: {
        baseMinor: w.baseMinor,
        perTaiMinor: w.perTaiMinor,
        capTai: w.capTai,
        ...(w.falseWinTai !== undefined ? { falseWinTai: w.falseWinTai } : {}),
      },
    };
  }
  return null;
}

function parseDeltas(v: unknown): Deltas | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  return v.every((x) => isInt(x, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER))
    ? (v as Deltas)
    : null;
}

function parseRound(v: unknown): Round | null {
  if (!isObj(v)) return null;
  const deltas = parseDeltas(v.deltas);
  if (!deltas) return null;
  if (v.kind === 'draw') return { kind: 'draw', deltas: [...deltas] };
  if (v.kind === 'falseWin') {
    if (!isSeat(v.seat)) return null;
    return { kind: 'falseWin', seat: v.seat, deltas: [...deltas] };
  }
  if (v.kind === 'swap') {
    if (!isSeat(v.a) || !isSeat(v.b)) return null;
    return { kind: 'swap', a: v.a, b: v.b, deltas: [...deltas] };
  }
  if (v.kind === 'win') {
    if (!isSeat(v.winner) || !isBool(v.selfDraw) || !isInt(v.points, 0, TW_MAX_TAI)) return null;
    if (!v.selfDraw && !isSeat(v.discarder)) return null;
    return {
      kind: 'win',
      winner: v.winner,
      selfDraw: v.selfDraw,
      ...(v.selfDraw ? {} : { discarder: v.discarder as Seat }),
      points: v.points,
      deltas: [...deltas],
    };
  }
  if (v.kind === 'multiWin') {
    if (!isSeat(v.discarder) || !Array.isArray(v.winners)) return null;
    const winners: { seat: Seat; points: number }[] = [];
    for (const w of v.winners) {
      if (!isObj(w) || !isSeat(w.seat) || !isInt(w.points, 0, TW_MAX_TAI)) return null;
      winners.push({ seat: w.seat, points: w.points });
    }
    return { kind: 'multiWin', discarder: v.discarder, winners, deltas: [...deltas] };
  }
  return null;
}

export function parseGame(v: unknown): Game | null {
  if (!isObj(v)) return null;
  const { id, status, players, me, initialDealer, createdAt, updatedAt, finishedAt } = v;
  if (typeof id !== 'string' || !id || id.length > 100) return null;
  if (status !== 'active' && status !== 'finished') return null;
  const rules = parseRules(v.rules);
  if (!rules) return null;
  if (!Array.isArray(players) || players.length !== 4 || !players.every(isValidPlayerName))
    return null;
  if (me !== undefined && !isSeat(me)) return null;
  if (!isSeat(initialDealer)) return null;
  if (!isTimestamp(createdAt) || !isTimestamp(updatedAt)) return null;
  if (finishedAt !== undefined && !isTimestamp(finishedAt)) return null;
  if (!Array.isArray(v.rounds)) return null;
  const rounds: Round[] = [];
  for (const raw of v.rounds) {
    const r = parseRound(raw);
    if (!r) return null;
    rounds.push(r);
  }
  const game: Game = {
    id,
    status,
    rules,
    players: [...players] as Players,
    ...(me !== undefined ? { me } : {}),
    initialDealer,
    rounds,
    createdAt,
    updatedAt,
    ...(finishedAt !== undefined ? { finishedAt } : {}),
  };
  return verifyRounds(game) ? game : null;
}
