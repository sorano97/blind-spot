import { ArrowRight } from 'lucide-react';
import { FlowMap, MapLegend } from '../components/FlowMap';
import { Badge, Card, DemoNotice, Empty, Kpi, PageHeader, ProgressBar, TaskBadge, VerificationBadge } from '../components/ui';
import { isDone } from '../domain/labels';
import { dashboardKpis, taskTotals } from '../domain/metrics';
import { fmtDateTime, fmtPercent } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';

export default function Dashboard() {
  const { state } = useStore();
  const k = dashboardKpis(state);
  const totals = taskTotals(state.recallTasks);

  const recentChanges = state.versions
    .filter((v) => v.status !== 'draft' && v.versionNumber !== '1.0')
    .sort((a, b) => ((a.approvedAt ?? '') < (b.approvedAt ?? '') ? 1 : -1))
    .slice(0, 4);

  const pendingTasks = state.recallTasks
    .filter((t) => !isDone(t.status))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, 6);

  const latestOpen = state.recallEvents.filter((e) => e.status === 'open').slice(-1)[0];
  const targetName = (type: string, id: string) =>
    type === 'usage' ? state.usages.find((u) => u.id === id)?.name : state.decisions.find((d) => d.id === id)?.title;

  return (
    <div>
      <PageHeader
        title="ダッシュボード"
        description="根拠情報と、その情報を使っている媒体・資料・意思決定の状況"
        actions={<DemoNotice />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="kpis">
        <Kpi label="登録済みの根拠情報" value={k.evidenceCount} sub="Evidence Passport" />
        <Kpi label="登録済みの情報利用先" value={k.usageCount} sub={`＋ 意思決定記録 ${k.decisionCount}件`} />
        <Kpi label="再確認が必要な利用先" value={k.needsReviewCount} tone={k.needsReviewCount > 0 ? 'ng' : undefined} sub="判断記録を含む" />
        <Kpi label="対応確認済みの利用先" value={k.verifiedCount} tone={k.verifiedCount > 0 ? 'ok' : undefined} sub="対応不要の判断を含む" />
        <Kpi label="進行中の訂正案件" value={k.openRecallCount} tone={k.openRecallCount > 0 ? 'warn' : undefined} sub="Decision Recall" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="情報流通マップ"
          actions={
            <Link to="/network" className="inline-flex items-center gap-1 text-xs text-sub hover:text-ink">
              詳しく見る <ArrowRight size={12} />
            </Link>
          }
        >
          <FlowMap state={state} recallEventId={latestOpen?.id ?? null} interactive={false} height={300} />
          <div className="mt-3">
            <MapLegend />
          </div>
        </Card>

        <Card title="登録済み利用先における更新確認率">
          <div className="text-[36px] font-semibold tabular-nums leading-none" data-testid="completion-rate">
            {fmtPercent(totals.rate)}
          </div>
          <p className="mt-2 text-xs text-sub">
            {totals.total === 0
              ? '訂正案件はまだありません'
              : `再確認対象 ${totals.total}件のうち ${totals.done}件が完了（対応確認済み ${totals.verified}・対応不要 ${totals.notRequired}）`}
          </p>
          <div className="mt-4">
            <ProgressBar done={totals.done} unknown={totals.unknown} total={totals.total} />
          </div>
          <dl className="mt-5 space-y-2 text-sm">
            {(
              [
                ['対応確認済み', totals.verified, 'ok'],
                ['対応不要（理由あり）', totals.notRequired, 'ok'],
                ['未完了（未通知〜対応中）', totals.pending, 'warn'],
                ['対応状況不明（完了に含めない）', totals.unknown, 'gray'],
              ] as const
            ).map(([l, v, t]) => (
              <div key={l} className="flex items-center justify-between">
                <dt>
                  <Badge tone={t}>{l}</Badge>
                </dt>
                <dd className="tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-line pt-3 text-[11px] leading-relaxed text-sub">
            ※ BLIND SPOT. に登録された利用先のみを集計しています。インターネット全体の更新率ではありません。
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="対応が必要な案件" actions={<Link to="/recalls" className="text-xs text-sub hover:text-ink">すべて表示</Link>}>
          {pendingTasks.length === 0 ? (
            <Empty>対応が必要な案件はありません</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {pendingTasks.map((t) => (
                <li key={t.id}>
                  <Link to={`/recalls/${t.recallEventId}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{targetName(t.targetType, t.targetId)}</div>
                      <div className="text-xs text-sub">
                        {t.recallEventId} ・ 影響項目：{t.matchedFields.join('・')}
                      </div>
                    </div>
                    <TaskBadge status={t.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="最近の情報変更" actions={<Link to="/evidence" className="text-xs text-sub hover:text-ink">根拠情報一覧</Link>}>
          {recentChanges.length === 0 ? (
            <Empty>まだ変更は承認されていません。Evidence Passport から情報を編集できます。</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {recentChanges.map((v) => {
                const ev = state.evidences.find((e) => e.id === v.evidenceId)!;
                const p = state.products.find((x) => x.id === ev.productId);
                return (
                  <li key={v.id}>
                    <Link to={`/evidence/${v.evidenceId}`} className="block py-2.5 hover:opacity-80">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                          {p?.name} <span className="text-sub">v{v.versionNumber}</span>
                        </span>
                        <span className="text-xs text-sub">{fmtDateTime(v.approvedAt)}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-sub">{v.changeReason}</div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="情報利用先の更新状況" actions={<Link to="/usage" className="text-xs text-sub hover:text-ink">利用先一覧</Link>}>
          <ul className="divide-y divide-line">
            {[...state.usages.map((u) => ({ id: u.id, name: u.name, status: u.verificationStatus, sub: u.type })),
              ...state.decisions.map((d) => ({ id: d.id, name: d.title, status: d.status, sub: '意思決定記録' }))].map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm">{x.name}</div>
                  <div className="text-xs text-sub">{x.id} ・ {x.sub}</div>
                </div>
                <VerificationBadge status={x.status} />
              </li>
            ))}
          </ul>
        </Card>

        <Card title="最近の対応履歴">
          <ul className="space-y-3">
            {state.auditLogs
              .slice(-8)
              .reverse()
              .map((l) => (
                <li key={l.id} className="anim-fade-in flex gap-3 text-sm">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/40" />
                  <div className="min-w-0">
                    <div>
                      {l.action} <span className="font-mono text-xs text-sub">{l.targetId}</span>
                    </div>
                    <div className="text-xs text-sub">
                      {l.actor} ・ {fmtDateTime(l.timestamp)}
                    </div>
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
