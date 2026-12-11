import type { BackupData } from '../domain/backup';
import { isBalanced } from '../domain/mahjong/common';
import {
  type Game,
  type GameRules,
  type Players,
  type RoundInput,
  replay,
  type ScoreResult,
  scoreRound,
} from '../domain/mahjong/game';
import { type LedgerError, ledgerEntry } from '../domain/mahjong/ledger';
import type { Seat } from '../domain/mahjong/types';
import { isValidPlayerName } from '../domain/mahjong/validate';
import type { Destination, MahjongRecord, Settings } from '../domain/types';
import { type AppDatabase, db as defaultDb } from './db';

/** 所有寫入 IndexedDB 的操作集中於此。驗證由呼叫者（表單／backup parser）負責。 */

export type RecordInput = Pick<MahjongRecord, 'date' | 'result' | 'amountCents' | 'note'>;
export type DestinationInput = Omit<Destination, 'id'>;
export interface LedgerInput {
  date: MahjongRecord['date'];
  note?: string;
  /** 「我」的玩家索引。 */
  me: Seat;
  /** 非 HKD 牌局手動輸入的港幣金額（仙）。 */
  hkdCents?: number | null;
}
export interface NewGameInput {
  rules: GameRules;
  players: Players;
  me?: Seat;
  initialDealer: Seat;
}

const SETTINGS_KEY = 'app';

function cleanNote(note: string | undefined): { note?: string } {
  const trimmed = note?.trim();
  return trimmed ? { note: trimmed } : {};
}

export function createRepo(db: AppDatabase = defaultDb) {
  async function requireActiveGame(id: string): Promise<Game> {
    const game = await db.games.get(id);
    if (game?.status !== 'active') throw new Error('牌局已結束或不存在');
    return game;
  }

  return {
    async addRecord(input: RecordInput, now = Date.now()): Promise<string> {
      const id = crypto.randomUUID();
      const { note, ...rest } = input;
      await db.records.add({ id, ...rest, ...cleanNote(note), createdAt: now, updatedAt: now });
      return id;
    },

    async updateRecord(id: string, input: RecordInput, now = Date.now()): Promise<void> {
      await db.transaction('rw', db.records, async () => {
        const existing = await db.records.get(id);
        if (!existing) throw new Error('紀錄已不存在');
        const { note, ...rest } = input;
        await db.records.put({
          id,
          ...rest,
          ...cleanNote(note),
          // 由牌局寫入的紀錄修改金額後仍保留來源，避免同一局再被寫入。
          ...(existing.source ? { source: existing.source } : {}),
          createdAt: existing.createdAt,
          updatedAt: now,
        });
      });
    },

    deleteRecord(id: string): Promise<void> {
      return db.records.delete(id);
    },

    async saveDestination(input: DestinationInput, id?: string): Promise<string> {
      const destinationId = id ?? crypto.randomUUID();
      const { airportCode, days, ...rest } = input;
      await db.destinations.put({
        id: destinationId,
        ...rest,
        ...(airportCode ? { airportCode } : {}),
        ...(days ? { days } : {}),
      });
      return destinationId;
    },

    deleteDestination(id: string): Promise<void> {
      // 參考目的地被刪除時，calc.resolveReferenceDestination 會自動 fallback。
      return db.destinations.delete(id);
    },

    async updateSettings(patch: Partial<Omit<Settings, 'key'>>): Promise<void> {
      await db.transaction('rw', db.settings, async () => {
        const current = (await db.settings.get(SETTINGS_KEY)) ?? { key: SETTINGS_KEY };
        await db.settings.put({ ...current, ...patch, key: SETTINGS_KEY });
      });
    },

    /** 開新牌局：同一時間只有一個進行中牌局，舊的會標記為已結束；並記住設定作下次預填。 */
    async createGame(input: NewGameInput, now = Date.now()): Promise<string> {
      const id = crypto.randomUUID();
      const players = input.players.map((p) => p.trim()) as Players;
      await db.transaction('rw', db.games, db.settings, async () => {
        const active = await db.games.where('status').equals('active').toArray();
        for (const g of active)
          await db.games.put({ ...g, status: 'finished', finishedAt: now, updatedAt: now });
        await db.games.add({
          id,
          status: 'active',
          rules: input.rules,
          players,
          ...(input.me !== undefined ? { me: input.me } : {}),
          initialDealer: input.initialDealer,
          rounds: [],
          createdAt: now,
          updatedAt: now,
        });
        const current = (await db.settings.get(SETTINGS_KEY)) ?? { key: SETTINGS_KEY };
        await db.settings.put({
          ...current,
          lastGame: {
            rules: input.rules,
            players,
            ...(input.me !== undefined ? { me: input.me } : {}),
          },
        });
      });
      return id;
    },

    /** 記錄一局：在 transaction 內按最新狀態重新計算，確保加總為 0；每局即時儲存。 */
    async addRound(gameId: string, input: RoundInput, now = Date.now()): Promise<ScoreResult> {
      return db.transaction('rw', db.games, async () => {
        const game = await requireActiveGame(gameId);
        const result = scoreRound(game.rules, replay(game), input);
        if (!result.ok) return result;
        if (!isBalanced(result.round.deltas)) throw new Error('本局加總不為 0');
        await db.games.put({ ...game, rounds: [...game.rounds, result.round], updatedAt: now });
        return result;
      });
    },

    async undoLastRound(gameId: string, now = Date.now()): Promise<void> {
      await db.transaction('rw', db.games, async () => {
        const game = await requireActiveGame(gameId);
        if (!game.rounds.length) return;
        await db.games.put({ ...game, rounds: game.rounds.slice(0, -1), updatedAt: now });
      });
    },

    /** 改名只改顯示名稱；座位、累計及紀錄不變。 */
    async renamePlayers(gameId: string, players: Players, now = Date.now()): Promise<void> {
      if (!players.every(isValidPlayerName)) throw new Error('玩家名稱無效');
      await db.transaction('rw', db.games, async () => {
        const game = await requireActiveGame(gameId);
        await db.games.put({
          ...game,
          players: players.map((p) => p.trim()) as Players,
          updatedAt: now,
        });
      });
    },

    /**
     * 牌局寫入飛行紀錄：每局最多一筆（以 source.gameId 檢查）。
     * finish = 同時結束進行中牌局；未結束又不結束則拒絕，確保淨輸贏已是最終數字。
     */
    async writeGameToLedger(
      gameId: string,
      input: LedgerInput,
      { finish = false } = {},
      now = Date.now(),
    ): Promise<{ ok: true; id: string } | { ok: false; error: LedgerError | 'alreadyWritten' }> {
      return db.transaction('rw', db.records, db.games, async () => {
        const game = await db.games.get(gameId);
        if (!game) throw new Error('牌局不存在');
        if (game.status === 'active' && !finish) throw new Error('牌局未結束');
        if (await db.records.where('source.gameId').equals(gameId).count())
          return { ok: false as const, error: 'alreadyWritten' as const };
        const result = ledgerEntry(game, input.me, input.hkdCents);
        if (!result.ok) return result;
        const id = crypto.randomUUID();
        await db.records.add({
          id,
          date: input.date,
          ...result.entry,
          ...cleanNote(input.note),
          createdAt: now,
          updatedAt: now,
        });
        if (game.status === 'active')
          await db.games.put({ ...game, status: 'finished', finishedAt: now, updatedAt: now });
        return { ok: true as const, id };
      });
    },

    async finishGame(gameId: string, now = Date.now()): Promise<void> {
      await db.transaction('rw', db.games, async () => {
        const game = await requireActiveGame(gameId);
        await db.games.put({ ...game, status: 'finished', finishedAt: now, updatedAt: now });
      });
    },

    async readBackupData(): Promise<BackupData> {
      return db.transaction('r', db.records, db.destinations, db.settings, db.games, async () => {
        const [records, destinations, settings, games] = await Promise.all([
          db.records.toArray(),
          db.destinations.toArray(),
          db.settings.get(SETTINGS_KEY),
          db.games.toArray(),
        ]);
        const ref = settings?.referenceDestinationId;
        const nickname = settings?.nickname;
        return {
          records,
          destinations,
          games,
          ...(ref ? { referenceDestinationId: ref } : {}),
          ...(nickname ? { nickname } : {}),
        };
      });
    },

    /** 以已驗證的備份覆蓋全部資料。單一 transaction：任何一步失敗都會 rollback。 */
    async replaceAll(data: BackupData): Promise<void> {
      await db.transaction('rw', db.records, db.destinations, db.settings, db.games, async () => {
        const current = await db.settings.get(SETTINGS_KEY);
        await Promise.all([db.records.clear(), db.destinations.clear(), db.games.clear()]);
        await db.records.bulkAdd(data.records);
        await db.destinations.bulkAdd(data.destinations);
        await db.games.bulkAdd(data.games ?? []);
        // 已還原資料即視為已登記。
        const next: Settings = {
          key: SETTINGS_KEY,
          onboardedAt: current?.onboardedAt ?? Date.now(),
        };
        if (data.referenceDestinationId) next.referenceDestinationId = data.referenceDestinationId;
        if (data.nickname) next.nickname = data.nickname;
        if (current?.lastBackupAt) next.lastBackupAt = current.lastBackupAt;
        if (current?.lastGame) next.lastGame = current.lastGame;
        await db.settings.put(next);
      });
    },
  };
}

export const repo = createRepo();
