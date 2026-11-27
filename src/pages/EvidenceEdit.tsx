import { CircleAlert, Plus, Save, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DiffTable } from '../components/DiffTable';
import { Badge, Button, Card, Empty, FieldLabel, Input, Modal, PageHeader, Textarea } from '../components/ui';
import { approveAndPublish, discardDraft, saveDraft } from '../domain/actions';
import { diffScope } from '../domain/diff';
import { computeImpact, EXCLUDE_REASON_LABEL } from '../domain/impact';
import { DEMO_CHANGE } from '../domain/seed';
import type { Fields } from '../domain/types';
import { Link, useRouter } from '../lib/router';
import { useStore } from '../store/StoreContext';
import NotFound from './NotFound';

export default function EvidenceEdit({ id }: { id: string }) {
  const { state, role, run, toast } = useStore();
  const { navigate } = useRouter();
  const ev = state.evidences.find((e) => e.id === id);
  const current = ev ? state.versions.find((v) => v.id === ev.currentVersionId) : undefined;
  const draft = ev?.draftVersionId ? state.versions.find((v) => v.id === ev.draftVersionId) : undefined;
  const base = draft ?? current;

  const [rows, setRows] = useState<[string, string][]>(() => Object.entries(base?.fields ?? {}));
  const [lots, setLots] = useState(() => (base?.applicableLots ?? []).join(', '));
  const [validFrom, setValidFrom] = useState(base?.validFrom ?? '');
  const [validTo, setValidTo] = useState(base?.validTo ?? '');
  const [reason, setReason] = useState(draft?.changeReason ?? '');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [approver, setApprover] = useState('品質保証部 担当者A（架空）');

  const fields: Fields = useMemo(() => Object.fromEntries(rows.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v])), [rows]);
  const lotList = lots.split(/[,、\s]+/).map((l) => l.trim()).filter(Boolean);

  const preview = useMemo(() => {
    if (!ev || !current) return null;
    return computeImpact({
      previous: current,
      next: { id: '__preview__', evidenceId: ev.id, fields, applicableLots: lotList, validFrom: validFrom || null, validTo: validTo || null },
      usages: state.usages,
      decisions: state.decisions,
      existingTasks: state.recallTasks,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev, current, fields, lots, validFrom, validTo, state]);

  if (!ev || !current || !preview) return <NotFound />;
  const product = state.products.find((p) => p.id === ev.productId)!;
  const scopeLines = diffScope(current, { applicableLots: lotList, validFrom: validFrom || null, validTo: validTo || null });
  const readOnly = role !== 'maker';
  const changed = new Set(preview.changedFields.map((c) => c.field));

  const input = () => ({ fields, applicableLots: lotList, validFrom: validFrom || null, validTo: validTo || null, changeReason: reason });

  const onSaveDraft = () => {
    run((s, ctx) => saveDraft(s, ctx, ev.id, input()), '下書きを保存しました（訂正案件は発生していません）');
  };
  const onDiscard = () => {
    const r = run((s, ctx) => discardDraft(s, ctx, ev.id), '下書きを破棄しました');
    if (r) navigate(`/evidence/${ev.id}`);
  };
  const onApprove = () => {
    const r = run((s, ctx) => approveAndPublish(s, ctx, ev.id, { ...input(), approvedBy: approver }));
    if (!r) return;
    setConfirmOpen(false);
    const v = r.state.versions.find((x) => x.id === r.versionId)!;
    if (r.recallEventId) {
      toast(`v${v.versionNumber} を公開し、Decision Recall ${r.recallEventId} を発生させました`);
      navigate(`/recalls/${r.recallEventId}`);
    } else {
      toast(`v${v.versionNumber} を公開しました（影響を受ける利用先はありません）`);
      navigate(`/evidence/${ev.id}`);
    }
  };
  const fillDemo = () => {
    setRows(Object.entries(DEMO_CHANGE.fields));
    setReason(DEMO_CHANGE.changeReason);
  };

  return (
    <div>
      <PageHeader
        title={`${product.name} を編集`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            現在の承認済み v{current.versionNumber} を元に編集しています
            {draft && <Badge tone="warn">下書き v{draft.versionNumber} を編集中</Badge>}
          </span>
        }
        actions={
          !readOnly && (
            <Button variant="ghost" onClick={fillDemo} data-testid="fill-demo">
              <Sparkles size={15} /> デモ用の変更を入力
            </Button>
          )
        }
      />

      {readOnly && (
        <div className="mb-6 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          根拠情報を編集できるのはメーカー担当者のみです。画面上部で役割を切り替えてください。
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="情報項目">
            <div className="space-y-3">
              {rows.map(([k, v], i) => (
                <div key={i} className="grid grid-cols-[120px_1fr_auto] items-start gap-2">
                  <Input
                    value={k}
                    disabled={readOnly}
                    aria-label="項目名"
                    className={changed.has(k.trim()) ? 'border-ng/50 font-semibold text-ng' : 'text-xs'}
                    onChange={(e) => setRows(rows.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))}
                  />
                  <Textarea
                    value={v}
                    disabled={readOnly}
                    aria-label={`${k} の値`}
                    data-testid={`field-${k}`}
                    className={changed.has(k.trim()) ? 'border-ng/50 bg-ng/[0.03]' : ''}
                    rows={v.length > 34 ? 2 : 1}
                    onChange={(e) => setRows(rows.map((x, j) => (j === i ? [x[0], e.target.value] : x)))}
                  />
                  <Button variant="ghost" disabled={readOnly} aria-label="項目を削除" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
            {!readOnly && (
              <Button size="sm" className="mt-3" onClick={() => setRows([...rows, ['', '']])}>
                <Plus size={13} /> 項目を追加
              </Button>
            )}
          </Card>

          <Card title="変更の対象範囲と理由">
            <div className="grid gap-4 sm:grid-cols-3">
              <FieldLabel label="対象ロット" hint="カンマ区切り">
                <Input value={lots} disabled={readOnly} onChange={(e) => setLots(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="適用開始日">
                <Input type="date" value={validFrom} disabled={readOnly} onChange={(e) => setValidFrom(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="適用終了日" hint="空欄は期限なし">
                <Input type="date" value={validTo} disabled={readOnly} onChange={(e) => setValidTo(e.target.value)} />
              </FieldLabel>
            </div>
            <div className="mt-4">
              <FieldLabel label="変更理由" required hint="Public Passport の訂正履歴として消費者にも公開されます">
                <Textarea value={reason} disabled={readOnly} onChange={(e) => setReason(e.target.value)} data-testid="change-reason" />
              </FieldLabel>
            </div>
          </Card>

          {!readOnly && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {draft && (
                <Button variant="danger" onClick={onDiscard}>
                  下書きを破棄
                </Button>
              )}
              <Button onClick={onSaveDraft} data-testid="save-draft">
                <Save size={15} /> 下書き保存
              </Button>
              <Button variant="primary" onClick={() => setConfirmOpen(true)} data-testid="open-approve">
                <ShieldCheck size={15} /> 承認・公開へ進む
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <ImpactPanel preview={preview} scopeLines={scopeLines} />
        </div>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="変更を承認・公開"
        wide
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>戻る</Button>
            <Button variant="primary" onClick={onApprove} data-testid="confirm-approve">
              承認して公開する
            </Button>
          </>
        }
      >
        <p className="text-sm">
          承認すると新しいバージョンが公開され、旧バージョン v{current.versionNumber} は履歴として保存されます。
          {preview.impacted.length > 0 && (
            <>
              {' '}同時に、<strong className="text-ng">{preview.impacted.length}件</strong>の利用先に対する訂正案件（Decision Recall）が作成されます。
            </>
          )}
        </p>
        <div className="mt-4">
          <DiffTable changes={preview.changedFields} emptyText="情報項目の変更はありません" />
        </div>
        {scopeLines.map((l) => <p key={l} className="mt-2 text-xs text-sub">適用範囲の変更：{l}</p>)}
        <div className="mt-4 rounded-lg bg-canvas p-3 text-sm">
          <div className="text-xs text-sub">変更理由</div>
          <div className="mt-1">{reason || <span className="text-ng">未入力です</span>}</div>
        </div>
        <div className="mt-4">
          <FieldLabel label="承認担当者" required>
            <Input value={approver} onChange={(e) => setApprover(e.target.value)} />
          </FieldLabel>
        </div>
      </Modal>
    </div>
  );
}

function ImpactPanel({ preview, scopeLines }: { preview: ReturnType<typeof computeImpact>; scopeLines: string[] }) {
  const { state } = useStore();
  const ownerOf = (type: string, id: string) =>
    type === 'usage' ? state.usages.find((u) => u.id === id)?.type : '意思決定記録';
  return (
    <>
      <Card title={<span>変更された項目 <span className="text-sub">（{preview.changedFields.length}）</span></span>}>
        <DiffTable changes={preview.changedFields} emptyText="まだ変更はありません" />
        {scopeLines.length > 0 && (
          <div className="mt-3 space-y-1">
            {scopeLines.map((l) => (
              <p key={l} className="text-xs text-sub">適用範囲：{l}</p>
            ))}
          </div>
        )}
      </Card>

      <Card
        title={
          <span>
            影響を受ける登録済み利用先 <span className="text-ng" data-testid="impact-count">{preview.impacted.length}</span>
            <span className="text-sub"> 件</span>
          </span>
        }
      >
        {preview.impacted.length === 0 ? (
          <Empty>影響を受ける利用先はありません</Empty>
        ) : (
          <ul className="divide-y divide-line" data-testid="impact-list">
            {preview.impacted.map((t) => (
              <li key={t.targetId} className="anim-fade-in py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{t.name}</span>
                  {t.scopeMatch === 'unknown' ? <Badge tone="gray">適用範囲 確認不能</Badge> : <Badge tone="ng">再確認</Badge>}
                </div>
                <div className="mt-0.5 text-xs text-sub">
                  {ownerOf(t.targetType, t.targetId)} ・ 影響項目：{t.matchedFields.join('・')}
                </div>
              </li>
            ))}
          </ul>
        )}
        {preview.excluded.length > 0 && (
          <details className="mt-4 text-xs">
            <summary className="cursor-pointer text-sub">影響を受けない利用先（{preview.excluded.length}件）</summary>
            <ul className="mt-2 space-y-1.5">
              {preview.excluded.map((t) => (
                <li key={t.targetId} className="flex justify-between gap-2">
                  <span>{t.name}</span>
                  <span className="text-sub">{EXCLUDE_REASON_LABEL[t.reason]}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      <div className="flex gap-2 rounded-lg border border-line bg-card p-4 text-xs leading-relaxed text-sub">
        <CircleAlert size={14} className="mt-0.5 shrink-0" />
        <span>
          影響範囲は BLIND SPOT. に登録された利用先について、参照している情報項目と適用範囲から計算しています。登録されていない利用先は検出できません。
          <Link to="/usage" className="ml-1 underline">利用先を登録する</Link>
        </span>
      </div>
    </>
  );
}
