import {
  STRUCTURES,
  obstaclesFor,
  moveBody,
  blocked,
  lineClear,
  Navigation,
} from "./world.mjs";
import { DIFFICULTIES, WAVE_TYPES, ENEMIES, tickTactics } from "./tactics.mjs";
export const SAVE_KEY = "fake-ad-games.crownwood.v1";
export const PROFILE_KEY = "fake-ad-games.crownwood.dynasty.v1";
export const MAX_WAVES = Infinity;
export const BUILDINGS = [
  {
    id: "recruit",
    name: "Reclutar",
    description: "+2 arqueros",
    icon: "⚑",
    x: -6,
    z: 9,
    cost: 12,
    growth: 1.55,
    max: 12,
  },
  {
    id: "tower",
    name: "Atalaya",
    description: "Más daño y alcance",
    icon: "♜",
    x: 7,
    z: 4,
    cost: 28,
    growth: 1.38,
    max: 20,
  },
  {
    id: "forge",
    name: "Forja",
    description: "+25% de daño base",
    icon: "⚒",
    x: -7,
    z: -1,
    cost: 24,
    growth: 1.3,
    max: 30,
  },
  {
    id: "heal",
    name: "Reparar",
    description: "+45 de fortaleza",
    icon: "✚",
    x: 0,
    z: 14,
    cost: 14,
    growth: 1.08,
    max: 10000,
  },
  {
    id: "speed",
    name: "Establos",
    description: "+12% de velocidad base",
    icon: "»",
    x: 7,
    z: 12,
    cost: 18,
    growth: 1.48,
    max: 8,
  },
  {
    id: "mine",
    name: "Mina",
    description: "Producción creciente de oro",
    icon: "◆",
    x: -7,
    z: -13,
    cost: 30,
    growth: 1.28,
    max: 30,
  },
  {
    id: "infirmary",
    name: "Enfermería",
    description: "Cura al comandante cerca",
    icon: "✚",
    x: -6,
    z: 16,
    cost: 26,
    growth: 1.55,
    max: 10,
  },
  {
    id: "ballista",
    name: "Balista",
    description: "Proyectiles explosivos",
    icon: "✣",
    x: 7,
    z: -7,
    cost: 36,
    growth: 1.38,
    max: 20,
  },
  {
    id: "magnet",
    name: "Intendencia",
    description: "Recoge oro desde más lejos",
    icon: "◎",
    x: 10,
    z: -18,
    cost: 22,
    growth: 1.55,
    max: 6,
  },
];
export const LEGACY = [
  { id: "income", name: "Tesoro real", description: "+20% de oro por nivel" },
  {
    id: "power",
    name: "Arsenal ancestral",
    description: "+10% de daño por nivel",
  },
  {
    id: "pace",
    name: "Sangre de explorador",
    description: "+5% de velocidad por nivel",
  },
];
export const ACHIEVEMENTS = [
  {
    id: "blood",
    name: "Primera escaramuza",
    description: "Derrota a un enemigo.",
    test: (g) => g.kills >= 1,
  },
  {
    id: "gold",
    name: "No era calderilla",
    description: "Recoge 100 monedas en una campaña.",
    test: (g) => g.stats.earned >= 100,
  },
  {
    id: "builder",
    name: "Permiso de obras",
    description: "Compra 5 mejoras en una campaña.",
    test: (g) => g.stats.builds >= 5,
  },
  {
    id: "speed",
    name: "El rey del sprint",
    description: "Mejora los establos al nivel 3.",
    test: (g) => g.upgrades.speed >= 3,
  },
  {
    id: "army",
    name: "Aquí manda una tropa",
    description: "Reúne 11 arqueros.",
    test: (g) => g.allies.length >= 11,
  },
  {
    id: "mine",
    name: "La fiebre del oro",
    description: "Construye una mina de nivel 3.",
    test: (g) => g.upgrades.mine >= 3,
  },
  {
    id: "explorer",
    name: "Lo que escondía el bosque",
    description: "Abre los 3 cofres de exploración.",
    test: (g) => g.stats.chests >= 3,
  },
  {
    id: "slayer",
    name: "Fuera de mis tierras",
    description: "Derrota a 50 enemigos en una campaña.",
    test: (g) => g.kills >= 50,
  },
  {
    id: "king",
    name: "Larga vida al reino",
    description: "Supera la oleada 5.",
    test: (g) => g.stats.cleared >= 5,
  },
  {
    id: "dynasty",
    name: "El primero de su nombre",
    description: "Funda una nueva dinastía.",
    test: (g) => g.legacy.prestiges > 0,
  },
];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = (v, min, max, fallback = 0) =>
  Number.isFinite(v) ? clamp(v, min, max) : fallback;
export function normalizeProfile(p = {}) {
  return {
    crowns: Math.floor(finite(p?.crowns, 0, 1e9)),
    prestiges: Math.floor(finite(p?.prestiges, 0, 1e6)),
    upgrades: Object.fromEntries(
      LEGACY.map((b) => [b.id, Math.floor(finite(p?.upgrades?.[b.id], 0, 10))]),
    ),
    unlocked: ACHIEVEMENTS.filter(
      (a) => Array.isArray(p?.unlocked) && p.unlocked.includes(a.id),
    ).map((a) => a.id),
  };
}
export class Game {
  constructor(
    saved = null,
    random = Math.random,
    profile = {},
    difficulty = "normal",
  ) {
    this.random = random;
    this.difficulty = DIFFICULTIES[difficulty] ? difficulty : "normal";
    this.hazards = [];
    this.hostileShots = [];
    this.mineDisabled = 0;
    this.waveVariant = "patrol";
    this.legacy = normalizeProfile(profile);
    this.unlocked = new Set(this.legacy.unlocked);
    this.time = 0;
    this.gold = 20;
    this.hp = 100;
    this.maxHp = 100;
    this.kills = 0;
    this.wave = 0;
    this.phase = "ready";
    this.wait = 25;
    this.waitTotal = 25;
    this.spawnTime = 0;
    this.spawnLeft = 0;
    this.waveTotal = 0;
    this.player = { x: 0, z: 8, angle: Math.PI, hp: 100, invulnerable: 0 };
    this.upgrades = Object.fromEntries(BUILDINGS.map((b) => [b.id, 0]));
    this.deposit = { id: null, time: 0, paid: 0 };
    this.cooldown = 0;
    this.heroFire = 0;
    this.towerFire = 0;
    this.ballistaFire = 0;
    this.mineTime = 0;
    this.treasury = 0;
    this.nextId = 1;
    this.enemies = [];
    this.coins = [];
    this.projectiles = [];
    this.events = [];
    this.allies = [];
    this.over = false;
    this.victory = false;
    this.stats = {
      earned: 0,
      spent: 0,
      builds: 0,
      chests: 0,
      cleared: 0,
      earlyGold: 0,
    };
    this.chests = [
      { id: "west", x: -14, z: -8, value: 18 },
      { id: "north", x: 4, z: -23, value: 24 },
      { id: "east", x: 13, z: -21, value: 30 },
    ];
    const restored = saved && (saved.version === 1 || saved.version === 2);
    if (restored) this.restore(saved);
    this.rebuildNavigation();
    this.syncAllies();
    this.unstickBodies();
    if (!restored)
      for (let i = 0; i < 18; i++) {
        const p = { x: (this.random() - 0.5) * 15, z: -2 - this.random() * 20 };
        if (!blocked(p, 0.35, this.obstacles)) this.dropCoin(p.x, p.z, 1);
      }
    this.checkAchievements();
  }
  get difficultySettings() {
    return DIFFICULTIES[this.difficulty];
  }
  get waveInfo() {
    return WAVE_TYPES.find((w) => w.id === this.waveVariant) || WAVE_TYPES[0];
  }
  get speed() {
    return (
      6.8 * (1 + 0.12 * this.upgrades.speed + 0.05 * this.legacy.upgrades.pace)
    );
  }
  get damageMultiplier() {
    return (
      (1 + 0.25 * this.upgrades.forge) * (1 + 0.1 * this.legacy.upgrades.power)
    );
  }
  get incomeMultiplier() {
    return 1 + 0.2 * this.legacy.upgrades.income;
  }
  get magnetRadius() {
    return 3.2 + 0.65 * this.upgrades.magnet;
  }
  get mineRate() {
    return (
      Math.round(
        ((1.22 ** this.upgrades.mine - 1) / 0.22 / 3) *
          this.incomeMultiplier *
          1e9,
      ) / 1e9
    );
  }
  get treasuryCap() {
    return Math.round(this.mineRate * 7200);
  }
  get prestigeReward() {
    return (
      Math.floor(this.stats.cleared / 5) + Math.floor(this.stats.cleared / 10)
    );
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }
  cost(b) {
    return Math.min(1e12, Math.ceil(b.cost * b.growth ** this.upgrades[b.id]));
  }
  available(b) {
    return this.upgrades[b.id] < b.max && (b.id !== "heal" || this.hp < 100);
  }
  earn(amount, source = "reward") {
    amount = Math.max(0, Math.round(amount * this.incomeMultiplier));
    this.gold += amount;
    this.stats.earned += amount;
    this.emit("income", { amount, source });
    return amount;
  }
  rebuildNavigation() {
    this.obstacles = obstaclesFor(this.upgrades);
    this.arrowObstacles = this.obstacles.filter((b) => b.tall);
    this.enemyNav = new Navigation(this.obstacles);
    this.enemyNav.setTarget({ x: 0, z: 11 });
    this.allyNav = new Navigation(this.obstacles);
    this.mineNav = new Navigation(this.obstacles);
    this.mineNav.setTarget({ x: -7, z: -13 });
  }
  unstickBodies() {
    for (const body of [this.player, ...this.allies, ...this.enemies])
      if (blocked(body, 0.44, this.obstacles)) {
        let found = false;
        for (let r = 0.25; r <= 4 && !found; r += 0.25)
          for (let i = 0; i < 16; i++) {
            const p = {
              x: body.x + Math.cos((i * Math.PI) / 8) * r,
              z: body.z + Math.sin((i * Math.PI) / 8) * r,
            };
            if (
              p.x >= -16 &&
              p.x <= 16 &&
              p.z >= -34 &&
              p.z <= 17 &&
              !blocked(p, 0.48, this.obstacles)
            ) {
              body.x = p.x;
              body.z = p.z;
              found = true;
              break;
            }
          }
      }
  }
  syncAllies() {
    const n = 3 + this.upgrades.recruit * 2;
    while (this.allies.length < n) {
      const i = this.allies.length;
      let p = {
        x: this.player.x + ((i % 3) - 1) * 0.8,
        z: this.player.z + 1 + Math.floor(i / 3) * 0.65,
      };
      if (blocked(p, 0.32, this.obstacles || []))
        p = { x: this.player.x, z: this.player.z };
      this.allies.push({
        id: this.nextId++,
        x: p.x,
        z: p.z,
        fire: this.random() * 0.7,
      });
    }
  }
  dropCoin(x, z, value = 2) {
    if (this.obstacles && blocked({ x, z }, 0.15, this.obstacles)) {
      x = clamp(x, -8, 8);
      z -= 1;
    }
    this.coins.push({ id: this.nextId++, x, z, value, age: 0 });
  }
  startWave(early = false) {
    if (this.phase !== "ready" || this.over) return false;
    const bonus = early ? Math.floor(Math.max(0, this.wait) / 3) : 0;
    if (bonus) this.stats.earlyGold += this.earn(bonus, "early");
    this.wave++;
    this.phase = "battle";
    this.waveVariant = WAVE_TYPES[(this.wave - 1) % WAVE_TYPES.length].id;
    this.waveTotal = Math.max(
      6,
      Math.min(36, 6 + this.wave * 2 + this.difficultySettings.count),
    );
    this.spawnLeft = this.waveTotal;
    this.spawnTime = 0;
    this.emit("wave", { wave: this.wave, bonus, variant: this.waveVariant });
    return true;
  }
  spawnEnemy(boss = false, type = null) {
    const pool = this.waveInfo.pool;
    type = boss
      ? "boss"
      : type ||
        pool[(this.waveTotal - this.spawnLeft) % pool.length] ||
        "raider";
    const spec = ENEMIES[type] || ENEMIES.raider;
    // HP grows gently. Composition and attack windows provide the extra challenge.
    const hp = Math.round(
      spec.hp * 1.045 ** Math.min(120, Math.max(0, this.wave - 1)),
    );
    const flank = this.waveVariant === "flank";
    const e = {
      id: this.nextId++,
      type,
      boss: type === "boss",
      x: flank ? (this.spawnLeft % 2 ? 13 : -13) : (this.random() - 0.5) * 13,
      z: flank ? -20 - this.random() * 4 : -30 - this.random() * 3,
      hp,
      maxHp: hp,
      speed:
        spec.speed *
        (this.difficulty === "hard"
          ? 1.1
          : this.difficulty === "relaxed"
            ? 0.9
            : 1),
      attack: 0,
      flash: 0,
      facing: 0,
      stun: 0,
      recover: 0,
      cooldown: type === "boss" ? 1 : 1 + this.random(),
      warning: null,
      charge: null,
      pattern: 0,
      summoned: 0,
    };
    if (blocked(e, 0.4, this.obstacles)) {
      const entry = flank
        ? [-20, -22, -24, -26]
            .map((z) => ({ x: e.x, z }))
            .find((p) => !blocked(p, 0.45, this.obstacles))
        : null;
      if (entry) {
        e.x = entry.x;
        e.z = entry.z;
      } else {
        e.x = 0;
        e.z = -30;
      }
    }
    this.enemies.push(e);
    return e;
  }
  nearest(from, range) {
    let best = null,
      d = range;
    const obstacles = this.arrowObstacles.filter(
      (b) => !blocked(from, 0.05, [b]),
    );
    for (const e of this.enemies)
      if (e.hp > 0) {
        const n = distance(from, e);
        if (n < d && lineClear(from, e, obstacles)) {
          best = e;
          d = n;
        }
      }
    return best;
  }
  shoot(from, target, damage, source = "ally") {
    this.projectiles.push({
      id: this.nextId++,
      x: from.x,
      z: from.z,
      target: target.id,
      damage,
      speed: source === "ballista" ? 15 : 22,
      source,
      ignore: this.arrowObstacles
        .filter((b) => blocked(from, 0.05, [b]))
        .map((b) => b.id),
    });
    this.emit("shoot", { x: from.x, z: from.z, source });
  }
  damage(e, n, from = null, kind = "direct") {
    if (
      e.type === "shield" &&
      kind === "arrow" &&
      from &&
      !(e.stun > 0) &&
      !(e.recover > 0)
    ) {
      const d = Math.max(0.01, distance(e, from));
      const dot =
        ((from.x - e.x) * Math.sin(e.facing || 0) +
          (from.z - e.z) * Math.cos(e.facing || 0)) /
        d;
      if (dot > 0.2) {
        n *= 0.25;
        this.emit("blocked", { x: e.x, z: e.z });
      }
    }
    e.hp -= n;
    e.flash = 0.12;
    this.emit("hit", { x: e.x, z: e.z, amount: n, boss: e.boss });
  }
  moveActor(body, dx, dz, r = 0.35) {
    moveBody(body, dx, dz, r, this.obstacles);
  }
  canShoot(from, to) {
    return lineClear(
      from,
      to,
      this.arrowObstacles.filter((b) => !blocked(from, 0.05, [b])),
    );
  }
  hitPlayer(amount) {
    if (this.player.invulnerable > 0 || this.over) return false;
    this.player.hp -= amount * this.difficultySettings.damage;
    this.player.invulnerable = 0.65;
    this.emit("hurt");
    return true;
  }
  warn(e, kind, seconds, target, r) {
    const h = {
      id: this.nextId++,
      source: e.id,
      kind,
      x: target.x,
      z: target.z,
      ox: e.x,
      oz: e.z,
      r,
      remaining: seconds * this.difficultySettings.pace,
      total: seconds * this.difficultySettings.pace,
    };
    this.hazards.push(h);
    e.warning = h.id;
    this.emit("warning", { kind, x: h.x, z: h.z });
    return h;
  }
  tickHazards(dt) {
    const fired = [];
    for (const h of this.hazards) {
      const source = this.enemies.find((e) => e.id === h.source && e.hp > 0);
      if (!source || source.stun > 0) {
        h.dead = true;
        if (source) source.warning = null;
        continue;
      }
      h.remaining -= dt;
      if (h.remaining > 0) continue;
      h.dead = true;
      source.warning = null;
      fired.push([h, source]);
    }
    this.hazards = this.hazards.filter((h) => !h.dead);
    for (const [h, e] of fired) {
      if (h.kind === "shot") {
        const dx = h.x - e.x,
          dz = h.z - e.z,
          d = Math.max(0.01, Math.hypot(dx, dz)),
          speed = this.difficultySettings.missileSpeed;
        this.hostileShots.push({
          id: this.nextId++,
          x: e.x,
          z: e.z,
          vx: (dx / d) * speed,
          vz: (dz / d) * speed,
          life: 4,
          damage: 11,
          ignore: this.arrowObstacles
            .filter((b) => blocked(e, 0.05, [b]))
            .map((b) => b.id),
        });
        e.recover = 0.35;
      } else if (h.kind === "charge") {
        const dx = h.x - e.x,
          dz = h.z - e.z,
          d = Math.max(0.01, Math.hypot(dx, dz));
        e.facing = Math.atan2(dx, dz);
        e.charge = {
          dx: dx / d,
          dz: dz / d,
          left: Math.min(d + 1, 8),
          hit: false,
        };
      } else if (h.kind === "summon") {
        const count = Math.min(
          2,
          38 - this.enemies.length,
          6 - (e.summoned || 0),
        );
        for (let i = 0; i < count; i++) {
          const add = this.spawnEnemy(false, i % 2 ? "shield" : "runner");
          add.x = e.x + (i ? 1.4 : -1.4);
          add.z = e.z - 0.8;
          this.waveTotal++;
        }
        e.summoned = (e.summoned || 0) + count;
        this.unstickBodies();
        e.recover = 1;
      } else if (h.kind === "sabotage") {
        this.mineDisabled = 8;
        e.recover = 0.8;
        this.emit("sabotage", { x: h.x, z: h.z });
      } else {
        if (distance(this.player, h) < h.r + 0.4)
          this.hitPlayer(h.kind === "melee" ? 10 : h.kind === "slam" ? 24 : 16);
        if (distance({ x: 0, z: 11 }, h) < h.r && h.kind !== "melee") {
          this.hp -= 5 * this.difficultySettings.damage;
          this.emit("baseHit");
        }
        e.recover = h.kind === "melee" ? 1.2 : 1.8;
        this.emit("explosion", { x: h.x, z: h.z });
      }
    }
    for (const p of this.hostileShots) {
      p.life -= dt;
      const next = { x: p.x + p.vx * dt, z: p.z + p.vz * dt };
      if (
        !lineClear(
          p,
          next,
          this.arrowObstacles.filter((b) => !p.ignore?.includes(b.id)),
        )
      ) {
        p.dead = true;
        continue;
      }
      // Fixed aim: shots never home in after being fired.
      const dx = next.x - p.x,
        dz = next.z - p.z,
        t = Math.max(
          0,
          Math.min(
            1,
            ((this.player.x - p.x) * dx + (this.player.z - p.z) * dz) /
              (dx * dx + dz * dz || 1),
          ),
        );
      if (
        Math.hypot(this.player.x - p.x - dx * t, this.player.z - p.z - dz * t) <
        0.55
      ) {
        this.hitPlayer(p.damage);
        p.dead = true;
      }
      p.x = next.x;
      p.z = next.z;
    }
    this.hostileShots = this.hostileShots.filter((p) => !p.dead && p.life > 0);
  }
  ability() {
    if (this.cooldown > 0 || this.over) return false;
    this.cooldown = 12;
    for (const e of this.enemies)
      if (e.hp > 0 && distance(e, this.player) < 9) {
        this.damage(e, 40 * this.damageMultiplier, this.player, "ability");
        e.stun = e.boss ? 0.8 : 1.6;
        e.warning = null;
        e.charge = null;
        e.recover = Math.max(e.recover || 0, 1.2);
        this.hazards = this.hazards.filter((h) => h.source !== e.id);
        const d = Math.max(0.1, distance(e, this.player));
        moveBody(
          e,
          ((e.x - this.player.x) / d) * 2,
          ((e.z - this.player.z) / d) * 2,
          0.4,
          this.obstacles,
        );
      }
    this.emit("ability", { x: this.player.x, z: this.player.z });
    return true;
  }
  checkAchievements() {
    for (const a of ACHIEVEMENTS)
      if (!this.unlocked.has(a.id) && a.test(this)) {
        this.unlocked.add(a.id);
        this.emit("achievement", { id: a.id, name: a.name });
      }
  }
  purchase(b) {
    this.upgrades[b.id]++;
    this.stats.builds++;
    this.stats.spent += this.deposit.paid;
    if (b.id === "heal") this.hp = Math.min(100, this.hp + 45);
    this.deposit = { id: b.id, time: -0.8, paid: 0 };
    this.rebuildNavigation();
    this.syncAllies();
    this.unstickBodies();
    this.emit("build", { id: b.id, x: b.x, z: b.z });
  }
  depositStep(dt) {
    const pad = BUILDINGS.find(
      (b) => distance(b, this.player) < 1.65 && this.available(b),
    );
    if (!pad) return;
    if (this.deposit.id !== pad.id) {
      this.gold += this.deposit.paid;
      this.deposit = { id: pad.id, time: -0.4, paid: 0 };
    }
    this.deposit.time += dt;
    if (this.deposit.time >= 0.08 && this.gold > 0) {
      this.deposit.time = 0;
      const remaining = this.cost(pad) - this.deposit.paid,
        amount = Math.min(
          this.gold,
          remaining,
          Math.max(1, Math.ceil(this.cost(pad) / 18)),
        );
      this.gold -= amount;
      this.deposit.paid += amount;
      this.emit("deposit", { x: pad.x, z: pad.z });
      if (this.deposit.paid >= this.cost(pad)) this.purchase(pad);
    }
  }
  moveToward(unit, target, speed, dt, nav, r = 0.34) {
    let goal = target;
    if (!lineClear(unit, target, this.obstacles, r)) goal = nav.next(unit);
    const dx = goal.x - unit.x,
      dz = goal.z - unit.z,
      d = Math.hypot(dx, dz);
    if (d > 0.07)
      moveBody(
        unit,
        (dx / d) * Math.min(d, speed * dt),
        (dz / d) * Math.min(d, speed * dt),
        r,
        this.obstacles,
      );
  }
  step(dt, input = { x: 0, z: 0 }) {
    if (this.over) return;
    dt = finite(dt, 0, 0.05);
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    const len = Math.hypot(input.x, input.z);
    if (len > 0.05) {
      moveBody(
        this.player,
        (input.x / Math.max(1, len)) * this.speed * dt,
        (input.z / Math.max(1, len)) * this.speed * dt,
        0.43,
        this.obstacles,
        { minX: -16, maxX: 16, minZ: -25, maxZ: 17 },
      );
      this.player.angle = Math.atan2(input.x, input.z);
    }
    this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
    this.depositStep(dt);
    this.allyNav.setTarget(this.player);
    this.allies.forEach((a, i) => {
      const target = {
        x: clamp(this.player.x + ((i % 3) - 1) * 1.05, -15.5, 15.5),
        z: clamp(this.player.z + 1.4 + Math.floor(i / 3) * 0.85, -25, 16),
      };
      this.moveToward(a, target, this.speed * 1.15, dt, this.allyNav, 0.31);
      a.fire -= dt;
      if (a.fire <= 0) {
        const e = this.nearest(a, 9);
        if (e) {
          this.shoot(a, e, 7 * this.damageMultiplier);
          a.fire = 0.95 + this.random() * 0.15;
        }
      }
    });
    this.heroFire -= dt;
    const target = this.nearest(this.player, 8);
    if (target && this.heroFire <= 0) {
      this.shoot(this.player, target, 15 * this.damageMultiplier, "hero");
      this.heroFire = 0.65;
    }
    for (const [id, key, range, interval, damage] of [
      ["tower", "towerFire", 15, 0.65, 15],
      ["ballista", "ballistaFire", 17, 2, 28],
    ]) {
      this[key] -= dt;
      if (this.upgrades[id] && this[key] <= 0) {
        const b = STRUCTURES[id],
          e = this.nearest(b, range + Math.min(3, this.upgrades[id]));
        if (e) {
          this.shoot(
            b,
            e,
            damage * this.upgrades[id] * this.damageMultiplier,
            id,
          );
          this[key] = interval;
        }
      }
    }
    this.mineDisabled = Math.max(0, this.mineDisabled - dt);
    this.tickHazards(dt);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.attack -= dt;
      if (tickTactics(this, e, dt)) continue;
      if (distance(e, this.player) < (e.boss ? 1.7 : 1.12)) {
        if (e.attack <= 0 && this.player.invulnerable === 0) {
          this.hitPlayer(e.boss ? 22 : e.type === "brute" ? 13 : 7);
          this.player.invulnerable = 0.65;
          e.attack = 1;
          this.emit("hurt");
        }
      } else if (e.z < 10.5)
        this.moveToward(
          e,
          { x: 0, z: 11 },
          e.speed,
          dt,
          this.enemyNav,
          e.boss ? 0.48 : 0.35,
        );
      else if (e.attack <= 0) {
        this.hp -=
          (e.boss ? 16 : e.type === "brute" ? 7 : 4) *
          this.difficultySettings.damage;
        e.attack = 1.4;
        this.emit("baseHit");
      }
    }
    for (const list of [this.allies, this.enemies])
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i],
            b = list[j],
            d = distance(a, b);
          if (d < 0.58) {
            const dx = d > 0.001 ? (a.x - b.x) / d : i % 2 ? 0.7 : -0.7,
              dz = d > 0.001 ? (a.z - b.z) / d : 0.3,
              push = (0.58 - d) * dt * 3;
            moveBody(a, dx * push, dz * push, 0.3, this.obstacles);
            moveBody(b, -dx * push, -dz * push, 0.3, this.obstacles);
          }
        }
    for (const p of this.projectiles) {
      const e = this.enemies.find((e) => e.id === p.target && e.hp > 0);
      if (!e) {
        p.dead = true;
        continue;
      }
      const dx = e.x - p.x,
        dz = e.z - p.z,
        d = Math.hypot(dx, dz),
        step = Math.min(d, p.speed * dt),
        next = {
          x: p.x + (dx / Math.max(0.001, d)) * step,
          z: p.z + (dz / Math.max(0.001, d)) * step,
        };
      if (
        !lineClear(
          p,
          next,
          this.arrowObstacles.filter((b) => !p.ignore?.includes(b.id)),
        )
      ) {
        p.dead = true;
        continue;
      }
      if (d < p.speed * dt + 0.3) {
        this.damage(
          e,
          p.damage,
          p,
          p.source === "ballista" ? "explosive" : "arrow",
        );
        if (p.source === "ballista") {
          for (const other of this.enemies)
            if (other !== e && other.hp > 0 && distance(other, e) < 2.5)
              this.damage(other, p.damage * 0.55, p, "explosive");
          this.emit("explosion", { x: e.x, z: e.z });
        }
        p.dead = true;
      } else {
        p.x = next.x;
        p.z = next.z;
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const e of this.enemies)
      if (e.hp <= 0) {
        this.kills++;
        this.emit("kill", { x: e.x, z: e.z, boss: e.boss });
        const value = Math.round(
          (e.boss ? 30 : e.type === "brute" ? 5 : e.type === "runner" ? 2 : 3) *
            1.12 ** Math.min(150, Math.max(0, this.wave - 1)),
        );
        this.dropCoin(e.x, e.z, value);
      }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    for (const c of this.coins) {
      c.age += dt;
      const d = distance(c, this.player);
      if (d < this.magnetRadius) {
        const k = Math.min(1, dt * 10);
        c.x += (this.player.x - c.x) * k;
        c.z += (this.player.z - c.z) * k;
      }
      if (d < 0.6) {
        const value = this.earn(c.value, "loot");
        c.dead = true;
        this.emit("coin", { x: c.x, z: c.z, value });
      }
    }
    this.coins = this.coins.filter((c) => !c.dead);
    for (const c of this.chests)
      if (!c.open && distance(c, this.player) < 1.5) {
        c.open = true;
        this.stats.chests++;
        const value = this.earn(c.value, "chest");
        this.emit("chest", { x: c.x, z: c.z, value });
      }
    if (this.upgrades.mine && this.mineDisabled <= 0) {
      this.treasury = Math.min(
        this.treasuryCap,
        Math.round((this.treasury + this.mineRate * dt) * 1e9) / 1e9,
      );
      if (
        distance(this.player, { x: -7, z: -13 }) < 2.4 &&
        this.treasury >= 1
      ) {
        const amount = Math.floor(this.treasury);
        this.gold += amount;
        this.stats.earned += amount;
        this.treasury -= amount;
        this.emit("income", { amount, source: "mine" });
      }
    }
    if (
      this.upgrades.infirmary &&
      distance(this.player, { x: -6, z: 16 }) < 6.5 &&
      this.player.invulnerable === 0
    )
      this.player.hp = Math.min(
        100,
        this.player.hp + dt * 2 * this.upgrades.infirmary,
      );
    if (this.hp <= 0 || this.player.hp <= 0) {
      this.over = true;
      this.hp = Math.max(0, this.hp);
      this.player.hp = Math.max(0, this.player.hp);
      this.emit("defeat");
    } else if (this.phase === "ready") {
      this.wait = Math.max(0, this.wait - dt);
      if (this.wait <= 0) this.startWave();
    } else {
      this.spawnTime -= dt;
      if (this.spawnLeft > 0 && this.spawnTime <= 0) {
        this.spawnEnemy(this.wave % 5 === 0 && this.spawnLeft === 1);
        this.spawnLeft--;
        this.spawnTime = 0.9 * this.difficultySettings.pace;
      }
      if (this.spawnLeft === 0 && this.enemies.length === 0) {
        this.stats.cleared = this.wave;
        this.phase = "ready";
        this.wait = 22;
        this.waitTotal = 22;
        const reward = this.earn(
          Math.round(
            (8 + this.wave * 3) * 1.08 ** Math.min(150, this.wave - 1),
          ),
          "wave",
        );
        this.player.hp = Math.min(100, this.player.hp + 15);
        this.emit("clear", { wave: this.wave, reward });
        if (this.wave % 5 === 0) this.emit("milestone", { wave: this.wave });
      }
    }
    this.checkAchievements();
  }
  applyOffline(seconds) {
    if (!Number.isFinite(seconds) || seconds < 60 || !this.upgrades.mine)
      return 0;
    const before = this.treasury;
    const productiveSeconds = Math.max(
      0,
      Math.min(seconds, 7200) - this.mineDisabled,
    );
    this.mineDisabled = Math.max(0, this.mineDisabled - seconds);
    this.treasury = Math.min(
      this.treasuryCap,
      this.treasury + Math.floor(productiveSeconds * this.mineRate + 1e-5),
    );
    return this.treasury - before;
  }
  prestige() {
    if (this.prestigeReward < 1) return null;
    return normalizeProfile({
      ...this.legacy,
      crowns: this.legacy.crowns + this.prestigeReward,
      prestiges: this.legacy.prestiges + 1,
      unlocked: [...this.unlocked, "dynasty"],
    });
  }
  snapshot() {
    return JSON.parse(
      JSON.stringify({
        version: 2,
        difficulty: this.difficulty,
        waveVariant: this.waveVariant,
        hazards: this.hazards,
        hostileShots: this.hostileShots,
        mineDisabled: this.mineDisabled,
        time: this.time,
        gold: this.gold,
        hp: this.hp,
        kills: this.kills,
        wave: this.wave,
        phase: this.phase,
        wait: this.wait,
        waitTotal: this.waitTotal,
        spawnTime: this.spawnTime,
        spawnLeft: this.spawnLeft,
        waveTotal: this.waveTotal,
        player: this.player,
        upgrades: this.upgrades,
        deposit: this.deposit,
        cooldown: this.cooldown,
        heroFire: this.heroFire,
        towerFire: this.towerFire,
        ballistaFire: this.ballistaFire,
        mineTime: this.mineTime,
        treasury: this.treasury,
        nextId: this.nextId,
        enemies: this.enemies,
        allies: this.allies,
        coins: this.coins,
        projectiles: this.projectiles,
        chests: this.chests,
        stats: this.stats,
        unlocked: [...this.unlocked],
      }),
    );
  }
  restore(s) {
    this.difficulty = DIFFICULTIES[s.difficulty]
      ? s.difficulty
      : this.difficulty;
    this.waveVariant = WAVE_TYPES.some((w) => w.id === s.waveVariant)
      ? s.waveVariant
      : WAVE_TYPES[Math.max(0, Math.floor(finite(s.wave, 0, 10000)) - 1) % 5]
          .id;
    this.mineDisabled = finite(s.mineDisabled, 0, 60);
    this.hazards = Array.isArray(s.hazards)
      ? s.hazards
          .filter(
            (h) =>
              h &&
              Number.isFinite(h.remaining) &&
              Number.isFinite(h.x) &&
              Number.isFinite(h.z),
          )
          .slice(0, 64)
      : [];
    this.hostileShots = Array.isArray(s.hostileShots)
      ? s.hostileShots
          .filter(
            (p) =>
              p &&
              Number.isFinite(p.vx) &&
              Number.isFinite(p.vz) &&
              Number.isFinite(p.x) &&
              Number.isFinite(p.z) &&
              Number.isFinite(p.life),
          )
          .slice(0, 100)
      : [];
    this.gold = Math.floor(finite(s.gold, 0, 1e15, 20));
    this.hp = finite(s.hp, 1, 100, 100);
    this.kills = finite(s.kills, 0, 1e9);
    this.wave = Math.floor(finite(s.wave, 0, 10000));
    for (const b of BUILDINGS)
      this.upgrades[b.id] = Math.floor(finite(s.upgrades?.[b.id], 0, b.max));
    if (s.version === 1) {
      this.player.hp = finite(s.playerHp, 1, 100, 100);
      this.wait = 20;
      this.waitTotal = 20;
      this.stats.cleared = this.wave;
      return;
    }
    for (const key of [
      "time",
      "wait",
      "waitTotal",
      "spawnTime",
      "spawnLeft",
      "waveTotal",
      "cooldown",
      "heroFire",
      "towerFire",
      "ballistaFire",
      "mineTime",
      "treasury",
    ])
      this[key] = finite(s[key], 0, 1e12, this[key]);
    this.phase = s.phase === "battle" ? "battle" : "ready";
    for (const k of ["x", "z", "angle", "hp", "invulnerable"])
      this.player[k] = finite(
        s.player?.[k],
        k === "x" ? -16 : k === "z" ? -25 : k === "angle" ? -Math.PI : 0,
        k === "x" ? 16 : k === "z" ? 17 : k === "angle" ? Math.PI : 100,
        this.player[k],
      );
    for (const k of Object.keys(this.stats))
      this.stats[k] = finite(s.stats?.[k], 0, 1e15);
    this.deposit = {
      id: BUILDINGS.some((b) => b.id === s.deposit?.id) ? s.deposit.id : null,
      time: finite(s.deposit?.time, -1, 1),
      paid: Math.floor(finite(s.deposit?.paid, 0, 1e12)),
    };
    if (!this.deposit.id) this.deposit.paid = 0;
    const valid = (p) =>
      p &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.z) &&
      Math.abs(p.x) < 100 &&
      Math.abs(p.z) < 100;
    for (const [key, limit] of [
      ["enemies", 64],
      ["allies", 27],
      ["coins", 2000],
      ["projectiles", 500],
    ])
      if (Array.isArray(s[key]))
        this[key] = s[key]
          .filter(valid)
          .slice(0, limit)
          .map((p) => ({ ...p }));
    this.enemies = this.enemies.filter(
      (e) =>
        Number.isFinite(e.hp) &&
        e.hp > 0 &&
        Number.isFinite(e.maxHp) &&
        Number.isFinite(e.speed) &&
        Number.isInteger(e.id),
    );
    this.projectiles = this.projectiles.filter(
      (p) => Number.isFinite(p.damage) && Number.isFinite(p.speed),
    );
    this.coins = this.coins.filter(
      (c) => Number.isFinite(c.value) && c.value > 0,
    );
    for (const c of this.chests)
      c.open = !!s.chests?.find((b) => b.id === c.id)?.open;
    for (const id of Array.isArray(s.unlocked) ? s.unlocked : [])
      if (ACHIEVEMENTS.some((a) => a.id === id)) this.unlocked.add(id);
    this.nextId = Math.max(
      1,
      finite(s.nextId, 1, 1e12),
      ...[
        "enemies",
        "allies",
        "coins",
        "projectiles",
        "hazards",
        "hostileShots",
      ].flatMap((k) =>
        this[k].map((p) => (Number.isInteger(p.id) ? p.id + 1 : 1)),
      ),
    );
  }
}
