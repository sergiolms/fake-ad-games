import * as T from "./vendor/three.module.js";
import {
  Game,
  BUILDINGS,
  ACHIEVEMENTS,
  LEGACY,
  SAVE_KEY,
  normalizeProfile,
  distance,
} from "./core.mjs";
import { TREES, ROCKS, STRUCTURES } from "./world.mjs";

import { DIFFICULTIES, ENEMIES } from "./tactics.mjs";
const $ = (id) => document.getElementById(id);
const canvas = $("world");
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch (e) {
  $("error").hidden = false;
  $("loading").remove();
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.setClearColor(0x83a88a);
const scene = new T.Scene();
scene.fog = new T.Fog(0x83a88a, 48, 100);
const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 150);
const hemi = new T.HemisphereLight(0xfff8d7, 0x3c725a, 2.4);
scene.add(hemi);
const sun = new T.DirectionalLight(0xffe6ae, 3.2);
sun.position.set(-16, 30, -12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -27,
  right: 27,
  top: 30,
  bottom: -30,
  near: 1,
  far: 90,
});
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);
const mats = new Map(),
  geoms = new Map();
function mat(color) {
  if (!mats.has(color))
    mats.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
    );
  return mats.get(color);
}
function box(w, h, d, color, x = 0, y = 0, z = 0, parent = scene) {
  const key = `b${w},${h},${d}`;
  if (!geoms.has(key)) geoms.set(key, new T.BoxGeometry(w, h, d));
  const mesh = new T.Mesh(geoms.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function cylinder(r1, r2, h, n, color, x = 0, y = 0, z = 0, parent = scene) {
  const key = `c${r1},${r2},${h},${n}`;
  if (!geoms.has(key)) geoms.set(key, new T.CylinderGeometry(r1, r2, h, n));
  const mesh = new T.Mesh(geoms.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function sphere(r, color, x, y, z, parent = scene) {
  const key = `s${r}`;
  if (!geoms.has(key)) geoms.set(key, new T.IcosahedronGeometry(r, 0));
  const mesh = new T.Mesh(geoms.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function group(x = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
let seed = 21983;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const ground = box(130, 0.6, 130, 0x689c72, 0, -0.35, 0);
ground.receiveShadow = true;
// A broad winding road made from a flat ribbon, never a texture download.
function road(points, width, color) {
  const curve = new T.CatmullRomCurve3(
    points.map(([x, z]) => new T.Vector3(x, 0.015, z)),
  );
  const vertices = [],
    indices = [],
    n = 100;
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n),
      d = curve.getTangent(i / n),
      normal = new T.Vector3(-d.z, 0, d.x).multiplyScalar(width / 2);
    vertices.push(
      p.x + normal.x,
      0.022,
      p.z + normal.z,
      p.x - normal.x,
      0.022,
      p.z - normal.z,
    );
    if (i < n) {
      const j = i * 2;
      indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const m = new T.Mesh(geometry, mat(color));
  m.receiveShadow = true;
  scene.add(m);
}
road(
  [
    [0, 28],
    [0, 15],
    [0, 5],
    [1, -5],
    [-3, -14],
    [0, -25],
    [2, -43],
  ],
  5,
  0xd7b985,
);
road(
  [
    [-18, 9],
    [-8, 9],
    [0, 8],
    [9, 4],
    [19, 4],
  ],
  3,
  0xd7b985,
);
road(
  [
    [-15, -1],
    [-6, -1],
    [0, -3],
  ],
  2.5,
  0xd7b985,
);
function tree(x, z, s = 1) {
  const g = group(x, z);
  g.scale.setScalar(s);
  cylinder(0.16, 0.25, 1.5, 5, 0x78563a, 0, 0.7, 0, g);
  cylinder(0, 1.35, 2.4, 6, 0x356a50, 0, 2, 0, g);
  cylinder(0, 1.07, 2.1, 6, 0x417c58, 0, 2.9, 0, g);
  cylinder(0, 0.78, 1.9, 6, 0x518963, 0, 3.7, 0, g);
}
TREES.forEach((t) => tree(t.x, t.z, t.s));
ROCKS.forEach((r, i) => {
  const rock = sphere(
    r.r,
    [0x8c9990, 0x9ca49a, 0x798e83][i % 3],
    r.x,
    0.3,
    r.z,
  );
  rock.scale.y = 0.7;
  rock.rotation.y = r.angle;
});
// Low cliff faces frame the playable clearing.
for (const side of [-1, 1])
  for (let i = 0; i < 10; i++) {
    const h = 3 + rand() * 5,
      x = side * (21 + rand() * 3),
      z = -35 + i * 6;
    const m = box(
      6,
      h,
      7,
      [0x637c6c, 0x6a8071, 0x597261][i % 3],
      x,
      h / 2 - 0.1,
      z,
    );
    m.rotation.y = rand() * 0.3;
    const top = box(6.1, 0.4, 7.1, 0x65976b, x, h, z);
    top.rotation.y = m.rotation.y;
  }
// Tiny foliage clumps, instanced to keep the mobile draw count small.
const grass = new T.InstancedMesh(
  new T.ConeGeometry(0.1, 0.3, 3),
  mat(0x538e60),
  420,
);
const dummy = new T.Object3D();
for (let i = 0; i < 420; i++) {
  let x = (rand() - 0.5) * 42,
    z = rand() * 64 - 37;
  if (Math.abs(x) < 3) x += 6;
  dummy.position.set(x, 0.12, z);
  dummy.rotation.y = rand() * 6.28;
  dummy.scale.setScalar(0.6 + rand());
  dummy.updateMatrix();
  grass.setMatrixAt(i, dummy.matrix);
}
scene.add(grass);
function fence(x, z, length) {
  const g = group(x, z);
  for (let i = 0; i < length; i++) {
    const h = 1.6 + (i % 3) * 0.1;
    cylinder(
      0.14,
      0.2,
      h,
      5,
      i % 2 ? 0x9c7048 : 0x8a603e,
      i * 0.43,
      h / 2,
      0,
      g,
    );
    cylinder(0, 0.14, 0.4, 5, 0xba8a5a, i * 0.43, h + 0.18, 0, g);
  }
  box(length * 0.43, 0.13, 0.15, 0x6b4c37, length * 0.215 - 0.2, 0.65, 0.14, g);
  box(length * 0.43, 0.13, 0.15, 0x6b4c37, length * 0.215 - 0.2, 1.25, 0.14, g);
}
fence(-14, 6, 25);
fence(3.7, 6, 25);
fence(-14, 18, 12);
fence(9, 18, 12);
function banner(x, z, parent = scene) {
  cylinder(0.04, 0.04, 3.4, 5, 0xdec89b, x, 1.7, z, parent);
  const f = box(0.8, 1.18, 0.06, 0x315e86, x + 0.4, 2.7, z, parent);
  box(0.08, 0.75, 0.07, 0xe9c46c, x + 0.4, 2.7, z + 0.04, parent);
  return f;
}
banner(-3.5, 6);
banner(3.4, 6);
function roof(
  x,
  y,
  z,
  w,
  d,
  parent = scene,
  color = 0x315575,
  beamColor = 0x466e8a,
) {
  // Triangular prism with its ridge along z.
  const shape = new T.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(0, w * 0.5);
  shape.lineTo(w / 2, 0);
  shape.closePath();
  const key = `roof-${x}-${y}-${z}-${w}-${d}`;
  if (!geoms.has(key)) {
    const geo = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    geo.translate(x, y, z - d / 2);
    geoms.set(key, geo);
  }
  const geo = geoms.get(key);
  const m = new T.Mesh(geo, mat(color));
  m.castShadow = true;
  parent.add(m);
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const beam = box(
        w * 0.73,
        0.065,
        0.09,
        beamColor,
        x + side * w * 0.25,
        y + w * 0.25,
        z - d / 2 + (i * d) / 5,
        parent,
      );
      beam.rotation.z = side * -0.785;
    }
  }
}
function keep() {
  const g = group(0, 19);
  box(6, 0.35, 5, 0x8d9982, 0, 0.18, 0, g);
  box(4, 3.5, 3.5, 0xd8d1b3, 0, 1.9, 0, g);
  box(4.2, 0.25, 3.7, 0xaaa88d, 0, 3.7, 0, g);
  roof(0, 3.8, 0, 4.8, 4.2, g);
  box(1.05, 1.65, 0.14, 0x594e3c, 0, 1.0, 1.82, g);
  box(0.1, 1.65, 0.15, 0x9e865a, 0, 1, 1.83, g);
  for (const x of [-2.4, 2.4]) {
    cylinder(0.9, 1, 3.6, 8, 0xcac6a9, x, 1.9, 0.9, g);
    cylinder(0, 1.2, 2, 8, 0x375c78, x, 4.6, 0.9, g);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      box(
        0.32,
        0.45,
        0.32,
        0xcac6a9,
        x + Math.cos(a) * 0.8,
        3.8,
        0.9 + Math.sin(a) * 0.8,
        g,
      );
    }
    box(0.22, 0.7, 0.07, 0x404c45, x, 2.8, 1.8, g);
  }
  banner(0, -0.4, g);
  sphere(0.16, 0xedc56d, 0, 6.6, -0.4, g);
}
keep();
function cottage(x, z, type) {
  const g = group(x, z);
  box(3.4, 0.2, 3.6, 0x9b9472, 0, 0.1, 0, g);
  box(2.6, 1.8, 2.7, 0xc6b58c, 0, 1.05, 0, g);
  for (const a of [-1.25, 1.25])
    for (const b of [-1.35, 1.35]) box(0.18, 2, 0.18, 0x775436, a, 1.15, b, g);
  box(0.8, 1.35, 0.12, 0x624b33, 0, 0.8, 1.4, g);
  roof(0, 2, 0, 3.5, 3.4, g, type === "forge" ? 0xa36647 : 0x315575);
  if (type === "forge") {
    box(0.55, 2.5, 0.65, 0x817e69, 1, 2.5, -0.6, g);
    sphere(0.24, 0xf5ab53, 0.5, 0.5, 1.6, g);
    box(0.8, 0.3, 0.45, 0x575d53, -0.8, 0.7, 1.7, g);
  } else banner(-1.7, 1.4, g);
  return g;
}
const cottages = {
  recruit: cottage(-9.7, 9, "barracks"),
  forge: cottage(-10.7, -1, "forge"),
};
const tower = group(7, 0);
function buildTower(level) {
  tower.clear();
  if (!level) {
    for (const x of [-0.65, 0.65])
      for (const z of [-0.65, 0.65])
        box(0.15, 0.55, 0.15, 0x90744c, x, 0.3, z, tower);
    return;
  }
  const h = 2.8 + Math.min(level, 6) * 0.3;
  if (level >= 3) {
    cylinder(0.95, 1.05, 1.6, 8, 0x939c86, 0, 0.8, 0, tower);
  }
  if (level >= 6) {
    cylinder(0, 1.25, 1.3, 6, 0x315575, 0, h + 2.4, 0, tower);
  }
  for (const x of [-0.7, 0.7])
    for (const z of [-0.7, 0.7])
      box(0.25, h, 0.25, 0x7d593a, x, h / 2, z, tower);
  const a = box(0.18, h * 1.1, 0.18, 0x9b7649, 0, h / 2, 0.7, tower);
  a.rotation.z = 0.4;
  const b = box(0.18, h * 1.1, 0.18, 0x9b7649, 0, h / 2, -0.7, tower);
  b.rotation.z = -0.4;
  box(2, 0.22, 2, 0xaa8452, 0, h, 0, tower);
  box(2, 0.65, 0.12, 0x856341, 0, h + 0.35, -0.95, tower);
  box(0.12, 0.65, 2, 0x856341, -0.95, h + 0.35, 0, tower);
  box(0.12, 0.65, 2, 0x856341, 0.95, h + 0.35, 0, tower);
  const archer = character("ally");
  archer.position.y = h + 0.1;
  tower.add(archer);
  banner(0.85, 0.4, tower);
}
buildTower(0);
function character(type, variant = "raider") {
  const g = new T.Group(),
    body = new T.Group();
  g.add(body);
  g.userData.body = body;
  const enemy = type === "enemy",
    hero = type === "hero";
  const cloth = enemy
      ? {
          raider: 0xae4d42,
          runner: 0xd08b39,
          brute: 0x73665b,
          shield: 0x823d3c,
          archer: 0x6f547d,
          sapper: 0x738144,
          boss: 0x862e33,
        }[variant] || 0xae4d42
      : hero
        ? 0x315e90
        : 0x48799a,
    skin = 0xe6bc8c,
    metal = enemy ? 0x854d45 : 0x849da4;
  const left = box(0.23, 0.44, 0.28, 0x4e5143, -0.17, 0.23, 0, body),
    right = box(0.23, 0.44, 0.28, 0x4e5143, 0.17, 0.23, 0, body);
  g.userData.legs = [left, right];
  box(0.58, 0.55, 0.35, cloth, 0, 0.73, 0, body);
  box(0.62, 0.1, 0.39, 0x8a6f42, 0, 0.53, 0, body);
  sphere(0.34, skin, 0, 1.21, 0.015, body);
  if (enemy) {
    cylinder(0.35, 0.34, 0.34, 7, cloth, 0, 1.4, 0, body);
    box(0.46, 0.22, 0.07, 0x573e38, 0, 1.29, 0.29, body);
    box(0.1, 0.45, 0.27, 0xd96d50, 0, 1.75, -0.08, body);
  } else {
    sphere(0.34, hero ? 0x6d5638 : 0x4c4a3b, 0, 1.38, -0.045, body);
    box(0.47, 0.09, 0.13, skin, 0, 1.3, 0.27, body);
    for (const x of [-0.11, 0.11])
      box(0.045, 0.065, 0.025, 0x28362e, x, 1.25, 0.324, body);
  }
  for (const x of [-0.4, 0.4]) {
    const arm = box(0.19, 0.42, 0.23, hero ? metal : skin, x, 0.78, 0.06, body);
    arm.rotation.z = x > 0 ? -0.2 : 0.2;
  }
  if (hero) {
    cylinder(0.35, 0.33, 0.15, 6, 0xe8b84f, 0, 1.64, 0, body);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28;
      box(
        0.13,
        0.21,
        0.13,
        0xffd66b,
        Math.cos(a) * 0.27,
        1.8,
        Math.sin(a) * 0.27,
        body,
      );
    }
    const cape = box(0.63, 0.7, 0.08, 0x28507b, 0, 0.8, -0.25, body);
    cape.rotation.x = -0.14;
    const sword = box(0.09, 0.85, 0.07, 0xd0ece8, 0.5, 0.85, 0.3, body);
    sword.rotation.x = -0.6;
    box(0.3, 0.08, 0.08, 0xe3bc63, 0.5, 0.6, 0.44, body);
  } else if (enemy) {
    const sword = box(0.1, 0.7, 0.08, 0xb6bdb0, 0.48, 0.65, 0.27, body);
    sword.rotation.x = -0.5;
    if (["archer", "sapper", "brute"].includes(variant)) sword.visible = false;
    cylinder(0.32, 0.32, 0.1, 6, 0x91453b, -0.51, 0.85, 0.08, body).rotation.z =
      Math.PI / 2;
  } else {
    const arc = new T.EllipseCurve(0, 0, 0.25, 0.46, -1.3, 1.3, false, 0);
    const geo = new T.BufferGeometry().setFromPoints(
      arc.getPoints(8).map((p) => new T.Vector3(p.x + 0.36, p.y + 0.85, 0.25)),
    );
    body.add(new T.Line(geo, new T.LineBasicMaterial({ color: 0xddbc7a })));
    box(0.035, 0.76, 0.035, 0xe9e0bc, 0.425, 0.85, 0.25, body);
    box(0.2, 0.48, 0.2, 0x665c3b, 0, 0.75, -0.3, body);
  }
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.46, 12),
    new T.MeshBasicMaterial({
      color: 0x203e2a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.045;
  g.add(shadow);
  return g;
}
const hero = character("hero");
hero.scale.setScalar(1.12);
scene.add(hero);
const ring = new T.Mesh(
  new T.RingGeometry(3.45, 3.49, 80),
  new T.MeshBasicMaterial({
    color: 0xf9eed2,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.06;
scene.add(ring);
const padMeshes = new Map();
function makePad(b) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.5, 3.5),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(b.x, 0.065, b.z);
  scene.add(mesh);
  padMeshes.set(b.id, { mesh, canvas: c, tex, key: "" });
}
BUILDINGS.forEach(makePad);
function drawPad(b) {
  const p = padMeshes.get(b.id),
    available = game.available(b),
    paid = game.deposit.id === b.id ? game.deposit.paid : 0;
  const cost = game.cost(b),
    key = `${available}-${cost}-${paid}-${game.gold >= cost - paid}`;
  if (p.key === key) return;
  p.key = key;
  const ctx = p.canvas.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = available ? "#234b3de0" : "#29473590";
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 240, 24);
  ctx.fill();
  ctx.setLineDash([22, 13]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = available ? "#d9d4aaa0" : "#b7d4a044";
  ctx.stroke();
  ctx.setLineDash([]);
  if (available) {
    ctx.fillStyle = "#edc56d30";
    ctx.fillRect(22, 211, 212 * (paid / cost), 15);
  }
  ctx.fillStyle = available ? "#fff5d5" : "#b0c49f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 54px Georgia";
  ctx.fillText(b.icon, 128, 73);
  ctx.font = "18px system-ui";
  ctx.fillText("NV. " + game.upgrades[b.id], 128, 111);
  ctx.font = "bold 24px system-ui";
  ctx.fillText(available ? b.name.toUpperCase() : "COMPLETO", 128, 139);
  ctx.fillStyle = game.gold >= cost - paid ? "#f7d17c" : "#d7c6a5";
  ctx.font = "bold 37px system-ui";
  ctx.fillText(available ? `● ${fmt(cost - paid)}` : "✓", 128, 184);
  p.tex.needsUpdate = true;
}
const fmt = (n) =>
  Intl.NumberFormat("es", {
    notation: n >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
let profile = normalizeProfile(),
  saved = null,
  savedAt = Date.now();
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (raw?.version === 3) {
    saved = raw.game;
    profile = normalizeProfile(raw.profile);
    savedAt = Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now();
  } else if (raw?.version === 1 || raw?.version === 2) saved = raw;
} catch {}
let selectedDifficulty = saved?.difficulty || "normal";
let game = new Game(null, Math.random, profile, selectedDifficulty),
  started = false,
  paused = false,
  menuOpen = true,
  animTime = 0,
  last = 0,
  announceTimer = 0,
  saveTimer = 0,
  selectedGoal = null;
if (saved) $("continue").hidden = false;
const enemyModels = new Map(),
  allyModels = new Map(),
  coinModels = new Map(),
  arrowModels = new Map(),
  hazardModels = new Map(),
  hostileModels = new Map();
const particles = [];
const particleGeo = new T.BoxGeometry(0.13, 0.13, 0.13);
function burst(x, z, color, count = 9) {
  for (let i = 0; i < count; i++) {
    const m = new T.Mesh(particleGeo, mat(color));
    m.position.set(x, 0.7, z);
    scene.add(m);
    particles.push({
      m,
      vx: (Math.random() - 0.5) * 5,
      vy: 2 + Math.random() * 4,
      vz: (Math.random() - 0.5) * 5,
      life: 0.5 + Math.random() * 0.4,
    });
  }
}
function announce(message) {
  $("announcement").textContent = message;
}

let audio = null,
  sound = false,
  pausedAt = 0;
function beep(type) {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(),
      gain = audio.createGain();
    o.connect(gain);
    gain.connect(audio.destination);
    o.type = type === "shoot" ? "triangle" : "sine";
    o.frequency.setValueAtTime(
      type === "coin"
        ? 980
        : type === "build"
          ? 520
          : type === "ability"
            ? 160
            : 220,
      audio.currentTime,
    );
    o.frequency.exponentialRampToValueAtTime(
      type === "coin" ? 1500 : 80,
      audio.currentTime + 0.12,
    );
    gain.gain.setValueAtTime(
      type === "shoot" ? 0.008 : 0.06,
      audio.currentTime,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16);
    o.start();
    o.stop(audio.currentTime + 0.17);
  } catch {}
}
function checkpoint() {
  profile.unlocked = [...new Set([...profile.unlocked, ...game.unlocked])];
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 3,
        game: started ? (game.over ? null : game.snapshot()) : saved,
        profile,
        savedAt: started ? Date.now() : savedAt,
      }),
    );
  } catch {}
}

function start(resume = false) {
  for (const map of [
    enemyModels,
    allyModels,
    coinModels,
    arrowModels,
    hazardModels,
    hostileModels,
  ]) {
    for (const m of map.values()) scene.remove(m);
    map.clear();
  }
  for (const p of particles) scene.remove(p.m);
  particles.length = 0;
  game = new Game(
    resume ? saved : null,
    Math.random,
    profile,
    selectedDifficulty,
  );
  selectedDifficulty = game.difficulty;
  const offline = resume
    ? game.applyOffline(Math.max(0, (Date.now() - savedAt) / 1000))
    : 0;
  started = true;
  paused = false;
  menuOpen = false;
  $("menu").hidden = true;
  $("game-ui").hidden = false;
  $("pause-menu").close();
  $("end-menu").close();
  $("kingdom-menu").close();
  selectedGoal = null;
  saveTimer = 0;
  refreshStructures();
  checkpoint();
  announce(
    offline
      ? `La mina acumuló ${fmt(offline)} oro. Pasa a recogerlo.`
      : "La frontera te necesita.",
  );
  canvas.focus();
  last = performance.now();
}
$("difficulty").value = selectedDifficulty;
$("difficulty").onchange = () => {
  selectedDifficulty = $("difficulty").value;
};
$("play").onclick = () => start();
$("continue").onclick = () => start(true);
$("retry").onclick = () => start();
function pause() {
  if (!started || game.over) return;
  paused = true;
  pausedAt = Date.now();
  release();
  checkpoint();
  $("pause-menu").showModal();
}
function resume() {
  const offline = pausedAt
    ? game.applyOffline((Date.now() - pausedAt) / 1000)
    : 0;
  pausedAt = 0;
  if (offline) announce(`La mina acumuló ${fmt(offline)} oro.`);
  checkpoint();
  $("restart").dataset.confirm = "";
  $("restart").textContent = "Nueva campaña";
  paused = false;
  $("pause-menu").close();
  last = performance.now();
}
$("pause").onclick = pause;
$("resume").onclick = resume;
$("restart").onclick = () => {
  // Explicit second step inside the pause dialog protects a campaign.
  const button = $("restart");
  if (button.dataset.confirm === "yes") {
    button.dataset.confirm = "";
    button.textContent = "Nueva campaña";
    start();
  } else {
    button.dataset.confirm = "yes";
    button.textContent = "¿Empezar de cero? Pulsa otra vez";
  }
};
$("pause-menu").addEventListener("cancel", (e) => {
  e.preventDefault();
  resume();
});
$("end-menu").addEventListener("cancel", (e) => e.preventDefault());
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = `Sonido: ${sound ? "activado" : "desactivado"}`;
  beep("coin");
};
$("ability").onclick = () => {
  if (started && !paused) game.ability();
};
const keys = new Set();
let pointer = null,
  origin = { x: 0, y: 0 },
  joystick = { x: 0, y: 0 };
function release() {
  keys.clear();
  pointer = null;
  joystick = { x: 0, y: 0 };
  $("joystick").style.display = "none";
}
addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key))
    e.preventDefault();
  if (e.code === "Escape") {
    if ($("kingdom-menu").open) closeKingdom();
    else if ($("pause-menu").open) resume();
    else pause();
    return;
  }
  if (e.code === "KeyL" && !e.repeat) {
    openKingdom("achievements");
    return;
  }
  if (e.repeat || !started || paused || game.over) return;
  if (e.code === "Space") {
    game.ability();
    return;
  }
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  release();
  if (started && !paused && !game.over) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !paused && !game.over) pause();
});
canvas.addEventListener("pointerdown", (e) => {
  if (!started || paused || game.over || pointer !== null) return;
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  origin = { x: e.clientX, y: e.clientY };
  joystick = { x: 0, y: 0 };
  Object.assign($("joystick").style, {
    display: "block",
    left: `${e.clientX}px`,
    top: `${e.clientY}px`,
  });
  $("stick").style.transform = "none";
});
canvas.addEventListener("pointermove", (e) => {
  if (pointer !== e.pointerId) return;
  let x = e.clientX - origin.x,
    y = e.clientY - origin.y;
  const d = Math.hypot(x, y),
    max = 47;
  if (d > max) {
    x = (x / d) * max;
    y = (y / d) * max;
  }
  joystick = { x: x / max, y: y / max };
  $("stick").style.transform = `translate(${x}px,${y}px)`;
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerId === pointer) release();
});
canvas.addEventListener("pointercancel", release);
function input() {
  let x =
    joystick.x +
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  let z =
    joystick.y +
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
  // Align movement to the screen, including the isometric camera rotation.
  const a = 0.38;
  return {
    x: x * Math.cos(a) + z * Math.sin(a),
    z: -x * Math.sin(a) + z * Math.cos(a),
  };
}
function sync(map, items, create, update) {
  const live = new Set(items.map((i) => i.id));
  for (const [id, m] of map)
    if (!live.has(id)) {
      scene.remove(m);
      map.delete(id);
    }
  for (const i of items) {
    let m = map.get(i.id);
    if (!m) {
      m = create(i);
      map.set(i.id, m);
      scene.add(m);
    }
    update(m, i);
  }
}
const coinGeo = new T.CylinderGeometry(0.27, 0.27, 0.09, 10);
function syncWorld(dt) {
  hero.position.set(game.player.x, 0, game.player.z);
  hero.rotation.y = game.player.angle;
  hero.visible =
    game.player.invulnerable <= 0 || Math.floor(animTime * 20) % 2 === 0;
  const moving = started && !paused && Math.hypot(input().x, input().z) > 0.1;
  hero.userData.body.position.y = moving
    ? Math.abs(Math.sin(animTime * 12)) * 0.09
    : Math.sin(animTime * 2) * 0.025;
  hero.userData.legs.forEach(
    (leg, i) =>
      (leg.rotation.x = moving
        ? Math.sin(animTime * 12 + i * Math.PI) * 0.45
        : 0),
  );
  ring.position.x = game.player.x;
  ring.position.z = game.player.z;
  ring.material.opacity = 0.35 + Math.sin(animTime * 2) * 0.12;
  sync(
    allyModels,
    game.allies,
    () => character("ally"),
    (m, a) => {
      const d = Math.hypot(m.position.x - a.x, m.position.z - a.z);
      m.position.set(a.x, 0, a.z);
      const target = game.enemies.find((e) => e.hp > 0 && distance(a, e) < 9);
      m.rotation.y = target
        ? Math.atan2(target.x - a.x, target.z - a.z)
        : game.player.angle;
      m.userData.body.position.y =
        moving || d > 0.06
          ? Math.abs(Math.sin(animTime * 12 + a.id)) * 0.08
          : 0;
      m.userData.legs.forEach(
        (l, i) =>
          (l.rotation.x =
            moving || d > 0.06
              ? Math.sin(animTime * 12 + a.id + i * Math.PI) * 0.35
              : 0),
      );
    },
  );
  sync(
    enemyModels,
    game.enemies,
    (e) => {
      const m = character("enemy", e.type);
      m.scale.setScalar(
        e.boss
          ? 2.4
          : e.type === "brute"
            ? 1.4
            : e.type === "runner"
              ? 0.82
              : 1,
      );
      if (e.type === "brute")
        box(0.9, 0.35, 0.4, 0x69524a, 0, 1.0, 0, m.userData.body);
      if (e.type === "runner")
        box(0.12, 0.45, 0.12, 0xe4c583, 0, 1.9, -0.08, m.userData.body);
      if (e.type === "shield") {
        const shield = new T.Group();
        box(0.86, 1, 0.17, 0x68423a, 0, 1, 0.43, shield);
        box(0.68, 0.8, 0.19, 0xaab8ab, 0, 1, 0.44, shield);
        box(0.12, 0.7, 0.21, 0xdbc270, 0, 1, 0.45, shield);
        m.userData.body.add(shield);
        m.userData.shield = shield;
      }
      if (e.type === "archer") {
        const bow = new T.Mesh(
          new T.TorusGeometry(0.35, 0.04, 4, 12, Math.PI),
          mat(0xc9a56d),
        );
        bow.position.set(0.5, 0.9, 0.4);
        m.userData.body.add(bow);
        sphere(0.39, 0x63516f, 0, 1.52, -0.04, m.userData.body);
        box(0.25, 0.55, 0.25, 0x5c4d39, 0, 0.8, -0.4, m.userData.body);
      }
      if (e.type === "sapper") {
        cylinder(0.3, 0.4, 0.7, 7, 0xa2955c, 0, 0.85, -0.45, m.userData.body);
        box(0.45, 0.24, 0.25, 0x9ca49a, 0.5, 0.9, 0.35, m.userData.body);
        box(0.1, 0.8, 0.1, 0x9a7849, 0.5, 0.7, 0.35, m.userData.body);
      }
      if (e.type === "brute") {
        box(0.45, 0.45, 0.45, 0x707c76, 0.6, 1, 0.4, m.userData.body);
        box(0.12, 0.85, 0.12, 0x7d613d, 0.6, 0.6, 0.4, m.userData.body);
      }
      if (e.boss) {
        for (const x of [-0.5, 0.5])
          box(0.45, 0.3, 0.5, 0xa48b51, x, 1, 0.02, m.userData.body);
        cylinder(0, 0.35, 0.5, 5, 0xedc56d, 0, 1.9, 0, m.userData.body);
      }
      const stun = new T.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        sphere(0.08, 0xffdb76, Math.cos(a) * 0.5, 2.1, Math.sin(a) * 0.5, stun);
      }
      m.add(stun);
      m.userData.stun = stun;
      stun.visible = false;
      const bar = new T.Group();
      bar.name = "health";
      bar.position.y = e.boss ? 2.1 : 1.9;
      const bg = box(1, 0.11, 0.08, 0x4c3a2f, 0, 0, 0, bar),
        fill = box(0.92, 0.065, 0.1, 0xd9644e, 0, 0, 0.02, bar);
      bg.castShadow = false;
      fill.castShadow = false;
      m.add(bar);
      m.userData.health = fill;
      return m;
    },
    (m, e) => {
      m.position.set(e.x, 0, e.z);
      m.rotation.y = e.facing ?? Math.atan2(-e.x, 11 - e.z);
      if (m.userData.shield)
        m.userData.shield.rotation.x = e.stun > 0 || e.recover > 0 ? 1.1 : 0;
      if (m.userData.stun) {
        m.userData.stun.visible = e.stun > 0;
        m.userData.stun.rotation.y = animTime * 5;
      }
      m.userData.body.position.y =
        Math.abs(Math.sin(animTime * 8 + e.id)) * 0.09;
      m.userData.legs.forEach(
        (l, i) =>
          (l.rotation.x = Math.sin(animTime * 8 + e.id + i * Math.PI) * 0.3),
      );
      m.userData.health.parent.visible = e.boss || e.hp < e.maxHp;
      m.userData.health.scale.x = Math.max(0.001, e.hp / e.maxHp);
      m.userData.health.position.x = -(1 - e.hp / e.maxHp) * 0.46;
      m.userData.body.scale.setScalar(e.flash > 0 ? 1.09 : 1);
    },
  );
  sync(
    coinModels,
    game.coins,
    () => {
      const g = new T.Group();
      const c = new T.Mesh(coinGeo, mat(0xe8bb4d));
      g.add(c);
      const crown = sphere(0.13, 0xffe29b, 0, 0.07, 0, g);
      crown.scale.y = 0.4;
      return g;
    },
    (m, c) => {
      m.position.set(c.x, 0.22 + Math.sin(animTime * 3 + c.id) * 0.07, c.z);
      m.rotation.z = Math.sin(animTime * 2 + c.id) * 0.15;
      m.rotation.y = animTime * 0.5 + c.id;
    },
  );
  sync(
    arrowModels,
    game.projectiles,
    (p) => {
      const g = new T.Group();
      box(
        0.045,
        0.045,
        0.65,
        p.source === "hero" ? 0xf6e2a0 : 0xc2e1e2,
        0,
        0,
        0,
        g,
      );
      cylinder(0, 0.11, 0.25, 4, 0xebf9e3, 0, 0, 0.4, g).rotation.x =
        Math.PI / 2;
      return g;
    },
    (m, p) => {
      m.position.set(
        p.x,
        p.source === "tower" ? 3.8 + Math.min(game.upgrades.tower, 6) * 0.3 : 1,
        p.z,
      );
      m.scale.setScalar(p.source === "ballista" ? 2 : 1);
      const e = game.enemies.find((e) => e.id === p.target);
      if (e) m.rotation.y = Math.atan2(e.x - p.x, e.z - p.z);
    },
  );
  for (const p of particles) {
    p.life -= dt;
    p.vy -= 11 * dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    p.m.rotation.x += dt * 6;
    p.m.scale.setScalar(Math.max(0, p.life));
  }
  for (let i = particles.length - 1; i >= 0; i--)
    if (particles[i].life <= 0) {
      scene.remove(particles[i].m);
      particles.splice(i, 1);
    }
  syncThreats();
  BUILDINGS.forEach(drawPad);
}
function updateUI() {
  $("gold").textContent = fmt(game.gold);
  $("troops").textContent = game.allies.length;
  $("base-value").textContent = Math.ceil(game.hp) + "%";
  $("base-health").style.width = game.hp + "%";
  $("hero-value").textContent = Math.max(0, Math.ceil(game.player.hp));
  $("hero-health").style.width = Math.max(0, game.player.hp) + "%";
  $("wave").textContent =
    game.phase === "ready"
      ? `PROX. OLEADA EN ${Math.max(0, Math.ceil(game.wait))}s`
      : `OLEADA ${game.wave} · ${game.enemies.length + game.spawnLeft} ENEMIGOS`;
  $("wave").title = game.waveInfo.name + ": " + game.waveInfo.tip;
  $("wave-count").textContent =
    `${String(game.wave || 1).padStart(2, "0")} / ∞`;
  $("early-wave").hidden = game.phase !== "ready";
  $("early-wave").textContent =
    `Adelantar oleada · +${fmt(Math.round(Math.floor(game.wait / 3) * game.incomeMultiplier))} oro`;
  $("mine-status").textContent = game.upgrades.mine
    ? `◆ Mina: ${fmt(game.mineRate * 60)} oro/min · ${fmt(game.treasury)}/${fmt(game.treasuryCap)} por recoger`
    : "◆ Construye una mina para producir oro";
  $("speed-status").textContent = `» ${game.speed.toFixed(1)} m/s`;
  $("achievement-count").textContent = game.unlocked.size;
  const total = game.waveTotal || 1;
  $("wave-progress").style.width =
    (game.phase === "ready"
      ? ((game.waitTotal - game.wait) / game.waitTotal) * 100
      : ((total - game.enemies.length - game.spawnLeft) / total) * 100) + "%";
  $("ability").disabled = game.cooldown > 0;
  $("ability-text").textContent =
    game.cooldown > 0 ? `${Math.ceil(game.cooldown)} s` : "LLAMADA REAL";
  const pad = BUILDINGS.find(
    (b) => distance(b, game.player) < 1.65 && game.available(b),
  );
  $("context").hidden = !pad;
  if (pad) {
    const paid = game.deposit.id === pad.id ? game.deposit.paid : 0;
    $("context-name").textContent =
      `${pad.name} · Nv. ${game.upgrades[pad.id] + 1}`;
    $("context-detail").textContent =
      `${fmt(paid)} / ${fmt(game.cost(pad))} oro`;
    $("deposit-progress").style.width = (paid / game.cost(pad)) * 100 + "%";
  }
  const targetPad = BUILDINGS.find((b) => b.id === selectedGoal);
  $("objective-text").textContent = targetPad
    ? `${targetPad.name} · ${Math.ceil(distance(targetPad, game.player))} m · ${fmt(game.cost(targetPad))} oro`
    : game.upgrades.speed === 0
      ? "Mejora tu velocidad en los ESTABLOS · consulta el REINO"
      : !game.upgrades.mine
        ? "La MINA produce oro: construye y recoge sus reservas"
        : game.prestigeReward > 0
          ? `Dinastía disponible · ${game.prestigeReward} coronas por fundar otro reino`
          : "Construye, explora y prepara el próximo jefe";
  const ctx = $("map").getContext("2d");
  ctx.clearRect(0, 0, 120, 150);
  ctx.fillStyle = "#a5b88b55";
  ctx.fillRect(5, 111, 43, 3);
  ctx.fillRect(72, 111, 43, 3);
  function dot(x, z, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(60 + x * 2.7, 80 + z * 2.5, r, 0, Math.PI * 2);
    ctx.fill();
  }
  BUILDINGS.forEach((b) =>
    dot(
      b.x,
      b.z,
      b.id === selectedGoal ? 4 : 2.5,
      b.id === selectedGoal ? "#fff5b4" : "#c7b77b",
    ),
  );
  game.chests
    .filter((c) => !c.open)
    .forEach((c) => dot(c.x, c.z, 3, "#f5c162"));
  game.enemies.forEach((e) => dot(e.x, e.z, e.boss ? 4 : 2, "#ee8870"));
  game.coins.forEach((c) => dot(c.x, c.z, 1, "#e6c46c"));
  dot(game.player.x, game.player.z, 4, "#e3f0e2");
}
function end() {
  release();
  checkpoint();
  $("end-title").textContent = game.victory
    ? "Larga vida al reino."
    : "El reino ha caído.";
  $("end-copy").textContent =
    game.prestigeReward > 0
      ? `Puedes fundar una nueva dinastía y recibir ${game.prestigeReward} coronas. Conservas tus logros y mejoras permanentes.`
      : "Todo gran rey necesita una segunda partida. Conservas tus logros y mejoras permanentes.";
  $("end-eyebrow").textContent = game.victory
    ? "CROWNWOOD RESISTE"
    : "EL BOSQUE RECUERDA";
  $("end-wave").textContent = game.stats.cleared;
  $("end-kills").textContent = game.kills;
  $("end-time").textContent =
    `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, "0")}`;
  $("end-menu").showModal();
}
function events() {
  for (const e of game.events) {
    if (e.type === "kill") burst(e.x, e.z, 0xb75f46, e.boss ? 30 : 8);
    if (e.type === "coin") beep("coin");
    if (e.type === "build") {
      burst(e.x, e.z, 0xf4d178, 20);
      beep("build");
      announce(BUILDINGS.find((b) => b.id === e.id).name + ": ¡mejora lista!");
      refreshStructures();
      checkpoint();
    }
    if (e.type === "ability") {
      burst(e.x, e.z, 0xf5d58a, 30);
      beep("ability");
      announce("¡Por Crownwood!");
      const effect = new T.Mesh(
        new T.RingGeometry(0.8, 1, 60),
        new T.MeshBasicMaterial({
          color: 0xffe3a1,
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        }),
      );
      effect.rotation.x = -Math.PI / 2;
      effect.position.set(e.x, 0.1, e.z);
      scene.add(effect);
      particles.push({ m: effect, vx: 0, vz: 0, vy: 0, life: 1, shock: true });
    }
    if (e.type === "wave") announce(`Oleada ${e.wave}: ${game.waveInfo.name}`);
    if (e.type === "blocked") burst(e.x, e.z, 0xa7ccd0, 3);
    if (e.type === "rage") burst(e.x, e.z, 0xe68c47, 16);
    if (e.type === "sabotage") burst(e.x, e.z, 0xd4ac46, 10);
    if (e.type === "clear") {
      announce(`Oleada ${e.wave} superada · +${fmt(e.reward)} oro`);
      checkpoint();
    }
    if (e.type === "milestone")
      announce(`Jefe derrotado · Oleada ${e.wave} · Dinastía disponible`);
    if (e.type === "chest") {
      burst(e.x, e.z, 0xe8c26a, 20);
      beep("coin");
      announce(`Cofre descubierto · +${fmt(e.value)} oro`);
    }
    if (e.type === "achievement") {
      $("achievement-toast").textContent = "🏆 " + e.name;
      $("kingdom").classList.add("earned-flash");
      achievementTimer = 4;
      checkpoint();
    }
    if (e.type === "explosion") burst(e.x, e.z, 0xe5ac65, 12);
    if (e.type === "hurt") beep("hurt");
    if (e.type === "victory" || e.type === "defeat") end();
  }
  game.events = [];
}
// Shared meshes make attack telegraphs readable without adding text popups.
const dangerCircle = new T.CircleGeometry(1, 40),
  dangerRing = new T.RingGeometry(0.94, 1, 40),
  dangerPlane = new T.PlaneGeometry(1, 1);
const dangerMaterials = new Map();
function dangerMaterial(kind, outline = false) {
  const key = kind + "-" + outline;
  if (!dangerMaterials.has(key))
    dangerMaterials.set(
      key,
      new T.MeshBasicMaterial({
        color:
          kind === "sabotage"
            ? 0xeac254
            : kind === "summon"
              ? 0xa9a4ed
              : 0xf26448,
        transparent: true,
        opacity: outline ? 0.85 : 0.22,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  return dangerMaterials.get(key);
}
function syncThreats() {
  sync(
    hazardModels,
    game.hazards,
    (h) => {
      const g = new T.Group(),
        line = h.kind === "charge" || h.kind === "shot";
      const fill = new T.Mesh(
        line ? dangerPlane : dangerCircle,
        dangerMaterial(h.kind),
      );
      fill.rotation.x = -Math.PI / 2;
      g.add(fill);
      if (!line) {
        const edge = new T.Mesh(dangerRing, dangerMaterial(h.kind, true));
        edge.rotation.x = -Math.PI / 2;
        g.add(edge);
      }
      g.userData.fill = fill;
      return g;
    },
    (m, h) => {
      const line = h.kind === "charge" || h.kind === "shot";
      if (line) {
        const dx = h.x - h.ox,
          dz = h.z - h.oz,
          d = Math.max(0.01, Math.hypot(dx, dz)),
          length = h.kind === "charge" ? Math.min(8, d + 1) : d;
        m.position.set(
          h.ox + ((dx / d) * length) / 2,
          0.095,
          h.oz + ((dz / d) * length) / 2,
        );
        m.rotation.y = Math.atan2(dx, dz);
        m.scale.set(h.kind === "shot" ? 0.18 : h.r * 2, 1, length);
      } else {
        m.position.set(h.x, 0.09, h.z);
        m.scale.set(h.r, 1, h.r);
      }
      const progress = 1 - h.remaining / h.total;
      m.userData.fill.material.opacity = 0.12 + progress * 0.27;
      if (!line) m.userData.fill.scale.setScalar(Math.max(0.15, progress));
    },
  );
  sync(
    hostileModels,
    game.hostileShots,
    () => {
      const g = new T.Group();
      box(0.09, 0.09, 0.75, 0xf5a27c, 0, 0, 0, g);
      sphere(0.12, 0xde6046, 0, 0, 0.42, g);
      return g;
    },
    (m, p) => {
      m.position.set(p.x, 1, p.z);
      m.rotation.y = Math.atan2(p.vx, p.vz);
    },
  );
}
const adornments = new Map();
const extraStructures = new Map();
let structureKey = "";
function refreshStructures() {
  const key = JSON.stringify(game.upgrades);
  if (key === structureKey) return;
  structureKey = key;
  buildTower(game.upgrades.tower);
  for (const id of ["recruit", "forge"]) {
    const b = STRUCTURES[id];
    let g = adornments.get(id);
    if (g) g.clear();
    else {
      g = group(b.x, b.z);
      adornments.set(id, g);
    }
    const level = game.upgrades[id];
    if (id === "recruit" && level > 0) {
      for (const x of [-0.8, 0.8]) {
        const target = cylinder(0.32, 0.32, 0.12, 12, 0xdfd0a1, x, 0.9, 1.6, g);
        target.rotation.x = Math.PI / 2;
        const bull = cylinder(0.13, 0.13, 0.14, 10, 0x9f4e3b, x, 0.9, 1.68, g);
        bull.rotation.x = Math.PI / 2;
        box(0.1, 0.8, 0.1, 0x765437, x, 0.4, 1.55, g);
      }
    }
    if (id === "forge" && level > 0) {
      sphere(0.18, 0xed9e4b, 0.4, 0.6, 1.5, g);
      if (level >= 3) {
        box(0.5, 2, 0.55, 0x747e72, -1, 2.4, -0.7, g);
        for (const x of [-0.6, 0, 0.6]) sphere(0.12, 0x9cd4d2, x, 0.6, 1.6, g);
      }
    }
    if (level >= 3) banner(-1.5, -1, g);
    if (level >= 6) {
      for (const x of [-1.4, 1.4])
        box(0.25, 1.8, 0.25, 0xaab39d, x, 0.9, -1.2, g);
      box(2.9, 0.15, 0.25, 0xc0ad75, 0, 1.85, -1.2, g);
    }
  }
  for (const [id, b] of Object.entries(STRUCTURES)) {
    if (b.always || id === "tower") continue;
    let g = extraStructures.get(id);
    if (g) g.clear();
    else {
      g = group(b.x, b.z);
      extraStructures.set(id, g);
    }
    const level = game.upgrades[id];
    box(b.w, 0.14, b.d, 0xa99b70, 0, 0.07, 0, g);
    if (!level) {
      for (const x of [-1, 1]) box(0.13, 0.5, 0.13, 0x9d845a, x, 0.35, 0.8, g);
      continue;
    }
    if (id === "speed") {
      for (const x of [-1.2, 1.2])
        for (const z of [-1.1, 1.1]) box(0.16, 1.9, 0.16, 0x86603f, x, 1, z, g);
      roof(0, 2, 0, 3.2, 3.2, g, 0xa48d55, 0x8e7045);
      const horses = level >= 3 ? 2 : 1;
      for (let i = 0; i < horses; i++) {
        const h = new T.Group();
        h.position.set(i ? -0.65 : 0.35, 0, 0);
        g.add(h);
        const coat = i ? 0xb7ac91 : 0x8d6347;
        box(0.45, 0.6, 0.95, coat, 0, 0.9, 0, h);
        for (const x of [-0.17, 0.17])
          for (const z of [-0.32, 0.32])
            box(0.1, 0.55, 0.12, 0x614d39, x, 0.35, z, h);
        const neck = box(0.25, 0.55, 0.25, coat, 0, 1.3, 0.3, h);
        neck.rotation.x = -0.3;
        box(0.28, 0.3, 0.5, coat, 0, 1.6, 0.48, h);
        box(0.1, 0.1, 0.25, 0x493f32, 0, 1.75, 0.32, h);
      }
      box(2.5, 0.7, 0.15, 0x9e7547, 0, 0.5, -1.2, g);
      for (let i = 0; i < 3; i++) {
        box(0.5, 0.4, 0.7, 0xd4b565, -0.8 + i * 0.75, 0.35, 0.3, g);
      }
      banner(1.3, 1, g);
    } else if (id === "mine") {
      const rock = sphere(1.7, 0x7d8671, 0, 1, -0.3, g);
      rock.scale.z = 0.7;
      box(1.2, 1.55, 0.1, 0x364c3a, 0, 0.8, 1, g);
      for (const x of [-0.7, 0.7]) box(0.2, 1.7, 0.2, 0x9b7546, x, 0.9, 1.1, g);
      box(1.7, 0.2, 0.2, 0x9b7546, 0, 1.7, 1.1, g);
      for (const z of [1.5, 2]) box(1.4, 0.08, 0.14, 0x695c40, 0, 0.1, z, g);
      for (const x of [-0.4, 0.4])
        box(0.06, 0.08, 1.2, 0x9f9e85, x, 0.17, 1.6, g);
      sphere(0.24, 0xedc56d, 0.9, 0.5, 0.7, g);
    } else if (id === "infirmary") {
      box(2.6, 1.1, 2.4, 0xe5dcbb, 0, 0.65, 0, g);
      roof(0, 1.2, 0, 3, 2.8, g, 0xd5d4b8, 0x749067);
      box(0.7, 0.19, 0.09, 0xd0e0b7, 0, 1.5, 1.45, g);
      box(0.19, 0.7, 0.1, 0xd0e0b7, 0, 1.5, 1.46, g);
    } else if (id === "ballista") {
      box(1.5, 0.4, 1.8, 0x73543a, 0, 0.4, 0, g);
      for (const x of [-0.8, 0.8])
        for (const z of [-0.6, 0.6])
          cylinder(0.32, 0.32, 0.13, 8, 0x565746, x, 0.35, z, g).rotation.z =
            Math.PI / 2;
      box(0.18, 0.18, 2.2, 0xceb57a, 0, 0.95, 0, g);
      const l = box(2.4, 0.14, 0.18, 0xb18a51, 0, 1, -0.5, g);
      l.rotation.y = 0.12;
      box(0.05, 0.05, 1.4, 0xd0e0d1, 0, 1.08, -0.4, g);
    } else {
      for (const x of [-0.8, 0, 0.8]) {
        box(0.55, 0.65, 0.6, 0x8b693e, x, 0.45, 0, g);
        box(0.6, 0.12, 0.65, 0xbda361, x, 0.8, 0, g);
      }
      banner(-1, 1, g);
      if (level >= 3) {
        for (const x of [-1, 1]) box(0.12, 2, 0.12, 0x8a6c45, x, 1, -0.8, g);
        roof(0, 2.1, 0, 2.6, 2, g, 0xc39449, 0x927143);
      }
    }
    if (level >= 3) {
      if (id === "mine") {
        box(0.95, 0.5, 0.75, 0x76563b, 0, 0.45, 1.5, g);
        for (const x of [-0.55, 0.55])
          cylinder(0.2, 0.2, 0.1, 8, 0x565c55, x, 0.2, 1.5, g).rotation.z =
            Math.PI / 2;
        for (let i = 0; i < 4; i++)
          sphere(
            0.16,
            0xe9bd58,
            ((i % 2) - 0.5) * 0.4,
            0.8,
            1.4 + Math.floor(i / 2) * 0.3,
            g,
          );
      }
      if (id === "infirmary") {
        for (const x of [-0.7, 0.7])
          box(0.45, 0.3, 0.9, 0xe8dbc4, x, 0.35, 0.3, g);
      }
      if (id === "ballista") {
        box(2.2, 0.12, 0.4, 0x98a9a2, 0, 1.15, -0.5, g);
        box(0.4, 0.1, 1.8, 0x788b89, 0, 0.82, 0, g);
      }
    }
    if (level >= 6) {
      if (id === "mine") {
        for (const x of [-1.2, 1.2])
          box(0.2, 2.6, 0.2, 0x886641, x, 1.3, 0.5, g);
        box(2.6, 0.2, 0.25, 0xaf8f53, 0, 2.6, 0.5, g);
        cylinder(0.3, 0.3, 0.15, 10, 0x576a60, 0, 2.3, 0.6, g).rotation.x =
          Math.PI / 2;
      }
      if (id === "infirmary") banner(1.3, -1, g);
      if (id === "ballista") box(2.4, 0.12, 0.14, 0xcab978, 0, 1.4, -0.3, g);
    }
    if (id === "mine") {
      const alert = sphere(0.17, 0xe46c43, 0, 2.8, 0, g);
      alert.visible = false;
      g.userData.alert = alert;
    }
    for (let i = 0; i < Math.min(5, level); i++)
      sphere(0.09, 0xedc56d, -0.6 + i * 0.3, 0.25, 1.3, g);
  }
}
const chestModels = new Map();
for (const c of game.chests) {
  const g = group(c.x, c.z);
  box(0.8, 0.5, 0.55, 0x8e613b, 0, 0.35, 0, g);
  box(0.86, 0.2, 0.6, 0xb48b47, 0, 0.7, 0, g);
  box(0.13, 0.4, 0.62, 0xe6be62, 0, 0.55, 0, g);
  chestModels.set(c.id, g);
}
const goalRing = new T.Mesh(
  new T.RingGeometry(1.9, 2, 50),
  new T.MeshBasicMaterial({
    color: 0xffdd85,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  }),
);
goalRing.rotation.x = -Math.PI / 2;
goalRing.visible = false;
scene.add(goalRing);
let achievementTimer = 0,
  kingdomWasPaused = false,
  currentTab = "buildings";
function openKingdom(tab = "buildings") {
  if ($("kingdom-menu").open) return;
  kingdomWasPaused = paused;
  paused = true;
  release();
  currentTab = tab;
  renderKingdom();
  $("kingdom-menu").showModal();
}
function closeKingdom() {
  $("kingdom-menu").close();
  paused = kingdomWasPaused;
  last = performance.now();
}
function renderKingdom() {
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.tab === currentTab)),
    );
  for (const id of ["buildings", "achievements", "dynasty", "enemies"])
    $("panel-" + id).hidden = currentTab !== id;
  $("kingdom-stats").textContent =
    `${fmt(game.gold)} oro · ${game.speed.toFixed(1)} m/s · ${fmt(game.mineRate * 60)} oro/min · ${profile.crowns} coronas`;
  const list = $("building-list");
  list.replaceChildren();
  for (const b of BUILDINGS) {
    const button = document.createElement("button");
    button.className = "building-card";
    button.disabled = !started || game.over || !game.available(b);
    const strong = document.createElement("strong");
    strong.textContent = `${b.icon} ${b.name} · Nv. ${game.upgrades[b.id]}`;
    const desc = document.createElement("span");
    desc.textContent = b.description;
    const cost = document.createElement("b");
    cost.textContent = game.available(b)
      ? `${fmt(game.cost(b))} oro · Marcar ubicación`
      : "Al máximo";
    button.append(strong, desc, cost);
    button.onclick = () => {
      selectedGoal = b.id;
      closeKingdom();
    };
    list.append(button);
  }
  $("refund").hidden = !game.deposit.paid;
  $("refund").textContent =
    `Recuperar inversión · ${fmt(game.deposit.paid)} oro`;
  $("achievement-list").replaceChildren();
  for (const a of ACHIEVEMENTS) {
    const row = document.createElement("div");
    row.className =
      "achievement-row" + (game.unlocked.has(a.id) ? " earned" : "");
    const title = document.createElement("strong");
    title.textContent = (game.unlocked.has(a.id) ? "🏆 " : "◇ ") + a.name;
    const desc = document.createElement("span");
    desc.textContent = a.description;
    row.append(title, desc);
    $("achievement-list").append(row);
  }
  $("wave-guide").textContent = game.waveInfo.name + ". " + game.waveInfo.tip;
  $("dynasty-balance").textContent =
    `${profile.crowns} coronas · ${profile.prestiges} dinastías`;
  $("prestige-info").textContent =
    game.prestigeReward > 0
      ? `Puedes recibir ${game.prestigeReward} coronas. Se reinician oro, edificios y oleadas; conservas logros y mejoras de dinastía.`
      : "Supera la oleada 5 para fundar una dinastía. A la 10 recibirás 3 coronas en lugar de 1.";
  $("prestige").disabled = !started || game.prestigeReward < 1;
  $("prestige").dataset.confirm = "";
  $("prestige").textContent = "Fundar nueva dinastía";
  $("legacy-list").replaceChildren();
  for (const b of LEGACY) {
    const level = profile.upgrades[b.id],
      cost = 1 + level * 2,
      button = document.createElement("button");
    button.className = "building-card";
    button.disabled = level >= 10 || profile.crowns < cost;
    const title = document.createElement("strong");
    title.textContent = `${b.name} · Nv. ${level}`;
    const desc = document.createElement("span");
    desc.textContent = b.description;
    const price = document.createElement("b");
    price.textContent = level >= 10 ? "Al máximo" : `${cost} coronas`;
    button.append(title, desc, price);
    button.onclick = () => {
      if (profile.crowns < cost || profile.upgrades[b.id] !== level) return;
      profile.crowns -= cost;
      profile.upgrades[b.id]++;
      game.legacy = normalizeProfile(profile);
      checkpoint();
      renderKingdom();
    };
    $("legacy-list").append(button);
  }
}
$("kingdom").onclick = () => openKingdom();
$("close-kingdom").onclick = closeKingdom;
$("kingdom-menu").addEventListener("cancel", (e) => {
  e.preventDefault();
  closeKingdom();
});
$("end-kingdom").onclick = () => openKingdom("dynasty");
$("refund").onclick = () => {
  game.gold += game.deposit.paid;
  game.deposit = { id: null, time: 0, paid: 0 };
  checkpoint();
  renderKingdom();
};
$("prestige").onclick = () => {
  if ($("prestige").dataset.confirm !== "yes") {
    $("prestige").dataset.confirm = "yes";
    $("prestige").textContent =
      `Confirmar reinicio · +${game.prestigeReward} coronas`;
    return;
  }
  const next = game.prestige();
  if (!next) return;
  profile = next;
  start();
  openKingdom("dynasty");
};
$("early-wave").onclick = () => {
  if (started && !paused) {
    game.startWave(true);
    events();
    checkpoint();
  }
};
document.querySelectorAll("[data-tab]").forEach(
  (b) =>
    (b.onclick = () => {
      currentTab = b.dataset.tab;
      renderKingdom();
    }),
);
addEventListener("pagehide", checkpoint);
refreshStructures();
const focus = new T.Vector3(1, 0, 5);
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h);
  const aspect = w / h,
    vertical = aspect < 0.75 ? 29 : aspect < 1.2 ? 33 : 35;
  camera.left = (-vertical * aspect) / 2;
  camera.right = (vertical * aspect) / 2;
  camera.top = vertical / 2;
  camera.bottom = -vertical / 2;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (!paused) {
    animTime += dt;
    if (started && !game.over) {
      game.step(dt, input());
      events();
      saveTimer += dt;
      if (saveTimer > 3) {
        checkpoint();
        saveTimer = 0;
      }
    }
  }
  syncWorld(paused ? 0 : dt);
  for (const p of particles)
    if (p.shock) {
      p.m.scale.setScalar((1 - p.life) * 10 + 0.5);
      p.m.position.y = 0.1;
      p.vy = 0;
      p.m.material.opacity = Math.max(0, p.life * 0.6);
    }
  if (started) updateUI();
  if (achievementTimer > 0) {
    achievementTimer -= dt;
    if (achievementTimer <= 0) $("kingdom").classList.remove("earned-flash");
  }
  const goal = BUILDINGS.find((b) => b.id === selectedGoal);
  goalRing.visible = !!goal;
  if (goal) {
    goalRing.position.set(goal.x, 0.09, goal.z);
    goalRing.material.opacity = 0.6 + Math.sin(animTime * 4) * 0.3;
  }
  const mine = extraStructures.get("mine");
  if (mine?.userData.alert)
    mine.userData.alert.visible =
      game.mineDisabled > 0 && Math.sin(animTime * 8) > 0;
  chestModels.forEach((m, id) => {
    m.visible = !game.chests.find((c) => c.id === id)?.open;
    m.rotation.y = Math.sin(animTime * 0.6) * 0.1;
  });
  if (announceTimer > 0) {
    announceTimer -= dt;
    if (announceTimer <= 0) $("announcement").classList.remove("show");
  }
  const target = menuOpen
    ? new T.Vector3(1, 0, 5)
    : new T.Vector3(game.player.x * 0.83, 0, game.player.z - 3.4);
  focus.lerp(target, 1 - Math.exp(-3 * dt));
  camera.position.set(focus.x + 11.5, 26, focus.z + 28.5);
  camera.lookAt(focus.x, 0, focus.z);
  sun.position.set(focus.x - 16, 30, focus.z - 12);
  sun.target.position.set(focus.x, 0, focus.z);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
$("loading").remove();
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
