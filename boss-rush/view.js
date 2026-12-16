import * as T from "three";
import { clamp } from "./game.js";
const canvas = document.querySelector("canvas");
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
const camera = new T.OrthographicCamera(0, 400, 800, 0, 0.1, 100);
camera.position.z = 10;
const scene = new T.Scene();
function resize() {
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      matchMedia("(pointer: coarse)").matches ? 1.5 : 2,
    ),
  );
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
}
new ResizeObserver(resize).observe(canvas);
resize();

const loader = new T.TextureLoader();
function texture(url) {
  const tex = loader.load(url);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
const maps = ["bridge", "highway", "fire", "ice", "lab"];
let stage = -1;
function background(index) {
  if (index === stage) return;
  stage = index;
  const previous = scene.background;
  scene.background = texture(
    new URL(`./art/${maps[index]}.webp`, import.meta.url).href,
  );
  previous?.dispose();
}
function atlas(url, cols, rows) {
  const source = loader.load(url, () =>
    tiles.forEach((tile) => (tile.needsUpdate = true)),
  );
  source.colorSpace = T.SRGBColorSpace;
  const tiles = Array.from({ length: cols * rows }, (_, i) => {
    const tile = source.clone();
    tile.repeat.set(0.985 / cols, 0.985 / rows);
    tile.offset.set(
      ((i % cols) + 0.0075) / cols,
      1 - (0.9925 + Math.floor(i / cols)) / rows,
    );
    return tile;
  });
  return tiles;
}
const enemies = atlas(
  new URL("./art/enemies.webp", import.meta.url).href,
  3,
  2,
);
const squad = atlas(new URL("./art/squad.webp", import.meta.url).href, 2, 2);
const bosses = atlas(new URL("./art/bosses.webp", import.meta.url).href, 2, 2);
const strides = atlas(new URL("./art/stride.webp", import.meta.url).href, 4, 2);
const shuffle = atlas(
  new URL("./art/shuffle.webp", import.meta.url).href,
  4,
  2,
);
const charge = atlas(new URL("./art/charge.webp", import.meta.url).href, 4, 2);
const specials = atlas(
  new URL("./art/specials.webp", import.meta.url).href,
  4,
  2,
);
function gradient() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 96;
  const c = tile.getContext("2d"),
    g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "white");
  g.addColorStop(0.32, "#ffffff88");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(tile);
}
const soft = gradient(),
  quad = new T.PlaneGeometry(),
  pool = [];
let used = 0;
function draw(
  map,
  x,
  y,
  w,
  h,
  color = 0xffffff,
  opacity = 1,
  angle = 0,
  add = false,
) {
  if (map && !map.image) return;
  let item = pool[used];
  if (!item) {
    item = new T.Mesh(
      quad,
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    pool.push(item);
    scene.add(item);
  }
  item.visible = true;
  item.renderOrder = used++;
  const m = item.material;
  if (!!m.map !== !!map) m.needsUpdate = true;
  m.map = map;
  m.color.setHex(color);
  m.opacity = opacity;
  m.blending = add ? T.AdditiveBlending : T.NormalBlending;
  item.position.set(x, 800 - y, 0);
  item.scale.set(w, h, 1);
  item.rotation.z = angle;
}
function light(x, y, size, c, a = 1) {
  draw(soft, x, y, size, size, c, a, 0, true);
}
function line(x, y, X, Y, width, c, a = 1) {
  draw(
    null,
    (x + X) / 2,
    (y + Y) / 2,
    width,
    Math.hypot(x - X, y - Y),
    c,
    a,
    Math.atan2(X - x, Y - y),
  );
}
function road(z) {
  return 628 - 18.3 * Math.min(28, z);
}
function lane(x, z) {
  return 200 + x * (46 - Math.min(z, 28) * 0.72);
}
const fx = [];
let previousX = 0,
  stride = 0,
  lateral = 0,
  slam = 0,
  elapsed = 0,
  run;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let recoil = 0,
  intro = 0,
  impact = 0;
function burst(x, y, n) {
  for (let i = 0; i < n; i++)
    fx.push({
      x,
      y,
      vx: Math.random() * 200 - 100,
      vy: Math.random() * 200 - 150,
      life: 0.4,
    });
}
function warning(u, s) {
  for (const a of u.zones) {
    const width = [2.4, 1.9, 3.1, 3.7, 2.9][s];
    const x = 200 + a * 39,
      w = width * 39;
    draw(null, x, 576, w, 264, 0xff172b, 0.24);
    for (const d of [-1, 1])
      line(x + (d * w) / 2, 444, x + (d * w) / 2, 708, 2, 0xff273a);
    const y = 708 - (264 * u.cool) / 1.55;
    line(x - w / 2, y, x + w / 2, y, 3, 0xffb033);
  }
}
function gait(u, t) {
  const cycle =
    t * (u.type === "runner" ? 3.6 : u.type === "tank" ? 1.35 : 1.85) +
    Math.abs(u.x * 3.8);
  if (u.type === "grunt") return strides[Math.floor(cycle * 8) % 8];
  return specials[
    (["tank", "elite"].includes(u.type) ? 4 : 0) + (Math.floor(cycle * 4) % 4)
  ];
}
function monster(u, t, boss, time) {
  const x = lane(u.x, u.z),
    step = Math.sin(
      t * (boss ? 5 : u.type === "runner" ? 16 : 9) + u.x * 13 + u.z,
    );
  if (boss) {
    const y = clamp(road(u.z) + 80, 395, 518);
    const size = clamp(320 - u.z * 3, 246, 296);
    const frame = charge[Math.floor(t * 9) % 8];
    const windup = u.warn ? clamp((1.55 - u.cool) * 5, 0, 1) : 0;
    const rise =
      windup * 14 -
      slam * 23 +
      (reduced.matches ? 0 : 4 * Math.sin(t * (u.rage ? 6 : 3)));
    const mid = y - size * 0.46 - 140 * intro ** 3 - Math.abs(step) * 4 - rise;
    const art = stage ? bosses[stage - 1] : frame;

    draw(soft, x, y - 4, size, 0.19 * size, 0x000000, 0.94);
    light(x, y - 25, size * 0.86, 0xff5828, 0.35);
    draw(
      art,
      x + step * 3,
      mid,
      size,
      size,
      0xffffff,
      stage ? 1 : 1 - windup,
      step * 0.023,
    );
    if (!stage && windup)
      draw(enemies[2], x, mid, size, size, 0xffffff, windup);
    if (u.armor > 0) {
      for (const side of [-1, 1])
        draw(
          null,
          x + side * 0.24 * size,
          mid,
          0.14 * size,
          12,
          0x8ecae6,
          0.9,
          side * 0.3,
        );
    } else if (u.exposed > 0) {
      light(x, mid, 90, 0xff3208);
      light(x, mid, 38 + 8 * Math.sin(t * 16), 0xfffa80);
    }
    if (u.rage) light(x, mid, size * 1.25, 0xff1720, 0.35);
    if (windup)
      light(x, mid, size, 0xff4a1a, windup * (0.28 + 0.13 * Math.sin(14 * t)));
    return;
  }
  const y = road(u.z),
    size =
      (86 - u.z * 1.28) *
      (u.type === "elite"
        ? 2.1
        : u.type === "tank"
          ? 1.48
          : u.type === "runner"
            ? 0.85
            : 1);
  draw(soft, x, y, size * 0.86, size * 0.22, 0x000000, 0.88);
  draw(
    gait(u, t),
    x + step * 1.6,
    y -
      size * 0.45 -
      Math.abs(step) * 2 -
      7 * Math.max(0, 1 - (time - (u.hitAt ?? -1)) / 0.18),
    size,
    size,
    0xffffff,
    1,
    step * 0.017,
  );
}

const tags = [];
function barrel(u, index) {
  const gold = u.type === "gold",
    x = lane(u.x, u.z),
    y = road(u.z) - 26,
    w = 108 - u.z * 1.6;
  draw(soft, x, y + w * 0.29, w * 1.3, w * 0.35, 0x000000);
  light(x, y, w * 1.6, gold ? 0xff9d16 : 0x24ea47, 0.8);
  if (u.type === "truck") {
    draw(null, x, y, w * 0.67, w * 0.45, 0xb72512);
    draw(null, x + w * 0.24, y - 6, w * 0.22, w * 0.18, 0x202b3f);
    for (const d of [-1, 1])
      draw(soft, x + d * w * 0.21, y + w * 0.22, 24, 24, 0x000000);
  } else if (u.type === "cage") {
    draw(squad[0], x, y, w * 0.65, w * 0.65);
    for (let j = -2; j <= 2; j++)
      draw(null, x + j * w * 0.13, y, 3, w * 0.65, 0xbacdda);
    for (const d of [-1, 1])
      draw(null, x, y + d * w * 0.32, w * 0.58, 4, 0xaabdce);
  } else
    draw(
      squad[gold ? 2 : 3],
      x,
      y,
      w,
      w,
      u.type === "cache" ? 0xd357ff : 0xffffff,
    );
  const rotation = u.z * 1.7;
  if (Math.cos(rotation) > 0)
    line(
      x - w * 0.33,
      y + Math.sin(rotation) * w * 0.23,
      x + w * 0.33,
      y + Math.sin(rotation) * w * 0.23,
      2,
      0xffffff,
      0.55,
    );
  if (!tags[index])
    tags[index] = document
      .querySelector("#tags")
      .appendChild(document.createElement("div"));
  const el = tags[index];
  el.hidden = false;
  el.style.left = x / 4 + "%";
  el.style.top = y / 8 + "%";
  el.dataset.reward =
    { truck: "FUEL", cache: "?", cage: "SAVE" }[u.type] ||
    (gold ? ["", "MG", "SHOTGUN", "RPG"][u.reward] : "+2");
  el.style.setProperty("--color", gold ? "#ffbf40" : "#27deff");
  el.textContent = Math.ceil(u.hp);
}
export function render(g, dt, events) {
  if (run !== g || stage !== g.stage) {
    run = g;
    previousX = g.x;
    fx.length = 0;
    intro = impact = slam = lateral = recoil = stride = elapsed = 0;
  }
  elapsed += dt;
  const t = elapsed;
  const delta = g.x - previousX;
  previousX = g.x;
  stride += Math.abs(delta) * 0.19;
  if (dt > 0)
    lateral += (Math.sign(delta) - lateral) * (1 - Math.exp(-dt * 24));
  slam = Math.max(0, slam - dt * 4);
  if (
    events.some(([e, , z, type]) => e === "burst" && type === "boss" && z === 0)
  ) {
    slam = impact = 1;
  }
  if (intro > 0.4 && intro - dt <= 0.4) {
    impact = 1;
    burst(200, 395, 24);
  }

  background(g.stage);
  used = 0;
  if (events.some(([e]) => e === "boss")) intro = 1;
  if (events.some(([e]) => e === "shot")) recoil = 1;
  if (events.some(([e]) => e === "air" || e === "hurt")) impact = 1;
  intro = g.boss ? Math.max(0, intro - dt) : 0;
  recoil = Math.max(0, recoil - dt * 7);
  impact = Math.max(0, impact - dt * 4);

  const finish = g.boss?.finish ?? 0;
  camera.zoom = reduced.matches
    ? 1
    : 1 +
      0.075 * Math.sin(Math.PI * intro) +
      0.11 * Math.sin(Math.PI * Math.min(1, finish));
  camera.updateProjectionMatrix();
  camera.position.y = reduced.matches ? 0 : impact * 4 * Math.sin(t * 80);
  camera.position.x = reduced.matches ? 0 : impact * 2 * Math.sin(t * 54);
  if (!reduced.matches && stage === 1)
    for (let i = 0; i < 7; i++)
      draw(
        soft,
        ((t * 68 + i * 93) % 700) - 150,
        130 + i * 89,
        300,
        42,
        0xffb075,
        0.19,
      );
  if (!reduced.matches && stage === 4)
    for (const x of [32, 368]) {
      light(x, 175, 108, 0x30ffda, 0.45 + 0.3 * Math.sin(t * 4));
      line(x, 175, 200, 175 + ((t * 110) % 460), 2, 0x37ffda, 0.28);
    }
  if (!reduced.matches && (stage === 0 || stage === 3 || stage === 2))
    for (let i = 0; i < 40; i++) {
      const x = (i * 139) % 400,
        y =
          (i * 31 + t * (stage === 0 ? 430 : stage === 3 ? 47 : -54) + 80000) %
          800;
      draw(
        null,
        x,
        y,
        stage === 0 ? 0.7 : 2,
        stage === 0 ? 10 : 2,
        stage === 2 ? 0xffb13b : 0xd3ecff,
        0.36,
        -0.12,
      );
    }
  if (!finish && g.boss?.warn) warning(g.boss, stage);
  if (finish > 0) {
    const y = clamp(road(g.boss.z) + 80, 395, 518);
    const p = Math.min(1, finish);
    draw(
      stage ? bosses[stage - 1] : charge[2],
      200,
      y - 120 + 65 * p * p,
      260,
      260,
      0xffffff,
      1 - p * p,
      -p * 0.55,
    );
    light(200, y - 80, 380, 0xff8345, Math.sin(p * Math.PI));
  }
  let count = 0;
  for (const u of [...g.units].sort((a, b) => b.z - a.z)) {
    if (u.hp <= 0) continue;
    if (u.enemy) monster(u, t, u === g.boss, g.time);
  }
  for (const u of g.units) if (!u.enemy && u.hp > 0) barrel(u, count++);
  for (let i = count; i < tags.length; i++) tags[i].hidden = true;
  const center = 200 + g.x * 39;
  if (g.n >= 9) {
    const dx = center + Math.sin(t * 3) * 55,
      dy = 522 + Math.sin(t * 6) * 4;
    draw(null, dx, dy, 34, 4, 0x12263a);
    draw(null, dx, dy, 14, 11, 0x7aaadc);
    for (const sign of [-1, 1]) {
      draw(
        null,
        dx + sign * 16,
        dy - 4,
        16,
        2,
        0xc6efff,
        0.8,
        Math.sin(t * 42),
      );
      light(dx + sign * 16, dy, 16, 0x22ddff);
    }
  }
  if (g.shield > 0) light(center, 610, 260, 0x20cfff, 0.8);
  for (let i = 0; i < g.n; i++) {
    const row = Math.floor(i / 5),
      col = i % 5;
    const x =
        center +
        (col - (Math.min(5, g.n - row * 5) - 1) / 2) *
          (43 - 4.5 * Math.abs(g.x)),
      y = 588 + row * (g.n > 10 ? 26 : 39);
    draw(soft, x + 3, y + 37, 66, 21, 0x030714, 0.85);
    const moving = Math.abs(lateral) > 0.15 && col !== 2;
    const phase = Math.floor(stride * 8 + i * 1.7) % 8;
    const kick = Math.max(0, recoil - 0.08 * col);
    if (moving)
      draw(shuffle[phase], x, y + kick * 2, Math.sign(lateral) * 77, 78);
    else
      draw(
        squad[col === 2 ? 1 : 0],
        x,
        y + kick * 4 + Math.sin(i + t * 4),
        94,
        94,
        0xffffff,
        1,
        -lateral * 0.12,
      );
    if (row === 0 && recoil > 0) {
      light(x + 11, y - 33, 62, 0xff8c1a, recoil);
      line(x + 11, y - 35, x + 11, y - 47, 3, 0xffffaa, recoil);
    }
  }
  for (const [e, x, z, type, level] of events) {
    const X = lane(x, z),
      Y =
        g.boss && x === 0 && z > 0
          ? clamp(road(z) + 80, 395, 518) - 61
          : road(z) - 26;
    if (e === "support")
      fx.push({
        beam: true,
        x: center,
        y: type === "drone" ? 522 : 564,
        X,
        Y,
        life: 0.16,
      });
    if (e === "shot")
      for (let i = 0; i < Math.min(5, g.n); i++)
        fx.push({
          shot: true,
          gun: type,
          legend: level === 4,
          x:
            center +
            (i - (Math.min(g.n, 5) - 1) / 2) * (43 - 4.5 * Math.abs(g.x)) +
            11,
          y: 551,
          X,
          Y,
          life: 0.32,
        });
    if (e === "hit" || e === "burst") {
      if (e === "burst" && ["grunt", "runner", "tank"].includes(type)) {
        const u = { x, type };
        const size =
          (86 - z * 1.28) *
          (type === "tank" ? 1.48 : type === "runner" ? 0.85 : 1);
        fx.push({
          fall: gait(u, t),
          x: X,
          y: road(z) - size * 0.45,
          size,
          life: 0.32,
          dir: x < 0 ? -1 : 1,
        });
      }
      burst(X, Y, e === "hit" ? 4 : 8);
      if (e === "burst" && type === "boss") {
        fx.push({ blast: true, x: X, y: Y, life: 0.42 });
        for (let j = -2; j <= 2; j++)
          fx.push({ smoke: true, x: X, y: Y, vx: j * 26, life: 0.8 });
      }
    }
    if (e === "air")
      for (let j = 0; j < 7; j++)
        burst(100 + Math.random() * 200, 160 + Math.random() * 300, 15);
  }
  if (fx.length > 180) fx.splice(0, fx.length - 180);
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt * (finish > 0 ? 0.42 : 1);
    if (f.life <= 0) {
      fx.splice(i, 1);
      continue;
    }
    if (f.beam) line(f.x, f.y, f.X, f.Y, 2, 0x63ffff, f.life / 0.16);
    else if (f.fall) {
      const p = 1 - f.life / 0.32;
      draw(
        f.fall,
        f.x + f.dir * 14 * p,
        f.y - 16 * Math.sin(p * Math.PI) + 12 * p,
        f.size,
        f.size,
        0xffaa88,
        1 - p,
        f.dir * p * 1.3,
      );
    } else if (f.smoke) {
      const a = 1 - f.life / 0.8;
      draw(
        soft,
        f.x + f.vx * a,
        f.y - a * 64,
        25 + a * 87,
        34 + a * 67,
        0x272636,
        0.68 * (1 - a),
      );
    } else if (f.blast) {
      const p = 1 - f.life / 0.42;
      light(f.x, f.y, 70 + p * 160, 0xff5a1e, 1 - p);
      light(f.x, f.y, 40 + p * 100, 0xffed86, (1 - p) ** 2);
    } else if (f.shot) {
      const p = 1 - f.life / 0.32,
        dx = f.X - f.x,
        dy = f.Y - f.y,
        x = f.x + dx * p,
        y = f.y + dy * p;
      const tint = f.legend
        ? [0x35faff, 0xffc728, 0xc065ff, 0xff4530][f.gun]
        : g.boost > 0
          ? 0x22ceff
          : 0xff8418;
      light(x, y, f.legend ? 44 : 27, tint);
      if (f.legend) {
        if (f.gun === 0) line(f.x, f.y, x, y, 2, tint, 0.65);
        if (f.gun === 1) line(x + 4, y + 22, x + 4, y + 33, 3, tint);
        if (f.gun === 2)
          for (const d of [-1, 1])
            line(x + d * 60 * p, y, x + d * 50 * p, y + 16, 3, tint);
        if (f.gun === 3)
          for (const d of [-1, 1])
            light(x + d * 46 * Math.sin(p * Math.PI), y, 30, tint);
      }
      line(x, y, x - dx * 0.14, y - dy * 0.14, 3, tint);
      line(x, y, x - dx * 0.13, y - dy * 0.13, 1.25, 0xffffbf);
    } else {
      const a = 0.4 - f.life,
        x = f.x + f.vx * a,
        y = f.y + f.vy * a + 210 * a * a;
      light(x, y, 16, 0xff7110, f.life * 2);
      line(
        x,
        y,
        x + f.vx * 0.034,
        y + f.vy * 0.034,
        1.5,
        0xffde57,
        f.life * 2.5,
      );
    }
  }
  for (let i = used; i < pool.length; i++) pool[i].visible = false;
  renderer.render(scene, camera);
}
