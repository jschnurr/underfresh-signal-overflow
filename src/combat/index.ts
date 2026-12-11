export * from './constants.js';
export {
  type AddItemResult,
  type CombatItemContext,
  type CombatItemUseResult,
  type DropItemResult,
  type InventoryMutationErrorReason,
  addItemToInventory,
  dropInventoryItem,
  healPlayerHp,
  isTechOrChaosEnemy,
  useCombatItem,
} from './inventory.js';
export {
  type BluePlatform,
  type PlayerShot,
  type SoulPhysicsState,
  type SoulStepResult,
  clampDeltaSec,
  clampSoulToBoard,
  clampValue,
  createSoulPhysicsState,
  getSoulBoardBounds,
  readDirectionalInput,
  stepSoulPhysics,
} from './soulPhysics.js';
export {
  type BulletSimulationState,
  type BulletStepContext,
  type BulletStepResult,
  type CombatBullet,
  computeDirectHitDamage,
  createBulletSimulationState,
  getKarmaDrainIntervalTicks,
  isArmorKarmaResistant,
  rectIntersectsBullet,
  resolveIncomingDirection,
  stepBullets,
  toPublicBulletEntity,
} from './bullets.js';
export {
  type FightBarRuntime,
  type FightBarStepResult,
  computeMultiBarPoints,
  computeSingleBarScore,
  createFightBarRuntime,
  getActiveReticleX,
  stepFightBar,
} from './fightBar.js';
export {
  type ActResolutionContext,
  type ActResolutionOutcome,
  ENCOUNTERS,
  type GeneratedWave,
  applyEnemyDamage,
  generateEncounterWave,
  getAvailableActOptions,
  getEnemyPhaseHpFloor,
  hasPolaroidKeepsake,
  resolveActAction,
} from './encounters.js';
export {
  BattleEngine,
  type ExtendedBattleSnapshot,
  type SubmenuOptionView,
  cubicEaseOut,
} from './BattleEngine.js';
