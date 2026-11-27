// 中核の影響範囲抽出ロジックのユニットテスト
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { diffFields } from '../src/domain/diff.ts';
import { scopeOverlap, periodsOverlap } from '../src/domain/scope.ts';
import { computeImpact } from '../src/domain/impact.ts';
import { createSeedState, DEMO_CHANGE } from '../src/domain/seed.ts';
import type { EvidenceVersion, RecallTask } from '../src/domain/types.ts';

describe('diffFields', () => {
  it('変更された項目だけを返す', () => {
    const r = diffFields({ a: '1', b: '2', c: '3' }, { a: '1', b: 'X', c: '3' });
    assert.deepEqual(r, [{ field: 'b', before: '2', after: 'X' }]);
  });
  it('追加・削除された項目も検出する', () => {
    const r = diffFields({ a: '1' }, { b: '2' });
    assert.deepEqual(r, [
      { field: 'a', before: '1', after: null },
      { field: 'b', before: null, after: '2' },
    ]);
  });
  it('前後の空白だけの違いは変更とみなさない', () => {
    assert.deepEqual(diffFields({ a: '値' }, { a: ' 値 ' }), []);
  });
});

describe('scopeOverlap', () => {
  const v = { applicableLots: ['DEMO-001'], validFrom: '2026-10-01', validTo: null };
  it('ロットが重なれば overlap', () => {
    assert.equal(scopeOverlap(v, { applicableLots: ['DEMO-001'], applicablePeriod: null }), 'overlap');
  });
  it('ロットが重ならなければ none', () => {
    assert.equal(scopeOverlap(v, { applicableLots: ['DEMO-999'], applicablePeriod: null }), 'none');
  });
  it('期間が重ならなければ none', () => {
    assert.equal(
      scopeOverlap(v, { applicableLots: null, applicablePeriod: { from: '2025-01-01', to: '2025-12-31' } }),
      'none',
    );
  });
  it('ロットも期間も分からなければ unknown', () => {
    assert.equal(scopeOverlap(v, { applicableLots: null, applicablePeriod: null }), 'unknown');
  });
  it('期間の端点が一致すれば重なる', () => {
    assert.equal(periodsOverlap({ from: '2026-01-01', to: '2026-01-31' }, { from: '2026-01-31', to: null }), true);
  });
});

describe('computeImpact（デモデータ）', () => {
  const s = createSeedState();
  const prev = s.versions[0];
  const next: EvidenceVersion = { ...prev, id: 'V-NEW', versionNumber: '1.1', fields: DEMO_CHANGE.fields };

  it('原材料とアレルゲンの変更で、利用先6件＋意思決定1件が対象になる', () => {
    const r = computeImpact({ previous: prev, next, usages: s.usages, decisions: s.decisions });
    assert.deepEqual(r.changedFields.map((c) => c.field).sort(), ['アレルゲン', '原材料'].sort());
    const usageIds = r.impacted.filter((t) => t.targetType === 'usage').map((t) => t.targetId);
    assert.deepEqual(usageIds, ['U-001', 'U-002', 'U-003', 'U-004', 'U-005', 'U-006']);
    assert.deepEqual(
      r.impacted.filter((t) => t.targetType === 'decision').map((t) => t.targetId),
      ['D-001'],
    );
  });

  it('物流管理資料と商品紹介用バナーは対象外', () => {
    const r = computeImpact({ previous: prev, next, usages: s.usages, decisions: s.decisions });
    const ids = r.impacted.map((t) => t.targetId);
    assert.ok(!ids.includes('U-007'));
    assert.ok(!ids.includes('U-008'));
    assert.equal(r.excluded.find((e) => e.targetId === 'U-007')?.reason, 'no_field_overlap');
  });

  it('参照項目のうち変更されたものだけを matchedFields に入れる', () => {
    const r = computeImpact({ previous: prev, next, usages: s.usages, decisions: s.decisions });
    assert.deepEqual(r.impacted.find((t) => t.targetId === 'U-002')?.matchedFields, ['原材料']);
    assert.deepEqual(r.impacted.find((t) => t.targetId === 'U-004')?.matchedFields, ['アレルゲン']);
  });

  it('別の Evidence を参照する利用先は対象外', () => {
    const usages = s.usages.map((u) => (u.id === 'U-001' ? { ...u, evidenceId: 'E-999' } : u));
    const r = computeImpact({ previous: prev, next, usages, decisions: [] });
    assert.ok(!r.impacted.some((t) => t.targetId === 'U-001'));
  });

  it('適用範囲が分からない利用先は unknown として対象に含める', () => {
    const usages = s.usages.map((u) => (u.id === 'U-003' ? { ...u, applicableLots: null } : u));
    const r = computeImpact({ previous: prev, next, usages, decisions: [] });
    assert.equal(r.impacted.find((t) => t.targetId === 'U-003')?.scopeMatch, 'unknown');
  });

  it('同一バージョンへの訂正案件が既にあれば重複して作らない', () => {
    const existing = [{ targetId: 'U-001', targetType: 'usage', targetVersionId: 'V-NEW' } as RecallTask];
    const r = computeImpact({ previous: prev, next, usages: s.usages, decisions: [], existingTasks: existing });
    assert.ok(!r.impacted.some((t) => t.targetId === 'U-001'));
    assert.equal(r.excluded.find((e) => e.targetId === 'U-001')?.reason, 'duplicate');
  });

  it('既に変更後バージョンを参照している利用先は対象外', () => {
    const usages = s.usages.map((u) => (u.id === 'U-001' ? { ...u, referencedVersionId: 'V-NEW' } : u));
    const r = computeImpact({ previous: prev, next, usages, decisions: [] });
    assert.ok(!r.impacted.some((t) => t.targetId === 'U-001'));
  });
});
