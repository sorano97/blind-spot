import { isDone } from './labels';
import type { AppState, RecallTask, TargetType, VerificationStatus } from './types';

export interface TaskTotals {
  total: number;
  done: number; // 対応確認済み + 対応不要
  verified: number;
  notRequired: number;
  unknown: number;
  pending: number; // 未通知・通知済み・受領確認済み・対応中
  rate: number | null; // done / total（対象が 0 件なら null）
}

/**
 * 更新確認率（仕様書 13章）
 * 登録済みの再確認対象のうち、対応確認済み + 対応不要 を完了件数とする。
 * 未対応・対応中・対応状況不明は完了に含めない。
 */
export function taskTotals(tasks: RecallTask[]): TaskTotals {
  const verified = tasks.filter((t) => t.status === 'verified').length;
  const notRequired = tasks.filter((t) => t.status === 'not_required').length;
  const unknown = tasks.filter((t) => t.status === 'unknown').length;
  const done = tasks.filter((t) => isDone(t.status)).length;
  return {
    total: tasks.length,
    done,
    verified,
    notRequired,
    unknown,
    pending: tasks.length - done - unknown,
    rate: tasks.length === 0 ? null : done / tasks.length,
  };
}

/** 各利用先について最新の訂正タスクを返す */
export function latestTaskByTarget(s: AppState): Map<string, RecallTask> {
  const map = new Map<string, RecallTask>();
  const eventTime = new Map(s.recallEvents.map((e) => [e.id, e.createdAt]));
  for (const t of s.recallTasks) {
    const key = `${t.targetType}:${t.targetId}`;
    const cur = map.get(key);
    if (!cur || (eventTime.get(t.recallEventId) ?? '') >= (eventTime.get(cur.recallEventId) ?? '')) {
      map.set(key, t);
    }
  }
  return map;
}

export const targetKey = (type: TargetType, id: string) => `${type}:${id}`;

export interface DashboardKpis {
  evidenceCount: number;
  usageCount: number;
  decisionCount: number;
  needsReviewCount: number; // 最新タスクが未完了の利用先・判断記録
  verifiedCount: number; // 最新タスクが完了（対応確認済み・対応不要）
  openRecallCount: number;
}

/** ダッシュボードの KPI。すべて state から計算する（固定値なし） */
export function dashboardKpis(s: AppState): DashboardKpis {
  const latest = [...latestTaskByTarget(s).values()];
  return {
    evidenceCount: s.evidences.length,
    usageCount: s.usages.length,
    decisionCount: s.decisions.length,
    needsReviewCount: latest.filter((t) => !isDone(t.status)).length,
    verifiedCount: latest.filter((t) => isDone(t.status)).length,
    openRecallCount: s.recallEvents.filter((e) => e.status === 'open').length,
  };
}

export function statusCounts(s: AppState): Record<VerificationStatus, number> {
  const out: Record<VerificationStatus, number> = { verified: 0, in_progress: 0, unverified: 0, unknown: 0 };
  for (const u of s.usages) out[u.verificationStatus]++;
  for (const d of s.decisions) out[d.status]++;
  return out;
}
