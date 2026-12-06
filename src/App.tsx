import { UpdateBanner } from './components/UpdateBanner';
import { t } from './content/zh-HK';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { RecordsPage } from './features/records/RecordsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StatsPage } from './features/stats/StatsPage';
import { TripsPage } from './features/trips/TripsPage';
import { href, type Route, useRoute } from './route';

const NAV_ITEMS: readonly Exclude<Route, 'settings'>[] = ['dashboard', 'records', 'trips', 'stats'];

const PAGES: Record<Route, () => React.JSX.Element> = {
  dashboard: DashboardPage,
  records: RecordsPage,
  trips: TripsPage,
  stats: StatsPage,
  settings: SettingsPage,
};

export default function App() {
  const route = useRoute();
  const Page = PAGES[route];
  return (
    <div className="app">
      <Page />
      <UpdateBanner />
      <nav className="bottom-nav" aria-label="主要導航">
        {NAV_ITEMS.map((item) => (
          <a key={item} href={href(item)} aria-current={route === item ? 'page' : undefined}>
            {t.nav[item]}
          </a>
        ))}
      </nav>
    </div>
  );
}
