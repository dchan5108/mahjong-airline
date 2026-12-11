import {
  APP_ID,
  MAX_DESTINATION_NAME_LENGTH,
  MAX_NICKNAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_TRIP_DAYS,
} from '../config/app';
import { MAHJONG_CURRENCIES, type MahjongCurrency } from '../config/mahjong/currency';
import { isValidISODate } from './dates';
import type { Game } from './mahjong/game';
import { parseGame } from './mahjong/validate';
import { isValidCents } from './money';
import type { Destination, MahjongRecord, RecordSource, ResultType } from './types';

/**
 * 備份格式版本，與 IndexedDB schema version 分開管理。
 * 只有備份 JSON 結構本身改變時才遞增，並須保留舊版本的讀取支援。
 * 新增「選填」欄位（例如 nickname、紀錄的 source）不需遞增：舊備份仍可還原。
 */
export const BACKUP_FORMAT_VERSION = 2;
/** v1：沒有牌局（仍可還原）；v2：加入 games。 */
const SUPPORTED_VERSIONS: readonly unknown[] = [1, 2];

export interface BackupData {
  records: MahjongRecord[];
  destinations: Destination[];
  games?: Game[];
  referenceDestinationId?: string;
  nickname?: string;
}

export interface BackupFileV2 {
  app: typeof APP_ID;
  formatVersion: 2;
  exportedAt: string;
  records: MahjongRecord[];
  destinations: Destination[];
  games: Game[];
  settings: { referenceDestinationId?: string; nickname?: string };
}

/** 明確逐欄輸出，避免內部 DB 欄位意外洩漏或改變備份格式。 */
export function createBackup(data: BackupData, now: Date = new Date()): BackupFileV2 {
  return {
    app: APP_ID,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    records: data.records.map((r) => ({
      id: r.id,
      date: r.date,
      result: r.result,
      amountCents: r.amountCents,
      ...(r.note ? { note: r.note } : {}),
      ...(r.source
        ? {
            source: {
              gameId: r.source.gameId,
              currency: r.source.currency,
              netMinor: r.source.netMinor,
            },
          }
        : {}),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
    destinations: data.destinations.map((d) => ({
      id: d.id,
      name: d.name,
      ...(d.airportCode ? { airportCode: d.airportCode } : {}),
      ...(d.days ? { days: d.days } : {}),
      budgetCents: d.budgetCents,
    })),
    // parseGame 逐欄重建，只輸出已知欄位；無效牌局（理論上不會出現）不匯出。
    games: (data.games ?? []).flatMap((g) => {
      const clean = parseGame(g);
      return clean ? [clean] : [];
    }),
    settings: {
      ...(data.referenceDestinationId
        ? { referenceDestinationId: data.referenceDestinationId }
        : {}),
      ...(data.nickname ? { nickname: data.nickname } : {}),
    },
  };
}

export type ParseResult = { ok: true; data: BackupData } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 100;
const isTimestamp = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const RESULTS: readonly ResultType[] = ['win', 'loss', 'draw'];
const AIRPORT_PATTERN = /^[A-Z]{3}$/;

export function isValidAirportCode(v: unknown): v is string {
  return typeof v === 'string' && AIRPORT_PATTERN.test(v);
}

export function isValidTripDays(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_TRIP_DAYS;
}

export function isValidNickname(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_NICKNAME_LENGTH;
}

export function isValidRecordAmount(result: ResultType, amountCents: unknown): boolean {
  return result === 'draw' ? amountCents === 0 : isValidCents(amountCents);
}

function parseSource(v: unknown): RecordSource | null {
  if (!isObj(v)) return null;
  const { gameId, currency, netMinor } = v;
  if (!isId(gameId)) return null;
  if (!(MAHJONG_CURRENCIES as readonly unknown[]).includes(currency)) return null;
  if (typeof netMinor !== 'number' || !Number.isSafeInteger(netMinor)) return null;
  return { gameId, currency: currency as MahjongCurrency, netMinor };
}

function parseRecord(v: unknown): MahjongRecord | null {
  if (!isObj(v)) return null;
  const { id, date, result, amountCents, note, createdAt, updatedAt } = v;
  const source = v.source === undefined ? undefined : parseSource(v.source);
  if (source === null) return null;
  if (!isId(id) || !isValidISODate(date)) return null;
  if (typeof result !== 'string' || !RESULTS.includes(result as ResultType)) return null;
  if (!isValidRecordAmount(result as ResultType, amountCents)) return null;
  if (note !== undefined && (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH))
    return null;
  if (!isTimestamp(createdAt) || !isTimestamp(updatedAt)) return null;
  return {
    id,
    date,
    result: result as ResultType,
    amountCents: amountCents as number,
    ...(note ? { note } : {}),
    ...(source ? { source } : {}),
    createdAt,
    updatedAt,
  };
}

function parseDestination(v: unknown): Destination | null {
  if (!isObj(v)) return null;
  const { id, name, airportCode, days, budgetCents } = v;
  if (!isId(id)) return null;
  if (typeof name !== 'string' || !name.trim() || name.length > MAX_DESTINATION_NAME_LENGTH)
    return null;
  if (airportCode !== undefined && !isValidAirportCode(airportCode)) return null;
  if (days !== undefined && !isValidTripDays(days)) return null;
  if (!isValidCents(budgetCents)) return null;
  return {
    id,
    name,
    ...(airportCode ? { airportCode } : {}),
    ...(days !== undefined ? { days } : {}),
    budgetCents,
  };
}

function hasDuplicateIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((i) => i.id)).size !== items.length;
}

/** 驗證外部備份內容。只讀取資料，不執行任何內容。 */
export function parseBackup(json: unknown): ParseResult {
  const fail = (error: string): ParseResult => ({ ok: false, error });
  if (!isObj(json) || json.app !== APP_ID) return fail('唔係麻雀航空嘅備份檔案。');
  if (!SUPPORTED_VERSIONS.includes(json.formatVersion))
    return fail(`唔支援呢個備份版本（${String(json.formatVersion)}）。`);
  if (json.formatVersion !== 1 && !Array.isArray(json.games)) return fail('備份內容唔完整。');
  if (!Array.isArray(json.records) || !Array.isArray(json.destinations))
    return fail('備份內容唔完整。');

  const records: MahjongRecord[] = [];
  for (const [i, raw] of json.records.entries()) {
    const r = parseRecord(raw);
    if (!r) return fail(`第 ${i + 1} 筆麻雀紀錄格式無效。`);
    records.push(r);
  }
  const destinations: Destination[] = [];
  for (const [i, raw] of json.destinations.entries()) {
    const d = parseDestination(raw);
    if (!d) return fail(`第 ${i + 1} 個目的地格式無效。`);
    destinations.push(d);
  }
  const games: Game[] = [];
  for (const [i, raw] of (Array.isArray(json.games) ? json.games : []).entries()) {
    const g = parseGame(raw);
    if (!g) return fail(`第 ${i + 1} 場牌局格式無效。`);
    games.push(g);
  }
  if (hasDuplicateIds(games)) return fail('備份內有重複嘅牌局 ID。');
  if (games.filter((g) => g.status === 'active').length > 1)
    return fail('備份內有多於一場進行中牌局。');
  if (hasDuplicateIds(records)) return fail('備份內有重複嘅紀錄 ID。');
  const sourceIds = records.flatMap((r) => (r.source ? [{ id: r.source.gameId }] : []));
  if (hasDuplicateIds(sourceIds)) return fail('備份內有同一場牌局重複寫入嘅紀錄。');
  if (hasDuplicateIds(destinations)) return fail('備份內有重複嘅目的地 ID。');

  const settings = isObj(json.settings) ? json.settings : {};
  const ref = settings.referenceDestinationId;
  const referenceDestinationId =
    isId(ref) && destinations.some((d) => d.id === ref) ? ref : undefined;
  const { nickname } = settings;
  if (nickname !== undefined && !isValidNickname(nickname)) return fail('贊助人稱呼格式無效。');
  return {
    ok: true,
    data: {
      records,
      destinations,
      games,
      ...(referenceDestinationId ? { referenceDestinationId } : {}),
      ...(nickname ? { nickname } : {}),
    },
  };
}
