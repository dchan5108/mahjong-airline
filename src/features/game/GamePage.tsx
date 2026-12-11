import { t } from '../../content/zh-HK';
import { useActiveGame, useSettings } from '../../data/hooks';
import { NewGame } from './SetupPage';
import { Table } from './TablePage';

/** 牌局分頁：有進行中牌局就直接顯示四方桌，否則顯示開局。 */
export function GamePage() {
  const settings = useSettings();
  const active = useActiveGame();
  if (!settings || active === undefined) return <p className="page muted">{t.loading}</p>;
  return active ? <Table game={active} /> : <NewGame last={settings.lastGame} />;
}
