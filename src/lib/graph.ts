// 情報流通マップのノード・エッジを state から組み立てる（React Flow 非依存の純粋関数）
import type { AppState, MediaType, VerificationStatus } from '../domain/types';

export type GraphNodeKind = 'evidence' | 'usage' | 'decision' | 'public';
export type Highlight = 'affected' | 'unaffected' | null;

export interface GraphNodeData {
  kind: GraphNodeKind;
  refId: string; // Evidence/Usage/Decision の ID
  label: string;
  sub: string;
  status: VerificationStatus;
  highlight: Highlight;
  fields: string[];
  [key: string]: unknown;
}

export interface GraphNode {
  id: string;
  position: { x: number; y: number };
  data: GraphNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  affected: boolean;
  dimmed: boolean;
}

const ROW = 92;
const COL_X = 440;

export function buildGraph(
  s: AppState,
  opts: { evidenceId?: string | null; recallEventId?: string | null } = {},
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const event = opts.recallEventId ? s.recallEvents.find((e) => e.id === opts.recallEventId) : undefined;
  const affected = new Set(event ? [...event.affectedUsageIds, ...event.affectedDecisionIds] : []);
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  let yOffset = 0;

  const evidences = s.evidences.filter((e) => !opts.evidenceId || e.id === opts.evidenceId);

  for (const ev of evidences) {
    const product = s.products.find((p) => p.id === ev.productId);
    const version = s.versions.find((v) => v.id === ev.currentVersionId);
    const isEventEvidence = event?.evidenceId === ev.id;
    const usages = s.usages.filter((u) => u.evidenceId === ev.id);
    const decisions = s.decisions.filter((d) => d.evidenceId === ev.id);
    const rows = usages.length + decisions.length + 1; // +1 = Public
    const evY = yOffset + ((rows - 1) * ROW) / 2;
    const hasOpen = s.recallEvents.some((r) => r.evidenceId === ev.id && r.status === 'open');

    const evNodeId = `ev:${ev.id}`;
    nodes.push({
      id: evNodeId,
      position: { x: 0, y: evY },
      data: {
        kind: 'evidence',
        refId: ev.id,
        label: product?.name ?? ev.id,
        sub: `${ev.id} ・ v${version?.versionNumber ?? '-'}`,
        status: hasOpen ? 'in_progress' : 'verified',
        highlight: event ? (isEventEvidence ? 'affected' : 'unaffected') : null,
        fields: Object.keys(version?.fields ?? {}),
      },
    });

    let row = 0;
    const addTarget = (
      kind: 'usage' | 'decision',
      id: string,
      label: string,
      type: MediaType | '意思決定',
      status: VerificationStatus,
      fields: string[],
    ) => {
      const nodeId = `${kind}:${id}`;
      const isAffected = affected.has(id) && isEventEvidence;
      nodes.push({
        id: nodeId,
        position: { x: COL_X, y: yOffset + row * ROW },
        data: {
          kind,
          refId: id,
          label,
          sub: `${id} ・ ${type}`,
          status,
          highlight: event ? (isAffected ? 'affected' : 'unaffected') : null,
          fields,
        },
      });
      edges.push({
        id: `${evNodeId}->${nodeId}`,
        source: evNodeId,
        target: nodeId,
        affected: isAffected,
        dimmed: !!event && !isAffected,
      });
      row++;
    };

    for (const u of usages) addTarget('usage', u.id, u.name, u.type, u.verificationStatus, u.referencedFields);
    for (const d of decisions) addTarget('decision', d.id, d.title, '意思決定', d.status, d.referencedFields);

    // 消費者向け公開情報は承認済みバージョンから自動生成されるため、常に最新を反映
    const pubId = `public:${ev.id}`;
    nodes.push({
      id: pubId,
      position: { x: COL_X, y: yOffset + row * ROW },
      data: {
        kind: 'public',
        refId: ev.id,
        label: 'Public Passport',
        sub: `承認済み v${version?.versionNumber ?? '-'} を自動反映`,
        status: 'verified',
        // 自動反映されるため訂正対象としては強調しない
        highlight: event && !isEventEvidence ? 'unaffected' : null,
        fields: Object.keys(version?.fields ?? {}),
      },
    });
    edges.push({
      id: `${evNodeId}->${pubId}`,
      source: evNodeId,
      target: pubId,
      affected: false,
      dimmed: !!event && !isEventEvidence,
    });

    yOffset += rows * ROW + 80;
  }

  return { nodes, edges };
}
