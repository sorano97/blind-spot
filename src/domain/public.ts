// 消費者向け Public Passport のデータ。
// 企業内部の情報（利用先・担当者名・承認者名・下書き）は含めない。
import { compareVersion } from './actions';
import { diffFields } from './diff';
import type { AppState, EvidenceVersion, Fields } from './types';

export interface PublicVersionSummary {
  versionNumber: string;
  applicableLots: string[];
  validFrom: string | null;
  validTo: string | null;
  approvedAt: string | null;
  changedFieldNames: string[];
  changeReason: string;
  isCurrent: boolean;
}

export interface PublicPassport {
  evidenceId: string;
  productName: string;
  manufacturer: string;
  sourceName: string;
  contact: string;
  lots: string[];
  selectedLot: string | null;
  shown: {
    versionNumber: string;
    fields: Fields;
    applicableLots: string[];
    validFrom: string | null;
    validTo: string | null;
    approvedAt: string | null;
    isCurrent: boolean;
  } | null;
  history: PublicVersionSummary[];
  pendingNotice: { changedFieldNames: string[]; since: string } | null;
  lastCheckedAt: string | null;
}

const isApprovedOrPast = (v: EvidenceVersion) => v.status === 'approved' || v.status === 'superseded';

export function getPublicPassport(s: AppState, evidenceId: string, lot: string | null = null): PublicPassport | null {
  const ev = s.evidences.find((e) => e.id === evidenceId);
  if (!ev) return null;
  const product = s.products.find((p) => p.id === ev.productId);
  const published = s.versions
    .filter((v) => v.evidenceId === evidenceId && isApprovedOrPast(v))
    .sort((a, b) => compareVersion(a.versionNumber, b.versionNumber));
  const current = published.find((v) => v.id === ev.currentVersionId) ?? null;

  const lots = [...new Set(published.flatMap((v) => v.applicableLots))].sort();

  // ロット指定時：そのロットを含む承認済みバージョンのうち最新のもの
  let shownVersion: EvidenceVersion | null = current;
  if (lot) {
    const candidates = published.filter((v) => v.applicableLots.includes(lot));
    shownVersion = candidates[candidates.length - 1] ?? null;
  }

  const history: PublicVersionSummary[] = published
    .map((v, i) => ({
      versionNumber: v.versionNumber,
      applicableLots: v.applicableLots,
      validFrom: v.validFrom,
      validTo: v.validTo,
      approvedAt: v.approvedAt,
      changedFieldNames: i === 0 ? [] : diffFields(published[i - 1].fields, v.fields).map((c) => c.field),
      changeReason: v.changeReason,
      isCurrent: v.id === ev.currentVersionId,
    }))
    .reverse();

  const openEvent = s.recallEvents
    .filter((e) => e.evidenceId === evidenceId && e.status === 'open')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];

  const evTasks = s.recallTasks.filter((t) =>
    s.recallEvents.some((e) => e.id === t.recallEventId && e.evidenceId === evidenceId),
  );
  const lastVerified = evTasks
    .map((t) => t.verifiedAt)
    .filter(Boolean)
    .sort()
    .pop();

  return {
    evidenceId,
    productName: product?.name ?? '',
    manufacturer: product?.manufacturer ?? '',
    sourceName: ev.sourceName,
    contact: ev.contact,
    lots,
    selectedLot: lot,
    shown: shownVersion
      ? {
          versionNumber: shownVersion.versionNumber,
          fields: { ...shownVersion.fields },
          applicableLots: shownVersion.applicableLots,
          validFrom: shownVersion.validFrom,
          validTo: shownVersion.validTo,
          approvedAt: shownVersion.approvedAt,
          isCurrent: shownVersion.id === ev.currentVersionId,
        }
      : null,
    history,
    pendingNotice: openEvent
      ? { changedFieldNames: openEvent.changedFields.map((c) => c.field), since: openEvent.createdAt }
      : null,
    lastCheckedAt: [current?.approvedAt, lastVerified].filter(Boolean).sort().pop() ?? null,
  };
}
