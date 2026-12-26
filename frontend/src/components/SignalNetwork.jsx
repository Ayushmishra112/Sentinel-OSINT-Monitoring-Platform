import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import ForceGraph3D from 'react-force-graph-3d';
import {
  GRAPH_NODES_DENSE,
  GRAPH_LINKS_DENSE,
  DOMAINS,
} from '../data/networkGraphDense';
import { SignalAtmosphere, SignalVignette } from './SignalAtmosphere';
import { SignalInspector } from './SignalInspector';
import { createGraphBatch, createPickTargets, isLit } from '../lib/network3d';
import { useViewport } from '../lib/layout';

const DOMAIN_MAP = DOMAINS.reduce((acc, d) => {
  acc[d.id] = d;
  return acc;
}, {});

// Module-level so the graph's accessor props keep the same identity between renders.
const noLabel = () => '';
const noLibraryLinks = () => false;

// True when both ends of a link are in the set of node ids.
const linksWithin = (ids) => (l) => {
  const s = typeof l.source === 'object' ? l.source.id : l.source;
  const t = typeof l.target === 'object' ? l.target.id : l.target;
  return ids.has(s) && ids.has(t);
};

export default function SignalNetwork() {
  const fg2dRef = useRef();
  const fg3dRef = useRef();
  const wrapRef = useRef();
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [mode, setMode] = useState('2d'); // '2d' (map view) or '3d' (explorer)
  const [centroids, setCentroids] = useState({}); // {domainId: {x,y}}
  const [stabilized, setStabilized] = useState(false);
  const { viewport, narrow } = useViewport();
  const phone = viewport === 'phone';
  const [inspectorOpen, setInspectorOpen] = useState(false); // narrow screens only

  // Track wrapper size
  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width, height } = e.contentRect;
        setSize({ width: Math.max(320, Math.floor(width)), height: Math.max(320, Math.floor(height)) });
      }
    });
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  // IMPORTANT: Pass FRESH copies of nodes/links so the force-graph can mutate them.
  // We memoize per-mode so switching modes resets the simulation cleanly.
  const data = useMemo(
    () => ({
      nodes: GRAPH_NODES_DENSE.map((n) => ({ ...n })),
      links: GRAPH_LINKS_DENSE.map((l) => ({ ...l })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode] // intentional: reset simulation on mode switch
  );

  // Set of node ids connected to the focused node (for highlight dimming)
  const focusId = selected || hovered;
  const connected = useMemo(() => {
    if (!focusId) return null;
    const set = new Set([focusId]);
    GRAPH_LINKS_DENSE.forEach((l) => {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      if (s === focusId) set.add(t);
      if (t === focusId) set.add(s);
    });
    return set;
  }, [focusId]);

  const selectedNode = selected ? GRAPH_NODES_DENSE.find((n) => n.id === selected) : null;
  const focusDomain = selectedNode?.domain || (hovered && GRAPH_NODES_DENSE.find((n) => n.id === hovered)?.domain);

  // Reset stabilized state when switching modes
  useEffect(() => {
    setStabilized(false);
    setCentroids({});
    tickCount.current = 0;
  }, [mode]);

  // 2D: tune forces + compute cluster centroids each tick
  const tickCount = useRef(0);
  const handle2dEngineTick = useCallback(() => {
    if (!fg2dRef.current) return;
    tickCount.current += 1;
    // Throttle: recompute centroids every 6 ticks (still smooth, far cheaper)
    if (tickCount.current % 6 === 0) {
      const acc = {};
      data.nodes.forEach((n) => {
        if (n.x == null || n.y == null) return;
        const d = n.domain;
        if (!acc[d]) acc[d] = { sx: 0, sy: 0, n: 0 };
        acc[d].sx += n.x;
        acc[d].sy += n.y;
        acc[d].n += 1;
      });
      const out = {};
      Object.entries(acc).forEach(([d, v]) => {
        out[d] = { x: v.sx / v.n, y: v.sy / v.n };
      });
      setCentroids(out);
    }
    // Periodically zoom-to-fit while the simulation is still spreading out
    if (tickCount.current === 30 || tickCount.current === 90 || tickCount.current === 180) {
      try {
        fg2dRef.current.zoomToFit(500, phone ? 20 : 80);
      } catch (err) {
        // zoomToFit can throw if graph isn't fully initialized yet — non-fatal.
        console.warn('[SignalNetwork] zoomToFit during stabilization failed:', err);
      }
    }
  }, [data.nodes, phone]);

  // 2D: configure forces once on mount
  useEffect(() => {
    if (mode !== '2d' || !fg2dRef.current) return;
    const fg = fg2dRef.current;
    // Repulsion + links balance for dense blob-like clusters
    if (fg.d3Force('charge')) fg.d3Force('charge').strength(-40).distanceMax(180);
    if (fg.d3Force('link'))   fg.d3Force('link').distance(16).strength(0.7);
    if (fg.d3Force('center')) fg.d3Force('center').strength(0);
    // Place each domain at a large radius around origin so clusters stay separated.
    const domainAnchors = {};
    const R = 950;
    DOMAINS.forEach((d, i) => {
      const angle = (i / DOMAINS.length) * Math.PI * 2;
      domainAnchors[d.id] = { x: Math.cos(angle) * R, y: Math.sin(angle) * R };
    });
    fg.d3Force('cluster', (alpha) => {
      data.nodes.forEach((n) => {
        const a = domainAnchors[n.domain];
        if (!a) return;
        // Equal pull — let charge repulsion spread nodes inside cluster
        const k = 0.12 * alpha;
        n.vx = (n.vx || 0) + (a.x - (n.x || 0)) * k;
        n.vy = (n.vy || 0) + (a.y - (n.y || 0)) * k;
      });
    });
    fg.d3ReheatSimulation();
  }, [mode, data.nodes]);

  // 3D: configure forces + camera
  useEffect(() => {
    if (mode !== '3d' || !fg3dRef.current) return;
    const fg = fg3dRef.current;
    if (fg.d3Force('charge')) fg.d3Force('charge').strength(-26);
    if (fg.d3Force('link'))   fg.d3Force('link').distance(20);
    fg.cameraPosition({ x: 0, y: 0, z: 1200 }, undefined, 0);
    const controls = fg.controls();
    if (controls) {
      controls.enableZoom = true;
      controls.enablePan = true;
      controls.enableRotate = true;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.12;
      controls.minDistance = 200;
      controls.maxDistance = 3500;
      controls.zoomSpeed = 0.9;
      controls.rotateSpeed = 0.55;
    }
  }, [mode]);

  // ── Custom 2D node painter ──────────────────────────────────────────────
  // Determines whether a node's name label should be drawn this frame.
  // 1. If the node is in the connected set of a selected node -> ALWAYS show.
  // 2. Otherwise, progressive zoom-based LOD: bigger / anchor nodes appear first.
  const shouldShowLabel = useCallback((node, globalScale) => {
    // Selected node + its connected: always show
    if (selected && connected && connected.has(node.id)) return true;
    // Hovered node: always show
    if (hovered === node.id) return true;
    // LOD thresholds — globalScale at fit-to-view is ~0.3–0.6
    // The deeper / less important the node, the more you have to zoom in.
    if (node.isAnchor) {
      // Anchors: visible once moderately zoomed
      if (node.val >= 10 && globalScale > 0.9) return true;
      if (node.val >= 8  && globalScale > 1.4) return true;
      if (node.val >= 6  && globalScale > 1.9) return true;
    } else {
      if (node.val >= 3  && globalScale > 2.6) return true;
      if (node.val >= 2  && globalScale > 3.6) return true;
      if (node.val >= 1  && globalScale > 5.0) return true;
    }
    return false;
  }, [selected, connected, hovered]);

  const paintNode = useCallback((node, ctx, globalScale) => {
    // Right after a mode switch the canvas can paint before the simulation has
    // placed the nodes, and createRadialGradient throws on undefined positions.
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;

    const dom = DOMAIN_MAP[node.domain];
    const isFocused = !connected || connected.has(node.id);
    const isHighlightedDomain = !focusDomain || focusDomain === node.domain;
    const baseColor = node.color || dom?.color || '#9ab4ce';
    // Radius scaled by val — bigger for visibility
    const r = node.isAnchor
      ? Math.max(2.4, Math.cbrt(node.val) * 2.4)
      : Math.max(1.6, Math.cbrt(node.val) * 2.0);

    // Soft halo for connected/selected nodes — gives an "atomic" glow
    if (selected && connected && connected.has(node.id)) {
      const haloR = r * 3.2;
      const grad = ctx.createRadialGradient(node.x, node.y, r * 0.4, node.x, node.y, haloR);
      grad.addColorStop(0, `${baseColor}55`);
      grad.addColorStop(1, `${baseColor}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(node.x, node.y, haloR, 0, 2 * Math.PI, false);
      ctx.fill();
    }

    // Main node body
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, 2 * Math.PI, false);
    if (isFocused && isHighlightedDomain) {
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = node.isAnchor ? 1.0 : 0.82;
    } else {
      ctx.fillStyle = '#2a323d';
      ctx.globalAlpha = 0.35;
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    // Subtle outline for anchors
    if (node.isAnchor && isFocused && isHighlightedDomain) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 0.7 / globalScale;
      ctx.stroke();
    }

    // ── Node label (LOD-driven) ────────────────────────────────────────────
    if (shouldShowLabel(node, globalScale)) {
      const isConnectedLabel = selected && connected && connected.has(node.id) && node.id !== selected;
      const isSelectedLabel = node.id === selected;
      const isHoveredLabel = node.id === hovered;
      // Font size scales inversely with globalScale so it stays roughly constant in screen px.
      // Bigger emphasis for anchors, selected, hovered.
      let fontPx = 10;
      if (isSelectedLabel || isHoveredLabel) fontPx = 12;
      else if (node.isAnchor) fontPx = 11;
      const fontSize = fontPx / globalScale;
      ctx.font = `${(isSelectedLabel || isHoveredLabel) ? '600' : node.isAnchor ? '500' : '400'} ${fontSize}px Inter, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const labelX = node.x + r + 3 / globalScale;
      const labelY = node.y;
      // Soft pill background for readability
      const tw = ctx.measureText(node.name).width;
      const padX = 3 / globalScale;
      const padY = 1.5 / globalScale;
      const bgAlpha = (isSelectedLabel || isHoveredLabel) ? 0.85 : isConnectedLabel ? 0.72 : 0.55;
      ctx.fillStyle = `rgba(10,13,18,${bgAlpha})`;
      ctx.fillRect(labelX - padX, labelY - fontSize / 2 - padY, tw + padX * 2, fontSize + padY * 2);
      // Label color
      let labelColor;
      if (isSelectedLabel) labelColor = '#ffffff';
      else if (isConnectedLabel) labelColor = '#dde4ee';
      else if (isHoveredLabel) labelColor = '#e8e2d5';
      else if (node.isAnchor) labelColor = dom?.accent || baseColor;
      else labelColor = 'rgba(184,194,207,0.85)';
      ctx.fillStyle = labelColor;
      ctx.fillText(node.name, labelX, labelY);
    }
  }, [connected, focusDomain, shouldShowLabel, selected, hovered]);

  // Hit area for click/hover — slightly larger than visual
  const paintPointerArea = useCallback((node, color, ctx) => {
    const r = Math.max(2.5, Math.cbrt(node.val) * 1.8);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, 2 * Math.PI, false);
    ctx.fill();
  }, []);

  // ── 3D rendering ────────────────────────────────────────────────────────
  // The library simulates and picks; the batch below does the drawing.
  const pickTarget = useMemo(() => createPickTargets(), []);
  const batchRef = useRef(null);

  useEffect(() => {
    if (mode !== '3d' || !fg3dRef.current) return undefined;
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
  }, [mode, data]);

  const handle3dEngineTick = useCallback(() => batchRef.current?.updatePositions(), []);

  const handleNodeClick = useCallback((n) => setSelected((cur) => (cur === n.id ? null : n.id)), []);
  const handleNodeHover = useCallback((n) => setHovered(n ? n.id : null), []);

  // ── Link colors (shared) ────────────────────────────────────────────────
  const linkColor = useCallback((l) => {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    if (connected) {
      if (connected.has(s) && connected.has(t)) return 'rgba(220,228,238,0.6)';
      return 'rgba(220,228,238,0.025)';
    }
    if (focusDomain) {
      const sNode = GRAPH_NODES_DENSE.find((n) => n.id === s);
      const tNode = GRAPH_NODES_DENSE.find((n) => n.id === t);
      if (sNode?.domain === focusDomain && tNode?.domain === focusDomain) {
        return 'rgba(220,228,238,0.22)';
      }
      return 'rgba(220,228,238,0.025)';
    }
    return l.intra ? 'rgba(220,228,238,0.13)' : 'rgba(220,228,238,0.05)';
  }, [connected, focusDomain]);

  useEffect(() => {
    batchRef.current?.setStyle({
      lit: (n) => isLit(n, connected, focusDomain),
      linkColor,
      hasParticle: selected && connected ? linksWithin(connected) : () => false,
    });
  }, [mode, data, connected, focusDomain, linkColor, selected]);

  const handleEngineStop = useCallback(() => {
    setStabilized(true);
    if (mode === '2d' && fg2dRef.current) {
      // Zoom to fit once stabilized
      fg2dRef.current.zoomToFit(600, phone ? 20 : 60);
    }
  }, [mode, phone]);

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="w-full h-full flex relative" data-testid="signal-network-view">
      <div ref={wrapRef} className="flex-1 relative overflow-hidden signal-void">
        <SignalAtmosphere />
        <SignalVignette />

        {/* Top-left meta */}
        <div className="absolute top-3 left-3 md:top-5 md:left-6 text-[10.5px] text-[#5e6773] tracking-[0.06em] pointer-events-none z-10 space-y-0.5">
          <div className="uppercase">Signal topology · live</div>
          <div className="text-[#3e4753] tabular-nums">
            {GRAPH_NODES_DENSE.length.toLocaleString()} nodes · {GRAPH_LINKS_DENSE.length.toLocaleString()} links
          </div>
          <div className="hidden md:block text-[#3e4753]">{DOMAINS.length} threat domains</div>
        </div>

        {/* Top-right controls */}
        <div className="absolute top-3 right-3 md:top-5 md:right-6 z-20 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-1 text-[10px] tracking-[0.08em] uppercase rounded-sm border border-[rgba(221,227,234,0.08)] bg-[rgba(15,18,22,0.6)] backdrop-blur-md p-[2px]">
            <button
              data-testid="signal-mode-2d"
              onClick={() => setMode('2d')}
              className={`max-lg:h-11 px-2.5 py-1 transition-colors ${mode === '2d' ? 'bg-[rgba(154,180,206,0.14)] text-[#d6dde6]' : 'text-[#5e6773] hover:text-[#9aa3ad]'}`}
            >Map · 2D</button>
            <button
              data-testid="signal-mode-3d"
              onClick={() => setMode('3d')}
              className={`max-lg:h-11 px-2.5 py-1 transition-colors ${mode === '3d' ? 'bg-[rgba(154,180,206,0.14)] text-[#d6dde6]' : 'text-[#5e6773] hover:text-[#9aa3ad]'}`}
            >Explorer · 3D</button>
          </div>
          <div className="hidden md:block text-right text-[10.5px] text-[#5e6773] tracking-[0.06em] space-y-0.5 pointer-events-none">
            <div className="uppercase tabular-nums">Correlation depth 3</div>
            <div className="text-[#3e4753]">Confidence ≥ 0.62</div>
            <div className="text-[#3e4753]">{mode === '2d' ? 'Scroll · zoom · drag' : 'Orbit · zoom · drag'}</div>
            {!stabilized && (
              <div className="text-[#9ab4ce] uppercase tracking-[0.08em] pt-1">Stabilizing…</div>
            )}
          </div>
        </div>

        {/* Hover tooltip — node name only (clean, like reference) */}
        {hovered && (
          <div
            className="absolute z-30 pointer-events-none text-[11px] text-[#e8e2d5] bg-[rgba(15,18,22,0.92)] border border-[rgba(221,227,234,0.12)] backdrop-blur-md px-2.5 py-1.5 rounded-sm"
            style={{ left: 16, bottom: 16 }}
          >
            <div className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full" style={{
                background: GRAPH_NODES_DENSE.find((n) => n.id === hovered)?.color,
              }} />
              <span className="font-medium">{GRAPH_NODES_DENSE.find((n) => n.id === hovered)?.name}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#5e6773] tracking-[0.06em] uppercase">
              {DOMAIN_MAP[GRAPH_NODES_DENSE.find((n) => n.id === hovered)?.domain]?.label}
            </div>
          </div>
        )}

        {/* The Graph */}
        {mode === '2d' ? (
          <ForceGraph2D
            ref={fg2dRef}
            width={size.width}
            height={size.height}
            graphData={data}
            backgroundColor="rgba(0,0,0,0)"
            nodeCanvasObject={paintNode}
            nodePointerAreaPaint={paintPointerArea}
            nodeLabel={() => ''}
            linkColor={linkColor}
            linkWidth={(l) => (connected && (() => {
              const s = typeof l.source === 'object' ? l.source.id : l.source;
              const t = typeof l.target === 'object' ? l.target.id : l.target;
              return connected.has(s) && connected.has(t);
            })() ? 0.7 : 0.25)}
            onNodeClick={(n) => setSelected((cur) => (cur === n.id ? null : n.id))}
            onNodeHover={(n) => setHovered(n ? n.id : null)}
            onEngineTick={handle2dEngineTick}
            onEngineStop={handleEngineStop}
            cooldownTicks={220}
            warmupTicks={60}
            d3AlphaDecay={0.018}
            d3VelocityDecay={0.35}
            enableNodeDrag={false}
            // Render cluster centroid labels on top of the canvas.
            // These fade out as the user zooms in (LOD inverse to node labels).
            onRenderFramePost={(ctx, globalScale) => {
              if (Object.keys(centroids).length === 0) return;
              // Compute centroid label opacity from zoom — visible at low zoom, fades when zoomed in deep.
              // fully visible <= 0.9, fading from 0.9 -> 2.0, fully hidden >= 2.0
              let centroidAlpha = 1;
              if (globalScale > 0.9) {
                centroidAlpha = Math.max(0, 1 - (globalScale - 0.9) / 1.1);
              }
              if (centroidAlpha <= 0.02) return;
              ctx.save();
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              DOMAINS.forEach((d) => {
                const c = centroids[d.id];
                if (!c) return;
                const isFocus = !focusDomain || focusDomain === d.id;
                const fontSize = (phone ? 9 : isFocus ? 13 : 11) / globalScale;
                ctx.font = `500 ${fontSize}px Inter, -apple-system, sans-serif`;
                // Soft halo behind text for readability
                ctx.fillStyle = `rgba(8,10,14,${0.65 * centroidAlpha})`;
                const txt = (phone ? d.label.split(' ')[0] : d.label).toUpperCase();
                const tw = ctx.measureText(txt).width;
                const pad = 4 / globalScale;
                ctx.fillRect(c.x - tw / 2 - pad, c.y - fontSize / 2 - pad, tw + pad * 2, fontSize + pad * 2);
                ctx.fillStyle = isFocus ? d.accent : 'rgba(160,170,182,0.55)';
                ctx.globalAlpha = (isFocus ? 0.95 : 0.5) * centroidAlpha;
                ctx.fillText(txt, c.x, c.y);
                ctx.globalAlpha = 1;
              });
              ctx.restore();
            }}
          />
        ) : (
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
          domainMap={DOMAIN_MAP}
          domainsCount={DOMAINS.length}
          onClear={() => setSelected(null)}
          onClose={narrow ? () => { setSelected(null); setInspectorOpen(false); } : undefined}
        />
      )}
    </div>
  );
}
