import { MATS, RARITY } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import {
  emitPrologueEvent,
  gainXp,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  recalcStats,
  saveGame,
  state
} from '../core/state.js';
import { lootDrops, removeLootDrop, spawnBurstVfx } from '../combat/vfx.js';
import { startFishing } from '../crafting/fishing.js';
import { gainMasteryXp, rollBonusYield, rollSpecialDiscovery } from '../crafting/mastery.js';
import { startMinigame } from '../crafting/minigames.js';
import {
  dungeonInteractables,
  enterDungeon,
  exitDungeon,
  openDungeonChest
} from '../dungeons/dungeonSystem.js';
import { ambientNpcs, getAmbientNpcDialogueText, getAmbientNpcRumorText } from '../models/ambientNpcs.js';
import { getCompanionFollowerState, getFollowingCompanionId } from '../models/companionFollower.js';
import { npcs } from '../models/npcs.js';
import { closeDialogue, openDialogue, openNpcDialogue } from '../ui/dialogue.js';
import { openModal } from '../ui/modals.js';
import { showBanner, toast } from '../ui/notifications.js';
import { interactables, isNightMarketOpen } from '../world/landmarks.js';
import { advanceStory, handlePuzzleTouch } from './questSystem.js';
import { completeWorldEvent, getActiveWorldEvents } from './worldEvents.js';

export function getNearestInteraction() {
  const p = state.player;
  let best = null;
  let bestD = 3.9;

  for (const l of lootDrops) {
    if (Boolean(state.activeDungeon) !== Boolean(l.inDungeon)) continue;
    const d = Math.hypot(l.x - p.x, l.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'loot', obj: l, label: 'TAKE', detail: l.item.name };
    }
  }

  if (state.activeDungeon) {
    for (const it of dungeonInteractables) {
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: it.type,
          obj: it,
          label: it.type === 'dungeon_exit' ? 'EXIT' : 'CLAIM',
          detail: it.name || (it.type === 'dungeon_exit' ? 'Return to Joseon Overworld' : 'Reliquary Chest')
        };
      }
    }
    return best;
  }

  // Active Dynamic Joseon World Events (high-priority proximity objective!)
  for (const ev of getActiveWorldEvents()) {
    const d = Math.hypot(ev.x - p.x, ev.z - p.z);
    if (d < (ev.radius || 4.5) && d - 0.5 < bestD) {
      bestD = d - 0.5;
      best = { kind: 'world_event', obj: ev, label: ev.actionLabel || 'EVENT', detail: `${ev.name} (${ev.kr})` };
    }
  }

  const followingId = getFollowingCompanionId();
  for (const n of npcs) {
    if (n.nightOnly && !isNightMarketOpen()) continue;
    if (n.isStory && n.id === followingId) continue;
    let d = Math.hypot(n.x - p.x, n.z - p.z);
    if (n.id === 'night_merchant') {
      // Allow interacting smoothly across the solid front counter of the Night Market stall!
      d = Math.min(d, Math.hypot(0 - p.x, 29.8 - p.z));
    }
    if (d < bestD) {
      bestD = d;
      best = { kind: 'npc', obj: n, label: n.id === 'night_merchant' ? 'SHOP' : 'TALK', detail: n.name };
    }
  }

  // Talking to your walking 3D Sworn Companion (works anywhere in the overworld!)
  const fol = getCompanionFollowerState();
  if (fol) {
    const folNpc = npcs.find((n) => n.id === fol.id);
    if (folNpc) {
      const fd = Math.hypot(fol.x - p.x, fol.z - p.z);
      // Slight priority bias (+0.6m) so world props/loot/other NPCs directly in front still win over your rear-flank follower
      if (fd + 0.6 < bestD) {
        bestD = fd + 0.6;
        best = {
          kind: 'npc',
          obj: { ...folNpc, x: fol.x, y: fol.y, z: fol.z, rig: fol.rig },
          label: 'TALK',
          detail: folNpc.name
        };
      }
    }
  }

  for (const a of ambientNpcs) {
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'ambient_npc', obj: a, label: 'CHAT', detail: a.name };
    }
  }

  for (const it of interactables) {
    if (it.type === 'clue' && state.clues.includes(it.id)) continue;
    if (it.type === 'shrine' && state.shrinesFound.includes(it.id)) continue;
    if (it.type === 'gather' && it.cd > 0) continue;
    if (it.rainOnly && state.weather !== 'rain') continue;
    const d = Math.hypot(it.x - p.x, it.z - p.z);
    if (d < bestD) {
      bestD = d;
      const lbl =
        it.type === 'waystone'
          ? 'ATTUNE'
          : it.type === 'clue'
            ? 'INSPECT'
            : it.type === 'shrine'
              ? 'PRAY'
              : it.type === 'puzzle'
                ? 'SEAL'
                : it.type === 'dungeon'
                  ? 'ENTER'
                  : it.kind === 'fish'
                    ? 'FISH'
                    : it.kind === 'ore'
                      ? 'MINE'
                      : 'GATHER';
      const detail =
        it.type === 'puzzle'
          ? it.label || it.elem
          : it.type === 'waystone'
            ? `${it.name} Waystone`
            : it.name || MATS[it.mat]?.name || 'Resource';
      best = { kind: it.type, obj: it, label: lbl, detail };
    }
  }
  return best;
}

export function triggerInteraction() {
  const act = getNearestInteraction();
  if (!act) return;

  if (act.kind === 'world_event') {
    const ev = act.obj;
    const res = completeWorldEvent(ev.id);
    if (res?.ok) {
      spawnBurstVfx(ev.x, state.player.y + 1.4, ev.z, ev.color || 0xf6d58e, 16);
    }
  } else if (act.kind === 'loot') {
    if (removeLootDrop(act.obj)) {
      state.inventory.push(act.obj.item);
      playSfx('chime');
      toast(`Obtained ${act.obj.item.name}`, RARITY[act.obj.item.rarity].color);
      saveGame();
    }
  } else if (act.kind === 'dungeon_exit') {
    exitDungeon();
  } else if (act.kind === 'dungeon_chest') {
    openDungeonChest();
  } else if (act.kind === 'dungeon') {
    enterDungeon(act.obj.id);
  } else if (act.kind === 'npc') {
    openNpcDialogue(act.obj);
  } else if (act.kind === 'ambient_npc') {
    const npc = act.obj;
    npc.facing = Math.atan2(state.player.x - npc.x, state.player.z - npc.z);
    npc.waitTimer = 5.0;
    const focus = { x: npc.x, y: (npc.y || 0) + 1.45, z: npc.z, facing: npc.facing };
    const text = getAmbientNpcDialogueText(npc);
    const alreadyGreeted = Array.isArray(state.greetedVillagers) && state.greetedVillagers.includes(npc.id);
    const greetAction = {
      label: alreadyGreeted ? 'SHARE A WARM NOD' : 'OFFER KIND WORDS',
      primary: true,
      fn: () => {
        playSfx('chime');
        if (!Array.isArray(state.greetedVillagers)) state.greetedVillagers = [];
        if (!state.greetedVillagers.includes(npc.id)) {
          state.greetedVillagers.push(npc.id);
          npc.greeted = true;
          state.standing.village += 1;
          toast(`${npc.name} remembers your kindness. (+1 Miryang Village Trust · ${state.greetedVillagers.length}/10 townsfolk met)`, '#7ee0c3');
          notifyHudUpdate();
          saveGame();
        } else {
          toast(`${npc.name} bows cheerfully in return. (Earn more trust via Clinic Triage, Bounties & Requests!)`, '#c9b898');
        }
        closeDialogue();
      }
    };
    const rumorAction = {
      label: 'ASK LOCAL NEWS',
      fn: () => {
        playSfx('chime');
        openDialogue(
          npc.name,
          `${npc.role} · Village Rumor`,
          npc.seal || '촌',
          getAmbientNpcRumorText(npc),
          [greetAction, { label: 'FAREWELL', fn: closeDialogue }],
          npc.id,
          focus
        );
      }
    };
    openDialogue(
      npc.name,
      `${npc.role} · ${npc.currentActivity}`,
      npc.seal || '촌',
      text,
      [greetAction, rumorAction, { label: 'FAREWELL', fn: closeDialogue }],
      npc.id,
      focus
    );
  } else if (act.kind === 'shrine') {
    const sh = act.obj;
    if (!state.shrinesFound.includes(sh.id)) {
      state.shrinesFound.push(sh.id);
      const count = state.shrinesFound.length;
      const gainedSp = (sh.stat?.skillPoint || 0) + (count === 2 ? 1 : 0);
      if (gainedSp > 0) {
        state.skillPoints = (state.skillPoints || 0) + gainedSp;
      }
      if (count >= 4 && !state.relicAura) {
        state.relicAura = true;
        notifyAppearanceUpdate();
      }
      recalcStats();
      playSfx('shrine');
      spawnBurstVfx(sh.x, state.player.y + 1.6, sh.z, 0xfbbf24, 18);
      showBanner(`${sh.kr} · SHRINE ${count}/4`, sh.name);
      const spMsg = gainedSp > 0 ? ` You also receive +${gainedSp} Martial Skill Point!` : '';
      const auraMsg = count >= 4 ? ' All 4 Shrines awakened — Eternal Celadon Aura unlocked!' : '';
      openDialogue(
        sh.name,
        `Hidden Jangseung Shrine (${count}/4)`,
        '신',
        `Ancient temple bells echo through the hills as the guardian spirit blesses your Qi.\n\nPermanent Blessing Gained: ${sh.blessing}.${spMsg}${auraMsg}`,
        [{ label: 'RECEIVE BLESSING', primary: true, fn: closeDialogue }],
        'shrine',
        { x: sh.x, y: state.player.y + 1.5, z: sh.z }
      );
      notifyHudUpdate();
      saveGame();
    }
  } else if (act.kind === 'waystone') {
    state.waystones[act.obj.id] = true;
    playSfx('chime');
    toast(`Waystone Attuned: ${act.obj.name}`, '#7ee0c3');
    openModal('map');
    saveGame();
  } else if (act.kind === 'clue') {
    state.clues.push(act.obj.id);
    if (act.obj.loreId && !state.loreUnlocked.includes(act.obj.loreId)) {
      state.loreUnlocked.push(act.obj.loreId);
    }
    act.obj.mesh.visible = false;
    playSfx('chime');
    openDialogue('Clue Discovered', act.obj.name, '단', act.obj.text, [
      { label: 'RECORD IN CHRONICLE', primary: true, fn: closeDialogue }
    ]);
    if (act.obj.id === 'c_well' && state.storyStep === 1) {
      advanceStory(2, 'Clue logged! Forge a weapon at Master Jang’s forge — or descend into the Miryang Cinder Catacombs!');
    }
    if (act.obj.id === 'c_pagoda' && state.storyStep === 3) {
      advanceStory(4, 'Activate the 3 Ohaeng Plinths: WATER → WOOD → FIRE.');
    }
    if (act.obj.id === 'c_carriage' && state.storyStep === 5) {
      toast('Defeat the Corrupted Royal Guard ahead!', '#f27268');
    }
    if (act.obj.id === 'c_ledger' && state.storyStep === 7) {
      advanceStory(8, 'Confront The Kiln Warden in the Eastern Ruins or inside the Kiln Cataclysm Foundry!');
    }
    saveGame();
  } else if (act.kind === 'puzzle') {
    handlePuzzleTouch(act.obj);
  } else if (act.kind === 'gather') {
    if (act.obj.kind === 'fish') {
      startFishing();
    } else if (act.obj.kind === 'ore') {
      startMinigame('mine', { node: act.obj });
    } else if (act.obj.kind === 'moon_lotus') {
      act.obj.cd = 38;
      act.obj.mesh.visible = false;
      state.materials.mugwort = (state.materials.mugwort || 0) + 1;
      state.materials.pearl = (state.materials.pearl || 0) + 1;
      gainXp(36);
      gainMasteryXp('herbalism', 45);
      playSfx('shrine');
      spawnBurstVfx(act.obj.x, state.player.y + 0.9, act.obj.z, 0xa5f3fc, 14);
      toast('Rain Harvest! Plucked Moon-Lotus Bloom (+1 Ash-Bloom Mugwort & +1 Moonlight Pearl)!', '#a5f3fc');
      emitPrologueEvent('gather_herb');
      saveGame();
    } else {
      act.obj.cd = 18;
      act.obj.mesh.visible = false;
      const m = act.obj.mat;
      const skillId = 'herbalism';
      const masteryBonus = rollBonusYield(skillId);
      const affixBonus = Math.random() < (state.player.yieldAffixBonus || 0) ? 1 : 0;
      const qty = 1 + masteryBonus + affixBonus;
      state.materials[m] = (state.materials[m] || 0) + qty;
      gainXp(18);
      gainMasteryXp(skillId, 22);
      playSfx('chime');
      toast(
        qty > 1 ? `Mastery Bonus! Gathered ${qty}× ${MATS[m].name}` : `Gathered ${MATS[m].name}`,
        RARITY[MATS[m].rarity].color
      );
      if (rollSpecialDiscovery(skillId)) {
        const extraMat = 'mugwort';
        state.materials[extraMat] = (state.materials[extraMat] || 0) + 1;
        toast(`Herbalism Discovery: ${MATS[extraMat].name}!`, RARITY[MATS[extraMat].rarity].color);
      }
      emitPrologueEvent('gather_herb');
      saveGame();
    }
  }
}
