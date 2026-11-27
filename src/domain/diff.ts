import type { FieldChange, Fields } from './types';

const norm = (v: string | undefined) => (v === undefined ? null : v.trim());

/**
 * 新旧の情報項目を比較し、変更された項目だけを返す。
 * 前後の空白のみの違いは変更とみなさない。未変更の項目は含めない。
 */
export function diffFields(before: Fields, after: Fields): FieldChange[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changes: FieldChange[] = [];
  for (const field of keys) {
    const b = norm(before[field]);
    const a = norm(after[field]);
    if (b !== a) changes.push({ field, before: b, after: a });
  }
  // 元の項目順を優先し、追加項目は後ろに並べる
  const order = [...Object.keys(before), ...Object.keys(after)];
  return changes.sort((x, y) => order.indexOf(x.field) - order.indexOf(y.field));
}

/** 適用範囲（ロット・期間）の変更を説明用に返す */
export function diffScope(
  before: { applicableLots: string[]; validFrom: string | null; validTo: string | null },
  after: { applicableLots: string[]; validFrom: string | null; validTo: string | null },
): string[] {
  const out: string[] = [];
  const bl = [...before.applicableLots].sort().join(', ');
  const al = [...after.applicableLots].sort().join(', ');
  if (bl !== al) out.push(`対象ロット: ${bl || '（なし）'} → ${al || '（なし）'}`);
  if ((before.validFrom ?? '') !== (after.validFrom ?? ''))
    out.push(`適用開始日: ${before.validFrom ?? '未設定'} → ${after.validFrom ?? '未設定'}`);
  if ((before.validTo ?? '') !== (after.validTo ?? ''))
    out.push(`適用終了日: ${before.validTo ?? '期限なし'} → ${after.validTo ?? '期限なし'}`);
  return out;
}
