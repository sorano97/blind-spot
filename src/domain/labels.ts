import type { TaskStatus, VerificationStatus } from './types';

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  not_notified: '未通知',
  notified: '通知済み',
  acknowledged: '受領確認済み',
  in_progress: '対応中',
  verified: '対応確認済み',
  unknown: '対応状況不明',
  not_required: '対応不要',
};

export const TASK_STATUS_ORDER: TaskStatus[] = [
  'not_notified',
  'notified',
  'acknowledged',
  'in_progress',
  'verified',
  'unknown',
  'not_required',
];

/** 完了として数えるステータス（対応状況不明は含めない） */
export const DONE_STATUSES: TaskStatus[] = ['verified', 'not_required'];

export const isDone = (s: TaskStatus) => DONE_STATUSES.includes(s);

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  verified: '対応確認済み',
  in_progress: '再確認・対応中',
  unverified: '未対応',
  unknown: '確認不能',
};

/** タスク状態 → 利用先の表示状態（マップの色） */
export function taskToVerification(s: TaskStatus): VerificationStatus {
  switch (s) {
    case 'verified':
    case 'not_required':
      return 'verified';
    case 'not_notified':
      return 'unverified';
    case 'unknown':
      return 'unknown';
    default:
      return 'in_progress';
  }
}

export const VERIFICATION_METHODS = [
  '担当者が掲載内容を目視で確認',
  '利用先担当者からの更新報告を受領',
  'スクリーンショット・資料の提出により確認',
  'その他',
] as const;
