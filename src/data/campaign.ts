import type { Difficulty } from './run';
import type { WeaponId, WeaponLevels } from './weapons';

export type StageBonus = 'fire-rate' | 'troop' | 'damage';
export interface StageCarry {
  started?: boolean;
  difficulty?: Difficulty;
  kills?: number;
  bossesDefeated?: number;
  stage?: number;
  endlessRound?: number;
  weapon?: WeaponId;
  weaponLevels?: WeaponLevels;
  troops?: number;
  health?: number;
  score?: number;
  stats?: { fireRate: number; damage: number };
}

export const STAGES = [
  { name: 'Desert road', boss: 'IRON COMMANDER', style: 'melee' },
  { name: 'Ruined city', boss: 'SIEGE BRUTE', style: 'ranged' },
  { name: 'Industrial zone', boss: 'FOUNDRY TYRANT', style: 'sweep' },
] as const;

export function nextStage(carry: StageCarry, bonus: StageBonus): StageCarry | undefined {
  const stage = carry.stage ?? 1;
  if (stage >= STAGES.length && !carry.endlessRound) return;
  return {
    ...carry, stage: stage + 1,
    health: carry.health ?? 100,
    troops: (carry.troops ?? 2) + (bonus === 'troop' ? 1 : 0),
    stats: { fireRate: (carry.stats?.fireRate ?? 250) / (bonus === 'fire-rate' ? 1.1 : 1),
      damage: (carry.stats?.damage ?? 1) * (bonus === 'damage' ? 1.1 : 1) },
  };
}

// These same bounds drive the visible warning and the hit check, including road edges.
export function laneForX(x: number, width: number) {
  return Math.max(0, Math.min(2, Math.floor(x / (width / 3))));
}
export function laneBounds(lane: number, width: number) {
  return { left: lane * width / 3, right: (lane + 1) * width / 3, center: (lane + 0.5) * width / 3 };
}
