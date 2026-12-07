import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../games/crownwood/core.mjs";
const advance = (g, s) => {
  for (let i = 0; i < Math.ceil(s / 0.05); i++) g.step(0.05);
};
function arena(type = "raider") {
  const g = new Game(null, () => 0.5);
  g.allies = [];
  g.coins = [];
  g.heroFire = 1e6;
  g.phase = "battle";
  g.wave = 5;
  g.spawnLeft = 1;
  g.spawnTime = 1e6;
  const e = g.spawnEnemy(type === "boss", type);
  e.x = 0;
  e.z = 2;
  e.cooldown = 100;
  e.hp = e.maxHp = 1000;
  return { g, e };
}
test("shields resist front arrows, but rear hits and explosions retain full damage", () => {
  const { g, e } = arena("shield");
  e.facing = 0;
  g.damage(e, 40, { x: 0, z: 5 }, "arrow");
  assert.equal(e.hp, 990);
  g.damage(e, 40, { x: 0, z: -2 }, "arrow");
  assert.equal(e.hp, 950);
  g.damage(e, 40, { x: 0, z: 5 }, "explosive");
  assert.equal(e.hp, 910);
});
test("shield turning is limited, giving a real flanking window", () => {
  const { g, e } = arena("shield");
  g.player.z = -3;
  e.facing = 0;
  g.step(0.05);
  assert.ok(Math.abs(e.facing) <= 0.081);
  g.damage(e, 40, g.player, "arrow");
  assert.equal(e.hp, 960);
});
test("royal call cancels an announced attack and opens a shield vulnerability window", () => {
  const { g, e } = arena("shield");
  g.warn(e, "slam", 1, g.player, 3);
  assert.equal(g.hazards.length, 1);
  g.ability();
  assert.equal(g.hazards.length, 0);
  assert.equal(e.warning, null);
  assert.ok(e.stun > 0);
  const hp = e.hp;
  g.damage(e, 40, { x: 0, z: 8 }, "arrow");
  assert.equal(e.hp, hp - 40);
});
test("area attacks use their announced position, so moving away avoids the hit", () => {
  const { g, e } = arena("boss");
  g.warn(e, "slam", 0.4, g.player, 2.7);
  g.player.x = 7;
  advance(g, 0.6);
  assert.equal(g.player.hp, 100);
  assert.equal(g.hazards.length, 0);
});
test("standing in an announced area causes damage and the attacker then recovers", () => {
  const { g, e } = arena("boss");
  g.warn(e, "slam", 0.4, g.player, 2.7);
  advance(g, 0.6);
  assert.equal(g.player.hp, 76);
  assert.ok(e.recover > 1);
});
test("killing the source cancels its pending hazard", () => {
  const { g, e } = arena("boss");
  g.warn(e, "slam", 0.2, g.player, 3);
  e.hp = 0;
  advance(g, 0.5);
  assert.equal(g.player.hp, 100);
  assert.equal(g.hazards.length, 0);
});
test("ranged attackers retreat when approached rather than behaving like melee units", () => {
  const { g, e } = arena("archer");
  g.player.z = 5;
  const before = Math.hypot(e.x - g.player.x, e.z - g.player.z);
  advance(g, 0.5);
  assert.ok(Math.hypot(e.x - g.player.x, e.z - g.player.z) > before);
});
test("enemy projectiles keep their original aim and can be dodged", () => {
  const { g, e } = arena("archer");
  g.warn(e, "shot", 0.2, g.player, 0.4);
  g.player.x = 6;
  advance(g, 0.3);
  assert.equal(g.hostileShots.length, 1);
  assert.equal(g.hostileShots[0].vx, 0);
  advance(g, 1);
  assert.equal(g.player.hp, 100);
});
test("an enemy projectile hurts on contact and cannot damage repeatedly", () => {
  const { g, e } = arena("archer");
  g.warn(e, "shot", 0.1, g.player, 0.4);
  advance(g, 1);
  assert.equal(g.player.hp, 89);
  assert.equal(g.hostileShots.length, 0);
});
test("a telegraphed charge collides with the wall and stuns its attacker", () => {
  const { g, e } = arena("brute");
  e.x = 8;
  e.z = 4;
  g.player.x = 8;
  g.player.z = 8;
  g.warn(e, "charge", 0.1, g.player, 0.7);
  advance(g, 0.6);
  assert.ok(e.z < 6);
  assert.equal(e.charge, null);
  assert.ok(e.stun > 0 || e.recover > 0);
  assert.equal(g.player.hp, 100);
});
test("saboteurs target the mine, stop production temporarily, and do not erase stored gold", () => {
  const { g, e } = arena("sapper");
  g.upgrades.mine = 1;
  g.rebuildNavigation();
  e.x = -7;
  e.z = -13;
  e.cooldown = 0;
  g.treasury = 10;
  advance(g, 1.2);
  assert.ok(g.mineDisabled > 7);
  const stored = g.treasury;
  advance(g, 0.5);
  assert.equal(g.treasury, stored);
  e.hp = 0;
  advance(g, 9);
  assert.equal(g.mineDisabled, 0);
  assert.ok(g.treasury > stored);
});
test("boss patterns include areas, a salvo, reinforcements and a charge", () => {
  const { g, e } = arena("boss");
  for (const [i, kind, count] of [
    [0, "slam", 1],
    [1, "blast", 3],
    [2, "summon", 1],
    [3, "charge", 1],
  ]) {
    g.hazards = [];
    e.warning = null;
    e.recover = 0;
    e.cooldown = 0;
    e.pattern = i;
    g.step(0.05);
    assert.equal(g.hazards.length, count);
    assert.ok(g.hazards.every((h) => h.kind === kind));
  }
});
test("boss reinforcements are bounded and count toward the current wave", () => {
  const { g, e } = arena("boss");
  const total = g.waveTotal;
  g.warn(e, "summon", 0.1, e, 2);
  advance(g, 0.3);
  assert.equal(g.enemies.length, 3);
  assert.equal(e.summoned, 2);
  assert.equal(g.waveTotal, total + 2);
});
test("boss enrage changes tempo once rather than adding health", () => {
  const { g, e } = arena("boss");
  e.hp = 400;
  const hp = e.maxHp;
  advance(g, 0.1);
  assert.equal(e.enraged, true);
  assert.equal(e.maxHp, hp);
  assert.equal(g.events.filter((e) => e.type === "rage").length, 1);
});
test("difficulty changes pressure and warning time without increasing enemy HP", () => {
  const a = new Game(null, () => 0.5, {}, "relaxed"),
    b = new Game(null, () => 0.5, {}, "hard");
  a.startWave();
  b.startWave();
  assert.ok(b.spawnLeft > a.spawnLeft);
  const ea = a.spawnEnemy(false, "raider"),
    eb = b.spawnEnemy(false, "raider");
  assert.equal(ea.hp, eb.hp);
  const ha = a.warn(ea, "slam", 1, a.player, 3),
    hb = b.warn(eb, "slam", 1, b.player, 3);
  assert.ok(hb.total < ha.total);
});
test("wave variants change composition and use flank entry points", () => {
  const { g } = arena();
  g.wave = 1;
  g.phase = "ready";
  g.startWave();
  assert.equal(g.waveVariant, "flank");
  const e = g.spawnEnemy(false);
  assert.equal(Math.abs(e.x), 13);
  assert.ok(e.z >= -24);
  g.wave = 2;
  g.phase = "ready";
  g.startWave();
  assert.equal(g.waveVariant, "formation");
  assert.equal(g.spawnEnemy(false).type, "shield");
});
test("live warnings, shots, sabotage and chosen difficulty survive saving", () => {
  const { g, e } = arena("archer");
  g.difficulty = "hard";
  g.mineDisabled = 5;
  g.warn(e, "shot", 1, g.player, 0.4);
  g.hostileShots.push({
    id: g.nextId++,
    x: 0,
    z: 0,
    vx: 1,
    vz: 3,
    life: 2,
    damage: 11,
    ignore: [],
  });
  const r = new Game(g.snapshot(), () => 0.5);
  assert.equal(r.difficulty, "hard");
  assert.equal(r.hazards.length, 1);
  assert.equal(r.hostileShots.length, 1);
  assert.equal(r.mineDisabled, 5);
  assert.ok(r.nextId > r.hazards[0].id);
});
