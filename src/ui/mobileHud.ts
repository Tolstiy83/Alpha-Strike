export function createMobileHud() {
  const root = document.createElement('aside'); root.className = 'mobile-hud';
  root.setAttribute('aria-label', 'Game status');
  const stats = document.createElement('div'); stats.className = 'mobile-stats';
  const values = ['HP', 'TROOPS', 'WEAPON'].map(label => {
    const cell = document.createElement('div');
    const heading = document.createElement('span'); heading.textContent = label;
    const value = document.createElement('strong');
    cell.append(heading, value); stats.append(cell); return value;
  });
  const boss = document.createElement('div'); boss.className = 'mobile-boss'; boss.hidden = true;
  const bossText = document.createElement('strong');
  const bar = document.createElement('progress'); bar.setAttribute('aria-label', 'Boss health');
  boss.append(bossText, bar);
  const notice = document.createElement('div'); notice.className = 'mobile-notice';
  notice.setAttribute('role', 'status');
  root.append(stats, boss, notice); document.body.prepend(root);
  let expires = 0;
  return {
    update(summary: string[], health: number, maxHealth: number, warning: boolean, now: number) {
      values.forEach((value, i) => { if (value.textContent !== summary[i]) value.textContent = summary[i]; });
      boss.hidden = health <= 0;
      const label = warning ? 'MOVE!' : 'BOSS ' + Math.ceil(health);
      if (bossText.textContent !== label) bossText.textContent = label;
      boss.classList.toggle('danger', warning);
      bar.max = maxHealth; bar.value = Math.max(0, health);
      if (expires && now >= expires) { notice.textContent = ''; expires = 0; }
    },
    hit(message: string, now: number) { notice.textContent = message; expires = now + 1400; },
    destroy() { root.remove(); }
  };
}
