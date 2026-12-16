import test from "node:test";
import assert from "node:assert/strict";
import { create, tick, advance, ability } from "./game.js";
test("a moving player can finish all five sectors", () => {
  const g = create();
  for (let stage = 0; stage < 5; stage++) {
    for (let i = 0; i < 3600 && g.phase === "play"; i++) {
      const drop = g.units.find((u) => !u.enemy && u.hp > 0);
      g.target = g.boss?.warn
        ? ([-3, 0, 3].find((x) =>
            g.boss.zones.every((z) => Math.abs(x - z) > 1.85),
          ) ?? 0)
        : (drop?.x ?? 0);
      for (const k of ["drive", "air"])
        if (g.units.length > 6 || g.boss) ability(g, k);
      tick(g, 1 / 30);
      g.events.length = 0;
    }
    assert.equal(g.wave, 5);
    assert.ok(g.time > 32 && g.boss?.hp <= 0);
    assert.equal(g.phase, stage === 4 ? "won" : "clear");
    advance(g, 0);
  }
});
test("left lane camping is lethal", () => {
  const g = create();
  g.target = -3;
  for (let i = 0; i < 1800; i++) tick(g, 1 / 30);
  assert.equal(g.phase, "lost");
});
test("abilities spend their charge once", () => {
  const g = create();
  g.wave = 5;
  g.drive = 100;
  ability(g, "drive");
  tick(g, 0.5);
  ability(g, "drive");
  assert.equal(g.boost, 4.5);
  assert.equal(g.drive, 1);
});

test("boss approach offers staggered pickups without spawning extra attackers", () => {
  const g = create();
  Object.assign(g, { time: 33, wave: 5, drop: 5 });
  tick(g, 1 / 60);
  assert.equal(g.units.filter((u) => u.enemy).length, 1);
  const gold = g.units.find((u) => u.type === "gold"),
    green = g.units.find((u) => u.type === "green");
  assert.ok(gold.x < 0 && green.x > 0 && gold.z < green.z);
});

test("a defeated boss cannot attack during its exit", () => {
  const g = create();
  Object.assign(g, { time: 33, wave: 5, drop: 5 });
  tick(g, 0.01);
  Object.assign(g.boss, { hp: 0, warn: true, cool: 0, zones: [0] });
  tick(g, 0.5);
  assert.equal(g.phase, "play");
  assert.equal(g.n, 2);
  tick(g, 0.6);
  assert.equal(g.phase, "clear");
});

test("pistol evolves after 45 direct kills and pierces three targets", () => {
  const g = create();
  g.wave = 5;
  g.drop = 5;
  const enemy = () => ({
    x: 0,
    z: 8,
    hp: 1,
    speed: 0,
    enemy: true,
    type: "grunt",
  });
  for (let i = 0; i < 45; i++) {
    g.units = [enemy()];
    g.shot = 0;
    tick(g, 0.01);
  }
  assert.equal(g.levels[0], 4);
  g.units = Array.from({ length: 4 }, enemy);
  g.shot = 0;
  tick(g, 0.01);
  assert.equal(g.kills, 48);
});
test("fourth matching barrel evolves gear and further pickups cap at four", () => {
  for (const reward of [1, 2, 3]) {
    const g = create();
    Object.assign(g, { x: -3, target: -3, wave: 5, drop: 5 });
    for (let i = 0; i < 5; i++) {
      g.shot = 0;
      g.units = [{ type: "gold", x: -3, z: 5, hp: 0.1, speed: 0, reward }];
      tick(g, 0.01);
      assert.equal(g.levels[reward], Math.min(4, i + 1));
    }
  }
});

test("a fuel truck hits nearby enemies and spares distant units", () => {
  const g = create();
  Object.assign(g, { wave: 5, drop: 5, x: 3, target: 3 });
  g.units = [
    { type: "truck", hp: 1, x: 3, z: 9, speed: 0 },
    ...[10, 18].map((z) => ({
      type: "grunt",
      x: 0,
      z,
      hp: 2,
      speed: 0,
      enemy: true,
    })),
  ];
  tick(g, 0.01);
  assert.equal(g.kills, 1);
  assert.equal(g.units[2].hp, 2);
});

test("sniper selects highest health while drone targets nearest", () => {
  const g = create();
  Object.assign(g, { n: 9, shot: 10, wave: 5, drop: 5 });
  g.units = [3, 8].map((z) => ({
    type: "tank",
    x: 0,
    z,
    hp: z,
    speed: 0,
    enemy: true,
  }));
  tick(g, 0.01);
  assert.deepEqual(
    g.units.map((u) => u.hp),
    [2, 3],
  );
});

test("boss armor absorbs fire and rage preserves active dodge time", () => {
  const g = create();
  Object.assign(g, { time: 33, wave: 5, drop: 5 });
  tick(g, 0.01);
  const b = g.boss;
  assert.equal(b.hp, b.max);
  assert.ok(b.armor < Math.ceil(b.max * 0.1));
  Object.assign(b, {
    armor: 0,
    hp: 90,
    z: 10,
    warn: true,
    cool: 1,
    zones: [0],
  });
  tick(g, 0.5);
  assert.equal(b.cool, 0.5);
  assert.ok(b.rage);
  g.target = 3;
  tick(g, 0.55);
  assert.ok(b.exposed > 0);
  assert.equal(g.n, 2);
});

import { items, loadProfile, buy, settle } from "./profile.js";
test("sector rewards pay new kills and purchases respect limits", () => {
  const p = loadProfile(),
    g = { kills: 20, phase: "clear" };
  settle(p, g);
  assert.equal(buy(p, items[0]), true);
  assert.equal(buy(p, items[0]), false);
  g.phase = "lost";
  g.kills = 22;
  assert.equal(settle(p, g), 2);
  p.coins = 500;
  buy(p, items[2]);
  assert.equal(buy(p, items[2]), false);
});

test("operations rotate, skip waves or wrap sectors", () => {
  const daily = create(0.73, "daily", 11);
  assert.equal(daily.difficulty, 1);
  assert.equal(daily.stage, 1);
  const b = create(1, "boss");
  tick(b, 0.01);
  assert.ok(b.boss);
  assert.equal(b.units.filter((u) => u.enemy).length, 1);
  b.phase = "clear";
  advance(b, 1);
  tick(b, 0.01);
  assert.ok(b.boss);
  const e = create(1, "endless");
  e.stage = 4;
  e.phase = "clear";
  advance(e, 1);
  assert.equal(e.stage, 0);
  assert.ok(e.difficulty > 1);
});

test("lifetime stats count sectors once and keep the endless record", () => {
  const p = loadProfile(),
    g = { mode: "endless", phase: "clear", round: 5, kills: 30 };
  settle(p, g);
  g.phase = "lost";
  g.round++;
  g.kills++;
  settle(p, g);
  assert.deepEqual([p.kills, p.runs, p.best, p.bosses], [31, 1, 6, 1]);
  settle(p, { phase: "won", mode: "daily", kills: 1, day: 42 });
  assert.equal(p.daily, 42);
  assert.equal(p.wins, 0);
});
