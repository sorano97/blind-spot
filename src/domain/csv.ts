import type { Experiment } from './types';

const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const sec = (ms: number) => (ms / 1000).toFixed(1);

export const EXPERIMENT_CSV_HEADER = [
  '実験ID',
  '使用した手法',
  '正解データの訂正案件',
  '開始時刻',
  '終了時刻',
  '作業時間(秒)',
  '正しく特定した件数',
  '見落とした件数',
  '誤って特定した件数',
  '対応確認件数',
  '追加作業時間(秒)',
];

/** 終了した実験のみを CSV にする。値はすべて実際の操作記録から計算したもの */
export function experimentsToCsv(experiments: Experiment[]): string {
  const rows = experiments
    .filter((x) => x.result)
    .map((x) =>
      [
        x.id,
        x.method,
        x.recallEventId,
        x.startedAt,
        x.endedAt ?? '',
        sec(x.result!.durationMs),
        x.result!.correct,
        x.result!.missed,
        x.result!.falsePositive,
        x.result!.verifiedCount,
        sec(x.result!.additionalMs),
      ]
        .map(esc)
        .join(','),
    );
  return [EXPERIMENT_CSV_HEADER.join(','), ...rows].join('\n') + '\n';
}
