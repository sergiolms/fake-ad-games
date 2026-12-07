// Threats change positioning, priorities and timing; difficulty never multiplies HP.
export const DIFFICULTIES = {
  relaxed: {
    name: "Exploración",
    count: -2,
    pace: 1.15,
    damage: 0.75,
    missileSpeed: 8,
  },
  normal: { name: "Frontera", count: 0, pace: 1, damage: 1, missileSpeed: 10 },
  hard: { name: "Asedio", count: 4, pace: 0.8, damage: 1.2, missileSpeed: 12 },
};
export const WAVE_TYPES = [
  {
    id: "patrol",
    name: "Patrulla carmesí",
    tip: "Aprende a moverte y prepara las defensas.",
    pool: ["raider", "raider", "raider", "runner"],
  },
  {
    id: "flank",
    name: "Ataque a los flancos",
    tip: "Los corredores entran por ambos lados. No te quedes quieto.",
    pool: ["runner", "raider", "runner", "archer"],
  },
  {
    id: "formation",
    name: "Muro de escudos",
    tip: "Flanquea los escudos o interrúmpelos con Llamada real.",
    pool: ["shield", "archer", "raider", "shield", "runner"],
  },
  {
    id: "plunder",
    name: "Saqueo de la mina",
    tip: "Los saboteadores cortan tu producción. Son una prioridad.",
    pool: ["sapper", "brute", "archer", "sapper", "raider"],
  },
  {
    id: "siege",
    name: "Asedio del señor carmesí",
    tip: "Sal de las zonas rojas. Ataca al jefe durante su recuperación.",
    pool: ["shield", "archer", "runner", "brute", "sapper", "raider"],
  },
];
export const ENEMIES = {
  raider: { name: "Soldado", hp: 28, speed: 1.7 },
  runner: { name: "Corredor", hp: 20, speed: 2.9 },
  brute: { name: "Ariete", hp: 62, speed: 1.25 },
  archer: { name: "Hostigador", hp: 22, speed: 2.1 },
  shield: { name: "Escudero", hp: 38, speed: 1.45 },
  sapper: { name: "Saboteador", hp: 25, speed: 2.2 },
  boss: { name: "Señor carmesí", hp: 330, speed: 1.2 },
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1),
      ),
    );
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
export function tickTactics(g, e, dt) {
  e.stun = Math.max(0, (e.stun || 0) - dt);
  e.recover = Math.max(0, (e.recover || 0) - dt);
  e.cooldown = Math.max(0, (e.cooldown || 0) - dt);
  if (e.stun > 0 || e.warning || e.recover > 0) return true;
  if (e.charge) {
    const before = { x: e.x, z: e.z },
      c = e.charge,
      step = Math.min(c.left, 13 * dt);
    g.moveActor(e, c.dx * step, c.dz * step, e.boss ? 0.48 : 0.35);
    c.left -= step;
    if (!c.hit && pointSegmentDistance(g.player, before, e) < 1) {
      g.hitPlayer(e.boss ? 24 : 17);
      c.hit = true;
    }
    if (c.left <= 0 || dist(before, e) < step * 0.6) {
      e.charge = null;
      e.recover = 1.5;
      e.stun = 0.7;
      g.emit("chargeEnd", { x: e.x, z: e.z });
    }
    return true;
  }
  const d = dist(e, g.player),
    facingTarget = d < 12 ? g.player : { x: 0, z: 11 };
  const wanted = Math.atan2(facingTarget.x - e.x, facingTarget.z - e.z);
  if (e.type === "shield") {
    const delta = Math.atan2(
      Math.sin(wanted - (e.facing || 0)),
      Math.cos(wanted - (e.facing || 0)),
    );
    e.facing = (e.facing || 0) + Math.max(-dt * 1.6, Math.min(dt * 1.6, delta));
  } else e.facing = wanted;
  if (e.boss && e.hp < e.maxHp * 0.5 && !e.enraged) {
    e.enraged = true;
    e.cooldown = Math.min(e.cooldown, 1);
    g.emit("rage", { x: e.x, z: e.z });
  }
  if (e.boss && d < 13 && e.cooldown === 0) {
    const pattern = (e.pattern || 0) % 4;
    e.pattern = (e.pattern || 0) + 1;
    e.cooldown = (e.enraged ? 4.5 : 6) * g.difficultySettings.pace;
    if (pattern === 0) g.warn(e, "slam", 1.25, g.player, 2.7);
    else if (pattern === 1) {
      for (const offset of [-2.4, 0, 2.4])
        g.warn(
          e,
          "blast",
          1.15,
          { x: g.player.x + offset, z: g.player.z },
          1.6,
        );
    } else if (pattern === 2 && g.enemies.length < 38 && (e.summoned || 0) < 6)
      g.warn(e, "summon", 1.25, e, 2);
    else g.warn(e, "charge", 1.05, g.player, 0.8);
    return true;
  }
  if (e.type === "brute" && d > 1.3 && d < 7 && e.cooldown === 0) {
    e.cooldown = 5;
    g.warn(e, "charge", 1.05, g.player, 0.7);
    return true;
  }
  if (e.type === "shield" && d < 1.7 && e.attack <= 0) {
    e.attack = 2.2;
    g.warn(e, "melee", 0.65, g.player, 1.15);
    return true;
  }
  if (e.type === "archer" && d < 13 && d > 1.1) {
    if (d < 5) {
      const dx = (e.x - g.player.x) / d,
        dz = (e.z - g.player.z) / d;
      g.moveActor(e, dx * e.speed * dt, dz * e.speed * dt, 0.35);
    }
    if (e.cooldown === 0 && g.canShoot(e, g.player)) {
      e.cooldown = 3 * g.difficultySettings.pace;
      g.warn(e, "shot", 0.85, g.player, 0.45);
    }
    return true;
  }
  if (e.type === "sapper" && g.upgrades.mine) {
    const mine = { x: -7, z: -13 };
    if (dist(e, mine) > 1.3)
      g.moveToward(e, mine, e.speed, dt, g.mineNav, 0.35);
    else if (e.cooldown === 0) {
      e.cooldown = 4;
      g.warn(e, "sabotage", 1, mine, 1.7);
    }
    return true;
  }
  return false;
}
