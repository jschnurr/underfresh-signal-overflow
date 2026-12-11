import { MAX_INVENTORY_SLOTS } from '../engine/constants.js';
import { validatePorchDiscovery } from '../lore/dadJokes.js';
import { evaluateEnding } from '../lore/endings.js';
import type {
  CollectibleId,
  EndingId,
  ItemId,
  RoomId,
  SaveData,
  SfxId,
  ShadeWord,
  TapeId,
  Vec2,
} from '../types/game.js';
import type { EndingClimaxOutcome } from '../types/lore.js';
import type {
  BoomboxTuneResult,
  DialogueTrigger,
  EncounterTrigger,
  WorldInteractable,
} from '../types/world.js';
import { FM_MAX_MHZ, FM_MIN_MHZ } from './constants.js';
import { isAtAlleyConePosition } from './rooms.js';

export interface InteractableActivationResult {
  dialogueTrigger?: DialogueTrigger | undefined;
  encounterTrigger?: EncounterTrigger | undefined;
  saveStarTriggered?: boolean | undefined;
  dadHangoutTrigger?: boolean | undefined;
  collectibleGranted?: CollectibleId | undefined;
  tapeUnlocked?: TapeId | undefined;
  endingTriggered?: EndingId | undefined;
  sfxEvents: SfxId[];
  shadeEvent?: ShadeWord | undefined;
}

export interface BoomboxTuneExecution {
  result: BoomboxTuneResult;
  clampedFreq: number;
  discoveredNow: boolean;
}

export function clampFmFrequency(freqFm: number): number {
  if (!Number.isFinite(freqFm)) {
    return FM_MIN_MHZ;
  }
  const bounded = Math.min(FM_MAX_MHZ, Math.max(FM_MIN_MHZ, freqFm));
  return Math.round(bounded * 10) / 10;
}

export function stepFmFrequency(currentFreqFm: number, deltaMhz: number): number {
  const safeBase = clampFmFrequency(currentFreqFm);
  if (!Number.isFinite(deltaMhz)) {
    return safeBase;
  }
  return clampFmFrequency(safeBase + deltaMhz);
}

export function unlockTapeId(save: SaveData, tapeId: TapeId): TapeId | undefined {
  if (!save.unlockedTapes.includes(tapeId)) {
    save.unlockedTapes.push(tapeId);
    return tapeId;
  }
  return undefined;
}

type BagGrantOutcome = 'already' | 'granted' | 'bag_full';

function tryGrantInventoryItem(
  save: SaveData,
  itemId: ItemId,
  pickupFlag: string,
  uniqueInInventory: boolean,
): BagGrantOutcome {
  if (save.flags[pickupFlag] === true) {
    return 'already';
  }
  if (uniqueInInventory && save.inventory.includes(itemId)) {
    save.flags[pickupFlag] = true;
    return 'already';
  }
  if (save.inventory.length >= MAX_INVENTORY_SLOTS) {
    return 'bag_full';
  }
  save.inventory.push(itemId);
  save.flags[pickupFlag] = true;
  return 'granted';
}

export function executeBoomboxTune(
  freqFm: number,
  roomId: RoomId,
  playerPos: Vec2,
  save: SaveData,
): BoomboxTuneExecution {
  const clampedFreq = clampFmFrequency(freqFm);
  const hasCassetteNote =
    Boolean(save.flags.clue1CassetteNote) ||
    save.collectibles.includes('COLLECT_CASSETTE_VOL3_NOTE');
  const hasNpcWhispers =
    Boolean(save.flags.clue2AlphysFm) || Boolean(save.flags.clue3GenoPorchlight);
  const atAlleyCone = isAtAlleyConePosition(roomId, playerPos);

  const discovery = validatePorchDiscovery({
    method: 'BOOMBOX_TUNE',
    frequencyMhz: clampedFreq,
    hasCassetteNote,
    hasNpcWhispers,
    atAlleyCone,
  });

  if (discovery.unlocked) {
    save.dadState.discovered = true;
    save.flags.porchUnlocked = true;
    unlockTapeId(save, 'TAPE_05_PORCH_LIGHT');
    save.activeTapeId = 'TAPE_05_PORCH_LIGHT';
  }

  return {
    result: {
      unlocked: discovery.unlocked,
      messageId: discovery.message,
      sfxEvents: [...discovery.sfxEvents],
      shadeEvent: discovery.shadeWord,
    },
    clampedFreq,
    discoveredNow: discovery.unlocked,
  };
}

function resolveClimaxOutcomeFromFlags(save: SaveData): EndingClimaxOutcome {
  if (save.flags.porchRememberedInClimax === true) {
    return 'PORCH_REMEMBERED';
  }
  if (save.flags.climaxTrueFreshSurge === true || save.maskCrack >= 4) {
    return 'TRUE_FRESH_SURGE';
  }
  if (save.flags.climaxFought === true) {
    return 'FIGHT';
  }
  return 'MERCY';
}

const ITEM_PICKUP_MAP: Readonly<Record<string, { itemId: ItemId; flag: string; unique: boolean }>> =
  {
    snowdin_grillby: {
      itemId: 'ITEM_NEON_FIZZ',
      flag: 'pickup_snowdin_fizz',
      unique: false,
    },
    alley_cloudy_shades_crate: {
      itemId: 'ARMOR_CLOUDY_SHADES',
      flag: 'pickup_alley_cloudy_shades',
      unique: true,
    },
    alley_neon_spray_crate: {
      itemId: 'WEAPON_NEON_SPRAY',
      flag: 'pickup_alley_neon_spray',
      unique: true,
    },
    alley_boombox_deck_pickup: {
      itemId: 'WEAPON_BOOMBOX_DECK',
      flag: 'pickup_alley_boombox_deck',
      unique: true,
    },
    alley_dumpster: {
      itemId: 'ITEM_RAD_POP',
      flag: 'pickup_alley_dumpster',
      unique: false,
    },
  };

export function activateWorldInteractable(
  item: WorldInteractable,
  roomId: RoomId,
  playerPos: Vec2,
  cameraPos: Vec2,
  save: SaveData,
): InteractableActivationResult {
  const sfxEvents: SfxId[] = [];
  const anchorScreenY = Math.round(playerPos.y - cameraPos.y);
  const speaker = item.speaker ?? 'NARRATOR';

  if (item.kind === 'SAVE_STAR') {
    save.hp = save.maxHp;
    save.roomId = roomId;
    save.x = playerPos.x;
    save.y = playerPos.y;
    sfxEvents.push('SFX_SAVE_STAR');
    return {
      saveStarTriggered: true,
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_save_crib',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'RAD!',
    };
  }

  if (item.kind === 'COLLECTIBLE') {
    let collectibleGranted: CollectibleId | undefined;
    if (item.collectibleId !== undefined && !save.collectibles.includes(item.collectibleId)) {
      save.collectibles.push(item.collectibleId);
      collectibleGranted = item.collectibleId;
    }

    if (item.collectibleId === 'COLLECT_CASSETTE_VOL3_NOTE') {
      save.flags.clue1CassetteNote = true;
      const keyStatus = tryGrantInventoryItem(
        save,
        'KEY_CASSETTE_VOL_3',
        'pickup_crib_cassette_vol3',
        true,
      );
      if (keyStatus === 'granted') {
        sfxEvents.push('SFX_EQUIP');
      }
    } else if (item.collectibleId === 'COLLECT_SMOOCH_LOG') {
      const logStatus = tryGrantInventoryItem(
        save,
        'KEY_SMOOCH_LOG',
        'pickup_crib_smooch_log',
        true,
      );
      if (logStatus === 'granted') {
        sfxEvents.push('SFX_EQUIP');
      }
    } else if (item.collectibleId === 'COLLECT_SAILOR_MOON_VHS') {
      save.flags.clue2AlphysFm = true;
    } else if (item.collectibleId === 'COLLECT_FURBY_SHRINE') {
      sfxEvents.push('SFX_FURBY_POP');
    }

    return {
      collectibleGranted,
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_crib_calendar',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: item.collectibleId === 'COLLECT_PINKIE_DECAL' ? 'RAD!' : undefined,
    };
  }

  if (item.kind === 'FURBY') {
    sfxEvents.push('SFX_FURBY_POP');
    const furbyStatus = tryGrantInventoryItem(
      save,
      'ITEM_EXPLOSIVE_FURBY',
      'pickup_crib_furby',
      false,
    );
    if (furbyStatus === 'bag_full') {
      sfxEvents.push('SFX_MENU_CANCEL');
      return {
        dialogueTrigger: {
          scriptId: 'dlg_bag_full',
          speaker: 'NARRATOR',
          anchorScreenY,
        },
        sfxEvents,
        shadeEvent: 'WAIT',
      };
    }
    return {
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_crib_peach',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'COOL',
    };
  }

  if (item.kind === 'BOOMBOX') {
    if (item.id === 'crib_boombox_desk') {
      const boomboxStatus = tryGrantInventoryItem(save, 'KEY_BOOMBOX', 'pickup_crib_boombox', true);
      if (boomboxStatus === 'granted') {
        sfxEvents.push('SFX_EQUIP');
      }
    }
    sfxEvents.push('SFX_TAPE_SWAP');
    return {
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_crib_boombox',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'YOLO',
    };
  }

  if (item.kind === 'CASSETTE_BEACON') {
    sfxEvents.push('SFX_POOF');
    return {
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_cassette_beacon',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'RAD!',
    };
  }

  if (item.kind === 'FANNY_PACK') {
    return {
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_fanny_pack',
        speaker,
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'COOL',
    };
  }

  if (item.kind === 'DAD_PORCH_TRIGGER') {
    return {
      dadHangoutTrigger: true,
      sfxEvents,
      shadeEvent: 'REAL',
    };
  }

  if (item.kind === 'ENDING_PORTAL') {
    if (save.flags.climaxResolved === true) {
      const outcome = resolveClimaxOutcomeFromFlags(save);
      const ending = evaluateEnding({
        climaxOutcome: outcome,
        dadState: save.dadState,
        bonkedCount: save.bonkedCount,
        maskCrack: save.maskCrack,
        visit3Unmasked: save.dadState.hasPolaroid,
      });
      return {
        endingTriggered: ending.id,
        sfxEvents,
        shadeEvent: ending.shadeWord,
      };
    }
    return {
      dialogueTrigger: {
        scriptId: item.dialogueId ?? 'dlg_ending_portal_locked',
        speaker: 'NARRATOR',
        anchorScreenY,
      },
      sfxEvents,
      shadeEvent: 'WAIT',
    };
  }

  // NPC / CHECK handling
  if (item.enemyId !== undefined && save.flags[`defeated_${item.enemyId}`] !== true) {
    let tapeUnlocked: TapeId | undefined;
    if (item.tapeId !== undefined) {
      tapeUnlocked = unlockTapeId(save, item.tapeId);
    }
    sfxEvents.push('SFX_BATTLE_FLASH');
    return {
      encounterTrigger: {
        enemyId: item.enemyId,
        returnRoomId: roomId,
        returnPos: { x: playerPos.x, y: playerPos.y },
        isBoss:
          item.enemyId === 'ENEMY_HYPER_FURBY' ||
          item.enemyId === 'ENEMY_ERROR_SANS' ||
          item.enemyId === 'ENEMY_TRUE_FRESH',
      },
      tapeUnlocked,
      sfxEvents,
      shadeEvent: item.enemyId === 'ENEMY_ERROR_SANS' ? 'YIKES' : 'WHAT',
    };
  }

  let tapeUnlocked: TapeId | undefined;
  let shadeEvent: ShadeWord | undefined;
  let scriptId = item.dialogueId ?? 'dlg_fanny_pack';

  if (item.id === 'snowdin_papyrus') {
    save.flags.lorePurist = true;
    shadeEvent = 'COOL';
  } else if (item.id === 'snowdin_alphys_monitor' || item.id === 'alley_concrete_poster') {
    save.flags.clue2AlphysFm = true;
  } else if (item.id === 'alley_alphys') {
    save.flags.clue2AlphysFm = true;
    if (item.tapeId !== undefined) {
      tapeUnlocked = unlockTapeId(save, item.tapeId);
    }
  } else if (item.id === 'savescreen_geno') {
    save.flags.clue3GenoPorchlight = true;
  } else if (item.id === 'antivoid_deleted_ch04_file') {
    save.flags.clue3GenoPorchlight = true;
    if (item.tapeId !== undefined) {
      tapeUnlocked = unlockTapeId(save, item.tapeId);
    }
  } else if (item.id === 'snowdin_undyne') {
    if (save.flags.parappaComboDone === true || save.styleScore >= 200) {
      scriptId = 'dlg_snowdin_undyne_impressed';
      shadeEvent = 'RAD!';
    }
  } else if (item.id === 'porch_folding_chairs') {
    scriptId = save.dadState.visits >= 4 ? 'dlg_porch_chairs_visit4' : 'dlg_porch_chairs';
  }

  const pickupSpec = Object.hasOwn(ITEM_PICKUP_MAP, item.id) ? ITEM_PICKUP_MAP[item.id] : undefined;
  if (pickupSpec !== undefined) {
    const status = tryGrantInventoryItem(
      save,
      pickupSpec.itemId,
      pickupSpec.flag,
      pickupSpec.unique,
    );
    if (status === 'bag_full') {
      sfxEvents.push('SFX_MENU_CANCEL');
      return {
        dialogueTrigger: {
          scriptId: 'dlg_bag_full',
          speaker: 'NARRATOR',
          anchorScreenY,
        },
        tapeUnlocked,
        sfxEvents,
        shadeEvent: 'WAIT',
      };
    }
    if (status === 'granted') {
      sfxEvents.push('SFX_EQUIP');
    }
  }

  return {
    dialogueTrigger: {
      scriptId,
      speaker,
      anchorScreenY,
    },
    tapeUnlocked,
    sfxEvents,
    shadeEvent,
  };
}
