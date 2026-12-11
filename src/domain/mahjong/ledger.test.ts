import { describe, expect, it } from 'vitest';
import type { Game } from './game';
import { ledgerEntry } from './ledger';

const tw: Pick<Game, 'id' | 'rules' | 'initialDealer' | 'rounds'> = {
  id: 'g1',
  rules: { variant: 'tw', currency: 'TWD', tw: { baseMinor: 100, perTaiMinor: 20, capTai: 0 } },
  initialDealer: 0,
  rounds: [
    // 閒家 1 食閒家 2，3 台：NT$160
    { kind: 'win', winner: 1, selfDraw: false, discarder: 2, points: 3, deltas: [0, 160, -160, 0] },
  ],
};

describe('ledgerEntry', () => {
  it('writes a draw with zero amount when my net is zero', () => {
    expect(ledgerEntry(tw, 0)).toEqual({
      ok: true,
      entry: {
        result: 'draw',
        amountCents: 0,
        source: { gameId: 'g1', currency: 'TWD', netMinor: 0 },
      },
    });
  });

  it('uses the manual HKD amount for non-HKD games, never a converted one', () => {
    expect(ledgerEntry(tw, 2)).toEqual({ ok: false, error: 'hkdRequired' });
    expect(ledgerEntry(tw, 2, 4100)).toEqual({
      ok: true,
      entry: {
        result: 'loss',
        amountCents: 4100,
        source: { gameId: 'g1', currency: 'TWD', netMinor: -160 },
      },
    });
  });
});
