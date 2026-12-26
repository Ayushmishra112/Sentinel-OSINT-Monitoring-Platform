import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import { motion } from 'framer-motion';
import { HOTSPOTS, ATTENTION_ARCS } from '../data/hotspots';
import { formatDelta } from '../lib/format';

export default function GlobeView({ selectedId, onSelect, focusKey, coveredRight = 0, coveredBottom = 0 }) {
  const globeRef = useRef();
  const wrapRef = useRef();
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [ready, setReady] = useState(false);
  const shiftRef = useRef({ x: 0, y: 0 });
  const readoutRef = useRef();

  // Written straight to the DOM: this fires on every frame while the globe turns.
  const showCentre = useCallback(({ lat, lng }) => {
    const text = `LAT ${lat.toFixed(2)} · LON ${lng.toFixed(2)}`;
    if (readoutRef.current && readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
  }, []);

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

  useEffect(() => {
    if (!globeRef.current) return;
    const controls = globeRef.current.controls();
    if (controls) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.22;
      controls.enableZoom = true;
      controls.minDistance = 200;
      controls.maxDistance = 600;
    }
    // Slightly closer for more presence
    globeRef.current.pointOfView({ lat: 22, lng: 60, altitude: 2.15 }, 0);
    const t = setTimeout(() => setReady(true), 80);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!globeRef.current || !selectedId) return;
    const h = HOTSPOTS.find((x) => x.id === selectedId);
    if (!h) return;
    const controls = globeRef.current.controls();
    if (controls) controls.autoRotate = false;
    globeRef.current.pointOfView({ lat: h.lat, lng: h.lng, altitude: 1.7 }, 1500);
  }, [selectedId, focusKey]);

  useEffect(() => {
    if (selectedId) return;
    if (!globeRef.current) return;
    const controls = globeRef.current.controls();
    if (controls) controls.autoRotate = true;
  }, [selectedId]);

  // Keep the globe centred in the part the detail panel does not cover: to the
  // left of a side panel, above a bottom sheet (coveredBottom is a share of the
  // height). The camera is shifted directly so the tween does not re-render React.
  useEffect(() => {
    if (!globeRef.current) return;
    const camera = globeRef.current.camera();
    // the globe is sized by the height, so zoom out when the view is narrow
    camera.zoom = Math.min(1, (size.width / size.height) * 1.25);
    camera.updateProjectionMatrix();

    const from = shiftRef.current;
    const to = { x: coveredRight / 2, y: (coveredBottom * size.height) / 2 };
    const start = performance.now();
    let frame;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 600));
      const ease = 1 - Math.pow(1 - t, 3);
      const x = from.x + (to.x - from.x) * ease;
      const y = from.y + (to.y - from.y) * ease;
      shiftRef.current = { x, y };
      if (x === 0 && y === 0) camera.clearViewOffset();
      else camera.setViewOffset(size.width, size.height, x, y, size.width, size.height);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [coveredRight, coveredBottom, size.width, size.height]);

  const ringsData = useMemo(
    () => HOTSPOTS.map((h) => ({ lat: h.lat, lng: h.lng, color: h.color, maxR: 3.2, propagationSpeed: 1.0, repeatPeriod: 2800 })),
    []
  );

  const pointsData = useMemo(
    () => HOTSPOTS.map((h) => ({ ...h, size: 0.4 + (h.attentionScore - 60) / 60 })),
    []
  );

  const arcsData = useMemo(() => ATTENTION_ARCS, []);

  return (
    <div ref={wrapRef} className="relative w-full h-full overflow-hidden" data-testid="globe-view">
      {/* Warm rim halo behind globe */}
      <div className="globe-aura" />
      {/* Secondary atmospheric wash anchored lower */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1100px] h-[700px] pointer-events-none" style={{
        background: 'radial-gradient(ellipse 55% 60% at 50% 50%, rgba(95,130,170,0.06) 0%, transparent 60%)',
        filter: 'blur(24px)',
      }} />

      {/* Corner intelligence labels — quiet */}
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.8 }}
        className="hidden lg:block absolute top-5 left-6 text-[10.5px] text-[#8a7e63] tracking-[0.06em] pointer-events-none z-10 space-y-1"
      >
        <div className="flex items-center gap-2 uppercase">
          <span className="w-1 h-1 rounded-full bg-[#9ab4ce] data-pulse" />
          <span>Live · Globe-cam 04</span>
        </div>
        <div className="text-[#3e4753]">Projection orthographic · R 6,371 km</div>
        <div className="text-[#3e4753]">Atmospheric haze · nominal</div>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.8 }}
        style={{ visibility: coveredRight ? 'hidden' : 'visible' }}
        className="hidden lg:block absolute top-5 right-6 text-[10.5px] text-[#8a7e63] tracking-[0.06em] pointer-events-none z-10 text-right space-y-1"
      >
        <div className="uppercase tabular-nums">{HOTSPOTS.length} hotspots · {ATTENTION_ARCS.length} flows</div>
        <div className="text-[#3e4753]">Refresh 14s · cadence stable</div>
        <div className="text-[#3e4753]">ISR uplinks 12/12</div>
      </motion.div>

      {/* Bottom-center grid coordinates ribbon */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 1 }}
        style={{ left: `calc(50% - ${coveredRight / 2}px)`, x: '-50%' }}
        className="absolute bottom-2 lg:bottom-6 z-10 pointer-events-none"
      >
        <div className="flex items-center gap-4 xl:gap-6 whitespace-nowrap text-[10px] text-[#4d5562] tabular-nums tracking-[0.08em] uppercase">
          <span className="hidden lg:inline">Sector 04</span>
          {!coveredRight && <span className="hidden lg:block w-12 h-px bg-[rgba(221,227,234,0.1)]" />}
          <span ref={readoutRef}>LAT — · LON —</span>
          {!coveredRight && <span className="hidden lg:block w-12 h-px bg-[rgba(221,227,234,0.1)]" />}
          <span className="hidden lg:inline">Drift 0.22°/s</span>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        className="w-full h-full relative z-[1]"
      >
        <Globe
          ref={globeRef}
          onZoom={showCentre}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeImageUrl={`${process.env.PUBLIC_URL}/textures/earth-blue-marble.jpg`}
          bumpImageUrl={`${process.env.PUBLIC_URL}/textures/earth-topology.png`}
          showAtmosphere={true}
          atmosphereColor="#a3bdd6"
          atmosphereAltitude={0.18}
          // points (hotspots)
          pointsData={pointsData}
          pointLat="lat"
          pointLng="lng"
          pointAltitude={0.012}
          pointRadius={(d) => (selectedId === d.id ? 0.52 : 0.28) + d.size * 0.28}
          pointColor={(d) => d.color}
          pointResolution={8}
          pointsMerge={false}
          pointLabel={(d) => `<div style="font-family:Inter,sans-serif;font-size:12px;color:#dde3ea;padding:10px 12px;background:rgba(16,20,26,0.94);border:1px solid rgba(221,227,234,0.12);border-radius:2px;box-shadow:0 20px 50px rgba(0,0,0,0.6);min-width:200px;backdrop-filter:blur(8px)"><div style="font-weight:500;letter-spacing:0.005em">${d.name}</div><div style="color:rgba(221,227,234,0.55);margin-top:3px;font-size:11px">${d.region}</div><div style="margin-top:10px;color:rgba(221,227,234,0.7);font-size:11px">Attention <span style="color:#eaf0f6">${d.attentionScore.toFixed(1)}</span> · Δ <span style="color:#9ab4ce">${formatDelta(d.delta)}</span></div><div style="color:rgba(221,227,234,0.55);font-size:11px">Confidence ${Math.round(d.confidence * 100)}% · ${d.threatTier.charAt(0) + d.threatTier.slice(1).toLowerCase()}</div><div style="margin-top:10px;color:#7e95ab;font-size:9.5px;letter-spacing:0.1em;text-transform:uppercase">Click to focus</div></div>`}
          onPointClick={(d) => onSelect && onSelect(d.id)}
          onPointHover={(d) => {
            if (wrapRef.current) wrapRef.current.style.cursor = d ? 'pointer' : 'default';
          }}
          // rings (very subtle, slow)
          ringsData={ringsData}
          ringLat="lat"
          ringLng="lng"
          ringColor={(d) => (t) => {
            const hex = d.color;
            const alpha = (1 - t) * 0.32;
            return `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
          }}
          ringMaxRadius="maxR"
          ringPropagationSpeed="propagationSpeed"
          ringRepeatPeriod="repeatPeriod"
          ringAltitude={0.004}
          // arcs (thin & restrained)
          arcsData={arcsData}
          arcColor={(d) => d.color}
          arcDashLength={0.5}
          arcDashGap={2.4}
          arcDashAnimateTime={4500}
          arcStroke={0.2}
          arcAltitudeAutoScale={0.42}
        />
      </motion.div>

      {/* Inset glow ring just inside the panel borders — subtle */}
      <div className="absolute inset-0 pointer-events-none z-[2]" style={{
        boxShadow: 'inset 0 0 180px 30px rgba(0,0,0,0.45)',
      }} />
    </div>
  );
}
