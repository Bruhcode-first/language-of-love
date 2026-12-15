// The ~24 second story: bud → stem → bloom → quote.
import { TOTAL_SENTENCES } from './three/petalCoordinates.js';

export const DURATION = 24;
export const LANGUAGE_COUNT = 117;

export const STAGES = [
  { id: 'bud', at: 0, color: '#ff7aa8' },
  { id: 'stem', at: 3, color: '#4fe3a0' },
  { id: 'bloom', at: 5, color: '#ff7aa8' },
  { id: 'quote', at: 21.5, color: '#f3e7ee' },
];
export const QUOTE_AT = 21.5;
export const TYPING = { start: 0.3, end: 19.5, commentEnd: 21 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

/** Shader progress values for time t (seconds). */
export function uniformsAt(t) {
  return {
    asm: [
      clamp01((t - 0.15) / 4.2), // petal
      clamp01(t / 3.2), // stem
      clamp01((t - 14.5) / 6), // leaf
      clamp01((t - 4) / 3), // core
      clamp01((t - 2.5) / 3), // sepal
    ],
    bloom: smooth(clamp01((t - 5) / 4.5)),
    intro: smooth(clamp01(t / 0.6)),
    coreClear: smooth(clamp01((t - 9.2) / 1)) * (1 - smooth(clamp01((t - 13.6) / 1))),
  };
}

export function countersAt(t) {
  return {
    sentences: Math.round(TOTAL_SENTENCES * easeOutCubic(clamp01(t / 10))),
    languages: Math.round(LANGUAGE_COUNT * clamp01(t / 1.2)),
  };
}

export function stageIndexAt(t) {
  let idx = 0;
  STAGES.forEach((s, i) => {
    if (t >= s.at) idx = i;
  });
  return idx;
}

// Camera path: [time, position, target, fov]
export const CAMERA_KEYS = [
  [0, [0, -0.4, 9.5], [0, -0.5, 0], 45],
  [4.5, [0.4, 0.2, 7.2], [0, 0, 0], 45],
  [6.5, [3.6, 3.2, 4.6], [0, 0.6, 0], 48],
  [8.5, [-1.0, 5.6, 1.7], [0, 0.5, 0], 50],
  [10, [0.6, 1.6, 1.7], [0, 0.42, 0], 50],
  [11.6, [0.2, 0.62, 0.95], [0, 0.42, 0], 50],
  [13, [-0.3, 0.5, 0.78], [0, 0.42, 0], 50],
  [14.6, [0.7, -0.9, 1.3], [0, 0.5, 0], 55],
  [16.6, [0.2, 1.6, 6.2], [0, 0.4, 0], 48],
  [19.5, [-4.8, 1.8, 4.2], [0, 0.1, 0], 46],
  [22.5, [0, -1.0, 10.8], [0, -1.55, 0], 45],
  [DURATION, [0.4, -1.0, 10.9], [0, -1.55, 0], 45],
];

function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

/** Smooth camera pose at time t. */
export function cameraAt(t) {
  const K = CAMERA_KEYS;
  const tt = Math.min(Math.max(t, 0), K[K.length - 1][0]);
  let i = 0;
  while (i < K.length - 2 && tt > K[i + 1][0]) i++;
  const k0 = K[Math.max(0, i - 1)], k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(K.length - 1, i + 2)];
  const u = (tt - k1[0]) / (k2[0] - k1[0] || 1);
  const lerp3 = (idx) => [0, 1, 2].map((c) => catmull(k0[idx][c], k1[idx][c], k2[idx][c], k3[idx][c], u));
  return { position: lerp3(1), target: lerp3(2), fov: catmull(k0[3], k1[3], k2[3], k3[3], u) };
}

export const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
export const formatTime = (t) => `${pad2(t / 60)}:${pad2(t % 60)}`;
