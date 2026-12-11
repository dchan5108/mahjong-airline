import type { Deltas, Seat } from './types';

export interface Transfer {
  from: Seat;
  to: Seat;
  amount: number;
}

/**
 * 找數：最少轉帳次數（4 人窮舉，最多 3 次）。
 * 每一步把一位玩家的餘額全數轉給另一位符號相反的玩家，搜尋次數最少的組合。
 */
export function settle(balances: Deltas): Transfer[] {
  const bal = [...balances];
  const search = (start: number): Transfer[] => {
    let i = start;
    while (i < bal.length && bal[i] === 0) i++;
    if (i === bal.length) return [];
    const here = bal[i] as number;
    let best: Transfer[] | null = null;
    for (let j = i + 1; j < bal.length; j++) {
      const other = bal[j] as number;
      if (other * here >= 0) continue;
      bal[j] = other + here;
      const rest = search(i + 1);
      bal[j] = other;
      const step: Transfer =
        here < 0
          ? { from: i as Seat, to: j as Seat, amount: -here }
          : { from: j as Seat, to: i as Seat, amount: here };
      if (!best || rest.length + 1 < best.length) best = [step, ...rest];
    }
    return best ?? [];
  };
  return search(0);
}
