import { Background, Controls, Handle, MiniMap, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FileText, Gavel, Globe, Link2 } from 'lucide-react';
import { useMemo } from 'react';
import { VERIFICATION_LABEL } from '../domain/labels';
import type { AppState } from '../domain/types';
import { buildGraph, type GraphNodeData } from '../lib/graph';
import { cx, TONE_DOT, verificationTone } from './ui';

type FlowNode = Node<GraphNodeData, 'status'>;

const KIND_ICON = { evidence: FileText, usage: Link2, decision: Gavel, public: Globe } as const;
const KIND_LABEL = { evidence: 'Evidence', usage: 'Usage', decision: 'Decision', public: 'Public' } as const;

const STATUS_BORDER = {
  ok: 'border-l-ok',
  warn: 'border-l-warn',
  ng: 'border-l-ng',
  gray: 'border-l-sub/50',
  ink: 'border-l-ink',
} as const;

function StatusNode({ data, selected }: NodeProps<FlowNode>) {
  const Icon = KIND_ICON[data.kind];
  const tone = verificationTone(data.status);
  return (
    <div
      data-testid={`node-${data.refId}-${data.kind}`}
      data-highlight={data.highlight ?? 'none'}
      className={cx(
        'w-[260px] rounded-lg border border-l-4 bg-white px-3.5 py-2.5 text-left transition-all duration-300',
        STATUS_BORDER[tone],
        data.kind === 'evidence' ? 'border-ink/70' : 'border-line',
        data.highlight === 'affected' && data.kind !== 'evidence' && 'anim-pulse-ring border-ng/60',
        data.highlight === 'unaffected' && 'opacity-35',
        selected && 'ring-2 ring-ink',
      )}
    >
      {data.kind !== 'evidence' && <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-sub/60" />}
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-sub">
        <Icon size={12} />
        {KIND_LABEL[data.kind]}
        <span className="ml-auto inline-flex items-center gap-1 normal-case tracking-normal">
          <span className={cx('h-1.5 w-1.5 rounded-full', TONE_DOT[tone])} />
          {data.kind === 'public' ? '自動反映' : VERIFICATION_LABEL[data.status]}
        </span>
      </div>
      <div className="mt-1 truncate text-[13px] font-semibold text-ink">{data.label}</div>
      <div className="truncate text-[11px] text-sub">{data.sub}</div>
      {data.kind === 'evidence' && <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-ink" />}
    </div>
  );
}

const nodeTypes = { status: StatusNode };

export function FlowMap({
  state,
  evidenceId,
  recallEventId,
  selectedId,
  onSelect,
  interactive = true,
  height = 560,
}: {
  state: AppState;
  evidenceId?: string | null;
  recallEventId?: string | null;
  selectedId?: string | null;
  onSelect?: (nodeId: string | null, data: GraphNodeData | null) => void;
  interactive?: boolean;
  height?: number;
}) {
  const { nodes, edges } = useMemo(() => {
    const g = buildGraph(state, { evidenceId, recallEventId });
    const nodes: FlowNode[] = g.nodes.map((n) => ({
      id: n.id,
      type: 'status',
      position: n.position,
      data: n.data,
      selected: n.id === selectedId,
      draggable: false,
    }));
    const edges: Edge[] = g.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: e.affected,
      style: {
        stroke: e.affected ? '#D94C4C' : '#B9BEC6',
        strokeWidth: e.affected ? 2 : 1.25,
        opacity: e.dimmed ? 0.3 : 1,
      },
    }));
    return { nodes, edges };
  }, [state, evidenceId, recallEventId, selectedId]);

  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-lg bg-canvas" data-testid="flow-map">
      <ReactFlow
        key={`${evidenceId ?? 'all'}-${recallEventId ?? 'none'}`}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={interactive}
        panOnDrag={interactive}
        zoomOnScroll={interactive}
        zoomOnPinch={interactive}
        zoomOnDoubleClick={interactive}
        onNodeClick={(_, node) => onSelect?.(node.id, node.data as GraphNodeData)}
        onPaneClick={() => onSelect?.(null, null)}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} size={1} color="#E2E5E9" />
        {interactive && <Controls showInteractive={false} position="bottom-left" />}
        {interactive && (
          <MiniMap
            pannable
            zoomable
            position="bottom-right"
            nodeColor={(n) => {
              const d = n.data as GraphNodeData;
              const t = verificationTone(d.status);
              return t === 'ok' ? '#16866B' : t === 'warn' ? '#D49B30' : t === 'ng' ? '#D94C4C' : '#B9BEC6';
            }}
          />
        )}
      </ReactFlow>
    </div>
  );
}

export function MapLegend() {
  const items = [
    ['ok', '対応確認済み'],
    ['warn', '再確認・対応中'],
    ['ng', '未対応'],
    ['gray', '確認不能'],
  ] as const;
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-sub">
      {items.map(([t, l]) => (
        <span key={t} className="inline-flex items-center gap-1.5">
          <span className={cx('h-2 w-2 rounded-full', TONE_DOT[t])} />
          {l}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-5 bg-ng" />
        変更の影響あり
      </span>
    </div>
  );
}
