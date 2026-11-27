import { Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { Badge, Button, Card, Empty, FieldLabel, Input, Modal, Mono, PageHeader, Table, Td } from '../components/ui';
import { createEvidence } from '../domain/actions';
import { fmtDateTime } from '../lib/format';
import { Link, useRouter } from '../lib/router';
import { useStore } from '../store/StoreContext';

export default function EvidenceList() {
  const { state, role } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return state.evidences
      .map((ev) => {
        const product = state.products.find((p) => p.id === ev.productId)!;
        const version = state.versions.find((v) => v.id === ev.currentVersionId)!;
        const linked = state.usages.filter((u) => u.evidenceId === ev.id).length + state.decisions.filter((d) => d.evidenceId === ev.id).length;
        return { ev, product, version, linked };
      })
      .filter(({ ev, product }) => !query || ev.id.toLowerCase().includes(query) || product.name.toLowerCase().includes(query) || product.gtin.includes(query));
  }, [state, q]);

  return (
    <div>
      <PageHeader
        title="Evidence Passport"
        description="商品情報の根拠（発信元・バージョン・適用範囲）を管理します"
        actions={
          role === 'maker' && (
            <Button variant="primary" onClick={() => setOpen(true)}>
              <Plus size={15} /> 根拠情報を登録
            </Button>
          )
        }
      />
      <Card>
        <div className="relative mb-4 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-sub" />
          <Input className="pl-9" placeholder="商品名・Evidence ID・商品識別番号で検索" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {rows.length === 0 ? (
          <Empty>該当する根拠情報がありません</Empty>
        ) : (
          <Table head={['Evidence ID', '商品名', '発信元', 'バージョン', '適用範囲', '承認状態', '最終更新日時', '関連利用先数']}>
            {rows.map(({ ev, product, version, linked }) => (
              <tr key={ev.id} className="hover:bg-canvas/60">
                <Td><Mono>{ev.id}</Mono></Td>
                <Td>
                  <Link to={`/evidence/${ev.id}`} className="font-medium underline-offset-4 hover:underline">
                    {product.name}
                  </Link>
                </Td>
                <Td className="text-sub">{ev.sourceName}</Td>
                <Td className="tabular-nums">v{version.versionNumber}</Td>
                <Td className="text-xs">{version.applicableLots.join(', ') || '—'}</Td>
                <Td>
                  {ev.draftVersionId ? <Badge tone="warn">下書きあり</Badge> : <Badge tone="ok">承認済み</Badge>}
                </Td>
                <Td className="text-xs text-sub">{fmtDateTime(version.approvedAt)}</Td>
                <Td className="tabular-nums">{linked}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <NewEvidenceModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function NewEvidenceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { run } = useStore();
  const { navigate } = useRouter();
  const [f, setF] = useState({
    productName: '',
    gtin: '',
    manufacturer: 'MARUGOTO FOODS（架空）',
    sourceName: '',
    sourceUrl: '',
    contact: '',
    lots: '',
    validFrom: '',
    approvedBy: '',
  });
  const [fields, setFields] = useState<[string, string][]>([
    ['内容量', ''],
    ['原材料', ''],
    ['アレルゲン', ''],
  ]);
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = () => {
    const r = run(
      (s, ctx) =>
        createEvidence(s, ctx, {
          ...f,
          fields: Object.fromEntries(fields.filter(([k]) => k.trim())),
          applicableLots: f.lots.split(/[,、\s]+/),
          validFrom: f.validFrom || null,
          validTo: null,
        }),
      '根拠情報を登録しました（v1.0）',
    );
    if (r) {
      onClose();
      navigate(`/evidence/${r.evidenceId}`);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="根拠情報を登録"
      wide
      footer={
        <>
          <Button onClick={onClose}>キャンセル</Button>
          <Button variant="primary" onClick={submit}>登録して承認（v1.0）</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldLabel label="商品名" required><Input value={f.productName} onChange={set('productName')} /></FieldLabel>
        <FieldLabel label="商品識別番号（GTIN 等）"><Input value={f.gtin} onChange={set('gtin')} /></FieldLabel>
        <FieldLabel label="メーカー名" required><Input value={f.manufacturer} onChange={set('manufacturer')} /></FieldLabel>
        <FieldLabel label="発信元" required><Input value={f.sourceName} onChange={set('sourceName')} placeholder="例：品質保証部" /></FieldLabel>
        <FieldLabel label="参照URL"><Input value={f.sourceUrl} onChange={set('sourceUrl')} /></FieldLabel>
        <FieldLabel label="消費者向け問い合わせ先"><Input value={f.contact} onChange={set('contact')} /></FieldLabel>
        <FieldLabel label="対象ロット" hint="カンマ区切りで複数入力"><Input value={f.lots} onChange={set('lots')} placeholder="DEMO-101" /></FieldLabel>
        <FieldLabel label="適用開始日"><Input type="date" value={f.validFrom} onChange={set('validFrom')} /></FieldLabel>
        <FieldLabel label="承認担当者" required><Input value={f.approvedBy} onChange={set('approvedBy')} /></FieldLabel>
      </div>
      <div className="mt-6">
        <div className="mb-2 text-xs font-medium">情報項目（商品名は自動で追加されます）</div>
        <div className="space-y-2">
          {fields.map(([k, v], i) => (
            <div key={i} className="flex gap-2">
              <Input className="w-40" value={k} placeholder="項目名" onChange={(e) => setFields(fields.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} />
              <Input value={v} placeholder="値" onChange={(e) => setFields(fields.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} />
              <Button variant="ghost" aria-label="項目を削除" onClick={() => setFields(fields.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
        </div>
        <Button size="sm" className="mt-2" onClick={() => setFields([...fields, ['', '']])}>
          <Plus size={13} /> 項目を追加
        </Button>
      </div>
    </Modal>
  );
}
