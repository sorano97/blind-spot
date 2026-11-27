// ==========================================================
// BLIND SPOT. データ構造（仕様書 12章）
// ==========================================================

export type ISODate = string; // ISO 8601 文字列

export interface Product {
  id: string;
  name: string;
  gtin: string;
  manufacturer: string;
}

export interface Evidence {
  id: string; // 例: E-001
  productId: string;
  sourceName: string;
  sourceUrl: string;
  contact: string; // 消費者向けの問い合わせ先
  currentVersionId: string; // 現在の承認済みバージョン
  draftVersionId: string | null; // 編集中の下書き（無ければ null）
  createdAt: ISODate;
}

export type VersionStatus = 'draft' | 'approved' | 'superseded';

/** 情報項目名 → 値 */
export type Fields = Record<string, string>;

export interface EvidenceVersion {
  id: string;
  evidenceId: string;
  versionNumber: string; // "1.0", "1.1" ...
  fields: Fields;
  applicableLots: string[];
  validFrom: string | null; // YYYY-MM-DD
  validTo: string | null; // YYYY-MM-DD（null は期限なし）
  status: VersionStatus;
  changeReason: string;
  approvedBy: string | null;
  approvedAt: ISODate | null;
  createdAt: ISODate;
}

export const MEDIA_TYPES = [
  'メーカー公式サイト',
  'ECサイト',
  'SNS',
  'FAQ',
  '商品紹介資料',
  '社内判断記録',
  'その他',
] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

/** 利用先の確認状況（情報流通マップの色に対応） */
export type VerificationStatus =
  | 'verified' // 緑：対応確認済み
  | 'in_progress' // 黄：再確認・対応中
  | 'unverified' // 赤：未対応
  | 'unknown'; // 灰：確認不能

export interface Period {
  from: string | null;
  to: string | null;
}

export interface Usage {
  id: string; // 例: U-001
  name: string;
  type: MediaType;
  url: string;
  owner: string;
  evidenceId: string;
  referencedVersionId: string;
  referencedFields: string[];
  /** null = 適用ロットが分からない */
  applicableLots: string[] | null;
  /** null = 適用期間が分からない */
  applicablePeriod: Period | null;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: ISODate | null;
}

export interface Decision {
  id: string; // 例: D-001
  title: string;
  evidenceId: string;
  referencedVersionId: string;
  referencedFields: string[];
  applicableLots: string[] | null;
  applicablePeriod: Period | null;
  owner: string;
  status: VerificationStatus;
  createdAt: ISODate;
}

export interface FieldChange {
  field: string;
  before: string | null; // null = 項目が存在しなかった
  after: string | null; // null = 項目が削除された
}

export type RecallEventStatus = 'open' | 'closed';

export interface RecallEvent {
  id: string; // 例: R-001
  evidenceId: string;
  previousVersionId: string;
  newVersionId: string;
  changedFields: FieldChange[];
  affectedUsageIds: string[];
  affectedDecisionIds: string[];
  createdAt: ISODate;
  status: RecallEventStatus;
}

export type TaskStatus =
  | 'not_notified'
  | 'notified'
  | 'acknowledged'
  | 'in_progress'
  | 'verified'
  | 'unknown'
  | 'not_required';

export type TargetType = 'usage' | 'decision';
export type ScopeMatch = 'overlap' | 'none' | 'unknown';

export interface RecallTask {
  id: string; // 例: T-001
  recallEventId: string;
  targetId: string;
  targetType: TargetType;
  status: TaskStatus;
  assignedTo: string;
  targetVersionId: string; // 追従すべきバージョン
  matchedFields: string[]; // 変更項目のうち、この利用先が参照しているもの
  scopeMatch: Exclude<ScopeMatch, 'none'>; // unknown の場合は「適用範囲を確認できない」
  verifiedVersionId: string | null;
  verifiedBy: string | null;
  verifiedAt: ISODate | null;
  verificationMethod: string | null;
  notes: string;
  updatedAt: ISODate;
}

export interface AuditLog {
  id: string;
  action: string;
  targetId: string;
  actor: string;
  timestamp: ISODate;
  previousValue: string | null;
  newValue: string | null;
}

export interface AppNotification {
  id: string;
  to: string; // 宛先（利用先の管理担当者）
  taskId: string;
  message: string;
  createdAt: ISODate;
  read: boolean;
}

export type ExperimentMethod = 'BLIND SPOT.' | '手作業（一覧表・目視）';

export interface Experiment {
  id: string; // 例: X-001
  method: ExperimentMethod;
  recallEventId: string; // 正解データとして用いる訂正案件
  startedAt: ISODate;
  endedAt: ISODate | null;
  selectedTargetIds: string[]; // 参加者が「訂正対象」と判断したもの
  additionalStartedAt: ISODate | null;
  additionalMs: number; // 追加作業時間の累計（ミリ秒）
  result: ExperimentResult | null;
}

export interface ExperimentResult {
  durationMs: number;
  correct: number;
  missed: number;
  falsePositive: number;
  verifiedCount: number;
  additionalMs: number;
}

export type Role = 'maker' | 'retail' | 'consumer';

export interface AppState {
  schemaVersion: number;
  products: Product[];
  evidences: Evidence[];
  versions: EvidenceVersion[];
  usages: Usage[];
  decisions: Decision[];
  recallEvents: RecallEvent[];
  recallTasks: RecallTask[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  experiments: Experiment[];
  counters: Record<string, number>;
}

export interface ActionContext {
  now: ISODate;
  actor: string;
}
