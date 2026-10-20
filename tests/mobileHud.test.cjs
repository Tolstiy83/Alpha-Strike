const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('mobile HUD shows essential stats, boss warning, expires notices and removes itself', () => {
  const element = () => ({
    children: [], textContent: '', hidden: false,
    classList: { toggle() {} }, setAttribute() {},
    append(...items) { this.children.push(...items); },
    prepend(item) { this.children.unshift(item); },
    remove() { this.removed = true; },
  });
  const document = { createElement: element, body: element() };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/ui/mobileHud.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS }
  }).outputText, { document, exports });
  const hud = exports.createMobileHud();
  const root = document.body.children[0];
  const [stats, boss, notice] = root.children;
  hud.update(['75', '4', 'Shotgun Lv 2'], 95, 200, false, 0);
  assert.deepEqual(stats.children.map(cell => cell.children[1].textContent), ['75', '4', 'Shotgun Lv 2']);
  assert.equal(boss.hidden, false);
  assert.equal(boss.children[0].textContent, 'BOSS 95');
  assert.equal(boss.children[1].value, 95);
  assert.equal(boss.children[1].max, 200);
  hud.hit('+1 TROOP', 10);
  hud.update(['75', '5', 'Shotgun Lv 2'], 80, 200, true, 100);
  assert.equal(boss.children[0].textContent, 'MOVE!');
  assert.equal(notice.textContent, '+1 TROOP');
  hud.update(['75', '5', 'Shotgun Lv 2'], 0, 200, false, 1410);
  assert.equal(notice.textContent, '');
  assert.equal(boss.hidden, true);
  hud.destroy();
  assert.equal(root.removed, true);
});
