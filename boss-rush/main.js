import { items, loadProfile, save, buy, settle } from "./profile.js";
const profile = loadProfile();
let stored = save(profile);
function shop() {
  show(
    "Armory",
    profile.coins +
      " coins · Permanent upgrades" +
      (stored ? "" : "\nStorage unavailable · session only"),
    [
      ...items.map((item) => {
        const [id, name, cost, max] = item;
        return [
          name +
            " · " +
            profile[id] +
            "/" +
            max +
            (profile[id] < max ? " · " + cost : ""),
          () => {
            if (buy(profile, item)) stored = save(profile);
            shop();
          },
          profile[id] >= max || profile.coins < cost,
        ];
      }),
      ["Back", home],
    ],
  );
}
import {
  create,
  tick,
  advance,
  ability,
  gunLabel,
  stages,
  clamp,
} from "./game.js";
import { render } from "./view.js";
const $ = (id) => document.getElementById(id);
const menu = $("menu"),
  names = ["Easy", "Normal", "Hard"];
let difficulty = 1,
  g = create(),
  muted = false,
  audio,
  beat = 0,
  notice = 0,
  drag,
  screen = "home";
const keys = new Set();
function tone(freq, end, len, volume = 0.05, type = "sine") {
  if (!audio || muted) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.type = type;
  osc.frequency.value = freq;
  osc.frequency.exponentialRampToValueAtTime(end, t + len);
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(t + len);
}
let noise,
  step = 0;
function percussion(length, volume) {
  if (!audio || muted) return;
  if (!noise) {
    noise = audio.createBuffer(
      1,
      Math.ceil(audio.sampleRate * 0.4),
      audio.sampleRate,
    );
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const src = audio.createBufferSource(),
    gain = audio.createGain(),
    t = audio.currentTime;
  src.buffer = noise;
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(gain).connect(audio.destination);
  src.start();
  src.stop(t + length);
}
let landing = 0;
function sound(events, dt) {
  if (landing > 0) {
    landing -= dt;
    if (landing <= 0 && g.boss) {
      tone(110, 26, 0.75, 0.24);
      tone(78, 36, 0.29, 0.08, "sawtooth");
    }
  }
  beat -= dt;
  if (beat <= 0) {
    beat = g.boss?.hp > 0 ? 0.25 : 0.38;
    const n = [55, 82, 110, 65, 55, 82, 98, 73][step % 8];
    tone(n, n, 0.48, 0.055, "triangle");
    if (step % 2 === 0) tone(145, 32, 0.16, 0.08);
    percussion(step % 4 === 2 ? 0.17 : 0.045, step % 4 === 2 ? 0.052 : 0.021);
    if (step % 2 === 1) {
      const note = [440, 523.25, 392, 329.63, 440, 659.25, 587.33, 392][
        step >> 1
      ];
      tone(note, note, 0.46, 0.024, "triangle");
    }
    step = (step + 1) % 16;
    if (g.boss) tone(n * 3, n * 2, 0.21, 0.016, "sawtooth");
  }
  for (const [e, x, z, w, level] of events) {
    if (e === "burst" && w === "boss") {
      tone(120, 23, 0.9, 0.19);
      tone(49, 22, 0.7, 0.085, "sawtooth");
    }
    if (e === "burst" && g.boss?.hp <= 0 && z > 0 && w === "boss")
      tone(220, 880, 0.95, 0.09, "triangle");
    if (e === "shot")
      tone(
        (level === 4 ? [1150, 510, 310, 160] : [620, 380, 220, 115])[w],
        38,
        [0.1, 0.07, 0.19, 0.38][w],
        0.045,
        "sawtooth",
      );
    if (e === "msg") {
      notice = 1.45;
      $("toast").textContent = x;
      tone(430, 1200, 0.3);
    }
    if ((e === "burst" && w === "boss") || e === "air") percussion(0.4, 0.15);
    if (e === "support") tone(1450, 290, 0.09, 0.02);
    if (e === "bossRoar") tone(170, 28, 0.95, 0.12, "sawtooth");
    if (e === "boss") {
      landing = 0.6;
      tone(260, 32, 1.8, 0.15, "sawtooth");
    }
    if (e === "air") {
      tone(1300, 58, 0.7, 0.075, "sawtooth");
      tone(83, 24, 1.2, 0.21);
    }
    if (e === "drive") tone(95, 960, 0.72, 0.08, "triangle");
    if (e === "warn") tone(480, 820, 0.5, 0.07, "square");
    if (e === "hurt" || e === "air") tone(150, 22, 0.65, 0.12, "triangle");
  }
}
function show(title, body, actions) {
  drag = null;
  keys.clear();
  menu.hidden = false;
  const panel = document.createElement("article");
  panel.innerHTML =
    "<small>ALPHA STRIKE　 /　" +
    (typeof __VERSION__ === "undefined" ? "DEV" : __VERSION__) +
    "</small><h1>" +
    title +
    "</h1><p></p>";
  panel.querySelector("p").textContent = body;
  for (const [label, fn, disabled] of actions) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = fn;
    b.disabled = !!disabled;
    panel.append(b);
  }
  panel.classList.toggle("hub", title === "Boss Rush");
  menu.replaceChildren(panel);
}
function resume() {
  menu.hidden = true;
  screen = "play";
  $("toast").textContent = "";
  notice = 0;
}
function modes() {
  show(
    "Operations",
    "Daily resets at midnight UTC. Everyone gets the same gear and difficulty.",
    [
      ["Endless survival", () => start("endless")],
      ["Bosses only", () => start("boss")],
      [
        "Daily · " + new Date().toISOString().slice(5, 10),
        () => start("daily"),
      ],
      ["Back", home],
    ],
  );
}
function start(mode) {
  beat = step = landing = 0;
  if (window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
  g = create([0.68, 1, 1.42][difficulty], mode);
  if (mode !== "daily") {
    g.power += profile.power * 0.05;
    g.n += profile.ally;
    g.gun = g.levels[1] = profile.mg;
  }
  resume();
  g.events.push(["msg", stages[g.stage][0]]);
}
function toggle() {
  muted = !muted;
  screen === "home" ? home() : pause();
}
const soundLabel = () => (muted ? "Sound off" : "Sound on");
function records() {
  const p = profile;
  const badges = [
    ["First breach", p.bosses >= 1, "Beat a boss"],
    ["Horde breaker", p.kills >= 500, "500 kills"],
    ["Survivor", p.best >= 6, "Endless round 6"],
    ["Veteran", p.wins > 0, "Win a campaign or gauntlet"],
    ["On duty", p.daily > 0, "Win a daily"],
  ];
  show(
    "Records",
    p.runs +
      " runs · " +
      p.wins +
      " campaign & gauntlet wins\n" +
      p.kills +
      " kills · " +
      p.bosses +
      " bosses\nBest endless round " +
      p.best +
      "\n\n" +
      badges
        .map(([name, done, goal]) => (done ? "★ " + name : "◇ " + goal))
        .join("\n") +
      "\n\nDaily " +
      (p.daily === Math.floor(Date.now() / 86400000) ? "complete" : "open"),
    [["Back", home]],
  );
}
function home() {
  screen = "home";
  g = create();
  tick(g, 0.01);
  for (const u of g.units) u.z -= 11;
  show(
    "Boss Rush",
    "Drag to move · Auto-fire\nGear left · Horde center · Recruits right\nDodge the red zones.",
    [
      ["Start campaign", () => start("campaign")],
      ["More modes", modes],
      ["Records", records],
      ["Armory · " + profile.coins + " coins", shop],
      [
        "Difficulty · " + names[difficulty],
        () => {
          difficulty = (difficulty + 1) % 3;
          home();
        },
      ],
      [soundLabel(), toggle],
    ],
  );
}
function pause() {
  screen = "pause";
  show(
    "Paused",
    stages[g.stage][0] +
      " · " +
      g.kills +
      " kills\nA/D or arrows to move · Q/E abilities\n3 Medic · 4 Heavy (+12% speed)\n5 Sniper · 7 Engineer · 9 Drone\nCages unlock early engineer shields.",
    [
      ["Resume", resume],
      ...(document.fullscreenEnabled
        ? [
            [
              document.fullscreenElement ? "Exit fullscreen" : "Fullscreen",
              async () => {
                try {
                  if (document.fullscreenElement)
                    await document.exitFullscreen();
                  else await document.documentElement.requestFullscreen();
                  pause();
                } catch {
                  menu.querySelector("p").textContent =
                    "Fullscreen unavailable";
                }
              },
            ],
          ]
        : []),
      [soundLabel(), toggle],
      ["Restart", () => start(g.mode)],
      ["Main menu", home],
    ],
  );
}
function result() {
  screen = g.phase;
  const reward = "+" + settle(profile, g) + " coins · ";
  stored = save(profile);
  if (screen === "clear")
    show(
      "Sector clear",
      reward +
        "Next · " +
        stages[(g.stage + 1) % 5][0] +
        "\nRecover 25 HP and choose a bonus.",
      ["+25% damage", "+25% fire rate", "+3 squad"].map((v, i) => [
        v,
        () => {
          advance(g, i);
          resume();
          g.events.push(["msg", stages[g.stage][0]]);
        },
      ]),
    );
  else
    show(
      screen === "won" ? "Victory" : "Overrun",
      reward + stages[g.stage][0] + " · " + g.kills + " kills",
      [
        ["Try again", () => start(g.mode)],
        ["Main menu", home],
      ],
    );
}
$("pause").onclick = pause;
for (const k of ["air", "drive"]) $(k).onclick = () => ability(g, k);
const canvas = document.querySelector("canvas");
canvas.onpointerdown = (e) => {
  if (drag || screen !== "play") return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, start: g.target };
};
canvas.onpointermove = (e) => {
  if (drag?.id === e.pointerId)
    g.target = clamp(
      drag.start + (10 * (e.clientX - drag.x)) / canvas.clientWidth,
      -3,
      3,
    );
};
canvas.onlostpointercapture = () => (drag = null);
window.onblur = () => {
  if (screen === "play") pause();
};
window.onkeydown = (e) => {
  if (e.code === "Escape" && !e.repeat) {
    if (screen === "play") pause();
    else if (screen === "pause") resume();
    return;
  }
  if (screen !== "play") return;
  keys.add(e.code);
  if (e.code === "KeyQ") ability(g, "drive");
  if (e.code === "KeyE") ability(g, "air");
};
window.onkeyup = (e) => keys.delete(e.code);
function label(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
function hud() {
  label("hp", String(g.hp));
  label("team", String(g.n));
  label(
    "gun",
    gunLabel(g).replace("Machine gun", "MG").replace("Launcher", "RPG"),
  );
  const b = g.boss;
  $("wave").classList.toggle("boss", !!b);
  label(
    "wave",
    b
      ? (b.hp <= 0
          ? "DEFEATED"
          : b.warn
            ? "MOVE!"
            : b.armor > 0
              ? "Armor " + Math.ceil(b.armor)
              : b.exposed > 0
                ? "Core ×2"
                : b.rage
                  ? "Enraged"
                  : stages[g.stage][1]) +
          " · " +
          Math.max(0, Math.ceil(b.hp)) +
          " HP"
      : (g.mode === "endless" ? "Round " + g.round : stages[g.stage][0]) +
          "  /  " +
          g.wave +
          " of 5",
  );
  $("wave").style.background = b
    ? "linear-gradient(90deg,#a61936 " +
      Math.max(0, (b.hp / b.max) * 100) +
      "%,#091726 0)"
    : "";
  for (const k of ["air", "drive"]) {
    const pct = Math.floor(g[k]);
    $(k).disabled =
      pct < 100 || (k === "air" && !g.units.some((u) => u.enemy && u.hp > 0));
    const name = k === "air" ? "Airstrike" : "Overdrive";
    $(k).style.setProperty("--pct", pct + "%");
    $(k).setAttribute("aria-label", name + " " + pct + "%");
    label(k, pct === 100 ? "READY" : pct + "%");
  }
}
let lastPause = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  if (screen === "play") {
    const dir =
      Number(keys.has("KeyD") || keys.has("ArrowRight")) -
      Number(keys.has("KeyA") || keys.has("ArrowLeft"));
    if (dir) g.target = clamp(g.target + dir * dt * 8, -3, 3);
    tick(g, dt);
    sound(g.events, dt);
    if ((notice -= dt) <= 0) label("toast", "");
    if (g.phase !== "play") result();
  }
  if (screen === "pause" && now - lastPause < 200) {
    requestAnimationFrame(frame);
    return;
  }
  lastPause = now;
  hud();
  render(g, screen === "pause" ? 0 : dt, g.events.splice(0));
  requestAnimationFrame(frame);
}
home();
requestAnimationFrame(frame);

if (
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("./sw.js").catch(console.warn);
