import { Bell, FileText, FlaskConical, Globe, LayoutDashboard, Link2, Network, Siren } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { markNotificationsRead } from '../domain/actions';
import type { Role } from '../domain/types';
import { fmtDateTime } from '../lib/format';
import { Link, useRouter } from '../lib/router';
import { ROLE_ACTOR, ROLE_LABEL, useStore } from '../store/StoreContext';
import { cx } from './ui';

const NAV = [
  { to: '/', label: 'ダッシュボード', icon: LayoutDashboard },
  { to: '/evidence', label: 'Evidence Passport', icon: FileText },
  { to: '/usage', label: '情報利用先', icon: Link2 },
  { to: '/network', label: '情報流通マップ', icon: Network },
  { to: '/recalls', label: 'Decision Recall', icon: Siren },
];

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRouter();
  const { state, role } = useStore();
  const firstEvidence = state.evidences[0]?.id ?? 'E-001';
  const openRecalls = state.recallEvents.filter((e) => e.status === 'open').length;

  const isActive = (to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(to + '/'));

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-card md:flex">
        <div className="px-5 pb-6 pt-6">
          <Link to="/" className="block">
            <div className="text-[17px] font-bold tracking-tight">BLIND SPOT.</div>
            <div className="mt-0.5 text-[11px] text-sub">情報社会にも、安全運転支援を。</div>
          </Link>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={cx(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                isActive(to) ? 'bg-ink text-white' : 'text-ink/80 hover:bg-canvas',
              )}
            >
              <Icon size={16} />
              <span className="flex-1">{label}</span>
              {to === '/recalls' && openRecalls > 0 && (
                <span className={cx('rounded-full px-1.5 text-[11px] font-semibold', isActive(to) ? 'bg-white text-ink' : 'bg-ng text-white')}>
                  {openRecalls}
                </span>
              )}
            </Link>
          ))}
          <div className="my-3 border-t border-line" />
          <Link
            to={`/public/${firstEvidence}`}
            className={cx('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-canvas', path.startsWith('/public') && 'bg-ink text-white')}
          >
            <Globe size={16} />
            Public Passport
          </Link>
          <Link
            to="/demo"
            className={cx('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm', isActive('/demo') ? 'bg-ink text-white' : 'text-ink/80 hover:bg-canvas')}
          >
            <FlaskConical size={16} />
            デモ・実験
          </Link>
        </nav>
        <div className="border-t border-line p-4 text-[11px] leading-relaxed text-sub">
          プロトタイプ（架空データ）<br />
          現在の役割：{ROLE_LABEL[role]}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        {/* モバイル用の簡易ナビ */}
        <nav className="flex gap-1 overflow-x-auto border-b border-line bg-card px-3 py-2 md:hidden">
          {[...NAV, { to: `/public/${firstEvidence}`, label: 'Public', icon: Globe }, { to: '/demo', label: 'デモ', icon: FlaskConical }].map(
            ({ to, label }) => (
              <Link key={to} to={to} className={cx('whitespace-nowrap rounded-md px-2.5 py-1 text-xs', isActive(to) ? 'bg-ink text-white' : 'text-sub')}>
                {label}
              </Link>
            ),
          )}
        </nav>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-8 md:px-10">
          {role === 'consumer' ? <ConsumerGate firstEvidence={firstEvidence} /> : children}
        </main>
      </div>
      <Toasts />
    </div>
  );
}

function ConsumerGate({ firstEvidence }: { firstEvidence: string }) {
  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <Globe className="mx-auto text-sub" size={28} />
      <h1 className="mt-4 text-lg font-semibold">消費者ロールでは管理画面を表示しません</h1>
      <p className="mt-2 text-sm text-sub">消費者が確認できるのは、公開された商品情報（Public Passport）のみです。</p>
      <Link to={`/public/${firstEvidence}`} className="mt-6 inline-flex h-9 items-center rounded-lg bg-ink px-4 text-sm font-medium text-white">
        Public Passport を開く
      </Link>
    </div>
  );
}

export function RoleSwitcher() {
  const { role, setRole } = useStore();
  return (
    <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5" role="radiogroup" aria-label="役割の切り替え">
      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
        <button
          key={r}
          type="button"
          role="radio"
          aria-checked={role === r}
          onClick={() => setRole(r)}
          className={cx('rounded-md px-2.5 py-1 text-xs transition-colors', role === r ? 'bg-card font-semibold text-ink shadow-sm' : 'text-sub hover:text-ink')}
        >
          {ROLE_LABEL[r]}
        </button>
      ))}
    </div>
  );
}

function TopBar() {
  const { state, role, run } = useStore();
  const [open, setOpen] = useState(false);
  // 小売ロールでは自社（小売店）宛て、メーカーロールでは全通知を表示する
  const mine = state.notifications
    .filter((n) => (role === 'retail' ? n.to.includes('小売') : true))
    .slice()
    .reverse();
  const unread = mine.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-card/95 px-5 backdrop-blur md:px-10">
      <div className="text-sm font-bold md:hidden">BLIND SPOT.</div>
      <div className="hidden text-xs text-sub md:block">操作者：{ROLE_ACTOR[role]}</div>
      <div className="flex items-center gap-3">
        <RoleSwitcher />
        <div className="relative">
          <button
            type="button"
            aria-label="アプリ内通知"
            className="relative rounded-lg p-2 text-sub hover:bg-canvas hover:text-ink"
            onClick={() => setOpen((v) => !v)}
          >
            <Bell size={18} />
            {unread > 0 && (
              <span className="anim-pop absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-ng px-1 text-center text-[10px] font-semibold leading-4 text-white">
                {unread}
              </span>
            )}
          </button>
          {open && (
            <div className="anim-fade-in absolute right-0 top-11 w-[340px] rounded-xl border border-line bg-card">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <span className="text-xs font-semibold">アプリ内通知（模擬）</span>
                <button
                  type="button"
                  className="text-xs text-sub hover:text-ink"
                  onClick={() => run((s) => markNotificationsRead(s, null))}
                >
                  すべて既読
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {mine.length === 0 && <div className="px-4 py-6 text-center text-xs text-sub">通知はありません</div>}
                {mine.map((n) => (
                  <div key={n.id} className={cx('border-b border-line px-4 py-3 last:border-0', !n.read && 'bg-canvas')}>
                    <div className="text-[11px] text-sub">
                      宛先：{n.to} ・ {fmtDateTime(n.createdAt)}
                    </div>
                    <div className="mt-1 text-xs leading-relaxed">{n.message}</div>
                  </div>
                ))}
              </div>
              <div className="border-t border-line px-4 py-2 text-[11px] text-sub">実際のメール送信は行いません。</div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cx(
            'anim-fade-in pointer-events-auto max-w-sm rounded-lg border bg-card px-4 py-3 text-sm shadow-sm',
            t.kind === 'error' ? 'border-ng/40 text-ng' : t.kind === 'info' ? 'border-line' : 'border-ok/40 text-ok',
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
