import type { ReactNode } from 'react';
import { Layout } from './components/Layout';
import { matchPath, RouterProvider, useRouter } from './lib/router';
import Dashboard from './pages/Dashboard';
import Demo from './pages/Demo';
import EvidenceDetail from './pages/EvidenceDetail';
import EvidenceEdit from './pages/EvidenceEdit';
import EvidenceList from './pages/EvidenceList';
import Network from './pages/Network';
import NotFound from './pages/NotFound';
import PublicPassport from './pages/PublicPassport';
import { RecallDetail, RecallList } from './pages/Recalls';
import UsageList from './pages/UsageList';
import { StoreProvider } from './store/StoreContext';

type Route = [pattern: string, render: (p: Record<string, string>) => ReactNode];

const ADMIN_ROUTES: Route[] = [
  ['/', () => <Dashboard />],
  ['/evidence', () => <EvidenceList />],
  ['/evidence/:id', (p) => <EvidenceDetail id={p.id} />],
  ['/evidence/:id/edit', (p) => <EvidenceEdit key={p.id} id={p.id} />],
  ['/network', () => <Network />],
  ['/usage', () => <UsageList />],
  ['/recalls', () => <RecallList />],
  ['/recalls/:id', (p) => <RecallDetail id={p.id} />],
  ['/demo', () => <Demo />],
];

function Routes() {
  const { path } = useRouter();

  // 消費者向けページは管理画面のレイアウトを使わない
  const pub = matchPath('/public/:id', path);
  if (pub) return <PublicPassport key={pub.id} id={pub.id} />;

  for (const [pattern, render] of ADMIN_ROUTES) {
    const params = matchPath(pattern, path);
    if (params) return <Layout>{render(params)}</Layout>;
  }
  return (
    <Layout>
      <NotFound />
    </Layout>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <RouterProvider>
        <Routes />
      </RouterProvider>
    </StoreProvider>
  );
}
