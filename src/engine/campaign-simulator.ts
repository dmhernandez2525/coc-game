// Campaign battle simulator: deterministic outcome based on army power vs NPC power.
// All functions are pure: they return new state, never mutate.

import type { TrainedTroop } from '../types/village.ts';
import type { NPCBase } from '../data/npc-bases.ts';
import { getTroop } from '../data/loaders/troop-loader.ts';
import {
  getCampaignBattleConfig,
  calculateCampaignStars,
  calculateCampaignLoot,
} from './campaign-battle.ts';

export interface CampaignBattleResult {
  stars: number;
  destructionPercent: number;
  townHallDestroyed: boolean;
  loot: { gold: number; elixir: number; darkElixir: number } | null;
}

/** Calculate the total combat power of an army. Considers count, level, HP and DPS. */
function calculateArmyPower(army: TrainedTroop[]): number {
  let power = 0;
  for (const troop of army) {
    const data = getTroop(troop.name);
    if (!data) {
      power += troop.count * troop.level * 100;
      continue;
    }
    const levelStats = data.levels.find((l) => l.level === troop.level);
    const hp = (levelStats as { hp?: number } | undefined)?.hp ?? 100;
    const dps = (levelStats as { dps?: number } | undefined)?.dps ?? 10;
    power += troop.count * (hp + dps * 10) * troop.level;
  }
  return power;
}

/** Defensive power contributed by the level's base layout. */
function calculateBaseDefensePower(base: NPCBase | null): number {
  if (!base) return 0;
  return base.buildings
    .filter((b) => b.buildingType === 'defense')
    .reduce((sum, b) => sum + b.level * 120, 0);
}

/**
 * Simulate a campaign battle. Returns a deterministic result based on
 * the player's army power relative to the NPC army power for the level.
 *
 * Power ratio mapping (approximate):
 *   0.0x -> 0% destruction
 *   0.5x -> ~35% destruction
 *   1.0x -> ~60% destruction
 *   1.5x -> ~75% destruction
 *   2.0x -> ~85% destruction
 *   3.25x -> 100% destruction
 */
export function simulateCampaignBattle(
  playerArmy: TrainedTroop[],
  levelNumber: number,
): CampaignBattleResult | null {
  const config = getCampaignBattleConfig(levelNumber);
  if (!config) return null;

  const playerPower = calculateArmyPower(playerArmy);
  // The defending garrison plus the level's base layout resist the attack
  const npcPower = calculateArmyPower(config.npcArmy) + calculateBaseDefensePower(config.npcBase);

  if (playerPower === 0) {
    return { stars: 0, destructionPercent: 0, townHallDestroyed: false, loot: null };
  }

  const ratio = playerPower / Math.max(1, npcPower);

  // Keep the original curve through 2x. Its asymptote previously required
  // 5.89x power for a third star, beyond even four fully upgraded camps.
  // Interpolate the remaining damage to 100% at 3.25x power.
  const damage = ratio <= 2
    ? 1 - Math.exp(-ratio * 0.9)
    : 1 - Math.exp(-1.8) * Math.max(0, (3.25 - ratio) / 1.25);
  const destructionPercent = Math.round(100 * damage);

  // Town Hall is destroyed when player has clear advantage or high destruction
  const townHallDestroyed = destructionPercent >= 70 || ratio >= 1.3;

  const stars = calculateCampaignStars(
    destructionPercent,
    townHallDestroyed,
    config.starThresholds,
  );

  const loot = calculateCampaignLoot(levelNumber, stars);

  return { stars, destructionPercent, townHallDestroyed, loot };
}
