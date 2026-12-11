import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useActiveGame, useSettings } from '../../data/hooks';
import { repo } from '../../data/repo';
import { type Game, type Players, replay, seatOf } from '../../domain/mahjong/game';
import { SEATS } from '../../domain/mahjong/types';
import type { KeepChoice } from './NewGameSheet';
import { NewGame, type NewGamePrefill } from './SetupPage';
import { Table } from './TablePage';

/** 牌局分頁：有進行中牌局就直接顯示四方桌，否則顯示開局。 */
export function GamePage() {
  const settings = useSettings();
  const active = useActiveGame();
  /** 牌桌上「開新牌局」揀咗唔沿用某啲設定時，開局表單用呢個預填。 */
  const [prefill, setPrefill] = useState<NewGamePrefill | null>(null);
  if (!settings || active === undefined) return <p className="page muted">{t.loading}</p>;

  const startNew = async (game: Game, keep: KeepChoice) => {
    // 沿用玩家 = 按目前座位（換位後）重新排列，東位起莊。
    const state = replay(game);
    const players = SEATS.map((seat) => game.players[state.playerAt[seat]]) as Players;
    const me = game.me === undefined ? undefined : seatOf(state, game.me);
    const kept: NewGamePrefill = {
      ...(keep.rules ? { rules: game.rules } : {}),
      ...(keep.players ? { players, ...(me !== undefined ? { me } : {}) } : {}),
    };
    if (kept.rules && kept.players) {
      await repo.createGame({ rules: kept.rules, players: kept.players, me, initialDealer: 0 });
    } else {
      setPrefill(kept);
      await repo.finishGame(game.id);
    }
  };

  return active ? (
    <Table game={active} onNewGame={(keep) => startNew(active, keep)} />
  ) : (
    <NewGame last={prefill ?? settings.lastGame} />
  );
}
