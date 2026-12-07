// Shared geometry keeps models, collisions and navigation in agreement.
export const STRUCTURES = {
  recruit: { x: -9.7, z: 9, w: 3.4, d: 3.6, always: true },
  forge: { x: -10.7, z: -1, w: 3.4, d: 3.6, always: true },
  tower: { x: 7, z: 0, w: 2, d: 2 },
  speed: { x: 10.6, z: 12, w: 3, d: 3 },
  mine: { x: -10.5, z: -13, w: 3, d: 3 },
  infirmary: { x: -10, z: 16, w: 3, d: 3 },
  ballista: { x: 7, z: -11, w: 2.6, d: 2.6 },
  magnet: { x: 13.3, z: -18, w: 2.6, d: 2.6 },
};
let seed = 21983;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const reserved = [...Object.values(STRUCTURES), { x: 0, z: 19, w: 6, d: 5 }];
const nearSite = (x, z) =>
  reserved.some(
    (b) =>
      Math.abs(x - b.x) < b.w / 2 + 2.6 && Math.abs(z - b.z) < b.d / 2 + 2.6,
  );
export const TREES = [],
  ROCKS = [];
for (let i = 0; i < 80; i++) {
  const x = (rand() - 0.5) * 68,
    z = rand() * 85 - 55;
  if (
    (Math.abs(x) > 14 || (Math.abs(x) > 9 && z < -6) || z > 23) &&
    !nearSite(x, z)
  )
    TREES.push({ x, z, s: 0.65 + rand() * 0.65 });
}
for (let i = 0; i < 75; i++) {
  const x = (rand() - 0.5) * 54,
    z = rand() * 70 - 40,
    r = 0.35 + rand() * 0.5;
  if (Math.abs(x) > 4 && !(Math.abs(x) < 11 && z > 0) && !nearSite(x, z))
    ROCKS.push({ x, z, r, angle: rand() * 6.28 });
}
export function obstaclesFor(upgrades) {
  return [
    { id: "wall-left", x: -8.85, z: 6, w: 10.8, d: 0.45 },
    { id: "wall-right", x: 8.85, z: 6, w: 10.8, d: 0.45 },
    { id: "keep", x: 0, z: 19, w: 6, d: 5, tall: true },
    ...Object.entries(STRUCTURES)
      .filter(([id, b]) => b.always || upgrades[id] > 0)
      .map(([id, b]) => ({ id, ...b, tall: true })),
    ...TREES.map((t, i) => ({
      id: "tree" + i,
      x: t.x,
      z: t.z,
      r: 0.29 * t.s,
      tall: true,
    })),
    ...ROCKS.map((r, i) => ({ id: "rock" + i, x: r.x, z: r.z, r: r.r * 0.8 })),
  ];
}
export function overlaps(p, r, b) {
  if (b.r) return Math.hypot(p.x - b.x, p.z - b.z) < r + b.r;
  const x = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2)),
    z = Math.max(b.z - b.d / 2, Math.min(p.z, b.z + b.d / 2));
  return Math.hypot(p.x - x, p.z - z) < r;
}
export function blocked(p, r, obstacles) {
  return obstacles.some((b) => overlaps(p, r, b));
}
export function moveBody(
  p,
  dx,
  dz,
  r,
  obstacles,
  bounds = { minX: -16, maxX: 16, minZ: -34, maxZ: 17 },
) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18));
  for (let i = 0; i < steps; i++)
    for (const [axis, delta] of [
      ["x", dx / steps],
      ["z", dz / steps],
    ]) {
      const min = axis === "x" ? bounds.minX : bounds.minZ,
        max = axis === "x" ? bounds.maxX : bounds.maxZ,
        next = { x: p.x, z: p.z };
      next[axis] = Math.max(min, Math.min(max, p[axis] + delta));
      if (!blocked(next, r, obstacles)) p[axis] = next[axis];
    }
}
export function lineClear(a, b, obstacles, r = 0.01) {
  const minX = Math.min(a.x, b.x) - r,
    maxX = Math.max(a.x, b.x) + r,
    minZ = Math.min(a.z, b.z) - r,
    maxZ = Math.max(a.z, b.z) + r;
  obstacles = obstacles.filter(
    (o) =>
      o.x + (o.r || o.w / 2) >= minX &&
      o.x - (o.r || o.w / 2) <= maxX &&
      o.z + (o.r || o.d / 2) >= minZ &&
      o.z - (o.r || o.d / 2) <= maxZ,
  );
  if (!obstacles.length) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.24));
  for (let i = 0; i <= n; i++)
    if (
      blocked(
        { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n },
        r,
        obstacles,
      )
    )
      return false;
  return true;
}
export class Navigation {
  constructor(obstacles) {
    this.w = 33;
    this.h = 52;
    this.minX = -16;
    this.minZ = -34;
    this.walk = new Uint8Array(this.w * this.h);
    for (let i = 0; i < this.walk.length; i++)
      this.walk[i] = !blocked(this.point(i), 0.48, obstacles);
    this.targetKey = -1;
    this.dist = new Int16Array(this.walk.length);
  }
  point(i) {
    return {
      x: (i % this.w) + this.minX,
      z: Math.floor(i / this.w) + this.minZ,
    };
  }
  index(p) {
    const x = Math.round(p.x) - this.minX,
      z = Math.round(p.z) - this.minZ;
    return x >= 0 && x < this.w && z >= 0 && z < this.h ? z * this.w + x : -1;
  }
  neighbours(i) {
    const x = i % this.w,
      z = Math.floor(i / this.w),
      out = [];
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const xx = x + dx,
        zz = z + dz;
      if (xx >= 0 && xx < this.w && zz >= 0 && zz < this.h) {
        const j = zz * this.w + xx;
        if (this.walk[j]) out.push(j);
      }
    }
    return out;
  }
  setTarget(p) {
    let key = this.index(p);
    if (key < 0) return;
    if (!this.walk[key]) {
      let best = Infinity;
      for (let i = 0; i < this.walk.length; i++)
        if (this.walk[i]) {
          const n = this.point(i),
            d = Math.hypot(n.x - p.x, n.z - p.z);
          if (d < best) {
            best = d;
            key = i;
          }
        }
    }
    if (key === this.targetKey) return;
    this.targetKey = key;
    this.dist.fill(-1);
    this.dist[key] = 0;
    const q = [key];
    for (let i = 0; i < q.length; i++)
      for (const n of this.neighbours(q[i]))
        if (this.dist[n] < 0) {
          this.dist[n] = this.dist[q[i]] + 1;
          q.push(n);
        }
  }
  next(p) {
    const i = this.index(p);
    if (i < 0 || this.targetKey < 0) return p;
    if (i === this.targetKey) return this.point(i);
    let best = null,
      score = Infinity;
    for (const j of [i, ...this.neighbours(i)])
      if (this.walk[j] && this.dist[j] >= 0) {
        const n = this.point(j),
          s = this.dist[j] + Math.hypot(n.x - p.x, n.z - p.z) * 0.65;
        if (s < score) {
          score = s;
          best = n;
        }
      }
    return best || p;
  }
}
