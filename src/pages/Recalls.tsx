import { Info, Send } from 'lucide-react';
import { useState } from 'react';
import { DiffTable } from '../components/DiffTable';
import {
  Badge, Button, Card, Empty, FieldLabel, Input, Modal, Mono, PageHeader, ProgressBar, Select, Table, TaskBadge, Td, Textarea,
} from '../components/ui';
import { notifyTasks, updateTaskStatus, versionsOf } from '../domain/actions';
import { TASK_STATUS_LABEL, TASK_STATUS_ORDER, VERIFICATION_METHODS } from '../domain/labels';
import { taskTotals } from '../domain/metrics';
import type { RecallTask, TaskStatus } from '../domain/types';
import { fmtDateTime, fmtPercent } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';
import NotFound from './NotFound';

export function RecallList() {
  const { state } = useStore();
  const events = [...state.recallEvents].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return (
    <div>
      <PageHeader title="Decision Recall" description="根拠情報の変更によって再確認が必要になった利用先と、その訂正状況" />
      <Card>
        {events.length === 0 ? (
          <Empty>
            訂正案件はまだありません。<Link to="/evidence" className="underline">Evidence Passport</Link> で情報を変更し、承認すると発生します。
          </Empty>
        ) : (
          <Table head={['案件ID', '根拠情報', '変更された項目', 'バージョン', '発生日時', '更新確認率', '状態']}>
            {events.map((e) => {
              const ev = state.evidences.find((x) => x.id === e.evidenceId)!;
              const p = state.products.find((x) => x.id === ev.productId);
              const t = taskTotals(state.recallTasks.filter((x) => x.recallEventId === e.id));
              const vn = (id: string) => state.versions.find((v) => v.id === id)?.versionNumber;
              return (
                <tr key={e.id} className="hover:bg-canvas/60">
                  <Td>
                    <Link to={`/recalls/${e.id}`} className="font-mono text-xs font-semibold underline-offset-4 hover:underline">{e.id}</Link>
                  </Td>
                  <Td>{p?.name}</Td>
                  <Td className="text-xs">{e.changedFields.map((c) => c.field).join('・')}</Td>
                  <Td className="whitespace-nowrap tabular-nums">v{vn(e.previousVersionId)} → v{vn(e.newVersionId)}</Td>
                  <Td className="text-xs text-sub">{fmtDateTime(e.createdAt)}</Td>
                  <Td className="w-48">
                    <div className="flex items-center gap-2">
                      <ProgressBar done={t.done} unknown={t.unknown} total={t.total} />
                      <span className="w-20 text-right text-xs tabular-nums">{t.done}/{t.total}</span>
                    </div>
                  </Td>
                  <Td>{e.status === 'open' ? <Badge tone="warn">対応中</Badge> : <Badge tone="ok">完了</Badge>}</Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}

export function RecallDetail({ id }: { id: string }) {
  const { state, role, run } = useStore();
  const [editing, setEditing] = useState<RecallTask | null>(null);
  const event = state.recallEvents.find((e) => e.id === id);
  if (!event) return <NotFound />;

  const ev = state.evidences.find((x) => x.id === event.evidenceId)!;
  const product = state.products.find((p) => p.id === ev.productId);
  const tasks = state.recallTasks.filter((t) => t.recallEventId === event.id);
  const totals = taskTotals(tasks);
  const vn = (vid: string | null) => (vid ? state.versions.find((v) => v.id === vid)?.versionNumber : null);
  const notNotified = tasks.filter((t) => t.status === 'not_notified').length;

  const target = (t: RecallTask) =>
    t.targetType === 'usage'
      ? (() => {
          const u = state.usages.find((x) => x.id === t.targetId)!;
          return { name: u.name, type: u.type, url: u.url };
        })()
      : { name: state.decisions.find((x) => x.id === t.targetId)!.title, type: '意思決定記録', url: '' };

  return (
    <div>
      <PageHeader
        title={`訂正対応 ${event.id}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {product?.name}（{ev.id}） v{vn(event.previousVersionId)} → v{vn(event.newVersionId)} ・ {fmtDateTime(event.createdAt)}
            {event.status === 'open' ? <Badge tone="warn">対応中</Badge> : <Badge tone="ok">完了</Badge>}
          </span>
        }
        actions={
          role === 'maker' && (
            <Button variant="primary" disabled={notNotified === 0} onClick={() => run((s, ctx) => notifyTasks(s, ctx, event.id), `${notNotified}件にアプリ内通知を送りました（模擬）`)} data-testid="notify-all">
              <Send size={15} /> {notNotified > 0 ? `未通知の${notNotified}件に通知` : '全件通知済み'}
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="登録済み利用先における更新確認率">
          <div className="text-[36px] font-semibold tabular-nums leading-none" data-testid="event-rate">
            {fmtPercent(totals.rate)}
          </div>
          <p className="mt-2 text-xs text-sub">
            {totals.total}件中 {totals.done}件 完了（対応確認済み {totals.verified} ・ 対応不要 {totals.notRequired}）
          </p>
          <div className="mt-4"><ProgressBar done={totals.done} unknown={totals.unknown} total={totals.total} /></div>
          <ul className="mt-4 space-y-1.5 text-xs">
            {TASK_STATUS_ORDER.map((s) => {
              const n = tasks.filter((t) => t.status === s).length;
              return n > 0 ? (
                <li key={s} className="flex items-center justify-between"><TaskBadge status={s} /><span className="tabular-nums">{n}</span></li>
              ) : null;
            })}
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-sub">対応状況不明・未完了は完了件数に含めません。</p>
        </Card>
        <Card title="変更された項目" className="lg:col-span-2">
          <DiffTable changes={event.changedFields} />
        </Card>
      </div>

      <div className="mt-6 flex gap-2 rounded-lg border border-line bg-card px-4 py-3 text-xs leading-relaxed text-sub">
        <Info size={14} className="mt-0.5 shrink-0" />
        外部サイトの更新は自動確認していません。「対応確認済み」は担当者が確認方法を記録して手動で登録したものです。通知はアプリ内通知の模擬で、実際のメール送信や外部サイトの変更は行いません。
      </div>

      <Card title={`対象（${tasks.length}件）`} className="mt-6">
        <Table head={['対象', '管理担当者', '影響項目', '適用範囲', '状況', '確認記録', '']}>
          {tasks.map((t) => {
            const tg = target(t);
            return (
              <tr key={t.id} data-testid={`task-row-${t.targetId}`}>
                <Td>
                  <div className="font-medium">{tg.name}</div>
                  <div className="text-xs text-sub"><Mono>{t.targetId}</Mono> ・ {tg.type}</div>
                </Td>
                <Td className="text-xs text-sub">{t.assignedTo}</Td>
                <Td className="text-xs">{t.matchedFields.join('・')}</Td>
                <Td>{t.scopeMatch === 'unknown' ? <Badge tone="gray">確認不能（要確認）</Badge> : <span className="text-xs">重なりあり</span>}</Td>
                <Td><TaskBadge status={t.status} /></Td>
                <Td className="text-xs text-sub">
                  {t.status === 'verified' && (
                    <>
                      v{vn(t.verifiedVersionId)} ・ {t.verifiedBy}<br />
                      {t.verificationMethod}<br />
                      {fmtDateTime(t.verifiedAt)}
                    </>
                  )}
                  {t.status === 'not_required' && (
                    <>
                      理由：{t.notes}<br />
                      判断：{t.verifiedBy}
                    </>
                  )}
                  {!['verified', 'not_required'].includes(t.status) && (t.notes || '—')}
                </Td>
                <Td className="text-right">
                  {role !== 'consumer' && (
                    <Button size="sm" onClick={() => setEditing(t)} data-testid={`edit-task-${t.targetId}`}>
                      状況を更新
                    </Button>
                  )}
                </Td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <Card title="この案件の対応履歴" className="mt-6">
        <ul className="space-y-2.5 text-sm" data-testid="task-history">
          {state.auditLogs
            .filter((l) => l.targetId === event.id || tasks.some((t) => t.id === l.targetId))
            .slice()
            .reverse()
            .map((l) => {
              const t = tasks.find((x) => x.id === l.targetId);
              let detail = '';
              try {
                const nv = l.newValue ? JSON.parse(l.newValue) : null;
                detail = nv && typeof nv === 'object' && 'status' in nv ? `${l.previousValue} → ${nv.status}${nv.notes ? `（${nv.notes}）` : ''}` : '';
              } catch {
                detail = l.previousValue && l.newValue ? `${l.previousValue} → ${l.newValue}` : '';
              }
              return (
                <li key={l.id} className="flex flex-wrap gap-x-3 gap-y-0.5">
                  <span className="w-36 shrink-0 text-xs text-sub">{fmtDateTime(l.timestamp)}</span>
                  <span>
                    {t ? `${target(t).name}：` : ''}
                    {l.action} {detail && <span className="text-sub">{detail}</span>}
                  </span>
                  <span className="text-xs text-sub">by {l.actor}</span>
                </li>
              );
            })}
        </ul>
      </Card>

      {editing && <TaskModal task={editing} targetName={target(editing).name} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TaskModal({ task, targetName, onClose }: { task: RecallTask; targetName: string; onClose: () => void }) {
  const { state, role, actor, run } = useStore();
  const event = state.recallEvents.find((e) => e.id === task.recallEventId)!;
  const approved = versionsOf(state, event.evidenceId).filter((v) => v.status !== 'draft').reverse();
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [versionId, setVersionId] = useState(task.verifiedVersionId ?? task.targetVersionId);
  const [verifiedBy, setVerifiedBy] = useState(task.verifiedBy ?? actor);
  const [method, setMethod] = useState(task.verificationMethod ?? VERIFICATION_METHODS[0]);
  const [notes, setNotes] = useState(task.notes);

  const options = TASK_STATUS_ORDER.filter((s) => role === 'maker' || s !== 'not_required');

  const save = () => {
    const r = run(
      (s, ctx) =>
        updateTaskStatus(s, ctx, task.id, {
          status,
          verifiedVersionId: versionId,
          verifiedBy,
          verificationMethod: method,
          notes,
        }),
      `「${targetName}」を ${TASK_STATUS_LABEL[status]} に更新しました`,
    );
    if (r) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`対応状況を更新：${targetName}`}
      footer={
        <>
          <Button onClick={onClose}>キャンセル</Button>
          <Button variant="primary" onClick={save} data-testid="save-task">保存</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldLabel label="対応ステータス" required>
          <Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} data-testid="task-status">
            {options.map((s) => <option key={s} value={s}>{TASK_STATUS_LABEL[s]}</option>)}
          </Select>
        </FieldLabel>

        {status === 'notified' && <p className="text-xs text-sub">「通知済み」は相手に伝えた状態であり、対応が確認された状態ではありません。</p>}
        {status === 'unknown' && <p className="text-xs text-sub">対応状況不明は完了件数に含まれません。</p>}

        {status === 'verified' && (
          <>
            <FieldLabel label="対応したバージョン" required>
              <Select value={versionId} onChange={(e) => setVersionId(e.target.value)}>
                {approved.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber}{v.id === task.targetVersionId ? '（変更後の最新）' : ''}
                  </option>
                ))}
              </Select>
            </FieldLabel>
            <FieldLabel label="確認者" required>
              <Input value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} />
            </FieldLabel>
            <FieldLabel label="確認方法" required>
              <Select value={method} onChange={(e) => setMethod(e.target.value)} data-testid="task-method">
                {VERIFICATION_METHODS.map((m) => <option key={m}>{m}</option>)}
              </Select>
            </FieldLabel>
            <FieldLabel label="変更内容" required hint="確認日時は保存時刻が自動で記録されます">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="例：アレルゲン表記に「ごま」を追記したことを確認" data-testid="task-notes" />
            </FieldLabel>
          </>
        )}

        {status === 'not_required' && (
          <>
            <FieldLabel label="対応不要と判断した理由" required>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="例：該当ページは掲載終了済み" data-testid="task-notes" />
            </FieldLabel>
            <FieldLabel label="判断した担当者" required>
              <Input value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} />
            </FieldLabel>
          </>
        )}

        {!['verified', 'not_required'].includes(status) && (
          <FieldLabel label="メモ（任意）">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FieldLabel>
        )}
      </div>
    </Modal>
  );
}
