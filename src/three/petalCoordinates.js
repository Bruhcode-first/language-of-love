// Where every one of the 22,186 sentences lives — in the swarm, in the bud and in the bloom.
// Plain math, no three.js, so it can be checked in Node (scripts/check-geometry.mjs).

export const TOTAL_SENTENCES = 22186;
export const PART = { PETAL: 0, STEM: 1, LEAF: 2, CORE: 3, SEPAL: 4 };

const COUNTS = { stem: 1500, sepal: 480, leaves: [950, 820, 380] };
const LAYERS = [3, 4, 5, 6, 7, 8]; // petals per ring, inner → outer
export const CORE_CENTER = [0, 0.42, 0];
export const CORE_RADIUS = 0.5;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- tiny vector helpers ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// Orthonormal frame from a surface P(u, v): T runs along u (reading direction), N is the face normal.
function frame(fn, u, v, e = 0.01) {
  const t = norm(sub(fn(u + e, v), fn(u - e, v)));
  const b = norm(sub(fn(u, v + e), fn(u, v - e)));
  const n = norm(cross(t, b));
  return { t, n };
}

// ---------- petals ----------
function makePetals() {
  const petals = [];
  LAYERS.forEach((n, k) => {
    const f = k / (LAYERS.length - 1);
    for (let j = 0; j < n; j++) {
      petals.push({
        theta: (j / n) * Math.PI * 2 + k * 0.7,
        f,
        bud: { L: 1.3 + 0.6 * f, r0: 0.05 + 0.1 * f, phi: 0.5 + 0.3 * f, curl: -(1.35 + 0.65 * f), W: (Math.PI / n) * 1.75, cup: -0.05, ruffle: 0 },
        bloom: { L: 0.95 + 1.35 * f, r0: 0.06 + 0.2 * f, phi: 0.12 + 0.62 * f, curl: 0.3 + 0.55 * f, W: (Math.PI / n) * 1.5, cup: 0.14, ruffle: 0.06 + 0.06 * f },
      });
    }
  });
  return petals;
}

function profile(s, v) {
  const steps = 14;
  const dv = v / steps;
  let rho = s.r0, y = 0;
  for (let i = 0; i < steps; i++) {
    const vv = (i + 0.5) * dv;
    const ph = s.phi + s.curl * vv * vv;
    rho += Math.sin(ph) * s.L * dv;
    y += Math.cos(ph) * s.L * dv;
  }
  return [rho, y];
}

const petalWidth = (v) => Math.pow(Math.max(0, Math.sin(Math.PI * (0.06 + 0.86 * v))), 0.65);

function petalPoint(s, theta, u, v) {
  let [rho, y] = profile(s, v);
  rho += s.cup * u * u * v * s.L * 0.5;
  y += s.ruffle * Math.sin(u * 6 + theta * 3) * v * v;
  const a = theta + u * s.W * petalWidth(v);
  return [rho * Math.cos(a), y, rho * Math.sin(a)];
}

// ---------- stem, leaves, sepals ----------
export function stemPoint(s) {
  return [0.18 * Math.sin(s * 2.6), -0.02 - s * 6.4, 0.1 * Math.sin(s * 1.7)];
}

function leafSurface(base, dir, L, W, droop, fold) {
  // leaf blade faces the viewer (z), so it reads as a leaf from the front
  let side = cross(dir, [0, 0, 1]);
  if (Math.hypot(...side) < 1e-3) side = [1, 0, 0];
  side = norm(side);
  const n = norm(cross(side, dir));
  return (u, v) => {
    const w = W * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v))), 0.8);
    let p = add(base, mul(dir, v * L));
    p = add(p, mul(side, u * w));
    p = add(p, [0, -droop * v * v, 0]);
    p = add(p, mul(n, fold * Math.abs(u) * w));
    return p;
  };
}

// ---------- build ----------
/**
 * @param {number[]} aspects width/height of each language's phrase (117 entries)
 * @param {number} seed
 */
export function buildRose(aspects, seed = 1) {
  const rnd = mulberry32(seed);
  const L = aspects.length;
  const N = TOTAL_SENTENCES;
  const out = {
    count: N,
    swarm: new Float32Array(N * 3),
    bud: new Float32Array(N * 3), budT: new Float32Array(N * 3), budN: new Float32Array(N * 3),
    bloom: new Float32Array(N * 3), bloomT: new Float32Array(N * 3), bloomN: new Float32Array(N * 3),
    word: new Uint16Array(N),
    height: new Float32Array(N),
    data: new Float32Array(N * 4), // part, rand, delay, visibleInSwarm
  };
  let i = 0;
  const put = (part, word, h, bud, bloom, delay, swarmVisible) => {
    out.swarm.set([(rnd() - 0.5) * 26, -8 + rnd() * 15, -16 + rnd() * 20], i * 3);
    out.bud.set(bud.p, i * 3); out.budT.set(bud.t, i * 3); out.budN.set(bud.n, i * 3);
    out.bloom.set(bloom.p, i * 3); out.bloomT.set(bloom.t, i * 3); out.bloomN.set(bloom.n, i * 3);
    out.word[i] = word;
    out.height[i] = h;
    out.data.set([part, rnd(), delay, swarmVisible], i * 4);
    i++;
  };
  const randomWord = () => Math.floor(rnd() * L);

  // core: a little sphere of words in tidy rows (what the camera reads up close)
  {
    const h = 0.07;
    const [cx, cy, cz] = CORE_CENTER;
    let w = 0;
    for (let lat = -1.15; lat <= 1.15; lat += (h * 1.3) / CORE_RADIUS) {
      const ring = 2 * Math.PI * CORE_RADIUS * Math.cos(lat);
      let arc = rnd() * 0.2;
      while (true) {
        const word = w++ % L;
        const width = aspects[word] * h;
        if (arc + width > ring) break;
        const lon = ((arc + width / 2) / ring) * Math.PI * 2;
        const n = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
        const t = [Math.sin(lon), 0, -Math.cos(lon)];
        const p = [cx + n[0] * CORE_RADIUS, cy + n[1] * CORE_RADIUS, cz + n[2] * CORE_RADIUS];
        const pb = [cx + n[0] * CORE_RADIUS * 0.45, cy + n[1] * CORE_RADIUS * 0.45 + 0.3, cz + n[2] * CORE_RADIUS * 0.45];
        put(PART.CORE, word, h, { p: pb, t, n }, { p, t, n }, rnd() * 0.6, 1);
        arc += width + 0.03;
      }
    }
  }

  // stem: words running along its length, wrapped around it
  for (let k = 0; k < COUNTS.stem; k++) {
    const s = rnd();
    const c = stemPoint(s);
    const tan = norm(sub(stemPoint(s + 0.005), stemPoint(s - 0.005)));
    const n1 = norm(cross(tan, [0, 0, 1]));
    const n2 = cross(tan, n1);
    const a = rnd() * Math.PI * 2;
    const r = 0.075 - 0.012 * s;
    const n = norm(add(mul(n1, Math.cos(a)), mul(n2, Math.sin(a))));
    const pt = { p: add(c, mul(n, r)), t: tan, n };
    put(PART.STEM, randomWord(), 0.04, pt, pt, (1 - s) * 0.6, 1);
  }

  // sepals: five small green leaves cupping the flower
  for (let k = 0; k < COUNTS.sepal; k++) {
    const j = k % 5;
    const a = (j / 5) * Math.PI * 2 + 0.3;
    const dir = norm([Math.cos(a) * 0.8, -0.55, Math.sin(a) * 0.8]);
    const surf = leafSurface([Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1], dir, 0.75, 0.16, 0.15, 0.1);
    const u = rnd() * 2 - 1, v = rnd();
    const { t, n } = frame(surf, u, v);
    const pt = { p: surf(u, v), t, n };
    put(PART.SEPAL, randomWord(), 0.03, pt, pt, rnd() * 0.6, 1);
  }

  // leaves: they arrive later, so they start invisible in the swarm
  const leafDefs = [
    { s: 0.34, dir: norm([1, 0.35, 0.25]), L: 1.5, W: 0.55, droop: 0.35, fold: 0.25 },
    { s: 0.64, dir: norm([-1, 0.25, 0.35]), L: 1.3, W: 0.5, droop: 0.3, fold: 0.25 },
    { s: 0.16, dir: norm([0.9, 0.75, -0.2]), L: 0.95, W: 0.2, droop: 0.15, fold: 0.1 },
  ];
  leafDefs.forEach((d, li) => {
    const surf = leafSurface(stemPoint(d.s), d.dir, d.L, d.W, d.droop, d.fold);
    for (let k = 0; k < COUNTS.leaves[li]; k++) {
      const u = rnd() * 2 - 1, v = rnd();
      const { t, n } = frame(surf, u, v);
      const pt = { p: surf(u, v), t, n };
      put(PART.LEAF, randomWord(), 0.05, pt, pt, rnd() * 0.6, 0);
    }
  });

  // petals: everything that's left, shared out by petal size
  const petals = makePetals();
  const weights = petals.map((p) => p.bloom.L * p.bloom.L * p.bloom.W);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const remaining = N - i;
  let given = 0;
  petals.forEach((pet, pi) => {
    const n = pi === petals.length - 1 ? remaining - given : Math.round((remaining * weights[pi]) / wsum);
    given += n;
    const budFn = (u, v) => petalPoint(pet.bud, pet.theta, u, v);
    const bloomFn = (u, v) => petalPoint(pet.bloom, pet.theta, u, v);
    for (let k = 0; k < n; k++) {
      const u = rnd() * 2 - 1;
      const v = 0.04 + 0.92 * Math.pow(rnd(), 0.75);
      const bf = frame(budFn, u, v), of = frame(bloomFn, u, v);
      const lift = (rnd() - 0.5) * 0.02;
      put(
        PART.PETAL, randomWord(), 0.055 + rnd() * 0.035,
        { p: add(budFn(u, v), mul(bf.n, lift)), t: bf.t, n: bf.n },
        { p: add(bloomFn(u, v), mul(of.n, lift)), t: of.t, n: of.n },
        rnd() * 0.6, 1,
      );
    }
  });

  return out;
}
