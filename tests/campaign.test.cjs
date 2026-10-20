const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
let GameScene;
class Sprite {
  constructor(scene, x, y) { Object.assign(this, { scene, x, y, active: true, body: { enable: true }, data: {} }); }
  setDisplaySize() { return this; } setImmovable() { return this; } setTint() { return this; }
  setVelocity(x, y) { this.velocity = { x, y }; return this; }
  setData(k, v) { this.data[k] = v; return this; }
}
const Phaser = { Scene: class {}, Game: class { constructor(config) { GameScene = config.scene; } },
  Physics: { Arcade: { Sprite } }, Math: { Clamp: (x, a, b) => Math.max(a, Math.min(b, x)) } };
const cache = {};
function load(file) {
  file = path.resolve(root, file);
  if (cache[file]) return cache[file];
  const exports = {}; cache[file] = exports;
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(js, { exports, console, document: { documentElement: { style: { setProperty() {} } } }, require: id => id === 'phaser' ? Phaser :
    id.endsWith('.css') ? {} : load(path.resolve(path.dirname(file), id + '.ts')) });
  return exports;
}
const { nextStage, laneForX, laneBounds } = load('src/data/campaign.ts');
const { Boss } = load('src/entities/Boss.ts');
load('src/main.ts');
const plain = value => JSON.parse(JSON.stringify(value));

test('each reward changes only its benefit, carries equipment, and never mutates the old run', () => {
  const carry = { stage: 1, weapon: 'shotgun', troops: 0, health: 75, score: 5000, stats: { damage: 2, fireRate: 200 } };
  const original = plain(carry);
  for (const bonus of ['fire-rate', 'troop', 'damage']) {
    const result = nextStage(carry, bonus);
    assert.equal(result.stage, 2); assert.equal(result.weapon, 'shotgun'); assert.equal(result.score, 5000);
    assert.equal(result.health, 75);
    assert.equal(result.troops, bonus === 'troop' ? 1 : 0);
    assert.equal(result.stats.damage, bonus === 'damage' ? 2.2 : 2); assert.equal(result.stats.fireRate, bonus === 'fire-rate' ? 200 / 1.1 : 200);
    assert.deepEqual(carry, original);
  }
  assert.equal(nextStage({ ...carry, stage: 2 }, 'damage').stage, 3);
  assert.equal(nextStage({ ...carry, stage: 3 }, 'damage'), undefined);
  assert.ok(Math.abs(nextStage(nextStage(carry, 'damage'), 'damage').stats.damage - 2.42) < 1e-10);
});

test('lane warnings cover screen edges without gaps or double-owned boundaries', () => {
  assert.equal(laneForX(0, 800), 0); assert.equal(laneForX(800, 800), 2);
  for (const width of [800, 1000]) for (let lane = 0; lane < 3; lane++) {
    const bounds = laneBounds(lane, width);
    assert.equal(laneForX(bounds.left, width), lane);
    assert.equal(laneForX(bounds.center, width), lane);
    assert.equal(laneForX(bounds.right - 0.001, width), lane);
  }
});

function bossScene() { return { scale: { width: 800 }, add: { existing() {} }, physics: { add: { existing() {} } }, time: { now: 1000 } }; }
test('all bosses warn before striking, respect recovery, and stop attacking on death', () => {
  for (const style of ['melee', 'ranged', 'sweep']) for (const enraged of [false, true]) {
    const boss = new Boss(bossScene(), style); boss.x = 400; boss.y = style === 'melee' ? 610 : 400;
    if (enraged) boss.health = boss.maxHealth / 2;
    assert.equal(boss.updateCombat(16, 400, 680), 'warning');
    assert.equal(boss.updateCombat(boss.windupDuration / 2, 100, 680), undefined);
    assert.equal(boss.attackProgress, 0.5);
    assert.equal(boss.updateCombat(boss.windupDuration / 2, 100, 680), 'strike');
    assert.equal(boss.updateCombat(1, 400, 680), undefined);
    assert.equal(boss.takeDamage(1000), true); assert.equal(boss.body.enable, false);
    assert.equal(boss.updateCombat(3000, 400, 680), undefined);
  }
});
test('industrial boss locks each warning, sweeps all lanes, then reacquires the squad', () => {
  const boss = new Boss(bossScene(), 'sweep'); boss.x = 400; boss.y = 400;
  const lanes = [];
  for (let strike = 0; strike < 6; strike++) {
    const target = strike < 3 ? 790 : 10;
    assert.equal(boss.updateCombat(16, target, 680), 'warning');
    lanes.push(boss.attackLane);
    boss.updateCombat(boss.windupDuration / 2, 400, 680);
    assert.equal(boss.attackLane, lanes.at(-1), 'warning cannot follow the player');
    assert.equal(boss.updateCombat(boss.windupDuration / 2, 400, 680), 'strike');
    boss.updateCombat(2000, target, 680);
  }
  assert.deepEqual(lanes, [2, 0, 1, 0, 1, 2]);
});

function ui(x = 0, y = 0) {
  const object = { x, y, active: true, text: '', destroyed: false };
  for (const method of ['setRotation', 'setFillStyle', 'setStrokeStyle', 'setScale', 'setDepth', 'setOrigin', 'setInteractive', 'setBackgroundColor', 'setColor', 'setVelocity', 'setAlpha', 'on', 'once']) object[method] = () => object;
  object.setText = text => { object.text = text; return object; };
  object.destroy = () => { object.destroyed = true; };
  return object;
}
function sceneForStage(stage) {
  const scene = new GameScene(); const restarts = [];
  Object.assign(scene, { menu() {}, stage, playerHealth: 40, score: 8000, equippedWeapon: 'rocket-launcher',
    weaponStats: { damage: 2, fireRate: 250 }, player: ui(), waveText: ui(),
    troopSystem: { getTroops: () => [], getTroopCount: () => 0 },
    time: { removeAllEvents() {} }, upgradeContainers: { getChildren: () => [] }, upgradeCards: { getChildren: () => [], clear() {} },
    add: { rectangle: ui, text: ui }, scene: { restart: carry => restarts.push(plain(carry)) } });
  return { scene, restarts };
}
test('bonus selection is required, can change before continuing, and cannot award twice', () => {
  const { scene, restarts } = sceneForStage(1);
  scene.selectBonus('damage'); assert.equal(scene.selectedBonus, undefined);
  scene.completeStage(); assert.equal(scene.bonusCards.length, 3);
  scene.advanceStage(); assert.equal(restarts.length, 0);
  scene.selectBonus('fire-rate'); scene.selectBonus('damage'); scene.advanceStage(); scene.advanceStage();
  assert.equal(restarts.length, 1); assert.equal(restarts[0].stage, 2);
  assert.equal(restarts[0].health, 40); assert.equal(restarts[0].stats.damage, 2.2);
  assert.equal(restarts[0].weapon, 'rocket-launcher'); assert.equal(restarts[0].troops, 0);
});
test('stage two offers rewards; final victory and defeat start a fresh campaign', () => {
  const second = sceneForStage(2); second.scene.completeStage(); second.scene.selectBonus('troop'); second.scene.advanceStage();
  assert.equal(second.restarts[0].stage, 3); assert.equal(second.restarts[0].troops, 1);
  const final = sceneForStage(3); final.scene.completeStage(); assert.equal(final.scene.bonusCards.length, 0);
  final.scene.selectBonus('damage'); final.scene.advanceStage(); assert.deepEqual(final.restarts, [{ started: true, difficulty: 'normal' }]);
  const lost = sceneForStage(2); lost.scene.isGameOver = true; lost.scene.advanceStage(); assert.deepEqual(lost.restarts, [{ started: true, difficulty: 'normal' }]);
});


test('lane strikes hit either squad member only in the marked lane and clear their warnings', () => {
  for (const [playerX, troopX, expectedHits] of [[100, 150, 0], [400, 150, 1], [100, 400, 1], [799, 750, 0]]) {
    const { scene } = sceneForStage(3); let hits = 0;
    Object.assign(scene, {
      scale: { width: 800 }, player: { x: playerX, y: 680 },
      troopSystem: { getTroops: () => [{ x: troopX, y: 730 }] },
      boss: { attackLane: 1, attackProgress: 0, windupDuration: 1400 },
      tweens: { add() {} }, cameras: { main: { shake() {} } }, damageSquad: () => hits++,
    });
    scene.updateLaneAttack('warning');
    const warning = scene.bossLaneWarning;
    assert.equal(warning.x, 400);
    scene.boss.attackLane = 2;
    scene.updateLaneAttack('strike');
    assert.equal(hits, expectedHits);
    assert.equal(warning.destroyed, true);
    assert.equal(scene.bossLaneWarning, undefined);
    assert.equal(scene.bossAttackLane, undefined);
    assert.equal(scene.bossWarningText, undefined);
    scene.updateLaneAttack('strike'); assert.equal(hits, expectedHits, 'no repeated strike after warning is cleared');
  }
});


test('later-stage enemies actually survive damage that kills opening-stage grunts', () => {
  const { Enemy } = load('src/entities/Enemy.ts');
  const scene = bossScene(); scene.time.delayedCall = () => {};
  const opening = new Enemy(scene, 400, 0, 'grunt', 1);
  const city = new Enemy(scene, 400, 0, 'grunt', 2);
  const factory = new Enemy(scene, 400, 0, 'grunt', 3);
  assert.equal(opening.takeDamage(2), true);
  assert.equal(city.takeDamage(2), false);
  assert.equal(factory.takeDamage(2), false);
  assert.equal(city.takeDamage(1), true);
  assert.equal(factory.takeDamage(2), false);
  assert.equal(factory.takeDamage(1), true);
});

test('difficulty ramps across stages while preserving an approachable first encounter', () => {
  const { encounterFormation, stageDifficulty } = load('src/data/difficulty.ts');
  const first = encounterFormation(1, 0);
  assert.equal(first.length, 12); assert.ok(first.every(enemy => enemy.type === 'grunt'));
  const totals = [];
  for (const stage of [1, 2, 3]) {
    let totalHealth = 0;
    for (let encounter = 0; encounter < 6; encounter++) {
      const formation = encounterFormation(stage, encounter);
      assert.ok(formation.length <= 40, 'keep crowd size bounded');
      for (const enemy of formation) {
        assert.ok(enemy.x >= 280 && enemy.x <= 520, 'keep hordes in the middle lane');
        assert.ok(enemy.y < 0, 'enemies enter from offscreen');
        totalHealth += stageDifficulty(stage).health[enemy.type];
      }
    }
    totals.push(totalHealth);
  }
  assert.ok(totals[1] > totals[0]); assert.ok(totals[2] > totals[1]);
  assert.ok(stageDifficulty(3).speed > stageDifficulty(2).speed);
  for (const style of ['melee', 'ranged', 'sweep']) {
    const boss = new Boss(bossScene(), style);
    boss.updateCombat(16, 400, 680);
    assert.ok(boss.velocity.y >= 60, 'boss should approach before a long free-fire window');
  }
});

test('endless entry requires campaign victory and preserves survivors while resetting its score', () => {
  const early = sceneForStage(2); early.scene.stageFinished = true; early.scene.enterEndless();
  assert.equal(early.restarts.length, 0);
  const final = sceneForStage(3); final.scene.enterEndless(); assert.equal(final.restarts.length, 0);
  final.scene.completeStage(); final.scene.enterEndless(); final.scene.enterEndless();
  assert.equal(final.restarts.length, 1);
  assert.deepEqual(final.restarts[0], { started: true, difficulty: 'normal', kills: 0, bossesDefeated: 0, stage: 1, endlessRound: 1, weapon: 'rocket-launcher',
    troops: 0, health: 40, score: 0, stats: { damage: 2, fireRate: 250 }, weaponLevels: { pistol: 1 } });
});

test('endless round three loops onward with exactly one bonus and retains survival score', () => {
  const run = sceneForStage(3); run.scene.endlessRound = 3;
  run.scene.completeStage(); assert.equal(run.scene.bonusCards.length, 3);
  run.scene.selectBonus('fire-rate'); run.scene.advanceStage(); run.scene.advanceStage();
  assert.equal(run.restarts.length, 1); const result = run.restarts[0];
  assert.equal(result.stage, 1); assert.equal(result.endlessRound, 4); assert.equal(result.score, 8000);
  assert.equal(result.health, 40); assert.equal(result.stats.fireRate, 250 / 1.1); assert.equal(result.stats.damage, 2);
});

test('personal records persist independently and survive corrupt or unavailable storage', () => {
  const { readSurvivalBest, saveSurvivalBest } = load('src/data/survival.ts');
  let data = null;
  const storage = { getItem: () => data, setItem: (_key, value) => { data = value; } };
  assert.deepEqual(plain(readSurvivalBest(storage)), { wave: 0, score: 0 });
  saveSurvivalBest(12, 5000, storage); saveSurvivalBest(3, 6000, storage);
  assert.deepEqual(plain(readSurvivalBest(storage)), { wave: 12, score: 6000 });
  saveSurvivalBest(14, 2000, storage);
  assert.deepEqual(plain(readSurvivalBest(storage)), { wave: 14, score: 6000 });
  data = '{broken'; assert.equal(readSurvivalBest(storage).score, 0);
  data = '{"wave":-1,"score":"9999"}'; assert.deepEqual(plain(readSurvivalBest(storage)), { wave: 0, score: 0 });
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.deepEqual(plain(saveSurvivalBest(7, 700, blocked)), { wave: 7, score: 700 });
});

test('endless scaling increases durability without unbounded crowd size or movement speed', () => {
  const { stageDifficulty, encounterFormation } = load('src/data/difficulty.ts');
  const { nextEndlessRound } = load('src/data/survival.ts');
  assert.equal(nextEndlessRound({ endlessRound: 100, score: 123 }).endlessRound, 101);
  assert.equal(nextEndlessRound({ endlessRound: 100, score: 123 }).score, 123);
  assert.ok(stageDifficulty(1, 10).health.tank > stageDifficulty(3, 1).health.tank);
  assert.ok(stageDifficulty(1, 1000).speed < 2.1);
  assert.ok(encounterFormation(1, 5, 1000).length <= 60);
  const normal = new Boss(bossScene(), 'melee'); const endless = new Boss(bossScene(), 'melee', 5);
  assert.ok(endless.maxHealth > normal.maxHealth); assert.equal(endless.windupDuration, normal.windupDuration);
  for (const boss of [normal, endless]) { boss.x = 400; boss.y = 610; boss.updateCombat(16, 400, 680); boss.updateCombat(boss.windupDuration, 400, 680); }
  assert.ok(endless.recovery < normal.recovery);
});

test('weapon pickups unlock, upgrade only the equipped weapon, and cap at level three', () => {
  const { collectWeapon, weaponDropChoices, weaponRewardLabel } = load('src/data/weapons.ts');
  const initial = { pistol: 1 };
  let levels = collectWeapon(initial, 'pistol', 'machine-gun');
  assert.equal(levels['machine-gun'], 1); assert.equal(initial['machine-gun'], undefined);
  assert.equal(weaponRewardLabel(levels, 'machine-gun', 'machine-gun'), 'UPGRADE TO LV 2');
  levels = collectWeapon(levels, 'machine-gun', 'machine-gun');
  levels = collectWeapon(levels, 'machine-gun', 'shotgun');
  levels = collectWeapon(levels, 'shotgun', 'machine-gun');
  assert.equal(levels['machine-gun'], 2, 'switching back preserves earned level');
  levels = collectWeapon(levels, 'machine-gun', 'machine-gun');
  levels = collectWeapon(levels, 'machine-gun', 'machine-gun');
  assert.equal(levels['machine-gun'], 3);
  assert.ok(!weaponDropChoices(levels, 'machine-gun').includes('machine-gun'));
  assert.ok(weaponDropChoices(levels, 'shotgun').includes('machine-gun'));
  assert.equal(weaponRewardLabel(levels, 'shotgun', 'machine-gun'), 'SWITCH • LV 3');
  assert.equal(weaponRewardLabel(levels, 'shotgun', 'rocket-launcher'), 'NEW WEAPON • LV 1');
});

test('weapon levels improve their signature behavior without changing base definitions or old shots', () => {
  const { WEAPONS, weaponProfile } = load('src/data/weapons.ts');
  for (const id of ['machine-gun', 'shotgun', 'rocket-launcher']) {
    const first = weaponProfile(id, { [id]: 1 }); const third = weaponProfile(id, { [id]: 3 });
    assert.ok(third.damage > first.damage);
    if (id === 'machine-gun') { assert.equal(first.interval, 210); assert.equal(third.interval, 155); }
    if (id === 'shotgun') { assert.equal(third.angles.length, 7); assert.ok(Math.abs(third.angles[0]) > Math.abs(first.angles[0])); }
    if (id === 'rocket-launcher') { assert.equal(first.splash, 95); assert.equal(third.splash, 135); }
    assert.equal(weaponProfile(id, { [id]: 1 }).interval, WEAPONS[id].interval);
  }
});

test('earned levels carry into the next campaign stage and endless rounds, then reset on new campaign', () => {
  for (const [stage, endless] of [[1, 0], [3, 3]]) {
    const run = sceneForStage(stage); run.scene.endlessRound = endless;
    run.scene.weaponLevels = { pistol: 1, 'machine-gun': 3, shotgun: 2 };
    run.scene.completeStage(); run.scene.selectBonus('damage'); run.scene.advanceStage();
    assert.deepEqual(run.restarts[0].weaponLevels, { pistol: 1, 'machine-gun': 3, shotgun: 2 });
    assert.notEqual(run.restarts[0].weaponLevels, run.scene.weaponLevels);
  }
  const final = sceneForStage(3); final.scene.weaponLevels = { pistol: 1, shotgun: 3 };
  final.scene.completeStage(); final.scene.enterEndless(); assert.equal(final.restarts[0].weaponLevels.shotgun, 3);
  const lost = sceneForStage(1); lost.scene.isGameOver = true; lost.scene.weaponLevels = { shotgun: 3 };
  lost.scene.advanceStage(); assert.deepEqual(lost.restarts, [{ started: true, difficulty: 'normal' }]);
  assert.deepEqual(plain(new GameScene().weaponLevels), { pistol: 1 });
});

test('fire-rate reward stacks and speeds up every weapon level without restoring health', () => {
  const { weaponProfile } = load('src/data/weapons.ts');
  const { nextEndlessRound } = load('src/data/survival.ts');
  const carry = { stage: 1, health: 30, stats: { fireRate: 250, damage: 1 } };
  const first = nextStage(carry, 'fire-rate');
  const second = nextStage(first, 'fire-rate');
  assert.equal(second.health, 30);
  assert.equal(second.stats.fireRate, 250 / 1.1 / 1.1);
  assert.equal(nextEndlessRound(second).stats.fireRate, second.stats.fireRate);
  for (const id of ['pistol', 'machine-gun', 'shotgun', 'rocket-launcher']) {
    for (const level of [1, 2, 3]) {
      const base = weaponProfile(id, { [id]: level }).interval;
      const interval = base * first.stats.fireRate / 250;
      assert.ok(Math.abs(base / interval - 1.1) < 0.000001);
    }
  }
});

test('new runs reset combat progress and direct endless has a consistent starter loadout', () => {
  const { freshRun } = load('src/data/run.ts');
  assert.deepEqual(plain(freshRun('hard')), { started: true, difficulty: 'hard' });
  const endless = freshRun('normal', true);
  assert.equal(endless.endlessRound, 1); assert.equal(endless.health, 100); assert.equal(endless.score, 0);
  assert.equal(endless.weaponLevels['machine-gun'], 2); assert.equal(endless.troops, 4);
  endless.weaponLevels['machine-gun'] = 3;
  assert.equal(freshRun('normal', true).weaponLevels['machine-gun'], 2);
});

test('hard bosses have more health and shorter recovery without shortening dodge windows', () => {
  for (const style of ['melee', 'ranged', 'sweep']) {
    const normal = new Boss(bossScene(), style, 0, 'normal');
    const hard = new Boss(bossScene(), style, 0, 'hard');
    assert.ok(hard.maxHealth > normal.maxHealth); assert.equal(hard.windupDuration, normal.windupDuration);
    for (const boss of [normal, hard]) {
      boss.x = 400; boss.y = style === 'melee' ? 610 : 400;
      boss.updateCombat(16, 400, 680); boss.updateCombat(boss.windupDuration, 400, 680);
    }
    assert.ok(hard.recovery < normal.recovery);
  }
});

test('easy, normal and hard records are separate and paused update cannot advance combat', () => {
  const { readSurvivalBest, saveSurvivalBest } = load('src/data/survival.ts');
  const values = new Map(); const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  saveSurvivalBest(30, 9000, storage, 'easy');
  assert.equal(readSurvivalBest(storage, 'easy').score, 9000);
  saveSurvivalBest(12, 5000, storage, 'normal'); saveSurvivalBest(6, 1000, storage, 'hard');
  assert.equal(readSurvivalBest(storage, 'normal').score, 5000);
  assert.equal(readSurvivalBest(storage, 'hard').score, 1000);
  const scene = new GameScene(); scene.menuOpen = true;
  scene.update(999999, 16); assert.equal(scene.stageElapsed, 0);
});

test('difficulty and result counters carry through stages and reset when entering endless', () => {
  const run = sceneForStage(1); run.scene.difficulty = 'hard'; run.scene.kills = 42; run.scene.bossesDefeated = 1;
  run.scene.completeStage(); run.scene.selectBonus('damage'); run.scene.advanceStage();
  assert.equal(run.restarts[0].difficulty, 'hard'); assert.equal(run.restarts[0].kills, 42);
  assert.equal(run.restarts[0].bossesDefeated, 1); assert.equal(run.restarts[0].started, true);
  const final = sceneForStage(3); final.scene.kills = 300; final.scene.bossesDefeated = 3;
  final.scene.completeStage(); final.scene.enterEndless();
  assert.equal(final.restarts[0].kills, 0); assert.equal(final.restarts[0].bossesDefeated, 0);
});


test('easy bosses are weaker with longer recovery across all attack styles', () => {
  for (const style of ['melee', 'ranged', 'sweep']) {
    const easy = new Boss(bossScene(), style, 0, 'easy');
    const normal = new Boss(bossScene(), style, 0, 'normal');
    assert.ok(easy.maxHealth < normal.maxHealth);
    assert.equal(easy.windupDuration, normal.windupDuration);
    for (const boss of [easy, normal]) {
      boss.x = 400; boss.y = style === 'melee' ? 610 : 400;
      boss.updateCombat(16, 400, 680); boss.updateCombat(boss.windupDuration, 400, 680);
    }
    assert.ok(easy.recovery > normal.recovery);
  }
});

test('difficulty menu cycles through all modes and starts the selected difficulty', () => {
  const scene = new GameScene();
  let actions;
  scene.menu = (_title, _detail, buttons) => { actions = buttons; };
  let started;
  scene.startRun = (endless, difficulty) => { started = { endless, difficulty }; };
  scene.showStartMenu('easy');
  for (const mode of ['EASY', 'NORMAL', 'HARD', 'EASY']) {
    assert.ok(actions[0].label.includes(mode));
    actions[1].run(); assert.equal(started.difficulty, mode.toLowerCase());
    actions[0].run();
  }
});


test('touch follows fast swipes immediately without queued movement and preserves keyboard speed', () => {
  const { Player } = load('src/entities/Player.ts');
  const player = Object.create(Player.prototype);
  Object.assign(player, { x: 400, y: 680, scene: { scale: { width: 800 } }, moveSpeed: 400,
    cursors: { left: {}, right: {} }, wasd: { left: {}, right: {} }, setVelocityX(x) { this.vx = x; } });
  player.body = { reset(x,y) { player.x = x; player.y = y; } };
  player.setTouchTarget(700); assert.equal(player.x, 700); assert.equal(player.vx, 0);
  player.setTouchTarget(100); assert.equal(player.x, 100); assert.equal(player.y, 680);
  player.setTouchTarget(900); assert.equal(player.x, 776);
  player.setTouchTarget(-50); assert.equal(player.x, 24);
  player.setTouchTarget(); player.update(); assert.equal(player.vx, 0); assert.equal(player.x, 24);
  player.cursors.left.isDown = true; player.update(); assert.equal(player.vx, -400);
});

test('touch pad handles scaling, extra fingers, cancellation, bonuses, and cleanup', () => {
  const elements = [];
  const app = { append(item) { this.child = item; } };
  const listeners = new Map();
  const document = { createElement() {
    const el = { children: [], classList: { add() {}, remove() {} }, append(...items) { this.children.push(...items); },
      setAttribute() {}, setPointerCapture(id) { this.captured = id; }, hasPointerCapture(id) { return this.captured === id; },
      releasePointerCapture() { this.captured = undefined; }, getBoundingClientRect() { return { width: 400 }; }, remove() { this.removed = true; } };
    elements.push(el); return el;
  }, getElementById(id) { assert.equal(id, 'app'); return app; }, body: { append() {} } };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, 'src/ui/touchControls.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText, { exports, document, window: { addEventListener: (key, fn) => listeners.set(key, fn), removeEventListener: key => listeners.delete(key) } });
  let target, paused = false, advanced = false;
  const state = { blocked: false, choosing: false };
  const controls = exports.createTouchControls({ position: () => 400, move: x => target = x, state: () => state,
    pause: () => paused = true, bonus: value => state.selected = value, next: () => advanced = true, unlockAudio() {} });
  assert.equal(app.child, elements[0]);
  const rootEl = elements[0]; const [pause, pad, rewards, next] = rootEl.children;
  const event = (id, x) => ({ pointerId: id, clientX: x, button: 0, preventDefault() {} });
  pad.onpointerdown(event(1, 100)); pad.onpointermove(event(1, 150)); assert.equal(target, 500);
  pad.onpointerdown(event(2, 100)); pad.onpointermove(event(2, 300)); assert.equal(target, 500);
  pad.onpointermove(event(1, 1000)); assert.equal(target, 776);
  pad.onpointercancel(event(1, 1000)); assert.equal(target, undefined);
  pad.onpointermove(event(1, 200)); assert.equal(target, undefined);
  pad.onpointerdown(event(3, 100)); pad.onpointermove(event(3, 150)); pause.onclick(); assert.equal(target, undefined); assert.ok(paused);
  state.choosing = true; controls.refresh(); assert.equal(pad.hidden, true); assert.equal(next.disabled, true);
  rewards.children[1].onclick(); assert.equal(state.selected, 'troop'); assert.equal(next.disabled, false);
  next.onclick(); assert.ok(advanced);
  controls.destroy(); assert.ok(rootEl.removed); assert.equal(listeners.size, 0);
});


test('touch cleanup is safe after Phaser destroys the player physics body', () => {
  const { Player } = load('src/entities/Player.ts');
  const player = Object.create(Player.prototype);
  player.body = undefined;
  player.setVelocityX = () => { throw new Error('Destroyed physics body accessed'); };
  assert.doesNotThrow(() => player.setTouchTarget());
});


test('enraging never shortens an attack warning already in progress on any difficulty', () => {
  for (const difficulty of ['easy', 'normal', 'hard']) for (const style of ['melee', 'ranged', 'sweep']) {
    const boss = new Boss(bossScene(), style, 0, difficulty);
    boss.x = 400; boss.y = style === 'melee' ? 610 : 400;
    assert.equal(boss.updateCombat(16, 400, 680), 'warning');
    const duration = boss.windupDuration;
    boss.updateCombat(duration / 2, 400, 680);
    boss.takeDamage(Math.ceil(boss.maxHealth * 0.55));
    assert.equal(boss.enraged, true); assert.equal(boss.windupDuration, duration);
    assert.equal(boss.updateCombat(duration / 2 - 1, 400, 680), undefined);
    assert.equal(boss.updateCombat(1, 400, 680), 'strike');
    assert.ok(boss.windupDuration < duration);
  }
});

test('dense explosion bursts cap decorative objects and recover capacity after destruction', () => {
  const { combatBurst, effectBudget } = load('src/visuals/combat.ts');
  const sparks = [];
  const scene = { add: { rectangle() { const spark = ui(); spark.once = (_event, fn) => { spark.cleanup = fn; return spark; }; sparks.push(spark); return spark; } }, tweens: { add() {} } };
  for (let i = 0; i < 1000; i++) combatBurst(scene, 0, 0, 0xffffff, true);
  assert.equal(sparks.length, 80); assert.equal(effectBudget(scene).active, 80);
  sparks.forEach(spark => spark.cleanup());
  assert.equal(effectBudget(scene).active, 0);
  combatBurst(scene, 0, 0, 0xffffff, true); assert.equal(effectBudget(scene).active, 10);
});


test('shotgun upgrades add symmetric pellets across increasingly wide spreads', () => {
  const { weaponProfile } = load('src/data/weapons.ts');
  for (const level of [1, 2, 3]) {
    const profile = weaponProfile('shotgun', { shotgun: level });
    assert.equal(profile.angles.length, level * 2 + 1);
    assert.equal(profile.angles[level], 0);
    for (let i = 0; i < level; i++) assert.equal(profile.angles[i], -profile.angles[profile.angles.length - 1 - i]);
    assert.equal(profile.damage, [2, 2.2, 2.4][level - 1]); assert.equal(profile.interval, 750); assert.equal(profile.range, 430);
  }
});


test('automatic weapon pickup applies once and pending weapons survive stage transitions', () => {
  const scene = new GameScene(); const applied = [];
  scene.applyUpgrade = id => applied.push(id);
  const weapon = { active: true, upgradeId: 'shotgun', destroy() { this.active = false; } };
  const troop = { active: true, upgradeId: 'add-troop', destroy() { this.active = false; } };
  scene.upgradeCards = { getChildren: () => [weapon, troop] };
  scene.collectPendingWeapons(); scene.collectPendingWeapons(); scene.collectUpgradeCard(weapon);
  assert.deepEqual(applied, ['shotgun']); assert.equal(troop.active, true);
});


test('weapon action frames recover after firing and muzzle positions match barrel lengths', () => {
  const { weaponAnimation, weaponMuzzle, WEAPON_LENGTH, WEAPON_SCALE } = load('src/visuals/weapons.ts');
  assert.equal(weaponAnimation('shotgun', 200).texture, 'held-shotgun-action');
  assert.equal(weaponAnimation('shotgun', 400).texture, 'held-shotgun');
  assert.equal(weaponAnimation('pistol', 30).texture, 'held-pistol-action');
  assert.equal(weaponAnimation('pistol', 100).texture, 'held-pistol');
  for (const id of Object.keys(WEAPON_LENGTH)) {
    assert.equal(weaponAnimation(id, -1000).recoil, 0);
    assert.equal(weaponAnimation(id, 1200).recoil, 0);
    assert.equal(weaponMuzzle(400, 680, id).y, 680 - 52 - WEAPON_LENGTH[id] * WEAPON_SCALE);
  }
});


test('balanced weapon roles and percentage damage rewards work across every weapon level', () => {
 const { weaponProfile } = load('src/data/weapons.ts');
 const expected = { pistol: [1,1,1], 'machine-gun': [1,1.1,1.2], shotgun: [2,2.2,2.4], 'rocket-launcher': [8,9,10] };
 const bonus = nextStage({stage:1}, 'damage');
 assert.equal(bonus.stats.damage, 1.1);
 for (const [id, damages] of Object.entries(expected)) for (let level=1; level<=3; level++) {
   assert.equal(weaponProfile(id, {[id]:level}).damage, damages[level-1]);
   assert.equal(weaponProfile(id, {[id]:level}, bonus.stats.damage).damage, Number((damages[level-1]*1.1).toFixed(2)));
 }
 assert.equal(weaponProfile('machine-gun', {'machine-gun':2}).interval, 180);
 assert.equal(weaponProfile('rocket-launcher', {}).interval, 1250);
});

const { battlefieldHeight } = load('src/ui/battlefieldSize.ts');
test('portrait battlefield uses available phone height with a longer approach and stable desktop size', () => {
  assert.equal(battlefieldHeight(390, 844, true), 1600);
  assert.equal(battlefieldHeight(430, 932, true), 1615);
  assert.equal(battlefieldHeight(320, 568, true), 1260);
  assert.equal(battlefieldHeight(844, 390, true), 900);
  assert.equal(battlefieldHeight(390, 844, false), 900);
  assert.equal(battlefieldHeight(320, 2000, true), 1800);
  const extraDistance = battlefieldHeight(390, 844, true) - 900;
  assert.ok(extraDistance / 70 > 3); // More than three extra seconds at 70 units/second.
});

test('392 by 852 portrait fits the HUD and long road without stretching, including safe areas', () => {
  for (const inset of [0, 93]) {
    const availableHeight = 852 - inset;
    const height = battlefieldHeight(392, availableHeight, true);
    const scale = Math.min(392 / 800, (availableHeight - 64) / height);
    assert.ok(800 * scale >= 391);
    assert.ok(height * scale + 64 <= availableHeight + 0.01);
    assert.ok(height > 1200);
  }
});

test('resizing a short battlefield moves the squad down and redraws the full road', () => {
  const art = load('src/visuals/battlefield.ts');
  const original = art.drawDesertRoad;
  let redrawn = 0;
  art.drawDesertRoad = () => redrawn++;
  try {
    const scene = new GameScene();
    const actor = y => { const a = { x: 400, y }; a.body = { reset(x, nextY) { a.x = x; a.y = nextY; } }; return a; };
    const troop = actor(716);
    scene.player = actor(680);
    scene.troopSystem = { getTroops: () => [troop] };
    scene.scale = { height: 900, resize(w, h) { assert.equal(w, 800); this.height = h; } };
    scene.physics = { world: { setBounds(x, y, w, h) { assert.equal(h, 1608); } } };
    scene.cameras = { main: { setSize(w, h) { assert.equal(h, 1608); } } };
    let destroyed = 0;
    scene.children = { getByName: () => ({ destroy() { destroyed++; } }) };
    scene.resizeBattlefield(1608);
    assert.equal(scene.player.y, 1388);
    assert.equal(troop.y, 1424);
    assert.equal(redrawn, 1);
    assert.equal(destroyed, 2);
    scene.resizeBattlefield(1608);
    assert.equal(redrawn, 1);
  } finally { art.drawDesertRoad = original; }
});
