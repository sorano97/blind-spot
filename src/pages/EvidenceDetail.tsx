import { ExternalLink, Globe, Pencil } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DiffTable } from '../components/DiffTable';
import { Badge, Button, Card, Empty, Mono, PageHeader, Select, Table, Td, VerificationBadge } from '../components/ui';
import { versionsOf } from '../domain/actions';
import { diffFields, diffScope } from '../domain/diff';
import { fmtDate, fmtDateTime } from '../lib/format';
import { Link, useRouter } from '../lib/router';
import { useStore } from '../store/StoreContext';
import NotFound from './NotFound';

export default function EvidenceDetail({ id }: { id: string }) {
  const { state, role } = useStore();
  const { navigate } = useRouter();
  const ev = state.evidences.find((e) => e.id === id);
  const versions = useMemo(() => (ev ? versionsOf(state, ev.id) : []), [state, ev]);
  const published = versions.filter((v) => v.status !== 'draft');
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');

  if (!ev) return <NotFound />;
  const product = state.products.find((p) => p.id === ev.productId)!;
  const current = versions.find((v) => v.id === ev.currentVersionId)!;
  const draft = versions.find((v) => v.id === ev.draftVersionId);
  const usages = state.usages.filter((u) => u.evidenceId === ev.id);
  const decisions = state.decisions.filter((d) => d.evidenceId === ev.id);

  const from = published.find((v) => v.id === fromId) ?? published[published.length - 2] ?? published[0];
  const to = published.find((v) => v.id === toId) ?? published[published.length - 1];
  const vn = (vid: string) => state.versions.find((v) => v.id === vid)?.versionNumber ?? '?';

  const info: [string, ReactNode][] = [
    ['商品名', product.name],
    ['商品識別番号', product.gtin || '—'],
    ['内容量', current.fields['内容量'] ?? '未登録'],
    ['原材料', current.fields['原材料'] ?? '未登録'],
    ['アレルゲン', current.fields['アレルゲン'] ?? '未登録'],
    ['栄養成分', current.fields['栄養成分'] ?? '未登録'],
    ['対象ロット', current.applicableLots.join(', ') || '—'],
    ['適用開始日', fmtDate(current.validFrom)],
    ['発信元', ev.sourceName],
    [
      '参照URL',
      ev.sourceUrl ? (
        <a href={ev.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
          {ev.sourceUrl} <ExternalLink size={12} />
        </a>
      ) : (
        '—'
      ),
    ],
    ['承認担当者', current.approvedBy ?? '—'],
    ['承認日時', fmtDateTime(current.approvedAt)],
  ];
  const otherFields = Object.entries(current.fields).filter(([k]) => !['商品名', '内容量', '原材料', 'アレルゲン', '栄養成分'].includes(k));

  return (
    <div>
      <PageHeader
        title={product.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Mono>{ev.id}</Mono>
            <Badge tone="ok">承認済み v{current.versionNumber}</Badge>
            {draft && <Badge tone="warn">下書き v{draft.versionNumber} あり</Badge>}
          </span>
        }
        actions={
          <>
            <Button onClick={() => navigate(`/public/${ev.id}`)}>
              <Globe size={15} /> Public Passport
            </Button>
            {role === 'maker' && (
              <Button variant="primary" onClick={() => navigate(`/evidence/${ev.id}/edit`)} data-testid="edit-evidence">
                <Pencil size={15} /> {draft ? '下書きを編集' : '情報を編集'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="現在の承認済み情報" className="lg:col-span-3">
          <dl className="divide-y divide-line text-sm">
            {[...info.slice(0, 6), ...otherFields.map(([k, v]) => [k, v] as [string, ReactNode]), ...info.slice(6)].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[120px_1fr] gap-4 py-2.5">
                <dt className="text-xs text-sub">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title={`この情報を使っている利用先（${usages.length + decisions.length}）`} className="lg:col-span-2">
          {usages.length + decisions.length === 0 ? (
            <Empty>まだ利用先が登録されていません</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {usages.map((u) => (
                <li key={u.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{u.name}</span>
                    <VerificationBadge status={u.verificationStatus} />
                  </div>
                  <div className="mt-0.5 text-xs text-sub">
                    参照：{u.referencedFields.join('・')} ・ v{vn(u.referencedVersionId)}
                  </div>
                </li>
              ))}
              {decisions.map((d) => (
                <li key={d.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{d.title}</span>
                    <VerificationBadge status={d.status} />
                  </div>
                  <div className="mt-0.5 text-xs text-sub">
                    意思決定記録 ・ 参照：{d.referencedFields.join('・')} ・ v{vn(d.referencedVersionId)}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link to="/usage" className="mt-3 inline-block text-xs text-sub hover:text-ink">利用先を登録・管理する →</Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title="バージョン差分" className="lg:col-span-3">
          {published.length < 2 ? (
            <Empty>比較できる過去のバージョンがまだありません</Empty>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
                <Select className="w-auto" value={from.id} onChange={(e) => setFromId(e.target.value)} aria-label="比較元">
                  {published.map((v) => <option key={v.id} value={v.id}>v{v.versionNumber}</option>)}
                </Select>
                <span className="text-sub">→</span>
                <Select className="w-auto" value={to.id} onChange={(e) => setToId(e.target.value)} aria-label="比較先">
                  {published.map((v) => <option key={v.id} value={v.id}>v{v.versionNumber}</option>)}
                </Select>
              </div>
              <DiffTable changes={diffFields(from.fields, to.fields)} />
              {diffScope(from, to).map((line) => (
                <p key={line} className="mt-2 text-xs text-sub">適用範囲の変更：{line}</p>
              ))}
            </>
          )}
        </Card>

        <Card title="更新履歴" className="lg:col-span-2">
          <Table head={['版', '状態', '変更理由', '承認']} className="[&_table]:min-w-0">
            {versions
              .slice()
              .reverse()
              .map((v) => (
                <tr key={v.id}>
                  <Td className="tabular-nums">v{v.versionNumber}</Td>
                  <Td>
                    {v.status === 'approved' ? <Badge tone="ok">現行</Badge> : v.status === 'draft' ? <Badge tone="warn">下書き</Badge> : <Badge tone="gray">旧版</Badge>}
                  </Td>
                  <Td className="text-xs">{v.changeReason || '—'}</Td>
                  <Td className="whitespace-nowrap text-xs text-sub">{v.approvedAt ? fmtDate(v.approvedAt) : '—'}</Td>
                </tr>
              ))}
          </Table>
        </Card>
      </div>
    </div>
  );
}
