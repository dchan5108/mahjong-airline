import { LogIcon, SuitcaseIcon, TicketIcon, TilesIcon } from './components/icons';
import { UpdateBanner } from './components/UpdateBanner';
import { t } from './content/zh-HK';
import { useSettings } from './data/hooks';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GamePage } from './features/game/GamePage';
import { QuickCalcPage } from './features/game/QuickCalcPage';
import { SettlePage } from './features/game/SettlePage';
import { SetupPage } from './features/game/SetupPage';
import { TablePage } from './features/game/TablePage';
import { LogPage } from './features/log/LogPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TripsPage } from './features/trips/TripsPage';
import { href, type Route, useRoute } from './route';

const NAV_ITEMS = [
  { route: 'dashboard', Icon: TicketIcon },
  { route: 'trips', Icon: SuitcaseIcon },
  { route: 'game', Icon: TilesIcon },
  { route: 'log', Icon: LogIcon },
] as const;

const PAGES: Record<Route, () => React.JSX.Element> = {
  dashboard: DashboardPage,
  trips: TripsPage,
  game: GamePage,
  'game/quick': QuickCalcPage,
  'game/new': SetupPage,
  'game/table': TablePage,
  'game/settle': SettlePage,
  log: () => <LogPage />,
  'log/new': () => <LogPage startAdding />,
  settings: SettingsPage,
};

export default function App() {
  const route = useRoute();
  const settings = useSettings();
  if (!settings) return null;
  if (!settings.onboardedAt)
    return (
      <div className="app app-plain">
        <OnboardingPage />
      </div>
    );

  const Page = PAGES[route];
  const active = route === 'log/new' ? 'log' : route.startsWith('game') ? 'game' : route;
  // 四方位記分全畫面使用，底部改為牌局工具列。
  const showNav = route !== 'game/table';
  return (
    <div className="app">
      <Page key={route} />
      <UpdateBanner />
      {showNav && (
        <nav className="bottom-nav" aria-label="主要導航">
          {NAV_ITEMS.map(({ route: item, Icon }) => (
            <a key={item} href={href(item)} aria-current={active === item ? 'page' : undefined}>
              <Icon />
              {t.nav[item]}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
