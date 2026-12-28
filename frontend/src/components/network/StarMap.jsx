import React, { useCallback, useEffect, useRef, useState } from 'react';
import { drawUniverse, starRadius, STAR_COLORS } from '../../lib/drawUniverse';
import { fitCamera, pickStar, toScreen, toWorld, zoomAt } from '../../lib/universe';
import { signalName } from '../../lib/networkModel';
import useSize from './useSize';

const FLIGHT_MS = 650;
const MINI = { width: 190, height: 120 };
const BLEED = 0.3; // extra map drawn around the view, so dragging has something to show
const SETTLE_MS = 140;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// `covered` is the share of the view hidden under the bottom sheet on narrow screens.
function cameraFor(universe, request, width, height, covered = 0) {
  if (request.type === 'star') {
    const star = universe.byId.get(request.id);
    const k = Math.max(2.4, Math.min(width, height) / 260);
    return { x: star.x, y: star.y + (height * covered) / 2 / k, k }; // centred in what is visible
  }
  if (request.type === 'galaxy') {
    const galaxy = universe.galaxies.find((g) => g.id === request.id);
    return { x: galaxy.x, y: galaxy.y, k: Math.min(width, height) / (galaxy.radius * 2.6) };
  }
  return fitCamera(universe.stars, width, height, Math.min(40, width * 0.04));
}

// The universe itself: drag to move, scroll or pinch to zoom, click a star.
export default function StarMap({ universe, labels, selected, near, domain, request, onStar, onDomain, onClear, compact, covered }) {
  const [wrapRef, { width, height }] = useSize();
  const canvasRef = useRef(null);
  const miniRef = useRef(null);
  const camera = useRef(null);
  const frame = useRef(0);
  const flight = useRef(0);
  const touched = useRef(false);
  const pointers = useRef(new Map());
  const press = useRef(null);
  const snapshot = useRef(null); // { canvas, camera } of the last sharp drawing
  const moving = useRef(false);
  const settle = useRef(0);
  const [hovered, setHovered] = useState(null);
  const latest = useRef({});
  latest.current = { universe, labels, selected, near, domain, hovered, width, height, small: width < 600 };

  const paint = useCallback(() => {
    frame.current = 0;
    const s = latest.current;
    const canvas = canvasRef.current;
    if (!canvas || !camera.current || !s.width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(s.width * ratio) || canvas.height !== Math.round(s.height * ratio)) {
      canvas.width = Math.round(s.width * ratio);
      canvas.height = Math.round(s.height * ratio);
    }
    const ctx = canvas.getContext('2d');
    const view = camera.current;
    const margin = { x: Math.round(s.width * BLEED), y: Math.round(s.height * BLEED) };
    const last = snapshot.current;
    // While the view is moving, slide and stretch the last drawing; redraw it
    // once the movement stops, or sooner if it no longer covers the view.
    const scale = last ? view.k / last.camera.k : 0;
    const shift = last ? { x: (last.camera.x - view.x) * view.k, y: (last.camera.y - view.y) * view.k } : null;
    const covers = last && scale > 0.7 && scale < 1.6
      && Math.abs(shift.x) < margin.x * scale && Math.abs(shift.y) < margin.y * scale;
    if (!moving.current || !covers) {
      const layer = last?.canvas || document.createElement('canvas');
      layer.width = Math.round((s.width + margin.x * 2) * ratio);
      layer.height = Math.round((s.height + margin.y * 2) * ratio);
      const layerCtx = layer.getContext('2d', { alpha: false });
      layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawUniverse(layerCtx, { ...s, camera: view, width: s.width + margin.x * 2, height: s.height + margin.y * 2 });
      snapshot.current = { canvas: layer, camera: { ...view } };
    }
    const shown = snapshot.current;
    const grow = view.k / shown.camera.k;
    const width = (s.width + margin.x * 2) * grow;
    const height = (s.height + margin.y * 2) * grow;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, s.width, s.height);
    ctx.drawImage(
      shown.canvas,
      s.width / 2 + (shown.camera.x - view.x) * view.k - width / 2,
      s.height / 2 + (shown.camera.y - view.y) * view.k - height / 2,
      width,
      height,
    );
    if (s.hovered) {
      const star = s.universe.byId.get(s.hovered);
      const p = toScreen(view, star, s.width, s.height);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, starRadius(star, view.k) + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    canvas.dataset.zoom = view.k.toFixed(3);

    const mini = miniRef.current?.getContext('2d');
    if (mini) {
      const whole = fitCamera(s.universe.stars, MINI.width, MINI.height, 6);
      mini.clearRect(0, 0, MINI.width, MINI.height);
      s.universe.stars.forEach((star) => {
        const p = toScreen(whole, star, MINI.width, MINI.height);
        mini.fillStyle = STAR_COLORS[star.domain];
        mini.fillRect(p.x, p.y, star.hub ? 2 : 1, star.hub ? 2 : 1);
      });
      const a = toScreen(whole, toWorld(camera.current, { x: 0, y: 0 }, s.width, s.height), MINI.width, MINI.height);
      const b = toScreen(whole, toWorld(camera.current, { x: s.width, y: s.height }, s.width, s.height), MINI.width, MINI.height);
      mini.strokeStyle = 'rgba(255,255,255,0.75)';
      mini.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
  }, []);

  const redraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  const move = useCallback((next) => {
    camera.current = next;
    moving.current = true;
    clearTimeout(settle.current);
    settle.current = setTimeout(() => { moving.current = false; redraw(); }, SETTLE_MS);
    redraw();
  }, [redraw]);

  const flyTo = useCallback((target) => {
    cancelAnimationFrame(flight.current);
    const from = camera.current;
    if (!from || reducedMotion()) { move(target); return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / FLIGHT_MS);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      move({
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        k: from.k * (target.k / from.k) ** e,
      });
      if (t < 1) flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  }, [move]);

  // The person moving the map cancels any flight in progress.
  const takeOver = () => {
    cancelAnimationFrame(flight.current);
    touched.current = true;
  };

  // first view, and refit on resize until the person has moved the map
  useEffect(() => {
    if (!width || !height) return;
    if (!camera.current || !touched.current) {
      cancelAnimationFrame(flight.current); // it was aiming for the old size
      camera.current = cameraFor(universe, request, width, height, covered);
    }
    redraw();
  }, [width, height, universe, redraw]); // eslint-disable-line react-hooks/exhaustive-deps

  const served = useRef(request);
  useEffect(() => {
    if (served.current === request || !width) return;
    served.current = request;
    touched.current = request.type !== 'all';
    flyTo(cameraFor(universe, request, width, height, covered));
  }, [request, width, height, universe, covered, flyTo]);

  // what is drawn changed, so the old drawing cannot be reused
  useEffect(() => { snapshot.current = null; redraw(); }, [selected, near, domain, width, height, redraw]);
  useEffect(redraw, [hovered, redraw]);
  useEffect(() => () => { cancelAnimationFrame(frame.current); cancelAnimationFrame(flight.current); clearTimeout(settle.current); frame.current = 0; }, []);

  const pointOf = (event) => {
    const box = canvasRef.current.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const zoomBy = useCallback((factor, point) => {
    const { width: w, height: h } = latest.current;
    takeOver();
    move(zoomAt(camera.current, point || { x: w / 2, y: h / 2 }, factor, w, h));
  }, [move]);

  // React's wheel listener is passive, so this one is added by hand to stop the page scrolling.
  useEffect(() => {
    const canvas = canvasRef.current;
    const onWheel = (event) => {
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY * 0.0016), pointOf(event));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, pointOf(event));
    press.current = pointers.current.size === 1 ? { ...pointOf(event), moved: false } : null;
  };

  const onPointerMove = (event) => {
    const point = pointOf(event);
    const before = pointers.current.get(event.pointerId);
    if (!before) {
      const star = pickStar(universe, camera.current, point, width, height);
      setHovered(star ? star.id : null);
      return;
    }
    const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, p]) => p);
    pointers.current.set(event.pointerId, point);
    if (others.length) {
      // pinch: scale by how the distance between the two fingers changed
      const [other] = others;
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const is = Math.hypot(point.x - other.x, point.y - other.y);
      if (was > 0) zoomBy(is / was, { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 });
      return;
    }
    if (press.current && Math.hypot(point.x - press.current.x, point.y - press.current.y) > 4) press.current.moved = true;
    if (press.current && !press.current.moved) return;
    takeOver();
    const c = camera.current;
    move({ ...c, x: c.x - (point.x - before.x) / c.k, y: c.y - (point.y - before.y) / c.k });
  };

  const onPointerUp = (event) => {
    pointers.current.delete(event.pointerId);
    const tap = press.current;
    press.current = null;
    if (!tap || tap.moved || event.type === 'pointercancel') return;
    const point = pointOf(event);
    const star = pickStar(universe, camera.current, point, width, height);
    // From far away a tap means "go to that cluster"; close up it picks the star.
    const world = toWorld(camera.current, point, width, height);
    const galaxy = universe.galaxies.find((g) => Math.hypot(g.x - world.x, g.y - world.y) < g.radius * 1.1);
    const far = camera.current.k < cameraFor(universe, { type: 'all' }, width, height).k * 1.4;
    if (far && galaxy) onDomain(galaxy.id);
    else if (star) onStar(star.id);
    else if (galaxy && galaxy.id !== domain) onDomain(galaxy.id);
    else onClear();
  };

  const onKeyDown = (event) => {
    const c = camera.current;
    const step = 90 / c.k;
    const pan = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (pan) { takeOver(); move({ ...c, x: c.x + pan[0], y: c.y + pan[1] }); }
    else if (event.key === '+' || event.key === '=') zoomBy(1.4);
    else if (event.key === '-') zoomBy(1 / 1.4);
    else if (event.key === '0') { touched.current = false; flyTo(cameraFor(universe, { type: 'all' }, width, height)); }
    else return;
    event.preventDefault();
  };

  const jumpFromMini = (event) => {
    if (!event.buttons && event.type !== 'click') return;
    const box = miniRef.current.getBoundingClientRect();
    const whole = fitCamera(universe.stars, MINI.width, MINI.height, 6);
    const world = toWorld(whole, { x: event.clientX - box.left, y: event.clientY - box.top }, MINI.width, MINI.height);
    takeOver();
    move({ ...camera.current, x: world.x, y: world.y });
  };

  const hoveredNode = hovered ? labels.get(hovered) : null;
  const button = 'w-10 h-10 max-lg:w-11 max-lg:h-11 flex items-center justify-center bg-[#10141a]/90 border border-[rgba(221,227,234,0.12)] text-[#dde3ea] hover:bg-[#1a212b]';

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden bg-[#04060a]">
      <canvas
        ref={canvasRef}
        data-testid="star-map"
        tabIndex={0}
        aria-label="Star map of 1,500 signals. Arrow keys move, plus and minus zoom, 0 shows everything."
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#9ab4ce] focus-visible:-outline-offset-2"
        style={hovered ? { cursor: 'pointer' } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setHovered(null)}
        onDoubleClick={(event) => zoomBy(1.9, pointOf(event))}
        onKeyDown={onKeyDown}
      />
      {hoveredNode && (
        <div className="absolute left-3 top-3 pointer-events-none bg-[rgba(10,13,18,0.94)] border border-[rgba(221,227,234,0.12)] px-3 py-2">
          <div className="text-[12.5px] text-[#eef2f7]">{signalName(hoveredNode)}</div>
          <div className="text-[11px] text-[#848e9b]">{labels.domains[hoveredNode.domain]}{hoveredNode.isAnchor ? ' · hub' : ''}</div>
        </div>
      )}
      <div className="absolute left-3 bottom-3 flex gap-1">
        <button type="button" data-testid="zoom-in" aria-label="Zoom in" className={button} onClick={() => zoomBy(1.6)}>+</button>
        <button type="button" data-testid="zoom-out" aria-label="Zoom out" className={button} onClick={() => zoomBy(1 / 1.6)}>−</button>
        <button
          type="button"
          data-testid="zoom-fit"
          className={`${button} !w-auto px-3 text-[12px]`}
          onClick={() => { touched.current = false; onClear(true); flyTo(cameraFor(universe, { type: 'all' }, width, height)); }}
        >
          Show all
        </button>
      </div>
      {!compact && (
        <canvas
          ref={miniRef}
          data-testid="minimap"
          width={MINI.width}
          height={MINI.height}
          aria-hidden="true"
          className="absolute right-3 bottom-3 bg-[rgba(10,13,18,0.85)] border border-[rgba(221,227,234,0.12)] cursor-crosshair"
          onClick={jumpFromMini}
          onPointerMove={jumpFromMini}
        />
      )}
    </div>
  );
}
