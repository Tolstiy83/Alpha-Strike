export const stages = [
  ["Quarantine Bridge", "Crystal Brute", 0x123157, 0xff7526],
  ["Abandoned Highway", "The Devourer", 0x774237, 0xabff46],
  ["Burning Downtown", "Inferno Titan", 0x512342, 0xff3822],
  ["Frozen Military Base", "Frost Behemoth", 0x466d91, 0x53faff],
  ["Research Facility", "Patient Zero", 0x231641, 0xf853ff],
];
export const weapons = ["Pistol", "Machine gun", "Shotgun", "Launcher"];
export const evolutions = ["Plasma", "Minigun", "Thunder", "Swarm"];
export function gunLabel(g) {
  return g.levels[g.gun] === 4
    ? "★ " + evolutions[g.gun]
    : weapons[g.gun] + " Lv " + g.levels[g.gun];
}
function upgrade(g) {
  const w = g.gun;
  g.levels[w] = Math.min(4, g.levels[w] + 1);
  g.events.push(["msg", gunLabel(g)]);
}
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function create(
  difficulty = 1,
  mode = "campaign",
  day = Math.floor(Date.now() / 86400000),
) {
  const g = {
    mode,
    day,
    round: 1,
    difficulty,
    stage: 0,
    hp: 100,
    n: 2,
    x: 0,
    target: 0,
    gun: 0,
    levels: [1, 0, 0, 0],
    kills: 0,
    pistolKills: 0,
    power: 1,
    rate: 1,
    drive: 50,
    air: 30,
    boost: 0,
    events: [],
    time: 0,
    units: [],
    phase: "play",
    shield: 0,
    chain: 0,
    lastKill: -10,
    extra: 0,
    wave: 0,
    drop: 0,
    shot: 0,
    guard: 0,
    medic: 0,
    drone: 0,
    snipe: 0,
    repair: 0,
  };
  if (mode === "daily") {
    g.stage = day % 5;
    g.difficulty = 1;
    g.n = 3 + g.stage;
    g.gun = 1 + (day % 3);
    g.levels[g.gun] = 2;
  }
  if (mode === "boss") {
    g.time = 33;
    g.wave = g.drop = 5;
    g.n = 5;
  }
  return g;
}
export function advance(g, choice) {
  if (g.phase !== "clear") return;
  if (choice === 0) g.power *= 1.25;
  if (choice === 1) g.rate *= 1.25;
  if (choice === 2) g.n = Math.min(20, g.n + 3);
  Object.assign(g, {
    extra: 0,
    chain: 0,
    lastKill: -10,
    shield: 0,
    stage: (g.stage + 1) % 5,
    round: g.round + 1,
    time: 0,
    phase: "play",
    wave: 0,
    drop: 0,
    units: [],
    boss: null,
    hp: Math.min(100, g.hp + 25),
    boost: 0,
  });
  if (g.mode === "boss") {
    g.time = 33;
    g.wave = g.drop = 5;
  }
  if (g.mode === "endless") {
    g.difficulty *= g.stage === 0 ? 1.45 : 1.08;
    g.rate = Math.min(3, g.rate);
    g.power = Math.min(4, g.power);
  }
}
function hit(g, u, d, airstrike = false) {
  if (u.hp <= 0) return;
  if (u === g.boss) {
    if (u.armor > 0) {
      const absorbed = Math.min(d, u.armor);
      u.armor -= absorbed;
      d -= absorbed;
      if (!u.armor)
        g.events.push(["msg", "Armor shattered"], ["burst", 0, u.z, "boss"]);
    }
    if (!airstrike) d = Math.min(d * (u.exposed > 0 ? 2 : 1), u.max * 0.035);
  }
  u.hp -= d;
  u.hitAt = g.time;
  g.events.push(["hit", u.x, u.z]);
  if (u.hp > 0) return;
  g.events.push(["burst", u.x, u.z, u.type]);
  if (u.type === "truck") {
    for (const foe of g.units)
      if (foe.enemy && foe !== g.boss && Math.abs(foe.z - u.z) < 5)
        hit(g, foe, 80, true);
    g.events.push(["burst", u.x, u.z, "boss"], ["msg", "Fuel truck detonated"]);
  } else if (u.type === "cache") {
    if (u.reward === 0) {
      g.shield = 7;
      g.events.push(["msg", "Shield · 7s"]);
    } else if (u.reward === 1) {
      g.air = 100;
      g.events.push(["msg", "Airstrike ready"]);
    } else upgrade(g);
  } else if (u.type === "cage") {
    g.n = Math.min(20, g.n + 1);
    g.shield = 5;
    g.engineer = true;
    g.events.push(["msg", "Engineer · Shield 5s"]);
  } else if (u.type === "gold") {
    g.gun = u.reward;
    upgrade(g);
  } else if (u.type === "green") {
    g.n = Math.min(20, g.n + 2);
    g.events.push(["msg", "+2 squad"]);
  } else {
    g.kills++;
    g.chain = g.time - g.lastKill < 1.6 ? g.chain + 1 : 1;
    g.lastKill = g.time;
    if (g.chain === 10) g.events.push(["msg", "Streak · +30% damage"]);
    if (
      !airstrike &&
      g.gun === 0 &&
      g.levels[0] < 4 &&
      ++g.pistolKills % 15 === 0
    )
      upgrade(g);
    g.drive = Math.min(100, g.drive + 3);
    g.air = Math.min(100, g.air + 2);
  }
}
export function ability(g, key) {
  if (
    g.phase !== "play" ||
    g[key] < 100 ||
    (key === "air" && !g.units.some((u) => u.enemy && u.hp > 0))
  )
    return;
  g[key] = 0;
  if (key === "drive") g.boost = 5;
  else
    for (const u of g.units)
      if (u.enemy) hit(g, u, u === g.boss ? u.max * 0.22 : 1000, true);
  g.events.push(["msg", key === "drive" ? "Overdrive" : "Airstrike"], [key]);
}
function hurt(g, d) {
  if (g.guard > 0 || g.shield > 0) return;
  g.guard = 0.55;
  if (g.n > 1) g.n--;
  else g.hp -= d;
  g.events.push(["hurt"]);
  if (g.hp <= 0) {
    g.hp = 0;
    g.phase = "lost";
  }
}
function spawn(g, type, x, z, hp, speed, enemy = true) {
  const max = hp * (enemy ? g.difficulty : 1);
  const u = { type, x, z, hp: max, max, speed, enemy };
  g.units.push(u);
  return u;
}
export function tick(g, dt) {
  if (g.phase !== "play") return;
  if (g.boss?.hp <= 0) {
    g.boss.finish = (g.boss.finish ?? 0) + dt;
    if (g.boss.finish >= 1.05)
      g.phase =
        g.mode === "daily" || (g.stage === 4 && g.mode !== "endless")
          ? "won"
          : "clear";
    return;
  }
  g.time += dt;
  g.guard -= dt;
  g.shield -= dt;
  if (g.time - g.lastKill >= 1.6) g.chain = 0;
  if (g.hp <= 40 && !g.rescued) {
    g.rescued = true;
    g.air = 100;
    g.events.push(["msg", "Emergency airstrike ready"]);
  }
  if (!g.boss && g.time < 32 && g.time > [4, 10, 16, 22][g.extra]) {
    const type = ["truck", "cache", "cage", "truck"][g.extra++];
    spawn(g, type, type === "truck" ? 3 : -3, 20, 4, 2.05, false).reward =
      g.mode === "daily"
        ? Math.floor(g.day / 3) % 3
        : Math.floor(Math.random() * 3);
    if (type === "cage") {
      spawn(g, "elite", 0, 24, 24 + g.stage * 8, 1.8);
      g.events.push(["msg", "Heavy incoming"]);
    }
  }
  g.boost -= dt;
  g.shot -= dt;
  g.x += clamp(g.target - g.x, -dt * 17, dt * 17);
  if ((g.engineer || g.n >= 7) && (g.repair += dt) >= 14) {
    g.shield = Math.max(3, g.shield);
    g.repair = 0;
  }
  if (g.n >= 5 && (g.snipe -= dt) <= 0) {
    const target = g.units
      .filter((u) => u.enemy && u.hp > 0)
      .sort((a, b) => b.hp - a.hp)[0];
    if (target) {
      hit(g, target, 5, true);
      g.events.push(["support", target.x, target.z, "sniper"]);
      g.snipe = 3;
    }
  }
  if (g.n >= 9 && (g.drone -= dt) <= 0) {
    const target = g.units
      .filter((u) => u.enemy && u.hp > 0)
      .sort((a, b) => a.z - b.z)[0];
    if (target) {
      hit(g, target, 1, true);
      g.events.push(["support", target.x, target.z, "drone"]);
      g.drone = 0.7;
    }
  }
  g.medic += dt;
  if (g.n >= 3 && g.medic > 6) {
    g.hp = Math.min(100, g.hp + 5);
    g.medic = 0;
  }
  for (const k of ["air", "drive"]) g[k] = Math.min(100, g[k] + dt * 2);
  const s = g.stage;
  if (g.wave < 5 && g.time >= g.wave * 6.4) {
    for (let i = 0; i < 22 + s * 4; i++) {
      const t = i % 11 === 6 ? 2 : i % 5 === 2 ? 1 : 0;
      spawn(
        g,
        ["grunt", "runner", "tank"][t],
        ((i % 5) - 2) * 0.72 + Math.sin(i + g.wave) * 0.13,
        24 + Math.floor(i / 5) * 1.45,
        [2, 1, 6][t] * (1 + s * 0.36),
        [1.65, 2.7, 1.23][t] * (1 + s * 0.07),
      );
    }
    g.wave++;
  }
  if (g.drop < 5 && g.time > 1 + g.drop * 5.6) {
    const gold = g.drop % 2 === 0;
    const reward = 1 + ((s + Math.floor(g.drop / 2)) % 3);
    spawn(
      g,
      gold ? "gold" : "green",
      gold ? -3 : 3,
      21,
      gold ? 6 + g.levels[reward] * 3 : 5,
      2.05,
      false,
    ).reward = reward;
    g.drop++;
  }
  if (!g.boss && g.time > 32 && !g.units.some((u) => u.enemy && u.hp > 0)) {
    g.boss = spawn(g, "boss", 0, 23, 225 + s * 200, 1.35);
    Object.assign(g.boss, {
      armor: Math.ceil(g.boss.max * 0.1),
      exposed: 0,
      turn: 0,
    });
    // Stagger the boss pickups by distance so both lanes stay available during the approach.
    const reward = 1 + ((s + 2) % 3);
    spawn(g, "gold", -3, 12, 6 + g.levels[reward] * 3, 1.2, false).reward =
      reward;
    spawn(g, "green", 3, 19, 5, 1.2, false);
    g.events.push(["boss"], ["msg", stages[s][1]]);
  }
  for (const u of g.units) {
    if (u.hp <= 0) continue;
    if (u === g.boss) {
      if (!u.rage && u.hp <= u.max / 2) {
        u.rage = true;
        g.events.push(["msg", "Enraged"], ["bossRoar"]);
      }
      u.exposed -= dt;
      u.z = Math.max(5, u.z - dt * u.speed * (u.rage ? 2 : 1));
      if (u.z < 22) {
        u.cool = (u.cool ?? 0.3) - dt * (u.rage && !u.warn ? 1.45 : 1);
        if (u.cool <= 0) {
          if (!u.warn) {
            u.warn = true;
            u.cool = 1.55;
            u.zones =
              u.turn++ % 2
                ? [g.x]
                : [
                    [g.x],
                    [g.x - 1.25, g.x + 1.25],
                    [0, 3 * Math.sign(g.x || 1)],
                    [-3, 3],
                    [g.x, g.x > 0 ? -2 : 2],
                  ][s];
            g.events.push(["warn"]);
          } else {
            if (
              u.zones.some(
                (x) => Math.abs(g.x - x) < [1.2, 0.95, 1.55, 1.85, 1.45][s],
              )
            )
              hurt(g, 35);
            for (const x of u.zones) g.events.push(["burst", x, 0, "boss"]);
            u.warn = false;
            u.exposed = 1.35;
            u.cool = 2.1;
            if (u.rage) u.z = Math.max(5, u.z - 3);
          }
        }
      }
    } else {
      u.z -= dt * u.speed * (u.enemy ? Math.sqrt(g.difficulty) : 1);
      if (u.z < 0.25) {
        u.hp = 0;
        if (u.enemy) hurt(g, u.type === "tank" ? 35 : 20);
      }
    }
  }
  g.units = g.units.filter((u) => u.hp > 0);
  if (g.phase !== "play") return;
  const side = Math.abs(g.x) > 2;
  const targets = g.units
    .filter((u) => (side ? !u.enemy && u.x * g.x > 0 : u.enemy))
    .sort((a, b) => a.z - b.z);
  if (g.shot <= 0 && targets.length) {
    const w = g.gun,
      l = g.levels[w];
    g.shot =
      (l === 4 ? [0.24, 0.09, 0.48, 0.81] : [0.34, 0.15, 0.56, 0.95])[w] /
      g.rate /
      (g.n >= 4 ? 1.12 : 1) /
      (g.boost > 0 ? 2 : 1) /
      (1 + 0.11 * (l - 1));
    const damage =
      [1, 0.78, 1.4, 6][w] *
      (g.chain >= 10 ? 1.3 : 1) *
      g.power *
      (1 + 0.1 * (l - 1)) *
      (1 + 0.22 * (g.n - 1));
    const first = targets[0];
    const nearby = targets.filter(
      (u) =>
        Math.hypot(u.x - first.x, u.z - first.z) <
        (w === 3 ? 2 + l * 0.65 : 1 + l * 0.6),
    );
    const victims =
      w === 3
        ? l === 4
          ? targets.filter((u) => u.z - first.z < 7)
          : nearby
        : w === 2
          ? l === 4
            ? targets.filter((u) => u.z - first.z < 3.5)
            : nearby.slice(0, 2 * l + 1)
          : w === 0 && l === 4
            ? targets.slice(0, 3)
            : [first];
    g.events.push(["shot", first.x, first.z, w, l]);
    for (const u of victims)
      hit(g, u, damage * (u === first && w === 2 ? 2 : 1));
    if (w === 3) g.events.push(["burst", first.x, first.z, "boss"]);
  }
}
