import type { Period, ScopeMatch } from './types';

export interface VersionScope {
  applicableLots: string[];
  validFrom: string | null;
  validTo: string | null;
}

export interface TargetScope {
  applicableLots: string[] | null;
  applicablePeriod: Period | null;
}

/** 期間の重なり判定。null は「開いている（制限なし）」として扱う */
export function periodsOverlap(a: Period, b: Period): boolean {
  const aFrom = a.from ?? '0000-01-01';
  const aTo = a.to ?? '9999-12-31';
  const bFrom = b.from ?? '0000-01-01';
  const bTo = b.to ?? '9999-12-31';
  return aFrom <= bTo && bFrom <= aTo;
}

/**
 * 変更後バージョンの適用範囲と、利用先の適用範囲が重なるかを判定する。
 *
 * - 判断できる軸（ロット / 期間）のどれかが「重ならない」→ none（訂正案件を作らない）
 * - 判断できる軸がすべて「重なる」→ overlap
 * - どの軸も判断できない → unknown（確認不能として案件化し、要確認と表示する）
 */
export function scopeOverlap(version: VersionScope, target: TargetScope): ScopeMatch {
  const verdicts: boolean[] = [];

  if (target.applicableLots !== null && target.applicableLots.length > 0 && version.applicableLots.length > 0) {
    const set = new Set(version.applicableLots.map((l) => l.trim()));
    verdicts.push(target.applicableLots.some((l) => set.has(l.trim())));
  }

  if (target.applicablePeriod !== null) {
    verdicts.push(
      periodsOverlap({ from: version.validFrom, to: version.validTo }, target.applicablePeriod),
    );
  }

  if (verdicts.length === 0) return 'unknown';
  if (verdicts.some((v) => !v)) return 'none';
  return 'overlap';
}
