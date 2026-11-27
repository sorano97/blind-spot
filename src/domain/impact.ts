import { diffFields } from './diff';
import { scopeOverlap } from './scope';
import type {
  Decision,
  EvidenceVersion,
  FieldChange,
  RecallTask,
  ScopeMatch,
  TargetType,
  Usage,
} from './types';

export interface ImpactedTarget {
  targetId: string;
  targetType: TargetType;
  name: string;
  owner: string;
  matchedFields: string[];
  scopeMatch: Exclude<ScopeMatch, 'none'>;
}

export interface ExcludedTarget {
  targetId: string;
  targetType: TargetType;
  name: string;
  reason: 'no_field_overlap' | 'out_of_scope' | 'already_verified' | 'duplicate';
}

export interface ImpactResult {
  changedFields: FieldChange[];
  impacted: ImpactedTarget[];
  excluded: ExcludedTarget[];
}

type Target = {
  targetId: string;
  targetType: TargetType;
  name: string;
  owner: string;
  evidenceId: string;
  referencedVersionId: string;
  referencedFields: string[];
  applicableLots: string[] | null;
  applicablePeriod: Usage['applicablePeriod'];
};

const fromUsage = (u: Usage): Target => ({
  targetId: u.id,
  targetType: 'usage',
  name: u.name,
  owner: u.owner,
  evidenceId: u.evidenceId,
  referencedVersionId: u.referencedVersionId,
  referencedFields: u.referencedFields,
  applicableLots: u.applicableLots,
  applicablePeriod: u.applicablePeriod,
});

const fromDecision = (d: Decision): Target => ({
  targetId: d.id,
  targetType: 'decision',
  name: d.title,
  owner: d.owner,
  evidenceId: d.evidenceId,
  referencedVersionId: d.referencedVersionId,
  referencedFields: d.referencedFields,
  applicableLots: d.applicableLots,
  applicablePeriod: d.applicablePeriod,
});

/**
 * 影響範囲の抽出（仕様書 13章）
 *
 * 再確認対象とする条件:
 *  1. 同じ Evidence ID を参照している
 *  2. 参照項目のうち少なくとも一つが変更されている
 *  3. 情報の適用範囲が重なっている（判断できない場合は unknown として対象に含める）
 *  4. 変更後の情報に対する対応が確認されていない
 * さらに、同一バージョンに対する重複した訂正案件は作らない。
 */
export function computeImpact(params: {
  previous: Pick<EvidenceVersion, 'fields'>;
  next: Pick<EvidenceVersion, 'id' | 'evidenceId' | 'fields' | 'applicableLots' | 'validFrom' | 'validTo'>;
  usages: Usage[];
  decisions: Decision[];
  existingTasks?: RecallTask[];
}): ImpactResult {
  const { previous, next, usages, decisions, existingTasks = [] } = params;
  const changedFields = diffFields(previous.fields, next.fields);
  const changedKeys = new Set(changedFields.map((c) => c.field));

  const targets = [...usages.map(fromUsage), ...decisions.map(fromDecision)].filter(
    (t) => t.evidenceId === next.evidenceId, // 条件1
  );

  const impacted: ImpactedTarget[] = [];
  const excluded: ExcludedTarget[] = [];

  for (const t of targets) {
    const base = { targetId: t.targetId, targetType: t.targetType, name: t.name };

    const matchedFields = t.referencedFields.filter((f) => changedKeys.has(f));
    if (matchedFields.length === 0) {
      excluded.push({ ...base, reason: 'no_field_overlap' }); // 条件2
      continue;
    }

    const scope = scopeOverlap(next, t);
    if (scope === 'none') {
      excluded.push({ ...base, reason: 'out_of_scope' }); // 条件3
      continue;
    }

    if (t.referencedVersionId === next.id) {
      excluded.push({ ...base, reason: 'already_verified' }); // 条件4
      continue;
    }

    const dup = existingTasks.some(
      (k) => k.targetId === t.targetId && k.targetType === t.targetType && k.targetVersionId === next.id,
    );
    if (dup) {
      excluded.push({ ...base, reason: 'duplicate' });
      continue;
    }

    impacted.push({ ...base, owner: t.owner, matchedFields, scopeMatch: scope });
  }

  return { changedFields, impacted, excluded };
}

export const EXCLUDE_REASON_LABEL: Record<ExcludedTarget['reason'], string> = {
  no_field_overlap: '変更された項目を参照していない',
  out_of_scope: '適用範囲（ロット・期間）が重ならない',
  already_verified: '変更後バージョンへの対応が確認済み',
  duplicate: '同じバージョンの訂正案件が既に存在',
};
