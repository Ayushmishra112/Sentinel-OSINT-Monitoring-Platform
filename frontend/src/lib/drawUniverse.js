// Paints the star map on a 2D canvas. Nothing animates on its own: the view is
// redrawn only when the camera or the selection changes.
import { toScreen } from './universe';
import { signalName } from './networkModel';

export const STAR_COLORS = {
  cyber: '#aab2ff', military: '#98b4dc', economic: '#8fdcb9', political: '#d5a8e6',
  energy: '#efc98c', health: '#a3e6d2', climate: '#83cde4', infowar: '#eea9bb',
  maritime: '#7fb0fb', space: '#e6eefc', diplomat: '#dcc3da', critinf: '#cddd98',
};
const LINKED = '#ff9b78';
const FONT = 'Inter, -apple-system, sans-serif';

const rgba = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

// A glowing point, painted once per colour and then stamped for every star.
const sprites = new Map();
function sprite(color) {
  if (!sprites.has(color)) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const c = canvas.getContext('2d');
    const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.12, rgba(color, 0.95));
    glow.addColorStop(0.3, rgba(color, 0.28));
    glow.addColorStop(1, rgba(color, 0));
    c.fillStyle = glow;
    c.fillRect(0, 0, 64, 64);
    sprites.set(color, canvas);
  }
  return sprites.get(color);
}

// Faint background specks. They are scenery, not signals, so they stay dim.
const DUST = Array.from({ length: 700 }, (_, i) => {
  const h = (n) => Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1;
  return { x: (h(12.9898) - 0.5) * 3200, y: (h(78.233) - 0.5) * 2200, a: 0.1 + 0.25 * h(39.425) };
});

export const starRadius = (star, zoom) => Math.min(13, Math.max(0.7, star.size * (0.4 + 0.55 * zoom)));

// The soft cloud behind a cluster, painted once per colour.
const clouds = new Map();
function cloud(color) {
  if (!clouds.has(color)) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const c = canvas.getContext('2d');
    const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, rgba(color, 1));
    glow.addColorStop(0.55, rgba(color, 0.35));
    glow.addColorStop(1, rgba(color, 0));
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 128);
    clouds.set(color, canvas);
  }
  return clouds.get(color);
}

// `small` is for narrow screens: short cluster names that may be dropped if they collide.
export function drawUniverse(ctx, { universe, camera, width, height, selected, near, hovered, domain, labels, small }) {
  const at = (p) => toScreen(camera, p, width, height);
  const k = camera.k;
  const dimmed = (star) => (selected ? star.id !== selected && !near.has(star.id) : domain ? star.domain !== domain : false);

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, width, height);

  DUST.forEach((d) => {
    const p = at(d);
    if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) return;
    ctx.fillStyle = `rgba(190,205,235,${d.a})`;
    ctx.fillRect(p.x, p.y, 1, 1);
  });

  // nebula behind each cluster
  universe.galaxies.forEach((g) => {
    const p = at(g);
    const r = g.radius * 1.55 * k;
    if (p.x + r < 0 || p.y + r < 0 || p.x - r > width || p.y - r > height) return;
    ctx.globalAlpha = domain && g.id !== domain ? 0.05 : 0.15;
    ctx.drawImage(cloud(STAR_COLORS[g.id]), p.x - r, p.y - r, r * 2, r * 2);
  });
  ctx.globalAlpha = 1;

  // the web: one path per style, so thousands of threads stay cheap
  const paths = new Map();
  const path = (style) => {
    if (!paths.has(style)) paths.set(style, new Path2D());
    return paths.get(style);
  };
  const fade = selected ? 0.3 : 1;
  universe.links.forEach(({ a, b }) => {
    const p = at(a);
    const q = at(b);
    if ((p.x < 0 && q.x < 0) || (p.y < 0 && q.y < 0) || (p.x > width && q.x > width) || (p.y > height && q.y > height)) return;
    if (a.domain === b.domain) {
      const spoke = a.hub || b.hub;
      const off = domain && a.domain !== domain ? 0.35 : 1;
      const line = path(rgba(STAR_COLORS[a.domain], (spoke ? 0.2 : 0.11) * fade * off));
      line.moveTo(p.x, p.y);
      line.lineTo(q.x, q.y);
    } else {
      // long threads between clusters sag, like filaments
      const line = path(rgba('#aec4ec', (domain && a.domain !== domain && b.domain !== domain ? 0.06 : 0.2) * fade));
      line.moveTo(p.x, p.y);
      line.quadraticCurveTo((p.x + q.x) / 2 - (q.y - p.y) * 0.12, (p.y + q.y) / 2 + (q.x - p.x) * 0.12, q.x, q.y);
    }
  });
  ctx.lineWidth = 0.7;
  paths.forEach((line, style) => {
    ctx.strokeStyle = style;
    ctx.stroke(line);
  });

  const chosen = selected ? universe.byId.get(selected) : null;
  if (chosen) {
    const from = at(chosen);
    const threads = new Path2D();
    near.forEach((id) => {
      const q = at(universe.byId.get(id));
      threads.moveTo(from.x, from.y);
      threads.quadraticCurveTo((from.x + q.x) / 2 - (q.y - from.y) * 0.08, (from.y + q.y) / 2 + (q.x - from.x) * 0.08, q.x, q.y);
    });
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = rgba(LINKED, 0.6);
    ctx.stroke(threads);
  }

  ctx.globalCompositeOperation = 'lighter';
  universe.stars.forEach((s) => {
    const p = at(s);
    const r = starRadius(s, k);
    const reach = r * 4;
    if (p.x + reach < 0 || p.y + reach < 0 || p.x - reach > width || p.y - reach > height) return;
    ctx.globalAlpha = dimmed(s) ? 0.16 : 1;
    const color = chosen && (s.id === selected || near.has(s.id)) ? LINKED : STAR_COLORS[s.domain];
    ctx.drawImage(sprite(color), p.x - reach, p.y - reach, reach * 2, reach * 2);
    if (s.hub && !dimmed(s)) {
      // a glint, so hubs read as the bright stars of their cluster
      ctx.strokeStyle = rgba(color, 0.45);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 2.6, p.y);
      ctx.lineTo(p.x + r * 2.6, p.y);
      ctx.moveTo(p.x, p.y - r * 2.6);
      ctx.lineTo(p.x, p.y + r * 2.6);
      ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  [chosen, hovered ? universe.byId.get(hovered) : null].forEach((s, i) => {
    if (!s) return;
    const p = at(s);
    ctx.strokeStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, starRadius(s, k) + 5, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Names appear as you get closer; a name that would overlap another is skipped.
  const taken = [];
  const write = (text, x, y, { size = 12, color = '#c5cede', weight = 400, align = 'center', force = false } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const w = ctx.measureText(text).width;
    const left = align === 'center' ? x - w / 2 : x;
    const box = [left - 3, y - size / 2 - 3, left + w + 3, y + size / 2 + 3];
    if (box[2] < 0 || box[0] > width || box[3] < 0 || box[1] > height) return true;
    if (!force && taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return false;
    taken.push(box);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4,6,10,0.85)';
    ctx.strokeText(text, left, y);
    ctx.fillStyle = color;
    ctx.fillText(text, left, y);
    return true;
  };
  const beside = (s, options) => {
    const p = at(s);
    write(signalName(labels.get(s.id)), p.x + starRadius(s, k) + 7, p.y, { align: 'left', ...options });
  };

  if (chosen) beside(chosen, { size: 14, weight: 600, color: '#ffffff', force: true });
  if (k < 2.4) {
    universe.galaxies.forEach((g) => {
      const p = at(g);
      const text = small ? labels.short[g.id] : labels.domains[g.id];
      const style = { size: small ? 11 : 13, weight: 500, color: domain && g.id !== domain ? 'rgba(160,172,190,0.55)' : STAR_COLORS[g.id] };
      const above = g.radius * k * 0.92 + 8;
      // above the cluster, or below it if another name is already there
      if (!write(text, p.x, p.y - above, style) && !write(text, p.x, p.y + above, style) && !small) {
        write(text, p.x, p.y - above, { ...style, force: true });
      }
    });
  }
  if (chosen) [...near].slice(0, 60).forEach((id) => beside(universe.byId.get(id), { size: 11, color: '#ffd2c2' }));
  if (k >= 1.3) universe.stars.forEach((s) => { if (s.hub && !dimmed(s)) beside(s, { size: 12 }); });
  if (k >= 3.4) universe.stars.forEach((s) => { if (!s.hub && !dimmed(s)) beside(s, { size: 11, color: '#99a4b6' }); });
}
