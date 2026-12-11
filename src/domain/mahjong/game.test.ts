import { describe, expect, it } from 'vitest';
import { HK_DEFAULTS } from '../../config/mahjong/hk';
import { isBalanced } from './common';
import {
  applyRound,
  circleWind,
  type Game,
  type GameRules,
  type Round,
  type RoundInput,
  replay,
  scoreRound,
  seatWind,
  tableLayout,
  verifyRounds,
} from './game';

const hk: GameRules = {
  variant: 'hk',
  currency: 'HKD',
  stake: 'five-one',
  hk: { ...HK_DEFAULTS, unitMinor: 100 },
};
const tw: GameRules = {
  variant: 'tw',
  currency: 'TWD',
  tw: { baseMinor: 100, perTaiMinor: 20, capTai: 0 },
};

/** 依序計分並回傳牌局（模擬使用者逐局輸入）。 */
function play(rules: GameRules, inputs: RoundInput[], initialDealer: 0 | 1 | 2 | 3 = 0) {
  const game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'> = {
    rules,
    initialDealer,
    rounds: [],
  };
  for (const input of inputs) {
    const r = scoreRound(rules, replay(game), input);
    if (!r.ok) throw new Error(r.error);
    game.rounds.push(r.round);
  }
  return game;
}

describe('replay (香港)', () => {
  it('accumulates scores, rotates dealer and keeps the total at zero', () => {
    const game = play(hk, [
      { kind: 'win', winner: 0, selfDraw: true, points: 3 }, // 莊家自摸 → 連莊
      { kind: 'win', winner: 2, selfDraw: false, discarder: 1, points: 3 }, // 閒家食 → 過莊
      { kind: 'draw' }, // 流局連莊（預設）
    ]);
    const s = replay(game);
    expect(s.scores).toEqual([2400 - 0, -800 - 1600, -800 + 1600, -800]);
    expect(isBalanced(s.scores)).toBe(true);
    expect(s.dealer).toEqual({ dealer: 1, streak: 1 });
    expect(s.passes).toBe(1);
    expect(s.roundNo).toBe(4);
  });

  it('undo = drop the last round and replay', () => {
    const game = play(hk, [
      { kind: 'win', winner: 1, selfDraw: true, points: 4 },
      { kind: 'win', winner: 3, selfDraw: false, discarder: 0, points: 5 },
    ]);
    const before = replay({ ...game, rounds: game.rounds.slice(0, 1) });
    const after = replay(game);
    expect(after.roundNo).toBe(3);
    expect(replay({ ...game, rounds: game.rounds.slice(0, -1) })).toEqual(before);
  });

  it('draw passes the deal when 流局連莊 is off', () => {
    const rules: GameRules = { ...hk, hk: { ...hk.hk, drawKeepsDealer: false } };
    expect(replay(play(rules, [{ kind: 'draw' }])).dealer).toEqual({ dealer: 1, streak: 0 });
  });

  it('一炮多響 keeps the dealer when the dealer is among the winners (Q8)', () => {
    const rules: GameRules = { ...hk, hk: { ...hk.hk, multiWin: true } };
    const game = play(rules, [
      {
        kind: 'multiWin',
        discarder: 2,
        winners: [
          { seat: 0, points: 3 },
          { seat: 1, points: 4 },
        ],
      },
    ]);
    const s = replay(game);
    expect(s.scores).toEqual([1600, 3200, -4800, 0]);
    expect(s.dealer).toEqual({ dealer: 0, streak: 1 });
  });

  it('rejects 一炮多響 under 半銃 and in 台灣', () => {
    const half: GameRules = { ...hk, hk: { ...hk.hk, pay: 'half', multiWin: true } };
    const input: RoundInput = {
      kind: 'multiWin',
      discarder: 2,
      winners: [
        { seat: 0, points: 3 },
        { seat: 1, points: 3 },
      ],
    };
    expect(scoreRound(half, replay(play(half, [])), input).ok).toBe(false);
    expect(scoreRound(tw, replay(play(tw, [])), input).ok).toBe(false);
  });

  it('a full east circle moves to 南圈', () => {
    const passes = [1, 2, 3, 0].map(
      (w) => ({ kind: 'win', winner: w, selfDraw: true, points: 3 }) as RoundInput,
    );
    const s = replay(play(hk, passes));
    expect(s.passes).toBe(4);
    expect(circleWind(s)).toBe(1);
    expect(s.dealer.dealer).toBe(0);
  });
});

describe('replay (台灣)', () => {
  it('applies dealer 台 with the current streak', () => {
    const game = play(tw, [
      { kind: 'win', winner: 0, selfDraw: false, discarder: 1, points: 2 }, // 莊胡 N=0：+1 台
      { kind: 'win', winner: 0, selfDraw: false, discarder: 2, points: 2 }, // 連一 N=1：+3 台
      { kind: 'draw' }, // 流局連莊 N=2
      { kind: 'win', winner: 3, selfDraw: false, discarder: 0, points: 0 }, // 莊放槍 N=3：+7 台
    ]);
    const [r1, r2, , r4] = game.rounds as Round[];
    expect(r1?.deltas).toEqual([160, -160, 0, 0]);
    expect(r2?.deltas).toEqual([200, 0, -200, 0]);
    expect(r4?.deltas).toEqual([-240, 0, 0, 240]);
    expect(replay(game).dealer).toEqual({ dealer: 1, streak: 0 });
  });
});

describe('verifyRounds', () => {
  it('accepts consistent rounds and rejects tampered ones', () => {
    const game = play(hk, [
      { kind: 'win', winner: 1, selfDraw: true, points: 3 },
      { kind: 'win', winner: 0, selfDraw: false, discarder: 3, points: 6 },
    ]);
    expect(verifyRounds(game)).toBe(true);
    const tampered = structuredClone(game);
    const last = tampered.rounds[1] as Round;
    last.deltas = [last.deltas[0] + 100, last.deltas[1], last.deltas[2], last.deltas[3] - 100];
    expect(verifyRounds(tampered)).toBe(false);
  });
});

describe('layout and winds', () => {
  it('puts me at the bottom with 下家 on the right', () => {
    expect(tableLayout(2)).toEqual({ bottom: 2, right: 3, top: 0, left: 1 });
    expect(tableLayout(undefined).bottom).toBe(0);
  });
  it('dealer is always east', () => {
    expect(seatWind(2, 2)).toBe(0);
    expect(seatWind(1, 2)).toBe(3);
  });
});

describe('applyRound', () => {
  it('does not count 連莊 as a pass', () => {
    const s = applyRound(hk, replay(play(hk, [])), { kind: 'draw', deltas: [0, 0, 0, 0] });
    expect(s.passes).toBe(0);
  });
});
