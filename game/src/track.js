// ARC RUSH track geometry: a closed Catmull-Rom circuit sampled into a road with
// centreline, tangent and normal at every step, plus kerb and start/finish markers.
// Everything here is pure geometry so the renderer, the cars and the AI share one truth.
import { mulberry32 } from './util.js';

// Control points of the circuit in world units. The shape reads as a real track:
// a long bottom straight, a sweeping right, a tight left hairpin and a chicane.
export const CONTROL_POINTS = [
  { x: 240, y: 780 },
  { x: 620, y: 830 },
  { x: 1010, y: 800 },
  { x: 1290, y: 700 },
  { x: 1385, y: 520 },
  { x: 1300, y: 355 },
  { x: 1085, y: 320 },
  { x: 905, y: 425 },
  { x: 745, y: 360 },
  { x: 520, y: 300 },
  { x: 300, y: 360 },
  { x: 195, y: 545 },
];

export const TRACK_WIDTH = 128; // world units, road surface
export const KERB_WIDTH = 14;
export const SAMPLES = 420; // centreline resolution

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Sample the closed spline into SAMPLES evenly spaced points by arc length, then
// attach a unit tangent, unit normal and local curvature to each one.
export function buildTrack() {
  const n = CONTROL_POINTS.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    const steps = 24;
    for (let s = 0; s < steps; s++) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  // Cumulative arc length around the closed loop.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = cum[cum.length - 1];
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const target = (i / SAMPLES) * total;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const a = raw[(lo - 1 + raw.length) % raw.length];
    const b = raw[lo % raw.length];
    const seg = cum[lo] - cum[lo - 1] || 1;
    const t = (target - cum[lo - 1]) / seg;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  const points = pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    return {
      x: p.x,
      y: p.y,
      tx: tx / len,
      ty: ty / len,
      nx: -ty / len,
      ny: tx / len,
      index: i,
      s: (i / SAMPLES) * total,
      curvature: 0,
    };
  });
  const window = 6;
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - window + points.length) % points.length];
    const b = points[(i + window) % points.length];
    const dot = a.tx * b.tx + a.ty * b.ty;
    points[i].curvature = Math.min(1, Math.max(0, (1 - dot) * 3));
  }
  return { points, length: total, width: TRACK_WIDTH, startIndex: 0 };
}

// Nearest centreline index to a world point.
export function nearestIndex(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.points.length; i++) {
    const p = track.points[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// Deterministic trackside dressing: tyre stacks, marshal posts, grandstands.
export function buildScenery(track, seed = 7) {
  const rand = mulberry32(seed);
  const items = [];
  for (let i = 0; i < track.points.length; i += 3) {
    const p = track.points[i];
    if (rand() < 0.12) {
      const side = rand() < 0.5 ? -1 : 1;
      const off = TRACK_WIDTH / 2 + 26 + rand() * 34;
      items.push({
        kind: rand() < 0.55 ? 'tyre' : 'post',
        x: p.x + p.nx * off * side,
        y: p.y + p.ny * off * side,
        r: 4 + rand() * 3,
      });
    }
  }
  items.push({ kind: 'grandstand', x: 560, y: 900, w: 300, h: 46 });
  items.push({ kind: 'grandstand', x: 1000, y: 876, w: 190, h: 40 });
  return items;
}