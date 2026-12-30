import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { SignalAtmosphere, SignalVignette } from '../SignalAtmosphere';
import { SignalInspector } from '../SignalInspector';
import { createGraphBatch, createPickTargets, isLit, cameraDistance } from '../../lib/network3d';
import useSize from './useSize';

// Module-level so the graph's accessor props keep the same identity between renders.
const noLabel = () => '';
const noLibraryLinks = () => false;

// True when both ends of a link are in the set of node ids.
const linksWithin = (ids) => (l) => {
  const s = typeof l.source === 'object' ? l.source.id : l.source;
  const t = typeof l.target === 'object' ? l.target.id : l.target;
  return ids.has(s) && ids.has(t);
};

// Every signal and link at once, to orbit around. The map shows one level at a time instead.
export default function Explorer3D({ graph, selected, onSelect, narrow }) {
  const { nodes, links, domains, labels } = graph;
  const domainMap = useMemo(() => Object.fromEntries(domains.map((d) => [d.id, d])), [domains]);
  const fg3dRef = useRef();
  const [wrapRef, size] = useSize();
  const ready = size.width > 0; // the graph is only mounted once there is a size for it
  const [hovered, setHovered] = useState(null);
  const [stabilized, setStabilized] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false); // narrow screens only

  // Fresh copies: the force-graph mutates its nodes and links.
  const data = useMemo(
    () => ({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links]
  );

  // Set of node ids connected to the focused node (for highlight dimming)
  const focusId = selected || hovered;
  const connected = useMemo(() => {
    if (!focusId) return null;
    const set = new Set([focusId]);
    links.forEach((l) => {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      if (s === focusId) set.add(t);
      if (t === focusId) set.add(s);
    });
    return set;
  }, [focusId, links]);

  const selectedNode = selected ? labels.get(selected) : null;
  const hoveredNode = hovered ? labels.get(hovered) : null;
  const focusDomain = selectedNode?.domain || hoveredNode?.domain;

  // 3D: configure forces + camera
  useEffect(() => {
    if (!fg3dRef.current) return;
    const fg = fg3dRef.current;
    if (fg.d3Force('charge')) fg.d3Force('charge').strength(-26);
    if (fg.d3Force('link'))   fg.d3Force('link').distance(20);
    fg.cameraPosition({ x: 0, y: 0, z: cameraDistance(nodes.length) }, undefined, 0);
    const controls = fg.controls();
    if (controls) {
      controls.enableZoom = true;
      controls.enablePan = true;
      controls.enableRotate = true;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.12;
      controls.minDistance = 120;
      controls.maxDistance = 3500;
      controls.zoomSpeed = 0.9;
      controls.rotateSpeed = 0.55;
    }
  }, [ready, nodes.length]);

  // ── 3D rendering ────────────────────────────────────────────────────────
  // The library simulates and picks; the batch below does the drawing.
  const pickTarget = useMemo(() => createPickTargets(), []);
  const batchRef = useRef(null);

  useEffect(() => {
    if (!fg3dRef.current) return undefined;
    const batch = createGraphBatch(data);
    batchRef.current = batch;
    fg3dRef.current.scene().add(batch.group);
    let frame = requestAnimationFrame(function animate() {
      batch.tickParticles();
      frame = requestAnimationFrame(animate);
    });
    return () => {
      cancelAnimationFrame(frame);
      batch.dispose();
      batchRef.current = null;
    };
  }, [data, ready]);

  const handle3dEngineTick = useCallback(() => batchRef.current?.updatePositions(), []);

  const handleNodeClick = useCallback((n) => onSelect(n.id === selected ? null : n.id), [onSelect, selected]);
  const handleNodeHover = useCallback((n) => setHovered(n ? n.id : null), []);

  const handleEngineStop = useCallback(() => {
    setStabilized(true);
    // a small graph settles much tighter than the starting distance allows for
    if (nodes.length < 500) fg3dRef.current?.zoomToFit(600, 60);
  }, [nodes.length]);

  // ── Link colors (shared) ────────────────────────────────────────────────
  const linkColor = useCallback((l) => {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    if (connected) {
      if (connected.has(s) && connected.has(t)) return 'rgba(220,228,238,0.6)';
      return 'rgba(220,228,238,0.025)';
    }
    if (focusDomain) {
      const sNode = labels.get(s);
      const tNode = labels.get(t);
      if (sNode?.domain === focusDomain && tNode?.domain === focusDomain) {
        return 'rgba(220,228,238,0.22)';
      }
      return 'rgba(220,228,238,0.025)';
    }
    return l.intra ? 'rgba(220,228,238,0.13)' : 'rgba(220,228,238,0.05)';
  }, [connected, focusDomain, labels]);

  useEffect(() => {
    batchRef.current?.setStyle({
      lit: (n) => isLit(n, connected, focusDomain),
      linkColor,
      hasParticle: selected && connected ? linksWithin(connected) : () => false,
    });
  }, [data, ready, connected, focusDomain, linkColor, selected]);

  return (
    <div className="w-full h-full flex relative min-h-0">
      <div ref={wrapRef} className="flex-1 min-w-0 relative overflow-hidden signal-void">
        <SignalAtmosphere />
        <SignalVignette />
        <div className="absolute top-3 left-4 z-10 text-[11px] text-[#848e9b] pointer-events-none">
          {stabilized ? 'Drag to orbit, scroll to zoom' : 'Stabilizing…'}
        </div>

        {/* Hover tooltip — node name only (clean, like reference) */}
        {hovered && (
          <div
            className="absolute z-30 pointer-events-none text-[11px] text-[#e8e2d5] bg-[rgba(15,18,22,0.92)] border border-[rgba(221,227,234,0.12)] backdrop-blur-md px-2.5 py-1.5 rounded-sm"
            style={{ left: 16, bottom: 16 }}
          >
            <div className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full" style={{
                background: hoveredNode?.color,
              }} />
              <span className="font-medium">{hoveredNode?.name}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#5e6773] tracking-[0.06em] uppercase">
              {domainMap[hoveredNode?.domain]?.label}
            </div>
          </div>
        )}

        {size.width > 0 && (
          <ForceGraph3D
            ref={fg3dRef}
            width={size.width}
            height={size.height}
            graphData={data}
            backgroundColor="rgba(0,0,0,0)"
            showNavInfo={false}
            nodeLabel={noLabel}
            nodeThreeObject={pickTarget}
            linkVisibility={noLibraryLinks}
            onEngineTick={handle3dEngineTick}
            onNodeClick={handleNodeClick}
            onNodeHover={handleNodeHover}
            enableNodeDrag={false}
            warmupTicks={20}
            cooldownTicks={120}
            onEngineStop={handleEngineStop}
          />
        )}
      </div>

      {narrow && !inspectorOpen && !selected && (
        <button
          type="button"
          data-testid="open-inspector"
          onClick={() => setInspectorOpen(true)}
          className="absolute bottom-3 right-3 z-30 h-11 px-4 text-[13px] text-[#dde3ea] bg-[#10141a] border border-[rgba(221,227,234,0.14)]"
        >
          Inspector
        </button>
      )}

      {(!narrow || inspectorOpen || selected) && (
        <SignalInspector
          selectedNode={selectedNode}
          connected={connected}
          domainMap={domainMap}
          domainsCount={domains.length}
          byId={labels}
          domains={domains}
          nodes={nodes}
          onClear={() => onSelect(null)}
          onClose={narrow ? () => { onSelect(null); setInspectorOpen(false); } : undefined}
        />
      )}
    </div>
  );
}
