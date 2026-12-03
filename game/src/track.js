// Balap Pantura — the circuit: a closed Catmull-Rom spline through the
// control points, sampled into a dense centreline with a tangent and a
// curvature at every sample. Also the lap gates and the boost pads.
import { TRACK_POINTS, TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed loop into TRACK.samples points.
export function buildTrack() {
  const n = TRACK_POINTS.length;
  const count = TRACK.samples;
  const pts = [];
  for (let i = 0; i < count; i++) {
    const seg = (i / count) * n;
    const s = Math.floor(seg) % n;
    const t = seg - Math.floor(seg);
    const p0 = TRACK_POINTS[(s - 1 + n) % n];
    const p1 = TRACK_POINTS[s];
    const p2 = TRACK_POINTS[(s + 1) % n];
    const p3 = TRACK_POINTS[(s + 2) % n];
    pts.push(catmullRom(p0, p1, p2, p3, t));
  }
  // Tangent and curvature per sample (curvature = heading change per step).
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % count];
    const [px, py] = pts[(i - 1 + count) % count];
    const angle = Math.atan2(ny - py, nx - px);
    const nextAngle = Math.atan2(pts[(i + 2) % count][1] - pts[i][1], pts[(i + 2) % count][0] - pts[i][0]);
    let curve = nextAngle - angle;
    while (curve > Math.PI) curve -= 2 * Math.PI;
    while (curve < -Math.PI) curve += 2 * Math.PI;
    return { x, y, angle, curve: Math.abs(curve) };
  });
  // Lap gates: 8 evenly spaced sample indices, gate 0 at the start line.
  const gates = [];
  for (let g = 0; g < TRACK.gates; g++) {
    gates.push(Math.floor((g * count) / TRACK.gates));
  }
  const pads = TRACK.boostPads.map((idx) => {
    const s = samples[idx % count];
    return { x: s.x, y: s.y, angle: s.angle, used: 0 };
  });
  return { samples, gates, pads, count };
}

// Index of the centreline sample nearest (x, y). Brute force over the
// samples is cheap at 4 cars and 60 fps.
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  let best = hint ?? 0;
  let bestD = Infinity;
  // Search a window around the hint first (cars move continuously), then
  // fall back to a full scan if the hint is stale.
  const span = 90;
  for (let k = -span; k <= span; k++) {
    const i = (best + k + count * 2) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > 120 * 120) {
    for (let i = 0; i < count; i++) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed distance from the centreline (positive = outside the loop is not
// meaningful here; we just need the absolute lateral distance).
export function lateralDistance(track, x, y, sampleIndex) {
  const s = track.samples[sampleIndex];
  const dx = x - s.x;
  const dy = y - s.y;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return dx * nx + dy * ny;
}

// Curvature ahead of a sample, summed over the next `look` samples —
// what the AI and the bot use to brake before a corner.
export function curveAhead(track, index, look) {
  let sum = 0;
  for (let k = 0; k < look; k++) {
    sum += track.samples[(index + k) % track.count].curve;
  }
  return sum;
}
