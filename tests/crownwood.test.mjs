import test from "node:test";
import assert from "node:assert/strict";
import { Game, BUILDINGS, normalizeProfile } from "../games/crownwood/core.mjs";
import {
  moveBody,
  blocked,
  obstaclesFor,
  lineClear,
  Navigation,
  STRUCTURES,
} from "../games/crownwood/world.mjs";
const random = () => 0.5;
const advance = (game, seconds, input = { x: 0, z: 0 }) => {
  for (let i = 0; i < Math.ceil(seconds / 0.05); i++) game.step(0.05, input);
};
const fresh = () => {
  const g = new Game(null, random);
  g.coins = [];
  g.wait = 1000;
  return g;
};
const pad = (id) => BUILDINGS.find((b) => b.id === id);
function buy(g, id) {
  const b = pad(id);
  g.gold = g.cost(b);
  g.player.x = b.x;
  g.player.z = b.z;
  advance(g, 4);
  assert.ok(g.upgrades[id] > 0);
}

test("new kingdom has an accessible first upgrade and faster base movement", () => {
  const g = new Game(null, random);
  assert.equal(g.allies.length, 3);
  assert.equal(g.gold, 20);
  assert.ok(g.speed > 5.5);
  assert.ok(g.gold >= g.cost(pad("speed")));
  assert.ok(g.coins.length > 0);
});
test("speed upgrade increases actual distance travelled; diagonal input is normalized", () => {
  const g = fresh();
  g.player.z = -4;
  const z = g.player.z;
  advance(g, 1, { x: 0, z: -1 });
  assert.ok(Math.abs(g.player.z - z - g.speed * -1) < 0.01);
  g.upgrades.speed = 3;
  assert.ok(g.speed > 9);
  const p = { ...g.player };
  advance(g, 0.5, { x: 1, z: 1 });
  assert.ok(
    Math.hypot(g.player.x - p.x, g.player.z - p.z) <= g.speed * 0.5 + 0.01,
  );
});
test("coins are collected exactly once", () => {
  const g = fresh();
  g.dropCoin(1, 8, 3);
  advance(g, 1);
  assert.equal(g.gold, 23);
  assert.equal(g.stats.earned, 3);
  advance(g, 1);
  assert.equal(g.gold, 23);
});
test("purchases have a dwell delay and spend the exact quoted price", () => {
  const g = fresh();
  g.gold = 12;
  g.player.x = -6;
  g.player.z = 9;
  advance(g, 0.2);
  assert.equal(g.gold, 12);
  advance(g, 2);
  assert.equal(g.gold, 0);
  assert.equal(g.upgrades.recruit, 1);
  assert.equal(g.allies.length, 5);
  assert.equal(g.stats.spent, 12);
});
test("partial deposits survive leaving, resume without loss and refund on switching pads", () => {
  const g = fresh();
  g.gold = 3;
  g.player.x = -6;
  g.player.z = 9;
  advance(g, 1);
  assert.equal(g.deposit.paid, 3);
  g.player.x = 0;
  advance(g, 1);
  assert.equal(g.deposit.paid, 3);
  g.player.x = 7;
  g.player.z = 4;
  advance(g, 0.05);
  assert.equal(g.gold, 3);
  assert.equal(g.deposit.paid, 0);
  assert.equal(g.deposit.id, "tower");
});
test("cash-strapped purchases complete after more gold is earned", () => {
  const g = fresh();
  g.gold = 3;
  g.player.x = -6;
  g.player.z = 9;
  advance(g, 1);
  g.gold = 9;
  advance(g, 2);
  assert.equal(g.upgrades.recruit, 1);
  assert.equal(g.gold, 0);
});
test("building prices grow monotonically and high-level purchases do not take thousands of ticks", () => {
  const g = fresh(),
    b = pad("forge");
  let price = g.cost(b);
  for (let n = 1; n < 10; n++) {
    g.upgrades.forge = n;
    assert.ok(g.cost(b) > price);
    price = g.cost(b);
  }
  g.gold = price;
  g.player.x = b.x;
  g.player.z = b.z;
  advance(g, 4);
  assert.equal(g.upgrades.forge, 10);
  assert.equal(g.gold, 0);
});
test("mine produces stored income, respects capacity and pays once when visited", () => {
  const g = fresh();
  g.upgrades.mine = 2;
  advance(g, 12);
  assert.ok(Math.abs(g.treasury - 8.88) < 0.00001);
  const before = g.gold;
  g.player.x = -7;
  g.player.z = -13;
  advance(g, 0.05);
  assert.ok(g.treasury < 1);
  assert.equal(g.gold, before + 8);
  g.player.x = 0;
  g.player.z = 8;
  g.applyOffline(7200);
  assert.equal(g.treasury, g.treasuryCap);
});
test("offline production is capped, requires one minute and never runs enemies", () => {
  const g = fresh();
  g.upgrades.mine = 1;
  g.startWave();
  const wave = g.wave;
  assert.equal(g.applyOffline(30), 0);
  assert.equal(g.applyOffline(36000), 2400);
  assert.equal(g.applyOffline(36000), 0);
  assert.equal(g.wave, wave);
  assert.equal(g.enemies.length, 0);
});
test("exploration chests are one-time rewards and remain opened after restoring", () => {
  const g = fresh(),
    c = g.chests[0];
  g.player.x = c.x;
  g.player.z = c.z;
  advance(g, 0.05);
  assert.equal(g.stats.chests, 1);
  assert.equal(g.gold, 38);
  const resumed = new Game(g.snapshot(), random);
  assert.ok(resumed.chests[0].open);
  advance(resumed, 0.05);
  assert.equal(resumed.gold, 38);
});
test("early wave reward cannot be repeatedly claimed", () => {
  const g = fresh();
  g.wait = 21;
  assert.equal(g.startWave(true), true);
  assert.equal(g.gold, 27);
  assert.equal(g.startWave(true), false);
  assert.equal(g.gold, 27);
});
test("fifth wave is a milestone, not the end; sixth wave can start", () => {
  const g = fresh();
  g.wave = 5;
  g.phase = "battle";
  g.spawnLeft = 0;
  g.waveTotal = 16;
  advance(g, 0.05);
  assert.equal(g.over, false);
  assert.equal(g.stats.cleared, 5);
  assert.ok(g.unlocked.has("king"));
  assert.equal(g.startWave(), true);
  assert.equal(g.wave, 6);
});
test("bosses arrive every fifth wave alongside varied enemy archetypes", () => {
  const g = fresh();
  g.wave = 5;
  g.phase = "battle";
  g.spawnLeft = 1;
  g.spawnTime = 0;
  advance(g, 0.05);
  assert.equal(g.enemies[0].type, "boss");
  const runner = g.spawnEnemy(false, "runner"),
    brute = g.spawnEnemy(false, "brute");
  assert.ok(runner.speed > brute.speed);
  assert.ok(brute.hp > runner.hp);
});
test("royal call has range and a real cooldown", () => {
  const g = fresh();
  g.wave = 1;
  const near = g.spawnEnemy(),
    far = g.spawnEnemy();
  near.x = 0;
  near.z = 4;
  far.x = 0;
  far.z = -20;
  const hp = far.hp;
  assert.equal(g.ability(), true);
  assert.ok(near.hp < 0);
  assert.equal(far.hp, hp);
  assert.equal(g.ability(), false);
});
test("automatic combat creates less, more valuable loot and increments kills", () => {
  const g = fresh();
  g.phase = "battle";
  g.wave = 1;
  g.spawnLeft = 1;
  g.spawnTime = 100;
  const e = g.spawnEnemy();
  e.x = 0;
  e.z = 2;
  advance(g, 4);
  assert.equal(g.kills, 1);
  assert.equal(g.coins.length, 1);
  assert.equal(g.coins[0].value, 3);
});
test("ballista splash damages nearby enemies", () => {
  const g = fresh();
  g.wave = 3;
  g.phase = "battle";
  g.spawnLeft = 1;
  g.spawnTime = 100;
  const a = g.spawnEnemy(),
    b = g.spawnEnemy();
  a.x = 0;
  a.z = -10;
  b.x = 1;
  b.z = -10;
  const hp = b.hp;
  g.shoot({ x: 0, z: -11 }, a, 10, "ballista");
  advance(g, 0.15);
  assert.ok(b.hp < hp);
});
test("infirmary heals nearby commander up to full health, but not across the map", () => {
  const g = fresh();
  g.upgrades.infirmary = 2;
  g.player.x = -6;
  g.player.z = 16;
  g.player.hp = 90;
  g.gold = 0;
  advance(g, 4);
  assert.equal(g.player.hp, 100);
  g.player.z = -20;
  g.player.hp = 70;
  advance(g, 1);
  assert.equal(g.player.hp, 70);
});
test("repair restores fortress without exceeding 100", () => {
  const g = fresh();
  g.hp = 80;
  buy(g, "heal");
  assert.equal(g.hp, 100);
  assert.equal(g.available(pad("heal")), false);
});
test("prestige requires a milestone, grants scaled crowns and leaves the old kingdom unchanged", () => {
  const g = fresh();
  assert.equal(g.prestige(), null);
  g.stats.cleared = 10;
  g.gold = 200;
  const p = g.prestige();
  assert.equal(p.crowns, 3);
  assert.equal(p.prestiges, 1);
  assert.equal(g.gold, 200);
  const next = new Game(null, random, p);
  assert.equal(next.wave, 0);
  assert.equal(next.gold, 20);
  assert.ok(next.unlocked.has("dynasty"));
});
test("permanent dynasty bonuses apply to speed, combat, coins and mine production", () => {
  const g = new Game(null, random, {
    crowns: 3,
    upgrades: { income: 2, power: 2, pace: 2 },
  });
  assert.equal(g.incomeMultiplier, 1.4);
  assert.equal(g.damageMultiplier, 1.2);
  assert.ok(g.speed > 6.8);
  g.earn(10);
  assert.equal(g.gold, 34);
  g.upgrades.mine = 3;
  assert.equal(g.applyOffline(60), 103);
});
test("achievements unlock once and persist through a new campaign without adding gold", () => {
  const g = fresh();
  g.kills = 1;
  g.checkAchievements();
  g.checkAchievements();
  assert.equal(
    g.events.filter((e) => e.type === "achievement" && e.id === "blood").length,
    1,
  );
  assert.equal(g.gold, 20);
  const next = new Game(null, random, { unlocked: [...g.unlocked] });
  assert.ok(next.unlocked.has("blood"));
});
test("full save restores live enemies, gold, coins, cooldown, pending purchase and timer without respawning loot", () => {
  const g = fresh();
  g.startWave();
  g.spawnEnemy();
  g.cooldown = 7;
  g.dropCoin(0, -5, 9);
  g.deposit = { id: "forge", time: 0.03, paid: 8 };
  g.player.x = 2;
  const s = g.snapshot(),
    r = new Game(s, random);
  assert.equal(r.phase, "battle");
  assert.equal(r.enemies.length, 1);
  assert.equal(r.coins.length, 1);
  assert.equal(r.gold, g.gold);
  assert.equal(r.deposit.paid, 8);
  assert.equal(r.cooldown, 7);
  assert.equal(r.spawnLeft, g.spawnLeft);
  assert.equal(r.player.x, 2);
  assert.ok(r.nextId > r.enemies[0].id);
});
test("v1 campaigns migrate and malformed profile values are bounded", () => {
  const g = new Game(
    {
      version: 1,
      wave: 4,
      gold: 80,
      hp: 90,
      playerHp: 60,
      upgrades: { recruit: 2 },
    },
    random,
  );
  assert.equal(g.allies.length, 7);
  assert.equal(g.wave, 4);
  assert.equal(g.player.hp, 60);
  assert.equal(g.coins.length, 0);
  assert.equal(g.upgrades.mine, 0);
  const p = normalizeProfile({
    crowns: -4,
    upgrades: { pace: 900, power: "x" },
    unlocked: ["fake"],
  });
  assert.equal(p.crowns, 0);
  assert.equal(p.upgrades.pace, 10);
  assert.equal(p.upgrades.power, 0);
  assert.deepEqual(p.unlocked, []);
});
test("collision prevents tunnelling and lets bodies slide along fences; the gate remains open", () => {
  const obs = obstaclesFor({});
  const p = { x: 8, z: 8 };
  moveBody(p, 0, -10, 0.43, obs);
  assert.ok(p.z > 6);
  const x = p.x;
  moveBody(p, -2, -1, 0.43, obs);
  assert.ok(p.x < x);
  const gate = { x: 0, z: 8 };
  moveBody(gate, 0, -5, 0.43, obs);
  assert.ok(gate.z < 6);
  assert.equal(lineClear({ x: 8, z: 8 }, { x: 8, z: 4 }, obs, 0.4), false);
});
test("physical structure footprints block bodies and line of sight after construction", () => {
  const s = STRUCTURES.tower,
    empty = obstaclesFor({}),
    built = obstaclesFor({ tower: 1 });
  assert.equal(blocked(s, 0.4, empty), false);
  assert.equal(blocked(s, 0.4, built), true);
  assert.equal(
    lineClear(
      { x: 7, z: -3 },
      { x: 7, z: 3 },
      built.filter((b) => b.tall),
    ),
    false,
  );
});
test("navigation routes enemies through the central gate instead of the palisade", () => {
  const g = fresh(),
    unit = { x: 8, z: -3 },
    nav = new Navigation(g.obstacles);
  nav.setTarget({ x: 0, z: 11 });
  for (let i = 0; i < 900; i++)
    g.moveToward(unit, { x: 0, z: 11 }, 2, 0.05, nav, 0.35);
  assert.ok(unit.z > 10, JSON.stringify(unit));
  assert.equal(blocked(unit, 0.34, g.obstacles), false);
});
test("new buildings safely move any intersecting unit onto open ground", () => {
  const g = fresh();
  g.enemies.push({ ...g.spawnEnemy(), x: 7, z: 0 });
  g.upgrades.tower = 1;
  g.rebuildNavigation();
  g.unstickBodies();
  assert.ok(g.enemies.every((e) => !blocked(e, 0.43, g.obstacles)));
});
test("a neglected fortress can still fall and no further income is earned after defeat", () => {
  const g = fresh();
  g.allies = [];
  g.player.x = -16;
  g.player.z = -25;
  g.wave = 2;
  g.phase = "battle";
  g.spawnLeft = 1;
  g.spawnTime = 1000;
  const e = g.spawnEnemy();
  e.x = 0;
  e.z = 11;
  advance(g, 40);
  assert.equal(g.over, true);
  assert.equal(g.hp, 0);
  const gold = g.gold;
  advance(g, 50);
  assert.equal(g.gold, gold);
});
