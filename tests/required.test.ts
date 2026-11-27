// 仕様書 16章「必須テスト」1〜15 に対応するテスト
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  approveAndPublish,
  createEvidence,
  createUsage,
  notifyTasks,
  saveDraft,
  updateTaskStatus,
  ValidationError,
} from '../src/domain/actions.ts';
import { dashboardKpis, taskTotals } from '../src/domain/metrics.ts';
import { loadState, resetState, saveState, STORAGE_KEY, type KeyValueStorage } from '../src/domain/persistence.ts';
import { getPublicPassport } from '../src/domain/public.ts';
import { createSeedState, DEMO_CHANGE } from '../src/domain/seed.ts';
import type { ActionContext, AppState } from '../src/domain/types.ts';

let clock = Date.parse('2026-11-27T10:00:00+09:00');
const ctx = (actor = 'テスト担当'): ActionContext => {
  clock += 60_000;
  return { now: new Date(clock).toISOString(), actor };
};

const baseInput = {
  fields: DEMO_CHANGE.fields,
  applicableLots: ['DEMO-001'],
  validFrom: '2026-10-01',
  validTo: null,
  changeReason: DEMO_CHANGE.changeReason,
};

function approvedDemo(): { s: AppState; eventId: string } {
  const r = approveAndPublish(createSeedState(), ctx(), 'E-001', { ...baseInput, approvedBy: '承認者' });
  return { s: r.state, eventId: r.recallEventId! };
}

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

describe('必須テスト', () => {
  it('1. 新しい根拠情報を登録できる', () => {
    const { state, evidenceId } = createEvidence(createSeedState(), ctx(), {
      productName: 'まるごとサブレ B',
      gtin: '0000000000024',
      manufacturer: 'MARUGOTO FOODS（架空）',
      sourceName: '品質保証部（架空）',
      sourceUrl: '',
      contact: '',
      fields: { 内容量: '8枚', 原材料: '小麦粉、砂糖' },
      applicableLots: ['DEMO-B01'],
      validFrom: null,
      validTo: null,
      approvedBy: '承認者',
    });
    assert.equal(evidenceId, 'E-002');
    assert.equal(state.evidences.length, 2);
    const v = state.versions.find((x) => x.evidenceId === 'E-002')!;
    assert.equal(v.status, 'approved');
    assert.equal(v.fields['商品名'], 'まるごとサブレ B');
  });

  it('2. 情報利用先を登録できる / 3. 使用する情報項目を選択できる', () => {
    const { state, usageId } = createUsage(createSeedState(), ctx(), {
      name: '小売店C',
      type: 'ECサイト',
      url: '',
      owner: '小売店C 担当',
      evidenceId: 'E-001',
      referencedFields: ['内容量', '保存方法'],
      applicableLots: ['DEMO-001'],
      applicablePeriod: null,
    });
    const u = state.usages.find((x) => x.id === usageId)!;
    assert.deepEqual(u.referencedFields, ['内容量', '保存方法']);
    assert.equal(u.referencedVersionId, 'V-001');
    assert.throws(
      () =>
        createUsage(createSeedState(), ctx(), {
          name: 'x', type: 'SNS', url: '', owner: 'x', evidenceId: 'E-001',
          referencedFields: [], applicableLots: null, applicablePeriod: null,
        }),
      ValidationError,
    );
  });

  it('4. 情報を編集しても旧バージョンが残る', () => {
    const { s } = approvedDemo();
    const versions = s.versions.filter((v) => v.evidenceId === 'E-001');
    assert.equal(versions.length, 2);
    const old = versions.find((v) => v.versionNumber === '1.0')!;
    assert.equal(old.status, 'superseded');
    assert.equal(old.fields['アレルゲン'], '小麦・卵・乳成分・アーモンド');
  });

  it('5. 下書き保存では訂正案件が発生しない', () => {
    const { state } = saveDraft(createSeedState(), ctx(), 'E-001', baseInput);
    assert.equal(state.recallEvents.length, 0);
    assert.equal(state.recallTasks.length, 0);
    assert.equal(state.evidences[0].currentVersionId, 'V-001');
    assert.ok(state.evidences[0].draftVersionId);
  });

  it('6. 承認時に変更された項目を正しく特定できる', () => {
    const { s, eventId } = approvedDemo();
    const ev = s.recallEvents.find((e) => e.id === eventId)!;
    assert.deepEqual(ev.changedFields.map((c) => c.field).sort(), ['アレルゲン', '原材料'].sort());
  });

  it('7. 変更項目を参照している利用先だけが再確認対象になる', () => {
    const { s, eventId } = approvedDemo();
    const ev = s.recallEvents.find((e) => e.id === eventId)!;
    assert.deepEqual(ev.affectedUsageIds, ['U-001', 'U-002', 'U-003', 'U-004', 'U-005', 'U-006']);
    assert.deepEqual(ev.affectedDecisionIds, ['D-001']);
    assert.equal(s.recallTasks.length, 7);
  });

  it('8. 適用範囲外の利用先を誤って対象にしない', () => {
    // 新しい仕様が DEMO-002 ロットのみに適用される場合、DEMO-001 の利用先は対象外
    const r = approveAndPublish(createSeedState(), ctx(), 'E-001', {
      ...baseInput,
      applicableLots: ['DEMO-002'],
      approvedBy: '承認者',
    });
    assert.equal(r.recallEventId, null);
    assert.equal(r.state.recallTasks.length, 0);
    assert.ok(r.impact.excluded.every((e) => e.reason !== 'duplicate'));
    assert.equal(r.impact.excluded.filter((e) => e.reason === 'out_of_scope').length, 7);
  });

  it('9. 対応状況不明を完了件数に含めない', () => {
    const { s } = approvedDemo();
    const t = s.recallTasks[0];
    const s2 = updateTaskStatus(s, ctx(), t.id, { status: 'unknown', notes: '担当者と連絡が取れない' }).state;
    const totals = taskTotals(s2.recallTasks);
    assert.equal(totals.done, 0);
    assert.equal(totals.unknown, 1);
    assert.equal(s2.recallEvents[0].status, 'open');
  });

  it('10. 訂正案件の対応状況を変更できる（対応不要は理由必須）', () => {
    const { s, eventId } = approvedDemo();
    const s1 = notifyTasks(s, ctx(), eventId).state;
    assert.ok(s1.recallTasks.every((t) => t.status === 'notified'));
    const t = s1.recallTasks[0];
    const s2 = updateTaskStatus(s1, ctx(), t.id, {
      status: 'verified',
      verifiedVersionId: s1.evidences[0].currentVersionId,
      verifiedBy: '確認者',
      verificationMethod: '担当者が掲載内容を目視で確認',
      notes: 'アレルゲン欄にごまを追記',
    }).state;
    const t2 = s2.recallTasks[0];
    assert.equal(t2.status, 'verified');
    assert.equal(t2.verifiedVersionId, s1.evidences[0].currentVersionId);
    assert.ok(t2.verifiedAt);
    const u = s2.usages.find((x) => x.id === t.targetId)!;
    assert.equal(u.referencedVersionId, s1.evidences[0].currentVersionId);
    assert.equal(u.verificationStatus, 'verified');
    // 対応不要は理由が無いと拒否
    assert.throws(
      () => updateTaskStatus(s2, ctx(), s2.recallTasks[1].id, { status: 'not_required', verifiedBy: 'x', notes: '' }),
      ValidationError,
    );
    // 対応確認済みは確認者・方法が無いと拒否
    assert.throws(
      () => updateTaskStatus(s2, ctx(), s2.recallTasks[1].id, { status: 'verified', verifiedVersionId: 'V-002' }),
      ValidationError,
    );
  });

  it('11. 対応履歴が保存される', () => {
    const { s } = approvedDemo();
    const t = s.recallTasks[0];
    const before = s.auditLogs.length;
    const s2 = updateTaskStatus(s, ctx('小売担当'), t.id, { status: 'in_progress', notes: '修正作業中' }).state;
    const log = s2.auditLogs.slice(before).find((l) => l.targetId === t.id)!;
    assert.equal(log.actor, '小売担当');
    assert.equal(log.previousValue, '未通知');
    assert.match(log.newValue!, /対応中/);
  });

  it('12. ダッシュボードの数値が実際のデータと連動する', () => {
    const seed = createSeedState();
    assert.deepEqual(dashboardKpis(seed), {
      evidenceCount: 1, usageCount: 8, decisionCount: 1,
      needsReviewCount: 0, verifiedCount: 0, openRecallCount: 0,
    });
    const { s } = approvedDemo();
    assert.equal(dashboardKpis(s).needsReviewCount, 7);
    assert.equal(dashboardKpis(s).openRecallCount, 1);
    let cur = s;
    for (const t of s.recallTasks) {
      cur = updateTaskStatus(cur, ctx(), t.id, { status: 'not_required', verifiedBy: '判断者', notes: '掲載終了済み' }).state;
    }
    const k = dashboardKpis(cur);
    assert.equal(k.needsReviewCount, 0);
    assert.equal(k.verifiedCount, 7);
    assert.equal(k.openRecallCount, 0);
  });

  it('13. Public Passport が承認済み情報に連動する（下書きは表示しない）', () => {
    const drafted = saveDraft(createSeedState(), ctx(), 'E-001', baseInput).state;
    const p1 = getPublicPassport(drafted, 'E-001')!;
    assert.equal(p1.shown!.versionNumber, '1.0');
    assert.ok(!p1.shown!.fields['アレルゲン'].includes('ごま'));

    const { s } = approvedDemo();
    const p2 = getPublicPassport(s, 'E-001')!;
    assert.equal(p2.shown!.versionNumber, '1.1');
    assert.ok(p2.shown!.fields['アレルゲン'].includes('ごま'));
    assert.equal(p2.history.length, 2);
    assert.deepEqual(p2.history[0].changedFieldNames.sort(), ['アレルゲン', '原材料'].sort());
    assert.ok(p2.pendingNotice);
    // 内部情報（承認者名・利用先）を含まない
    const json = JSON.stringify(p2);
    assert.ok(!json.includes('承認者'));
    assert.ok(!json.includes('小売店A'));
  });

  it('13b. ロット指定で対象範囲に対応する過去の承認済みバージョンを表示できる', () => {
    const r = approveAndPublish(createSeedState(), ctx(), 'E-001', {
      ...baseInput,
      applicableLots: ['DEMO-002'],
      approvedBy: '承認者',
    });
    const p = getPublicPassport(r.state, 'E-001', 'DEMO-001')!;
    assert.equal(p.shown!.versionNumber, '1.0');
    assert.equal(p.shown!.isCurrent, false);
    assert.deepEqual(p.lots, ['DEMO-001', 'DEMO-002']);
  });

  it('14. ページを再読み込みしてもデータが保持される', () => {
    const storage = new MemoryStorage();
    const { s } = approvedDemo();
    saveState(storage, s);
    const reloaded = loadState(storage);
    assert.deepEqual(reloaded, s);
    assert.ok(storage.getItem(STORAGE_KEY));
  });

  it('15. デモデータを初期状態に戻せる', () => {
    const storage = new MemoryStorage();
    const { s } = approvedDemo();
    saveState(storage, s);
    const reset = resetState(storage);
    assert.deepEqual(reset, createSeedState());
    assert.deepEqual(loadState(storage), createSeedState());
  });
});

describe('追加の整合性テスト', () => {
  it('変更が無い承認は拒否する', () => {
    const seed = createSeedState();
    assert.throws(
      () =>
        approveAndPublish(seed, ctx(), 'E-001', {
          fields: seed.versions[0].fields,
          applicableLots: ['DEMO-001'],
          validFrom: '2026-10-01',
          validTo: null,
          changeReason: '理由',
          approvedBy: '承認者',
        }),
      ValidationError,
    );
  });

  it('同じ変更を二度承認しても重複案件は生まれない（2回目は変更なしで拒否）', () => {
    const { s } = approvedDemo();
    assert.throws(() => approveAndPublish(s, ctx(), 'E-001', { ...baseInput, approvedBy: '承認者' }), ValidationError);
  });

  it('全タスク完了で訂正案件が closed になり、差し戻すと open に戻る', () => {
    const { s, eventId } = approvedDemo();
    let cur = s;
    for (const t of s.recallTasks)
      cur = updateTaskStatus(cur, ctx(), t.id, {
        status: 'verified', verifiedVersionId: cur.evidences[0].currentVersionId,
        verifiedBy: '確認者', verificationMethod: 'その他', notes: '更新済み',
      }).state;
    assert.equal(cur.recallEvents.find((e) => e.id === eventId)!.status, 'closed');
    cur = updateTaskStatus(cur, ctx(), cur.recallTasks[0].id, { status: 'unknown' }).state;
    assert.equal(cur.recallEvents.find((e) => e.id === eventId)!.status, 'open');
  });

  it('対応完了後に再度変更すると、前回の確認済み利用先も新バージョンで再び対象になる', () => {
    const { s } = approvedDemo();
    let cur = s;
    for (const t of s.recallTasks)
      cur = updateTaskStatus(cur, ctx(), t.id, {
        status: 'verified', verifiedVersionId: cur.evidences[0].currentVersionId,
        verifiedBy: '確認者', verificationMethod: 'その他', notes: '更新済み',
      }).state;
    const r = approveAndPublish(cur, ctx(), 'E-001', {
      ...baseInput,
      fields: { ...baseInput.fields, アレルゲン: '小麦・卵・乳成分・アーモンド・ごま・大豆' },
      approvedBy: '承認者',
    });
    const ev = r.state.recallEvents.find((e) => e.id === r.recallEventId)!;
    assert.deepEqual(ev.affectedUsageIds, ['U-001', 'U-003', 'U-004']);
    assert.deepEqual(ev.affectedDecisionIds, ['D-001']);
  });
});
