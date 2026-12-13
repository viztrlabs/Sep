'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Compass, Maximize2, Minimize2 } from 'lucide-react';
import { useClickOutside } from '@/hooks/useClickOutside';
import type { Pano2VrParsedNode } from '@/lib/spatial/types';

interface MiniMapRadarProps {
  nodes: Pano2VrParsedNode[];
  activeNodeId: string;
  compassDeg: number;
  floorplanImageUrl?: string;
  onSelectNode: (nodeId: string) => void;
  onResetNorth: () => void;
}

export function MiniMapRadar({
  nodes,
  activeNodeId,
  compassDeg,
  floorplanImageUrl,
  onSelectNode,
  onResetNorth,
}: MiniMapRadarProps) {
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  useClickOutside(containerRef, expanded, () => setExpanded(false));

  const activeNode = useMemo(
    () => nodes.find((n) => n.nodeId === activeNodeId) || nodes[0] || null,
    [nodes, activeNodeId]
  );

  // Use explicit 2D floorplan coordinates (fx, fy) when present; fallback to circular radar layout
  const plottedNodes = useMemo(() => {
    const subset = nodes.slice(0, 24);
    const total = Math.max(1, subset.length);
    return subset.map((n, idx) => {
      if (
        n.floorplanPin &&
        Number.isFinite(n.floorplanPin.fx) &&
        Number.isFinite(n.floorplanPin.fy)
      ) {
        return {
          node: n,
          x: Math.max(4, Math.min(96, n.floorplanPin.fx)),
          y: Math.max(4, Math.min(96, n.floorplanPin.fy)),
        };
      }
      if (idx === 0) return { node: n, x: 50, y: 50 };
      const angle = ((idx - 1) / Math.max(1, total - 1)) * Math.PI * 2 - Math.PI / 2;
      const radius = idx % 2 === 0 ? 34 : 22;
      return {
        node: n,
        x: 50 + Math.cos(angle) * radius,
        y: 50 + Math.sin(angle) * radius,
      };
    });
  }, [nodes]);

  const activePoint =
    plottedNodes.find((p) => p.node.nodeId === activeNodeId) || plottedNodes[0] || { x: 50, y: 50 };

  const headingDeg = -(compassDeg + (activeNode?.northOffset || 0));
  const fovRad = ((Math.max(35, Math.min(120, activeNode?.fov || 75)) / 2) * Math.PI) / 180;
  const coneRadius = 26;
  const coneX = Math.sin(fovRad) * coneRadius;
  const coneY = -Math.cos(fovRad) * coneRadius;

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        title="Open Mini-Map Radar & Compass"
        className="w-10 h-10 rounded-xl bg-[#090d16]/75 backdrop-blur-xl border border-white/12 hover:border-[#38bdf8] flex items-center justify-center cursor-pointer"
      >
        <div
          className="flex flex-col items-center transition-transform duration-75"
          style={{ transform: `rotate(${headingDeg}deg)` }}
        >
          <span className="text-[9px] font-mono font-bold text-[#38bdf8] leading-none">N</span>
          <div className="w-1 h-2.5 bg-gradient-to-b from-[#38bdf8] to-white/40 rounded-full mt-0.5" />
        </div>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-48 h-48 rounded-2xl bg-[#090d16]/88 backdrop-blur-xl border border-white/15 p-2.5 flex flex-col shadow-2xl"
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-300 mb-1.5">
        <button
          type="button"
          onClick={onResetNorth}
          className="inline-flex items-center gap-1 hover:text-[#38bdf8] cursor-pointer"
          title="Reset camera to North"
        >
          <Compass className="w-3 h-3 text-[#38bdf8]" />
          <span>Radar</span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
          title="Minimize Radar"
        >
          {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
        </button>
      </div>

      <div className="relative flex-1 rounded-xl bg-[#111622] border border-white/10 overflow-hidden">
        {floorplanImageUrl && (
          <img
            src={floorplanImageUrl}
            alt="Floorplan Radar"
            className="absolute inset-0 w-full h-full object-contain opacity-45"
          />
        )}

        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Live FOV Cone */}
          <g transform={`translate(${activePoint.x}, ${activePoint.y}) rotate(${-headingDeg})`}>
            <path
              d={`M 0 0 L ${-coneX.toFixed(2)} ${coneY.toFixed(2)} A ${coneRadius} ${coneRadius} 0 0 1 ${coneX.toFixed(2)} ${coneY.toFixed(2)} Z`}
              fill="rgba(56, 189, 248, 0.28)"
              stroke="rgba(56, 189, 248, 0.65)"
              strokeWidth="0.7"
            />
          </g>

          {/* Clickable Room Nodes */}
          {plottedNodes.map(({ node, x, y }) => {
            const isActive = node.nodeId === activeNodeId;
            return (
              <g
                key={node.nodeId}
                onClick={() => onSelectNode(node.nodeId)}
                className="cursor-pointer"
              >
                <title>{node.title || node.nodeId}</title>
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 4 : 2.6}
                  fill={isActive ? '#38bdf8' : '#e2e8f0'}
                  stroke="#090d16"
                  strokeWidth="1"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
