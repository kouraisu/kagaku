import React, { useMemo, useState } from 'react';
import {
  ALIPHATIC_EDGES,
  ALIPHATIC_NODES,
  AROMATIC_EDGES,
  AROMATIC_NODES,
} from '../../data/organicMapData';
import { OrganicEdge, OrganicNode } from '../../types/chemistry';

type MapSeries = 'aliphatic' | 'aromatic';

export const OrganicMapLab: React.FC = () => {
  const [series, setSeries] = useState<MapSeries>('aliphatic');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ethanol');
  const [selectedEdgeIdx, setSelectedEdgeIdx] = useState<number | null>(null);

  const nodes = series === 'aliphatic' ? ALIPHATIC_NODES : AROMATIC_NODES;
  const edges = series === 'aliphatic' ? ALIPHATIC_EDGES : AROMATIC_EDGES;

  const activeNode: OrganicNode | undefined = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? nodes[0],
    [nodes, selectedNodeId]
  );

  const activeEdge: OrganicEdge | undefined =
    selectedEdgeIdx !== null ? edges[selectedEdgeIdx] : undefined;

  const relatedEdges = useMemo(() => {
    if (!activeNode) return [];
    return edges.filter((e) => e.from === activeNode.id || e.to === activeNode.id);
  }, [edges, activeNode]);

  const handleSwitchSeries = (next: MapSeries) => {
    setSeries(next);
    setSelectedEdgeIdx(null);
    setSelectedNodeId(next === 'aliphatic' ? 'ethanol' : 'benzene');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="有機化学反応マップ切替"
          className="inline-flex rounded-lg bg-slate-200/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={series === 'aliphatic'}
            onClick={() => handleSwitchSeries('aliphatic')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              series === 'aliphatic'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            脂肪族化合物の相互変換
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={series === 'aromatic'}
            onClick={() => handleSwitchSeries('aromatic')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              series === 'aromatic'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            芳香族化合物（ベンゼン・アニリン・フェノール）
          </button>
        </div>
        <span className="text-xs text-slate-500">
          化合物または矢印をクリックして反応条件と検出法を確認
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Interactive SVG Pathway Stage */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 overflow-x-auto">
          <svg
            viewBox="0 0 1120 440"
            className="min-w-[740px] w-full h-auto"
            role="img"
            aria-label="有機化合物 反応経路マップ"
          >
            <defs>
              <marker
                id="org-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker
                id="org-arrow-active"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
              </marker>
            </defs>

            {/* Reaction Arrows */}
            {edges.map((edge, idx) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const dx = toNode.x - fromNode.x;
              const dy = toNode.y - fromNode.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;

              // Offset perpendicular spacing for bidirectional pairs
              const hasReverse = edges.some(
                (other) => other.from === edge.to && other.to === edge.from
              );
              const offset = hasReverse ? 16 : 0;
              const nx = -uy * offset;
              const ny = ux * offset;

              // Ray-box clip against 144x64 node card (halfW=72, halfH=32) + 4px margin
              const halfW = 76;
              const halfH = 36;
              const scaleStart = Math.min(
                Math.abs(ux) > 0.001 ? halfW / Math.abs(ux) : Infinity,
                Math.abs(uy) > 0.001 ? halfH / Math.abs(uy) : Infinity
              );

              const x1 = fromNode.x + ux * scaleStart + nx;
              const y1 = fromNode.y + uy * scaleStart + ny;
              const x2 = toNode.x - ux * scaleStart + nx;
              const y2 = toNode.y - uy * scaleStart + ny;

              const midX = (x1 + x2) / 2 + nx * 0.45;
              const midY = (y1 + y2) / 2 + ny * 0.45;

              const isSelected = selectedEdgeIdx === idx;
              const shortLabel =
                edge.reagent.length > 18
                  ? `${edge.reagent.slice(0, 17)}…`
                  : edge.reagent;

              return (
                <g
                  key={`${edge.from}-${edge.to}-${idx}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedEdgeIdx(idx)}
                >
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isSelected ? '#D97706' : '#94A3B8'}
                    strokeWidth={isSelected ? '2.5' : '1.75'}
                    markerEnd={isSelected ? 'url(#org-arrow-active)' : 'url(#org-arrow)'}
                  />
                  <rect
                    x={midX - 64}
                    y={midY - 11}
                    width="128"
                    height="22"
                    rx="4"
                    fill={isSelected ? '#FEF3C7' : '#F8FAFC'}
                    stroke={isSelected ? '#D97706' : '#CBD5E1'}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isSelected ? '600' : '500'}
                    fill={isSelected ? '#92400E' : '#334155'}
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Compound Nodes */}
            {nodes.map((node) => {
              const isSelected = activeNode?.id === node.id && selectedEdgeIdx === null;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 72}, ${node.y - 32})`}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setSelectedEdgeIdx(null);
                  }}
                >
                  <rect
                    width="144"
                    height="64"
                    rx="10"
                    fill={isSelected ? '#FFFBEB' : '#FFFFFF'}
                    stroke={isSelected ? '#D97706' : '#CBD5E1'}
                    strokeWidth={isSelected ? '2' : '1.25'}
                  />
                  <text
                    x="72"
                    y="23"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#0F172A"
                  >
                    {node.name.length > 11 ? `${node.name.slice(0, 10)}…` : node.name}
                  </text>
                  <text
                    x="72"
                    y="41"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#475569"
                  >
                    {node.formula.length > 18
                      ? `${node.formula.slice(0, 17)}…`
                      : node.formula}
                  </text>
                  <text
                    x="72"
                    y="55"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#64748B"
                  >
                    {node.group}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          {activeEdge ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-amber-700">
                  選択中の反応ステップ
                </div>
                <h4 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {activeEdge.reactionType}
                </h4>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="text-xs text-slate-500">試薬・条件</div>
                <div className="text-sm font-semibold text-slate-900">
                  {activeEdge.reagent}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="text-xs text-slate-500">化学反応式</div>
                <div className="font-mono text-xs leading-relaxed text-slate-900">
                  {activeEdge.equation}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEdgeIdx(null)}
                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
              >
                化合物の詳細表示に戻る
              </button>
            </div>
          ) : (
            activeNode && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {activeNode.group} · {activeNode.functionalGroup}
                  </div>
                  <h4 className="mt-1 font-display text-xl font-bold text-slate-900">
                    {activeNode.name}
                  </h4>
                  <p className="mt-0.5 font-mono text-sm font-medium text-amber-800">
                    {activeNode.formula}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800">主な性質・製法</div>
                  <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-slate-600">
                    {activeNode.properties.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800">
                    特徴的な検出反応
                  </div>
                  <ul className="space-y-1">
                    {activeNode.detectionTests.map((t) => (
                      <li
                        key={t}
                        className="rounded border border-amber-200 bg-amber-50/60 px-2.5 py-1.5 text-xs text-amber-950"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>

                {relatedEdges.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      関連する反応経路 ({relatedEdges.length}件)
                    </div>
                    <ul className="space-y-1.5">
                      {relatedEdges.map((re, i) => (
                        <li
                          key={`${re.from}-${re.to}-${i}`}
                          className="rounded bg-slate-50 px-2.5 py-2 text-xs text-slate-700"
                        >
                          <div className="font-semibold text-slate-900">
                            {re.reactionType}（{re.reagent}）
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                            {re.equation}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
