// ==========================================================
// 状態遷移（純粋関数）。UI からもテストからも同じ関数を呼ぶ。
// 各関数は新しい state を返し、引数の state は変更しない。
// ==========================================================
import { computeImpact } from './impact';
import { TASK_STATUS_LABEL, isDone, taskToVerification } from './labels';
import type {
  ActionContext,
  AppState,
  Decision,
  EvidenceVersion,
  ExperimentMethod,
  Fields,
  MediaType,
  Period,
  RecallTask,
  TaskStatus,
  Usage,
} from './types';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

const clone = <T>(v: T): T => structuredClone(v);

export function nextId(s: AppState, prefix: string, pad = 3): string {
  const n = (s.counters[prefix] ?? 0) + 1;
  s.counters[prefix] = n;
  return `${prefix}-${String(n).padStart(pad, '0')}`;
}

function log(
  s: AppState,
  ctx: ActionContext,
  action: string,
  targetId: string,
  previousValue: unknown = null,
  newValue: unknown = null,
) {
  const str = (v: unknown) => (v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v));
  s.auditLogs.push({
    id: nextId(s, 'L', 4),
    action,
    targetId,
    actor: ctx.actor,
    timestamp: ctx.now,
    previousValue: str(previousValue),
    newValue: str(newValue),
  });
}

const required = (v: string | null | undefined, label: string) => {
  if (!v || !v.trim()) throw new ValidationError(`${label}を入力してください`);
  return v.trim();
};

function cleanFields(fields: Fields): Fields {
  const out: Fields = {};
  for (const [k, v] of Object.entries(fields)) {
    const key = k.trim();
    if (!key) continue;
    out[key] = v.trim();
  }
  if (Object.keys(out).length === 0) throw new ValidationError('情報項目を1つ以上登録してください');
  return out;
}

const cleanLots = (lots: string[]) => [...new Set(lots.map((l) => l.trim()).filter(Boolean))];

export function versionsOf(s: AppState, evidenceId: string): EvidenceVersion[] {
  return s.versions
    .filter((v) => v.evidenceId === evidenceId)
    .sort((a, b) => compareVersion(a.versionNumber, b.versionNumber));
}

export function compareVersion(a: string, b: string) {
  const [am, an] = a.split('.').map(Number);
  const [bm, bn] = b.split('.').map(Number);
  return am - bm || an - bn;
}

function nextVersionNumber(s: AppState, evidenceId: string) {
  const approved = versionsOf(s, evidenceId).filter((v) => v.status !== 'draft');
  const last = approved[approved.length - 1];
  if (!last) return '1.0';
  const [m, n] = last.versionNumber.split('.').map(Number);
  return `${m}.${n + 1}`;
}

export function getVersion(s: AppState, id: string) {
  const v = s.versions.find((x) => x.id === id);
  if (!v) throw new ValidationError(`バージョン ${id} が見つかりません`);
  return v;
}

export function getEvidence(s: AppState, id: string) {
  const e = s.evidences.find((x) => x.id === id);
  if (!e) throw new ValidationError(`根拠情報 ${id} が見つかりません`);
  return e;
}

// ----------------------------------------------------------
// 根拠情報
// ----------------------------------------------------------

export interface NewEvidenceInput {
  productName: string;
  gtin: string;
  manufacturer: string;
  sourceName: string;
  sourceUrl: string;
  contact: string;
  fields: Fields;
  applicableLots: string[];
  validFrom: string | null;
  validTo: string | null;
  approvedBy: string;
}

export function createEvidence(state: AppState, ctx: ActionContext, input: NewEvidenceInput) {
  const s = clone(state);
  const productName = required(input.productName, '商品名');
  const approvedBy = required(input.approvedBy, '承認担当者');
  const fields = cleanFields({ 商品名: productName, ...input.fields });

  const productId = nextId(s, 'P');
  s.products.push({
    id: productId,
    name: productName,
    gtin: input.gtin.trim(),
    manufacturer: required(input.manufacturer, 'メーカー名'),
  });

  const evidenceId = nextId(s, 'E');
  const versionId = nextId(s, 'V');
  s.versions.push({
    id: versionId,
    evidenceId,
    versionNumber: '1.0',
    fields,
    applicableLots: cleanLots(input.applicableLots),
    validFrom: input.validFrom || null,
    validTo: input.validTo || null,
    status: 'approved',
    changeReason: '初回登録',
    approvedBy,
    approvedAt: ctx.now,
    createdAt: ctx.now,
  });
  s.evidences.push({
    id: evidenceId,
    productId,
    sourceName: required(input.sourceName, '発信元'),
    sourceUrl: input.sourceUrl.trim(),
    contact: input.contact.trim(),
    currentVersionId: versionId,
    draftVersionId: null,
    createdAt: ctx.now,
  });
  log(s, ctx, '根拠情報を登録', evidenceId, null, { version: '1.0', fields });
  return { state: s, evidenceId };
}

export interface VersionInput {
  fields: Fields;
  applicableLots: string[];
  validFrom: string | null;
  validTo: string | null;
  changeReason: string;
}

/** 下書き保存。訂正案件は発生させない。 */
export function saveDraft(state: AppState, ctx: ActionContext, evidenceId: string, input: VersionInput) {
  const s = clone(state);
  const ev = getEvidence(s, evidenceId);
  const fields = cleanFields(input.fields);
  let draft = ev.draftVersionId ? s.versions.find((v) => v.id === ev.draftVersionId) : undefined;
  if (!draft) {
    draft = {
      id: nextId(s, 'V'),
      evidenceId,
      versionNumber: nextVersionNumber(s, evidenceId),
      fields,
      applicableLots: [],
      validFrom: null,
      validTo: null,
      status: 'draft',
      changeReason: '',
      approvedBy: null,
      approvedAt: null,
      createdAt: ctx.now,
    };
    s.versions.push(draft);
    ev.draftVersionId = draft.id;
  }
  draft.fields = fields;
  draft.applicableLots = cleanLots(input.applicableLots);
  draft.validFrom = input.validFrom || null;
  draft.validTo = input.validTo || null;
  draft.changeReason = input.changeReason.trim();
  log(s, ctx, '下書きを保存', evidenceId, null, { version: draft.versionNumber });
  return { state: s, versionId: draft.id };
}

export function discardDraft(state: AppState, ctx: ActionContext, evidenceId: string) {
  const s = clone(state);
  const ev = getEvidence(s, evidenceId);
  if (!ev.draftVersionId) return { state: s };
  const id = ev.draftVersionId;
  s.versions = s.versions.filter((v) => v.id !== id);
  ev.draftVersionId = null;
  log(s, ctx, '下書きを破棄', evidenceId, id, null);
  return { state: s };
}

/**
 * 承認・公開。新しい承認済みバージョンを作り、旧バージョンは superseded として残す。
 * 影響を受ける利用先があれば RecallEvent と RecallTask を生成する。
 */
export function approveAndPublish(
  state: AppState,
  ctx: ActionContext,
  evidenceId: string,
  input: VersionInput & { approvedBy: string },
) {
  const approvedBy = required(input.approvedBy, '承認担当者');
  required(input.changeReason, '変更理由');

  const draftResult = saveDraft(state, ctx, evidenceId, input);
  const s = draftResult.state;
  const ev = getEvidence(s, evidenceId);
  const prev = getVersion(s, ev.currentVersionId);
  const next = getVersion(s, draftResult.versionId);

  const impact = computeImpact({
    previous: prev,
    next,
    usages: s.usages,
    decisions: s.decisions,
    existingTasks: s.recallTasks,
  });

  const scopeChanged =
    [...prev.applicableLots].sort().join() !== [...next.applicableLots].sort().join() ||
    prev.validFrom !== next.validFrom ||
    prev.validTo !== next.validTo;
  if (impact.changedFields.length === 0 && !scopeChanged) {
    throw new ValidationError('現在の承認済みバージョンから変更がありません');
  }

  prev.status = 'superseded';
  next.status = 'approved';
  next.approvedBy = approvedBy;
  next.approvedAt = ctx.now;
  ev.currentVersionId = next.id;
  ev.draftVersionId = null;
  log(s, ctx, '変更を承認・公開', evidenceId, prev.versionNumber, {
    version: next.versionNumber,
    changedFields: impact.changedFields.map((c) => c.field),
  });

  let recallEventId: string | null = null;
  if (impact.impacted.length > 0) {
    recallEventId = nextId(s, 'R');
    s.recallEvents.push({
      id: recallEventId,
      evidenceId,
      previousVersionId: prev.id,
      newVersionId: next.id,
      changedFields: impact.changedFields,
      affectedUsageIds: impact.impacted.filter((t) => t.targetType === 'usage').map((t) => t.targetId),
      affectedDecisionIds: impact.impacted.filter((t) => t.targetType === 'decision').map((t) => t.targetId),
      createdAt: ctx.now,
      status: 'open',
    });
    for (const t of impact.impacted) {
      s.recallTasks.push({
        id: nextId(s, 'T'),
        recallEventId,
        targetId: t.targetId,
        targetType: t.targetType,
        status: 'not_notified',
        assignedTo: t.owner,
        targetVersionId: next.id,
        matchedFields: t.matchedFields,
        scopeMatch: t.scopeMatch,
        verifiedVersionId: null,
        verifiedBy: null,
        verifiedAt: null,
        verificationMethod: null,
        notes: '',
        updatedAt: ctx.now,
      });
      setTargetStatus(s, t.targetType, t.targetId, t.scopeMatch === 'unknown' ? 'unknown' : 'unverified');
    }
    log(s, ctx, 'Decision Recallを発生', recallEventId, null, {
      affected: impact.impacted.map((t) => t.targetId),
    });
  }

  return { state: s, versionId: next.id, recallEventId, impact };
}

function setTargetStatus(
  s: AppState,
  type: 'usage' | 'decision',
  id: string,
  status: Usage['verificationStatus'],
) {
  if (type === 'usage') {
    const u = s.usages.find((x) => x.id === id);
    if (u) u.verificationStatus = status;
  } else {
    const d = s.decisions.find((x) => x.id === id);
    if (d) d.status = status;
  }
}

// ----------------------------------------------------------
// 情報利用先（Information Link）
// ----------------------------------------------------------

export interface UsageInput {
  name: string;
  type: MediaType;
  url: string;
  owner: string;
  evidenceId: string;
  referencedFields: string[];
  applicableLots: string[] | null;
  applicablePeriod: Period | null;
}

function validateLink(s: AppState, evidenceId: string, referencedFields: string[]) {
  const ev = getEvidence(s, evidenceId);
  const current = getVersion(s, ev.currentVersionId);
  if (referencedFields.length === 0) throw new ValidationError('使用している情報項目を1つ以上選択してください');
  const unknown = referencedFields.filter((f) => !(f in current.fields));
  if (unknown.length) throw new ValidationError(`根拠情報に存在しない項目です: ${unknown.join(', ')}`);
  return current;
}

export function createUsage(state: AppState, ctx: ActionContext, input: UsageInput) {
  const s = clone(state);
  const current = validateLink(s, input.evidenceId, input.referencedFields);
  const id = nextId(s, 'U');
  const usage: Usage = {
    id,
    name: required(input.name, '利用先の名称'),
    type: input.type,
    url: input.url.trim(),
    owner: required(input.owner, '管理担当者'),
    evidenceId: input.evidenceId,
    referencedVersionId: current.id,
    referencedFields: [...input.referencedFields],
    applicableLots: input.applicableLots ? cleanLots(input.applicableLots) : null,
    applicablePeriod: input.applicablePeriod,
    verificationStatus: 'verified',
    lastVerifiedAt: ctx.now,
  };
  s.usages.push(usage);
  log(s, ctx, '情報利用先を登録', id, null, { evidenceId: input.evidenceId, fields: usage.referencedFields });
  return { state: s, usageId: id };
}

export interface DecisionInput {
  title: string;
  owner: string;
  evidenceId: string;
  referencedFields: string[];
  applicableLots: string[] | null;
  applicablePeriod: Period | null;
}

export function createDecision(state: AppState, ctx: ActionContext, input: DecisionInput) {
  const s = clone(state);
  const current = validateLink(s, input.evidenceId, input.referencedFields);
  const id = nextId(s, 'D');
  const d: Decision = {
    id,
    title: required(input.title, '意思決定の名称'),
    evidenceId: input.evidenceId,
    referencedVersionId: current.id,
    referencedFields: [...input.referencedFields],
    applicableLots: input.applicableLots ? cleanLots(input.applicableLots) : null,
    applicablePeriod: input.applicablePeriod,
    owner: required(input.owner, '管理担当者'),
    status: 'verified',
    createdAt: ctx.now,
  };
  s.decisions.push(d);
  log(s, ctx, '意思決定記録を登録', id, null, { evidenceId: input.evidenceId, fields: d.referencedFields });
  return { state: s, decisionId: id };
}

// ----------------------------------------------------------
// 訂正対応（Decision Recall）
// ----------------------------------------------------------

/** 未通知のタスクをアプリ内通知で「通知済み」にする（実際のメールは送らない） */
export function notifyTasks(state: AppState, ctx: ActionContext, recallEventId: string) {
  const s = clone(state);
  const tasks = s.recallTasks.filter((t) => t.recallEventId === recallEventId && t.status === 'not_notified');
  if (tasks.length === 0) throw new ValidationError('未通知の対象がありません');
  for (const t of tasks) {
    t.status = 'notified';
    t.updatedAt = ctx.now;
    setTargetStatus(s, t.targetType, t.targetId, taskToVerification('notified'));
    s.notifications.push({
      id: nextId(s, 'N'),
      to: t.assignedTo,
      taskId: t.id,
      message: `${recallEventId}: 参照中の「${t.matchedFields.join('・')}」が更新されました。掲載内容の更新をお願いします。`,
      createdAt: ctx.now,
      read: false,
    });
    log(s, ctx, '対応状況を変更', t.id, TASK_STATUS_LABEL.not_notified, TASK_STATUS_LABEL.notified);
  }
  return { state: s, count: tasks.length };
}

export interface TaskUpdateInput {
  status: TaskStatus;
  verifiedVersionId?: string | null;
  verifiedBy?: string | null;
  verificationMethod?: string | null;
  notes?: string;
}

export function updateTaskStatus(state: AppState, ctx: ActionContext, taskId: string, input: TaskUpdateInput) {
  const s = clone(state);
  const task = s.recallTasks.find((t) => t.id === taskId);
  if (!task) throw new ValidationError(`訂正タスク ${taskId} が見つかりません`);
  const before: RecallTask = clone(task);

  if (input.status === 'verified') {
    const vid = required(input.verifiedVersionId ?? '', '対応したバージョン');
    const v = getVersion(s, vid);
    const event = s.recallEvents.find((e) => e.id === task.recallEventId)!;
    if (v.evidenceId !== event.evidenceId || v.status === 'draft') {
      throw new ValidationError('対応したバージョンには、同じ根拠情報の承認済みバージョンを指定してください');
    }
    task.verifiedVersionId = vid;
    task.verifiedBy = required(input.verifiedBy, '確認者');
    task.verificationMethod = required(input.verificationMethod, '確認方法');
    task.notes = required(input.notes, '変更内容');
    task.verifiedAt = ctx.now;
  } else if (input.status === 'not_required') {
    task.notes = required(input.notes, '対応不要と判断した理由');
    task.verifiedBy = required(input.verifiedBy, '判断した担当者');
    task.verifiedAt = ctx.now;
    task.verifiedVersionId = null;
    task.verificationMethod = null;
  } else {
    if (input.notes !== undefined) task.notes = input.notes.trim();
    task.verifiedVersionId = null;
    task.verifiedBy = null;
    task.verifiedAt = null;
    task.verificationMethod = null;
  }
  task.status = input.status;
  task.updatedAt = ctx.now;

  // 利用先側の状態を同期
  setTargetStatus(s, task.targetType, task.targetId, taskToVerification(input.status));
  if (input.status === 'verified') {
    if (task.targetType === 'usage') {
      const u = s.usages.find((x) => x.id === task.targetId);
      if (u) {
        u.referencedVersionId = task.verifiedVersionId!;
        u.lastVerifiedAt = ctx.now;
      }
    } else {
      const d = s.decisions.find((x) => x.id === task.targetId);
      if (d) d.referencedVersionId = task.verifiedVersionId!;
    }
  }

  // 案件全体の完了判定（対応状況不明は完了扱いにしない）
  const event = s.recallEvents.find((e) => e.id === task.recallEventId)!;
  const all = s.recallTasks.filter((t) => t.recallEventId === event.id);
  const newEventStatus = all.every((t) => isDone(t.status)) ? 'closed' : 'open';
  if (newEventStatus !== event.status) {
    log(s, ctx, newEventStatus === 'closed' ? '訂正案件を完了' : '訂正案件を再開', event.id, event.status, newEventStatus);
    event.status = newEventStatus;
  }

  log(s, ctx, '対応状況を変更', task.id, TASK_STATUS_LABEL[before.status], {
    status: TASK_STATUS_LABEL[task.status],
    verifiedVersionId: task.verifiedVersionId,
    verifiedBy: task.verifiedBy,
    verificationMethod: task.verificationMethod,
    notes: task.notes,
  });
  return { state: s };
}

export function markNotificationsRead(state: AppState, to: string | null) {
  const s = clone(state);
  for (const n of s.notifications) if (to === null || n.to === to) n.read = true;
  return { state: s };
}

// ----------------------------------------------------------
// 比較実験（仕様書 17章）
// ----------------------------------------------------------

export function startExperiment(
  state: AppState,
  ctx: ActionContext,
  input: { method: ExperimentMethod; recallEventId: string },
) {
  const s = clone(state);
  if (!s.recallEvents.some((e) => e.id === input.recallEventId))
    throw new ValidationError('正解データとして使う訂正案件を選択してください');
  if (s.experiments.some((x) => x.endedAt === null))
    throw new ValidationError('実行中の実験があります。先に終了してください');
  const id = nextId(s, 'X');
  s.experiments.push({
    id,
    method: input.method,
    recallEventId: input.recallEventId,
    startedAt: ctx.now,
    endedAt: null,
    selectedTargetIds: [],
    additionalStartedAt: null,
    additionalMs: 0,
    result: null,
  });
  log(s, ctx, '比較実験を開始', id, null, { method: input.method });
  return { state: s, experimentId: id };
}

export function setExperimentSelection(state: AppState, experimentId: string, ids: string[]) {
  const s = clone(state);
  const x = s.experiments.find((e) => e.id === experimentId);
  if (!x || x.endedAt) throw new ValidationError('実行中の実験がありません');
  x.selectedTargetIds = [...new Set(ids)];
  return { state: s };
}

export function toggleAdditionalTimer(state: AppState, ctx: ActionContext, experimentId: string) {
  const s = clone(state);
  const x = s.experiments.find((e) => e.id === experimentId);
  if (!x) throw new ValidationError('実験が見つかりません');
  if (x.additionalStartedAt) {
    x.additionalMs += Date.parse(ctx.now) - Date.parse(x.additionalStartedAt);
    x.additionalStartedAt = null;
  } else {
    x.additionalStartedAt = ctx.now;
  }
  return { state: s };
}

export function endExperiment(state: AppState, ctx: ActionContext, experimentId: string) {
  const s = clone(state);
  const x = s.experiments.find((e) => e.id === experimentId);
  if (!x || x.endedAt) throw new ValidationError('実行中の実験がありません');
  if (x.additionalStartedAt) {
    x.additionalMs += Date.parse(ctx.now) - Date.parse(x.additionalStartedAt);
    x.additionalStartedAt = null;
  }
  const ev = s.recallEvents.find((e) => e.id === x.recallEventId)!;
  const truth = new Set([...ev.affectedUsageIds, ...ev.affectedDecisionIds]);
  const sel = new Set(x.selectedTargetIds);
  const correct = [...sel].filter((id) => truth.has(id)).length;
  x.endedAt = ctx.now;
  x.result = {
    durationMs: Date.parse(ctx.now) - Date.parse(x.startedAt),
    correct,
    missed: truth.size - correct,
    falsePositive: sel.size - correct,
    verifiedCount: s.recallTasks.filter((t) => t.recallEventId === ev.id && t.status === 'verified').length,
    additionalMs: x.additionalMs,
  };
  log(s, ctx, '比較実験を終了', x.id, null, x.result);
  return { state: s };
}

export function deleteExperiment(state: AppState, ctx: ActionContext, experimentId: string) {
  const s = clone(state);
  s.experiments = s.experiments.filter((x) => x.id !== experimentId);
  log(s, ctx, '比較実験の記録を削除', experimentId);
  return { state: s };
}
