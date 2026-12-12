import { describe, expect, it } from 'vitest';
import { HK_DEFAULTS } from '../../config/mahjong/hk';
import { isBalanced } from './common';
import {
  applyRound,
  circleWind,
  type Game,
  type GameRules,
  playedRounds,
  type Round,
  type RoundInput,
  replay,
  replaySteps,
  roundLog,
  scoreRound,
  seatOf,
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
  it('applies dealer 番 with the current streak', () => {
    const game = play(tw, [
      { kind: 'win', winner: 0, selfDraw: false, discarder: 1, points: 2 }, // 莊胡 N=0：+1 番
      { kind: 'win', winner: 0, selfDraw: false, discarder: 2, points: 2 }, // 連一 N=1：+3 番
      { kind: 'draw' }, // 流局連莊 N=2
      { kind: 'win', winner: 3, selfDraw: false, discarder: 0, points: 0 }, // 莊放槍 N=3：+7 番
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

describe('換位', () => {
  it('keeps identity and cumulative scores; dealer seat stays, dealer streak resets', () => {
    const game = play(hk, [
      { kind: 'win', winner: 0, selfDraw: true, points: 3 }, // 莊（座位 0，玩家 0）自摸 → 連莊 1
      { kind: 'swap', a: 0, b: 2 }, // 玩家 0 ⇄ 玩家 2
    ]);
    const s = replay(game);
    expect(s.playerAt).toEqual([2, 1, 0, 3]);
    expect(seatOf(s, 0)).toBe(2);
    expect(s.scores).toEqual([2400, -800, -800, -800]); // 按玩家，不變
    expect(s.dealer).toEqual({ dealer: 0, streak: 0 }); // 莊家位不變；新莊家連莊由 0 開始
    expect(s.roundNo).toBe(2); // 換位不計局
    expect(s.passes).toBe(0);
    expect(playedRounds(game.rounds)).toBe(1);

    // 座位 0（現為玩家 2）自摸：分數記入玩家 2
    const r = scoreRound(hk, s, { kind: 'win', winner: 0, selfDraw: true, points: 3 });
    if (!r.ok) throw new Error(r.error);
    expect(r.round.deltas).toEqual([2400, -800, -800, -800]); // 按座位
    game.rounds.push(r.round);
    const after = replay(game);
    expect(after.scores).toEqual([1600, -1600, 1600, -1600]);
    expect(isBalanced(after.scores)).toBe(true);
    expect(after.dealer).toEqual({ dealer: 0, streak: 1 });
  });

  it('keeps the dealer streak when the dealer seat is not involved', () => {
    const game = play(hk, [
      { kind: 'win', winner: 0, selfDraw: true, points: 3 },
      { kind: 'swap', a: 1, b: 3 },
    ]);
    const s = replay(game);
    expect(s.playerAt).toEqual([0, 3, 2, 1]);
    expect(s.dealer).toEqual({ dealer: 0, streak: 1 });
    expect(seatWind(1, s.dealer.dealer)).toBe(1); // 風位跟座位
  });

  it('is undoable, rejects swapping a seat with itself, and replays per step', () => {
    const game = play(tw, [
      { kind: 'win', winner: 1, selfDraw: false, discarder: 2, points: 3 },
      { kind: 'swap', a: 1, b: 2 },
    ]);
    expect(replaySteps(game).map((st) => st.playerAt)).toEqual([
      [0, 1, 2, 3],
      [0, 1, 2, 3],
    ]);
    expect(verifyRounds(game)).toBe(true);
    game.rounds.pop();
    expect(replay(game).playerAt).toEqual([0, 1, 2, 3]);
    expect(scoreRound(tw, replay(game), { kind: 'swap', a: 1, b: 1 })).toEqual({
      ok: false,
      error: 'invalidSeats',
    });
  });
});

describe('詐糊：莊家點計（開局選項）', () => {
  const twCapped: GameRules = {
    variant: 'tw',
    currency: 'TWD',
    tw: { baseMinor: 100, perTaiMinor: 20, capTai: 16 },
  };
  const fw = (seat: 0 | 1 | 2 | 3): RoundInput => ({ kind: 'falseWin', seat });

  it('replay（預設，包括舊牌局冇此欄）：莊家、連莊、局數不變，只計收付', () => {
    const s = replay(play(hk, [fw(0)]));
    expect(s.dealer).toEqual({ dealer: 0, streak: 0 });
    expect(s.roundNo).toBe(1);
    expect(s.scores).toEqual([-38400, 12800, 12800, 12800]);
  });

  it('asDraw：按流局規則（香港預設流局連莊；台灣流局連莊）', () => {
    const h = replay(play({ ...hk, falseWinDealer: 'asDraw' }, [fw(2)]));
    expect(h.dealer).toEqual({ dealer: 0, streak: 1 });
    expect(h.roundNo).toBe(2);
    const noKeep: GameRules = {
      variant: 'hk',
      currency: 'HKD',
      stake: 'five-one',
      hk: { ...HK_DEFAULTS, unitMinor: 100, drawKeepsDealer: false },
      falseWinDealer: 'asDraw',
    };
    expect(replay(play(noKeep, [fw(2)])).dealer).toEqual({ dealer: 1, streak: 0 });
    const t = replay(play({ ...twCapped, falseWinDealer: 'asDraw' }, [fw(1)]));
    expect(t.dealer).toEqual({ dealer: 0, streak: 1 });
  });

  it('dealerPasses：莊家詐糊過莊；閒家詐糊莊家及局數不變', () => {
    const rules: GameRules = { ...hk, falseWinDealer: 'dealerPasses' };
    const a = replay(play(rules, [fw(0)]));
    expect(a.dealer).toEqual({ dealer: 1, streak: 0 });
    expect(a.passes).toBe(1);
    expect(a.roundNo).toBe(2);
    const b = replay(play(rules, [fw(3)]));
    expect(b.dealer).toEqual({ dealer: 0, streak: 0 });
    expect(b.roundNo).toBe(1);
  });

  it('台灣詐胡用當時連莊數計莊家番，並通過 verifyRounds', () => {
    const game = play(twCapped, [{ kind: 'draw' }, fw(0)]); // 流局連一，莊家詐胡
    expect(game.rounds[1]?.deltas).toEqual([-1440, 480, 480, 480]);
    expect(verifyRounds(game)).toBe(true);
  });

  it('台灣冇上限又冇設 N → 預設 30 番', () => {
    // 賠莊家 30+1 番 → 100 + 620；賠閒家 30 番 → 100 + 600
    const result = scoreRound(tw, replay(play(tw, [])), fw(1));
    expect(result.ok && result.round.deltas).toEqual([720, -2120, 700, 700]);
  });
});

describe('roundLog', () => {
  it('maps seat deltas to players, keeps swaps as null rows and sums to the replay total', () => {
    const game = play(hk, [
      { kind: 'win', winner: 1, selfDraw: false, discarder: 2, points: 3 },
      { kind: 'swap', a: 1, b: 2 },
      { kind: 'win', winner: 1, selfDraw: false, discarder: 2, points: 3 },
      { kind: 'draw' },
    ]);
    const log = roundLog(game);
    expect(log).toHaveLength(4);
    expect(log[1]?.byPlayer).toBeNull();
    // 第一局：座位 1（玩家 1）食座位 2（玩家 2）
    expect(log[0]?.byPlayer?.[1]).toBeGreaterThan(0);
    expect(log[0]?.byPlayer?.[2]).toBeLessThan(0);
    // 換位後座位 1 坐住玩家 2：收付跟玩家
    expect(log[2]?.byPlayer?.[2]).toBeGreaterThan(0);
    expect(log[2]?.byPlayer?.[1]).toBeLessThan(0);
    expect(log[3]?.byPlayer).toEqual([0, 0, 0, 0]);
    const total = [0, 1, 2, 3].map((p) =>
      log.reduce((sum, row) => sum + (row.byPlayer?.[p] ?? 0), 0),
    );
    expect(total).toEqual(replay(game).scores);
  });
});
