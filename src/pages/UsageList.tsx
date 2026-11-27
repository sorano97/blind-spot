import { ExternalLink, Plus } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, Card, Checkbox, FieldLabel, Input, Modal, Mono, PageHeader, Select, Table, Td, VerificationBadge } from '../components/ui';
import { createDecision, createUsage } from '../domain/actions';
import { MEDIA_TYPES, type MediaType, type Period } from '../domain/types';
import { fmtDate, fmtDateTime } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';

export default function UsageList() {
  const { state, role } = useStore();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const vn = (vid: string) => state.versions.find((v) => v.id === vid)?.versionNumber ?? '?';
  const scopeText = (lots: string[] | null, p: Period | null) => {
    const parts: string[] = [];
    if (lots) parts.push(lots.join(', '));
    if (p) parts.push(`${fmtDate(p.from, '…')}〜${fmtDate(p.to, '')}`);
    return parts.length ? parts.join(' / ') : '不明';
  };

  const usages = state.usages.filter((u) => !filter || u.evidenceId === filter);
  const decisions = state.decisions.filter((d) => !filter || d.evidenceId === filter);

  return (
    <div>
      <PageHeader
        title="情報利用先（Information Link）"
        description="根拠情報の「どの項目」を、どの媒体・資料・意思決定が使っているかを登録します"
        actions={
          <>
            <Select className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="根拠情報で絞り込み">
              <option value="">すべての根拠情報</option>
              {state.evidences.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.id} {state.products.find((p) => p.id === e.productId)?.name}
                </option>
              ))}
            </Select>
            {role !== 'consumer' && (
              <Button variant="primary" onClick={() => setOpen(true)} data-testid="open-new-usage">
                <Plus size={15} /> 利用先を登録
              </Button>
            )}
          </>
        }
      />

      <Card title={`媒体・資料（${usages.length}）`}>
        <Table head={['Usage ID', '利用先の名称', '媒体の種類', '管理担当者', '使用している根拠情報', '使用している情報項目', '参照バージョン', '適用範囲', '確認状況']}>
          {usages.map((u) => (
            <tr key={u.id} data-testid={`usage-row-${u.id}`}>
              <Td><Mono>{u.id}</Mono></Td>
              <Td>
                <div className="font-medium">{u.name}</div>
                {u.url && (
                  <a href={u.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-sub hover:text-ink">
                    URL <ExternalLink size={11} />
                  </a>
                )}
              </Td>
              <Td className="text-xs">{u.type}</Td>
              <Td className="text-xs text-sub">{u.owner}</Td>
              <Td><Link to={`/evidence/${u.evidenceId}`} className="font-mono text-xs underline-offset-4 hover:underline">{u.evidenceId}</Link></Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {u.referencedFields.map((f) => <FieldChip key={f}>{f}</FieldChip>)}
                </div>
              </Td>
              <Td className="tabular-nums">v{vn(u.referencedVersionId)}</Td>
              <Td className="text-xs">{scopeText(u.applicableLots, u.applicablePeriod)}</Td>
              <Td>
                <VerificationBadge status={u.verificationStatus} />
                <div className="mt-1 text-[11px] text-sub">最終確認 {fmtDateTime(u.lastVerifiedAt)}</div>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title={`意思決定記録（${decisions.length}）`} className="mt-6">
        <Table head={['Decision ID', '意思決定', '管理担当者', '根拠情報', '参照している情報項目', '参照バージョン', '適用範囲', '確認状況']}>
          {decisions.map((d) => (
            <tr key={d.id}>
              <Td><Mono>{d.id}</Mono></Td>
              <Td className="font-medium">{d.title}</Td>
              <Td className="text-xs text-sub">{d.owner}</Td>
              <Td><span className="font-mono text-xs">{d.evidenceId}</span></Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {d.referencedFields.map((f) => <FieldChip key={f}>{f}</FieldChip>)}
                </div>
              </Td>
              <Td className="tabular-nums">v{vn(d.referencedVersionId)}</Td>
              <Td className="text-xs">{scopeText(d.applicableLots, d.applicablePeriod)}</Td>
              <Td><VerificationBadge status={d.status} /></Td>
            </tr>
          ))}
        </Table>
      </Card>

      <p className="mt-4 text-xs text-sub">
        ※ 利用先が参照している「情報項目」単位で影響を判定します。例えば内容量だけを引用している資料は、原材料が変わっても再確認対象になりません。
      </p>

      <NewLinkModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

const FieldChip = ({ children }: { children: ReactNode }) => (
  <span className="rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[11px]">{children}</span>
);

function NewLinkModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, run } = useStore();
  const [kind, setKind] = useState<'usage' | 'decision'>('usage');
  const [evidenceId, setEvidenceId] = useState(state.evidences[0]?.id ?? '');
  const [name, setName] = useState('');
  const [type, setType] = useState<MediaType>('ECサイト');
  const [url, setUrl] = useState('');
  const [owner, setOwner] = useState('');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [lotMode, setLotMode] = useState<'lots' | 'unknown'>('lots');
  const [selectedLots, setSelectedLots] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const ev = state.evidences.find((e) => e.id === evidenceId);
  const current = ev ? state.versions.find((v) => v.id === ev.currentVersionId) : undefined;
  const allLots = useMemo(
    () => [...new Set(state.versions.filter((v) => v.evidenceId === evidenceId && v.status !== 'draft').flatMap((v) => v.applicableLots))],
    [state, evidenceId],
  );

  const toggle = (list: string[], v: string, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));

  const reset = () => {
    setName(''); setUrl(''); setOwner(''); setSelectedFields([]); setSelectedLots([]); setFrom(''); setTo('');
  };

  const submit = () => {
    const applicableLots = lotMode === 'unknown' ? null : selectedLots;
    const applicablePeriod = from || to ? { from: from || null, to: to || null } : null;
    const r =
      kind === 'usage'
        ? run((s, ctx) => createUsage(s, ctx, { name, type, url, owner, evidenceId, referencedFields: selectedFields, applicableLots, applicablePeriod }), '情報利用先を登録しました')
        : run((s, ctx) => createDecision(s, ctx, { title: name, owner, evidenceId, referencedFields: selectedFields, applicableLots, applicablePeriod }), '意思決定記録を登録しました');
    if (r) {
      reset();
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="利用先を登録"
      wide
      footer={
        <>
          <Button onClick={onClose}>キャンセル</Button>
          <Button variant="primary" onClick={submit} data-testid="submit-usage">登録する</Button>
        </>
      }
    >
      <div className="mb-5 inline-flex rounded-lg border border-line bg-canvas p-0.5 text-xs">
        {(['usage', 'decision'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={kind === k ? 'rounded-md bg-card px-3 py-1 font-semibold shadow-sm' : 'px-3 py-1 text-sub'}
          >
            {k === 'usage' ? '媒体・資料' : '意思決定記録'}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FieldLabel label="使用している根拠情報" required>
          <Select value={evidenceId} onChange={(e) => { setEvidenceId(e.target.value); setSelectedFields([]); setSelectedLots([]); }}>
            {state.evidences.map((e) => (
              <option key={e.id} value={e.id}>{e.id} {state.products.find((p) => p.id === e.productId)?.name}</option>
            ))}
          </Select>
        </FieldLabel>
        <FieldLabel label={kind === 'usage' ? '利用先の名称' : '意思決定の名称'} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} data-testid="usage-name" />
        </FieldLabel>
        {kind === 'usage' && (
          <>
            <FieldLabel label="媒体の種類" required>
              <Select value={type} onChange={(e) => setType(e.target.value as MediaType)}>
                {MEDIA_TYPES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </FieldLabel>
            <FieldLabel label="URL"><Input value={url} onChange={(e) => setUrl(e.target.value)} /></FieldLabel>
          </>
        )}
        <FieldLabel label="管理担当者" required>
          <Input value={owner} onChange={(e) => setOwner(e.target.value)} data-testid="usage-owner" />
        </FieldLabel>
      </div>

      <div className="mt-5">
        <div className="mb-2 text-xs font-medium">使用している情報項目 <span className="text-ng">*</span></div>
        <div className="flex flex-wrap gap-x-5 gap-y-2" data-testid="field-checkboxes">
          {Object.keys(current?.fields ?? {}).map((f) => (
            <Checkbox key={f} label={f} checked={selectedFields.includes(f)} onChange={(on) => setSelectedFields(toggle(selectedFields, f, on))} />
          ))}
        </div>
        <p className="mt-1.5 text-xs text-sub">参照バージョン：v{current?.versionNumber}（登録時点の承認済みバージョン）</p>
      </div>

      <div className="mt-5">
        <div className="mb-2 text-xs font-medium">適用範囲</div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Checkbox label="適用ロットが分からない" checked={lotMode === 'unknown'} onChange={(on) => setLotMode(on ? 'unknown' : 'lots')} />
          {lotMode === 'lots' &&
            allLots.map((l) => (
              <Checkbox key={l} label={l} checked={selectedLots.includes(l)} onChange={(on) => setSelectedLots(toggle(selectedLots, l, on))} />
            ))}
        </div>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <FieldLabel label="掲載開始日（任意）"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></FieldLabel>
          <FieldLabel label="掲載終了日（任意）"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></FieldLabel>
        </div>
        <p className="mt-1.5 text-xs text-sub">ロットも期間も分からない場合、変更時は「確認不能」として要確認に表示されます。</p>
      </div>
    </Modal>
  );
}
