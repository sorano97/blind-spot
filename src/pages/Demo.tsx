import { Download, Play, RotateCcw, Square, Timer, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Empty, FieldLabel, Modal, PageHeader, Select, Table, Td } from '../components/ui';
import { deleteExperiment, endExperiment, setExperimentSelection, startExperiment, toggleAdditionalTimer } from '../domain/actions';
import { experimentsToCsv } from '../domain/csv';
import type { ExperimentMethod } from '../domain/types';
import { downloadText, fmtDateTime, fmtDuration } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';

const STEPS: [string, string, string][] = [
  ['ダッシュボードを開く', '登録済みの根拠情報1件・利用先8件・意思決定記録1件を確認', '/'],
  ['Evidence Passport を開く', '根拠情報「まるごとクッキー A」と関連する利用先を確認', '/evidence/E-001'],
  ['原材料とアレルゲンを変更', '「デモ用の変更を入力」で、ごまを追加。新旧差分と影響範囲（6件＋判断記録1件）を確認', '/evidence/E-001/edit'],
  ['変更を承認', '「承認・公開へ進む」→「承認して公開する」で Decision Recall が発生', '/evidence/E-001/edit'],
  ['情報流通マップを開く', '影響を受ける利用先（赤）と受けない利用先（薄い表示）の違いを確認', '/network'],
  ['訂正対応画面で更新を確認', '通知 → 利用先ごとに「対応確認済み」を記録し、更新確認率の変化を確認', '/recalls'],
  ['Public Passport を開く', '消費者側で最新の承認済み情報と訂正履歴を確認', '/public/E-001'],
];

export default function Demo() {
  const { reset } = useStore();
  const [confirm, setConfirm] = useState(false);

  return (
    <div>
      <PageHeader
        title="デモ・初期化"
        description="審査用デモシナリオ（約90秒）と、比較実験の記録"
        actions={
          <Button variant="danger" onClick={() => setConfirm(true)} data-testid="open-reset">
            <RotateCcw size={15} /> デモデータを初期状態に戻す
          </Button>
        }
      />

      <Card title="デモシナリオ">
        <ol className="divide-y divide-line">
          {STEPS.map(([title, desc, to], i) => (
            <li key={i} className="flex items-start gap-4 py-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{title}</div>
                <div className="mt-0.5 text-xs text-sub">{desc}</div>
              </div>
              <Link to={to} className="shrink-0 text-xs underline-offset-4 hover:underline">開く →</Link>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-sub">デモの前に「デモデータを初期状態に戻す」を実行してください。すべて架空の検証用データです。</p>
      </Card>

      <Experiments />

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="デモデータを初期状態に戻す"
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>キャンセル</Button>
            <Button
              variant="danger"
              data-testid="confirm-reset"
              onClick={() => {
                reset();
                setConfirm(false);
              }}
            >
              初期状態に戻す
            </Button>
          </>
        }
      >
        <p className="text-sm">追加した根拠情報・利用先・訂正案件・対応履歴・実験記録はすべて削除され、初期デモデータに戻ります。この操作は元に戻せません。</p>
      </Modal>
    </div>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function Experiments() {
  const { state, run } = useStore();
  const running = state.experiments.find((x) => x.endedAt === null);
  const [method, setMethod] = useState<ExperimentMethod>('BLIND SPOT.');
  const [eventId, setEventId] = useState(state.recallEvents[0]?.id ?? '');
  const now = useNow(!!running);
  const finished = state.experiments.filter((x) => x.result);

  const runningEvent = running && state.recallEvents.find((e) => e.id === running.recallEventId);
  const candidates = runningEvent
    ? [
        ...state.usages.filter((u) => u.evidenceId === runningEvent.evidenceId).map((u) => ({ id: u.id, name: u.name, sub: u.type })),
        ...state.decisions.filter((d) => d.evidenceId === runningEvent.evidenceId).map((d) => ({ id: d.id, name: d.title, sub: '意思決定記録' })),
      ]
    : [];

  return (
    <Card title="比較実験（訂正対象の特定作業）" className="mt-6">
      <p className="mb-4 text-xs leading-relaxed text-sub">
        参加者が「訂正が必要な利用先」を選び、所要時間と正誤を記録します。正解データは選択した訂正案件の影響範囲（BLIND SPOT. のルールで算出）です。
        結果は実際の操作記録からのみ計算し、架空の実験結果や改善率は生成しません。
      </p>

      {!running ? (
        state.recallEvents.length === 0 ? (
          <Empty>正解データとなる訂正案件がありません。先にデモシナリオ STEP 4 まで進めてください。</Empty>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <FieldLabel label="使用する手法">
              <Select className="w-56" value={method} onChange={(e) => setMethod(e.target.value as ExperimentMethod)}>
                <option>BLIND SPOT.</option>
                <option>手作業（一覧表・目視）</option>
              </Select>
            </FieldLabel>
            <FieldLabel label="正解データとする訂正案件">
              <Select className="w-48" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                {state.recallEvents.map((e) => <option key={e.id}>{e.id}</option>)}
              </Select>
            </FieldLabel>
            <Button variant="primary" onClick={() => run((s, ctx) => startExperiment(s, ctx, { method, recallEventId: eventId || state.recallEvents[0].id }), '実験を開始しました')}>
              <Play size={14} /> 実験開始
            </Button>
          </div>
        )
      ) : (
        <div className="anim-fade-in rounded-lg border border-ink/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <strong>{running.id}</strong>（{running.method}）実行中 ・ 開始 {fmtDateTime(running.startedAt)}
            </div>
            <div className="font-mono text-lg tabular-nums">{fmtDuration(now - Date.parse(running.startedAt))}</div>
          </div>
          <div className="mt-4 text-xs font-medium">訂正が必要だと判断した対象を選択</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {candidates.map((c) => (
              <Checkbox
                key={c.id}
                label={<span>{c.name} <span className="text-xs text-sub">{c.sub}</span></span>}
                checked={running.selectedTargetIds.includes(c.id)}
                onChange={(on) =>
                  run((s) =>
                    setExperimentSelection(
                      s,
                      running.id,
                      on ? [...running.selectedTargetIds, c.id] : running.selectedTargetIds.filter((x) => x !== c.id),
                    ),
                  )
                }
              />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={() => run((s, ctx) => toggleAdditionalTimer(s, ctx, running.id))}>
              <Timer size={14} /> {running.additionalStartedAt ? '追加作業を終了' : '追加作業を開始'}
            </Button>
            <span className="text-xs text-sub">
              追加作業時間 {fmtDuration(running.additionalMs + (running.additionalStartedAt ? now - Date.parse(running.additionalStartedAt) : 0))}
            </span>
            <Button variant="primary" className="ml-auto" onClick={() => run((s, ctx) => endExperiment(s, ctx, running.id), '実験を終了し、結果を記録しました')}>
              <Square size={14} /> 実験終了
            </Button>
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between">
        <div className="text-sm font-semibold">記録済みの結果（{finished.length}）</div>
        <Button size="sm" disabled={finished.length === 0} onClick={() => downloadText(`blind-spot-experiments-${new Date().toISOString().slice(0, 10)}.csv`, experimentsToCsv(state.experiments))}>
          <Download size={13} /> CSV出力
        </Button>
      </div>
      {finished.length === 0 ? (
        <Empty>まだ結果はありません</Empty>
      ) : (
        <Table className="mt-3" head={['実験ID', '手法', '作業時間', '正しく特定', '見落とし', '誤って特定', '対応確認件数', '追加作業時間', '']}>
          {finished.map((x) => (
            <tr key={x.id}>
              <Td className="font-mono text-xs">{x.id}</Td>
              <Td className="text-xs">{x.method}</Td>
              <Td className="tabular-nums">{fmtDuration(x.result!.durationMs)}</Td>
              <Td className="tabular-nums">{x.result!.correct}</Td>
              <Td className="tabular-nums">{x.result!.missed}</Td>
              <Td className="tabular-nums">{x.result!.falsePositive}</Td>
              <Td className="tabular-nums">{x.result!.verifiedCount}</Td>
              <Td className="tabular-nums">{fmtDuration(x.result!.additionalMs)}</Td>
              <Td className="text-right">
                <Button size="sm" variant="ghost" aria-label="記録を削除" onClick={() => run((s, ctx) => deleteExperiment(s, ctx, x.id))}>
                  <Trash2 size={13} />
                </Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
