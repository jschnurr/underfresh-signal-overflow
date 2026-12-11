import { describe, expect, it } from 'vitest';
import {
  COLLECTIBLE_IDS,
  ENEMY_IDS,
  ROOM_IDS,
  SFX_ID_SET,
  isShadeWord,
} from '../../../src/engine/constants.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { CHARACTERS, getCharacterProfile } from '../../../src/lore/characters.js';
import { COLLECTIBLES } from '../../../src/lore/items.js';
import type { RoomId } from '../../../src/types/game.js';
import {
  ALLEY_DEAD_END_CONE_POS,
  ROOM_DEFINITIONS,
  SNOWDIN_DEAD_END_CONE_POS,
  WORLD_DIALOGUE_SCRIPTS,
  getRoomDefinition,
  getWorldDialogueScript,
  isAtAlleyConePosition,
  isPositionWalkable,
  rectsOverlap,
} from '../../../src/world/index.js';

describe('Overworld 7 Canonical RoomDefinitions, Warps, Collectibles & Lore Scripts', () => {
  it('defines all 7 canonical RoomIds with >= 20x15 tile dimensions and valid tile grids', () => {
    expect(Object.keys(ROOM_DEFINITIONS).sort()).toEqual([...ROOM_IDS].sort());

    for (const roomId of ROOM_IDS) {
      const room = getRoomDefinition(roomId);
      expect(room.id).toBe(roomId);
      expect(room.tileSize).toBe(32);
      expect(room.widthTiles).toBeGreaterThanOrEqual(20);
      expect(room.heightTiles).toBeGreaterThanOrEqual(15);
      expect(room.widthTiles * room.tileSize).toBeGreaterThanOrEqual(640);
      expect(room.heightTiles * room.tileSize).toBeGreaterThanOrEqual(480);
      expect(room.tiles).toHaveLength(room.heightTiles);
      for (const row of room.tiles) {
        expect(row).toHaveLength(room.widthTiles);
      }
    }
  });

  it('keeps (320, 240), defaultSpawn, and all warp targetSpawns walkable and clear of warps in every room', () => {
    const save = createDefaultSaveData();

    for (const roomId of ROOM_IDS) {
      const room = getRoomDefinition(roomId);
      const center = { x: 320, y: 240 };

      expect(isPositionWalkable(center, room, 0, save)).toBe(true);
      expect(isPositionWalkable(room.defaultSpawn, room, 0, save)).toBe(true);
      expect(isAtAlleyConePosition(roomId, center)).toBe(false);

      for (const warp of room.warps) {
        expect(rectsOverlap({ x: center.x - 10, y: center.y - 10, w: 20, h: 20 }, warp.rect)).toBe(
          false,
        );
        expect(
          rectsOverlap(
            {
              x: room.defaultSpawn.x - 10,
              y: room.defaultSpawn.y - 10,
              w: 20,
              h: 20,
            },
            warp.rect,
          ),
        ).toBe(false);

        const destRoom = getRoomDefinition(warp.targetRoom);
        expect(isPositionWalkable(warp.targetSpawn, destRoom, 0, save)).toBe(true);

        // Verify >= 32 px clearance between targetSpawn and any warp back to origin room
        for (const returnWarp of destRoom.warps) {
          if (returnWarp.targetRoom === roomId) {
            const dx = Math.max(
              returnWarp.rect.x - warp.targetSpawn.x,
              warp.targetSpawn.x - (returnWarp.rect.x + returnWarp.rect.w),
              0,
            );
            const dy = Math.max(
              returnWarp.rect.y - warp.targetSpawn.y,
              warp.targetSpawn.y - (returnWarp.rect.y + returnWarp.rect.h),
              0,
            );
            expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(32);
          }
        }
      }
    }
  });

  it('interconnects all 6 main rooms bidirectionally with zero Dad or collectible gate', () => {
    const mainRooms: readonly RoomId[] = [
      'ROOM_FRESH_CRIB',
      'ROOM_NEON_SNOWDIN',
      'ROOM_CARPET_ALLEY',
      'ROOM_ANTI_VOID',
      'ROOM_SAVE_SCREEN',
      'ROOM_DOODLE_SPHERE',
    ];

    for (const roomId of mainRooms) {
      const room = getRoomDefinition(roomId);
      for (const warp of room.warps) {
        expect(warp.requiredFlag).toBeUndefined();
      }
    }

    const bfsVisited = new Set<RoomId>(['ROOM_FRESH_CRIB']);
    const queue: RoomId[] = ['ROOM_FRESH_CRIB'];
    while (queue.length > 0) {
      const current = queue.shift();
      if (current === undefined) {
        break;
      }
      const room = getRoomDefinition(current);
      for (const warp of room.warps) {
        if (mainRooms.includes(warp.targetRoom) && !bfsVisited.has(warp.targetRoom)) {
          bfsVisited.add(warp.targetRoom);
          queue.push(warp.targetRoom);
        }
      }
    }

    expect([...bfsVisited].sort()).toEqual([...mainRooms].sort());
  });

  it('places all 11 collectibles in exact lore/items.ts rooms and all 5 enemies in the world', () => {
    const foundCollectibles = new Map<string, RoomId>();
    const foundEnemies = new Set<string>();

    for (const roomId of ROOM_IDS) {
      const room = getRoomDefinition(roomId);
      for (const item of room.interactables) {
        if (item.collectibleId !== undefined) {
          expect(foundCollectibles.has(item.collectibleId)).toBe(false);
          foundCollectibles.set(item.collectibleId, roomId);
        }
        if (item.enemyId !== undefined) {
          foundEnemies.add(item.enemyId);
        }
      }
    }

    expect(foundCollectibles.size).toBe(COLLECTIBLE_IDS.length);
    for (const collectibleId of COLLECTIBLE_IDS) {
      expect(foundCollectibles.get(collectibleId)).toBe(COLLECTIBLES[collectibleId].roomId);
    }

    expect([...foundEnemies].sort()).toEqual([...ENEMY_IDS].sort());
  });

  it('includes Dead-End Cone posts in Snowdin & Carpet Alley SE alcove and all Dad Porch props', () => {
    expect(isAtAlleyConePosition('ROOM_NEON_SNOWDIN', SNOWDIN_DEAD_END_CONE_POS)).toBe(true);
    expect(isAtAlleyConePosition('ROOM_CARPET_ALLEY', ALLEY_DEAD_END_CONE_POS)).toBe(true);

    const alley = getRoomDefinition('ROOM_CARPET_ALLEY');
    const hasCurbGap = alley.tiles.some((row) => row.includes('CURB_GAP'));
    const hasCone = alley.tiles.some((row) => row.includes('HAZARD_CONE'));
    expect(hasCurbGap).toBe(true);
    expect(hasCone).toBe(true);

    const porch = getRoomDefinition('ROOM_DAD_PORCH');
    const porchIds = porch.interactables.map((i) => i.id);
    expect(porchIds).toContain('porch_pops_npc');
    expect(porchIds).toContain('porch_charcoal_grill');
    expect(porchIds).toContain('porch_folding_chairs');
    expect(porchIds).toContain('porch_fresh_gear_crate');
    expect(porchIds).toContain('porch_workbench_batteries');
    expect(porchIds).toContain('porch_curb_ramp');
    expect(porchIds).toContain('porch_save_star');
    expect(porch.warps.some((w) => w.targetRoom === 'ROOM_CARPET_ALLEY')).toBe(true);
  });

  it('validates all overworld dialogue scripts against canonical Speakers, Portraits, Shades, SFX & Papyrus canon rules', () => {
    for (const roomId of ROOM_IDS) {
      const room = getRoomDefinition(roomId);
      for (const item of room.interactables) {
        if (item.dialogueId !== undefined) {
          expect(getWorldDialogueScript(item.dialogueId)).toBeDefined();
        }
      }
    }

    for (const script of Object.values(WORLD_DIALOGUE_SCRIPTS)) {
      expect(script.beats.length).toBeGreaterThan(0);
      for (const beat of script.beats) {
        const profile = getCharacterProfile(beat.speaker);
        expect(profile).toBeDefined();
        expect(profile.portraits).toContain(beat.expression);
        expect(isShadeWord(beat.shadeWord)).toBe(true);
        if (beat.sfxOnEnter !== undefined) {
          expect(SFX_ID_SET.has(beat.sfxOnEnter)).toBe(true);
        }
        if (beat.speaker === 'PAPYRUS') {
          expect(beat.text).toBe(beat.text.toUpperCase());
          expect(beat.text).not.toContain('*');
          expect(CHARACTERS.PAPYRUS.noLeadingAsterisk).toBe(true);
        }
      }
    }

    expect(WORLD_DIALOGUE_SCRIPTS.dlg_crib_cassette_vol3?.beats[0]?.text).toContain('— P');
    expect(WORLD_DIALOGUE_SCRIPTS.dlg_crib_cassette_vol3?.beats[1]?.text).toContain('- P');
    expect(WORLD_DIALOGUE_SCRIPTS.dlg_alley_concrete_poster?.beats[0]?.text).toContain(
      'WET CONCRETE — NO SKATING!! (unless u got ur pads on, kiddo — 89.4 FM)',
    );
    expect(WORLD_DIALOGUE_SCRIPTS.dlg_savescreen_geno?.beats[1]?.text).toContain(
      'one warm porch light i never had the heart to turn off',
    );
    expect(WORLD_DIALOGUE_SCRIPTS.dlg_doodle_pj?.beats[1]?.text).toContain('knuckle-bump');
  });
});
