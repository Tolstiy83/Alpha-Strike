const key = "alpha-strike.rush";
export const items = [
  ["power", "Damage +5%", 60, 3],
  ["ally", "Extra recruit", 120, 2],
  ["mg", "Start with MG", 240, 1],
];
export function loadProfile() {
  const p = {
    kills: 0,
    bosses: 0,
    runs: 0,
    wins: 0,
    daily: 0,
    best: 0,
    coins: 0,
    power: 0,
    ally: 0,
    mg: 0,
  };
  try {
    const data = JSON.parse(localStorage.getItem(key));
    for (const k in p)
      if (Number.isSafeInteger(data?.[k]) && data[k] >= 0)
        p[k] = Math.min(
          data[k],
          items.find((i) => i[0] === k)?.[3] ?? Number.MAX_SAFE_INTEGER,
        );
  } catch {}
  return p;
}
export function save(p) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function buy(p, [id, , cost, max]) {
  if (p[id] >= max || p.coins < cost) return false;
  p[id]++;
  p.coins -= cost;
  return true;
}
export function settle(p, g) {
  const kills = g.kills - (g.paid ?? 0);
  g.paid = g.kills;
  const coins = kills + (g.phase === "lost" ? 0 : 40);
  p.kills += kills;
  if (g.phase !== "lost") p.bosses++;
  if (g.phase !== "clear") p.runs++;
  if (g.phase === "won") {
    if (g.mode === "daily") p.daily = g.day;
    else p.wins++;
  }
  if (g.mode === "endless") p.best = Math.max(p.best, g.round);
  p.coins += coins;
  return coins;
}
