// A value nothing has measured yet is shown as a dash, never as zero.
const missing = (value) => value === null || value === undefined || Number.isNaN(value);

// A percentage change with exactly one sign: +18.2%, -5.0%.
export const formatDelta = (value) => (missing(value) ? '—' : `${value < 0 ? '' : '+'}${value.toFixed(1)}%`);
export const formatScore = (value) => (missing(value) ? '—' : value.toFixed(1));
export const formatShare = (value) => (missing(value) ? '—' : `${Math.round(value * 100)}%`);

const LEVELS = { CRITICAL: 'Critical', ELEVATED: 'Elevated', GUARDED: 'Guarded', NORMAL: 'Normal', UNKNOWN: 'No data' };
export const levelName = (level) => LEVELS[level] || LEVELS.UNKNOWN;

// Addresses come from outside feeds: only ordinary web addresses become links.
export const webUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

// How big a hotspot's dot is on the globe, from its score.
export const pointSize = (score) => (missing(score) ? 0.2 : Math.max(0.2, 0.4 + (score - 60) / 60));
