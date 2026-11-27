import { useState, type ReactNode } from 'react';
import { FlowMap, MapLegend } from '../components/FlowMap';
import { Badge, Card, PageHeader, Select, TaskBadge, VerificationBadge } from '../components/ui';
import type { GraphNodeData } from '../lib/graph';
import { fmtDateTime } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';

export default function Network() {
  const { state } = useStore();
  const latest = [...state.recallEvents].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  const [evidenceId, setEvidenceId] = useState<string>('');
  const [eventId, setEventId] = useState<string>(latest?.id ?? '');
  const [selected, setSelected] = useState<{ id: string; data: GraphNodeData } | null>(null);

  const event = state.recallEvents.find((e) => e.id === eventId);
  const affectedCount = event ? event.affectedUsageIds.length + event.affectedDecisionIds.length : 0;
  const totalTargets = event
    ? state.usages.filter((u) => u.evidenceId === event.evidenceId).length + state.decisions.filter((d) => d.evidenceId === event.evidenceId).length
    : 0;

  return (
    <div>
      <PageHeader
        title="情報流通マップ"
        description="根拠情報から、商品ページ・資料・意思決定・公開情報へと情報がどう流れているか"
        actions={
          <>
            <Select className="w-auto" value={evidenceId} onChange={(e) => setEvidenceId(e.target.value)} aria-label="根拠情報">
              <option value="">すべての根拠情報</option>
              {state.evidences.map((e) => (
                <option key={e.id} value={e.id}>{e.id} {state.products.find((p) => p.id === e.productId)?.name}</option>
              ))}
            </Select>
            <Select className="w-auto" value={eventId} onChange={(e) => setEventId(e.target.value)} aria-label="強調する訂正案件" data-testid="event-select">
              <option value="">影響範囲の強調なし</option>
              {state.recallEvents.map((e) => (
                <option key={e.id} value={e.id}>{e.id} の影響範囲を強調</option>
              ))}
            </Select>
          </>
        }
      />

      {event && (
        <div className="anim-fade-in mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-ng/30 bg-card px-5 py-3 text-sm" data-testid="impact-summary">
          <span>
            <strong>{event.id}</strong>：{event.changedFields.map((c) => c.field).join('・')} の変更
          </span>
          <span>
            影響あり <strong className="text-ng">{affectedCount}</strong> / 登録 {totalTargets} 件
          </span>
          <span className="text-sub">影響なし {totalTargets - affectedCount} 件は薄く表示しています</span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card bodyClassName="p-3">
          <FlowMap
            state={state}
            evidenceId={evidenceId || null}
            recallEventId={eventId || null}
            selectedId={selected?.id ?? null}
            onSelect={(id, data) => setSelected(id && data ? { id, data } : null)}
            height={620}
          />
          <div className="px-2 pb-1 pt-3">
            <MapLegend />
          </div>
        </Card>
        <Card title="詳細" className="h-fit xl:sticky xl:top-20">
          {selected ? <NodeDetail data={selected.data} eventId={eventId || null} /> : <p className="text-sm text-sub">ノードを選択すると詳細を表示します。</p>}
        </Card>
      </div>
    </div>
  );
}

function NodeDetail({ data, eventId }: { data: GraphNodeData; eventId: string | null }) {
  const { state } = useStore();
  const vn = (vid: string) => state.versions.find((v) => v.id === vid)?.versionNumber ?? '?';
  const task = eventId
    ? state.recallTasks.find((t) => t.recallEventId === eventId && t.targetId === data.refId && t.targetType === data.kind)
    : undefined;

  const rows: [string, ReactNode][] = [];
  if (data.kind === 'evidence') {
    const ev = state.evidences.find((e) => e.id === data.refId)!;
    const v = state.versions.find((x) => x.id === ev.currentVersionId)!;
    rows.push(['発信元', ev.sourceName], ['承認済み', `v${v.versionNumber}`], ['対象ロット', v.applicableLots.join(', ')], ['承認日時', fmtDateTime(v.approvedAt)]);
  } else if (data.kind === 'usage') {
    const u = state.usages.find((x) => x.id === data.refId)!;
    rows.push(['媒体', u.type], ['管理担当者', u.owner], ['参照バージョン', `v${vn(u.referencedVersionId)}`], ['最終確認', fmtDateTime(u.lastVerifiedAt)]);
  } else if (data.kind === 'decision') {
    const d = state.decisions.find((x) => x.id === data.refId)!;
    rows.push(['種類', '意思決定記録'], ['管理担当者', d.owner], ['参照バージョン', `v${vn(d.referencedVersionId)}`]);
  } else {
    rows.push(['内容', '承認済みバージョンから自動生成される消費者向けページ']);
  }

  return (
    <div className="anim-fade-in text-sm">
      <div className="text-[11px] uppercase tracking-wider text-sub">{data.kind}</div>
      <div className="mt-1 font-semibold">{data.label}</div>
      <div className="mt-2">
        {data.kind === 'public' ? <Badge tone="ok">自動反映</Badge> : <VerificationBadge status={data.status} />}
      </div>
      <dl className="mt-4 space-y-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[88px_1fr] gap-2">
            <dt className="text-xs text-sub">{k}</dt>
            <dd className="text-xs">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <div className="text-xs text-sub">{data.kind === 'evidence' || data.kind === 'public' ? '情報項目' : '参照している情報項目'}</div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {data.fields.map((f) => {
            const hit = task?.matchedFields.includes(f);
            return (
              <span key={f} className={hit ? 'rounded-md bg-ng/10 px-1.5 py-0.5 text-[11px] font-semibold text-ng' : 'rounded-md border border-line px-1.5 py-0.5 text-[11px]'}>
                {f}
              </span>
            );
          })}
        </div>
      </div>
      {task && (
        <div className="mt-4 rounded-lg bg-canvas p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-sub">訂正対応</span>
            <TaskBadge status={task.status} />
          </div>
          <Link to={`/recalls/${task.recallEventId}`} className="mt-2 inline-block text-xs underline">訂正対応画面を開く →</Link>
        </div>
      )}
      {data.kind === 'evidence' && (
        <Link to={`/evidence/${data.refId}`} className="mt-4 inline-block text-xs underline">Evidence Passport を開く →</Link>
      )}
      {data.kind === 'public' && (
        <Link to={`/public/${data.refId}`} className="mt-4 inline-block text-xs underline">Public Passport を開く →</Link>
      )}
    </div>
  );
}
