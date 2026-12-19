import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { addCircleCol } from '../world/collision.js';
import { isNightMarketOpen } from '../world/landmarks.js';
import { DOCK_X, DOCK_Z, getTerrainHeight } from '../world/topography.js';
import { createJoseonCharacter } from './characterBuilder.js';

export const npcs = [];

export function spawnNpc(def) {
  const rig = createJoseonCharacter(def.look);
  const y = getTerrainHeight(def.x, def.z);
  rig.root.position.set(def.x, y, def.z);
  rig.root.rotation.y = def.rot || 0;
  overworldGroup.add(rig.root);
  if (!def.nightOnly) addCircleCol(def.x, def.z, 0.55);
  else addCircleCol(def.x, def.z, 0.55, isNightMarketOpen);
  npcs.push({ ...def, rig, y, baseRot: def.rot || 0, phase: Math.random() * 6.28 });
}

export function buildNpcs() {
  // 5 Narrative Story & Inyeon Companion NPCs
  spawnNpc({
    id: 'seoyeon',
    name: 'Healer Seo-yeon',
    role: 'Royal Physician (Miryang)',
    seal: '의',
    x: 10,
    z: 19,
    rot: -0.5,
    isStory: true,
    look: { coat: 0x4fa890, trim: 0xf0e2c8, skirt: true }
  });
  spawnNpc({
    id: 'jang',
    name: 'Master Jang',
    role: 'Master Blacksmith',
    seal: '장',
    x: -10,
    z: 16,
    rot: 0.6,
    isStory: true,
    look: { coat: 0x5c3626, trim: 0xd9ae59, prop: 'hammer' }
  });
  spawnNpc({
    id: 'jinho',
    name: 'Scout Jin-ho',
    role: 'Miryang Watch Captain',
    seal: '정',
    x: -14,
    z: 2,
    rot: 0.3,
    isStory: true,
    look: { coat: 0x2b3a4a, trim: 0xc83b32, hat: 'gat', prop: 'hwando' }
  });
  spawnNpc({
    id: 'yoon',
    name: 'Lady Yoon Seo-ha',
    role: 'Royal Court Archivist',
    seal: '서',
    x: 11.5,
    z: 27.5,
    rot: -0.9,
    isStory: true,
    look: { coat: 0x2a3b68, trim: 0xf6d58e, skirt: true, prop: 'scroll' }
  });
  spawnNpc({
    id: 'yihwan',
    name: 'Prince Yi Hwan',
    role: 'Crown Prince of Joseon',
    seal: '왕',
    x: 0,
    z: -76,
    rot: 0,
    isStory: true,
    look: { coat: 0x9e1f1c, trim: 0xf6d58e, hat: 'crown' }
  });

  // Miryang Night Market Rare Merchant (centered behind & between the two market stalls inside the town circle, 19:00–05:00!)
  spawnNpc({
    id: 'night_merchant',
    name: 'Peddler Im (Night Market)',
    role: 'Rare Night Curio Merchant',
    seal: '야',
    x: 0,
    z: 32.15,
    rot: Math.PI,
    isStory: true,
    nightOnly: true,
    look: { coat: 0x4b246e, trim: 0xf6d58e, hat: 'gat', lantern: true }
  });

  // 6 Unique Named Townsfolk (including 5 Side-Quest Givers)
  spawnNpc({
    id: 't_cheolsu',
    name: 'Ferryman Cheol-su',
    role: 'River Boatman',
    seal: '뱃',
    x: DOCK_X + 3.4,
    z: DOCK_Z + 1.5,
    rot: -1.4,
    sqId: 'sq_cheolsu',
    lines: ['The river grew eerily warm this dawn.', 'Spirit Koi still swim beneath the bridge.'],
    look: { coat: 0x4b5c6b, hat: 'satgat', prop: 'staff' }
  });
  spawnNpc({
    id: 't_okbun',
    name: 'Weaver Ok-bun',
    role: 'Silk Artisan',
    seal: '직',
    x: -8,
    z: 31,
    rot: 0.4,
    sqId: 'sq_okbun',
    lines: [
      'Herbal sachets calm the fevered children.',
      'Moon-Root Ginseng grows beyond the village fence.'
    ],
    look: { coat: 0xa64d64, trim: 0xf6d58e, skirt: true }
  });
  spawnNpc({
    id: 't_bae',
    name: 'Captain Bae',
    role: 'Retired Guard',
    seal: '무',
    x: -50,
    z: -10,
    rot: 1.2,
    sqId: 'sq_bae',
    lines: [
      'Ash Husks crept up the bamboo ridge overnight!',
      'A Jangchang war spear shatters heavy postures from afar.'
    ],
    look: { coat: 0x3b4856, trim: 0xd9ae59, hat: 'gat', prop: 'hwando' }
  });
  spawnNpc({
    id: 't_seokjin',
    name: 'Woodcutter Seok-jin',
    role: 'Highland Woodsman',
    seal: '목',
    x: -56,
    z: -26,
    rot: 0.9,
    sqId: 'sq_seokjin',
    lines: [
      'The ancient Pagoda Stele hums with Ohaeng Qi.',
      'Water, then Wood, then Fire—never out of order.'
    ],
    look: { coat: 0x5c5340, hat: 'satgat' }
  });
  spawnNpc({
    id: 't_park',
    name: 'Gatekeeper Park',
    role: 'Palace Gate Guard',
    seal: '문',
    x: 10,
    z: -64,
    rot: -0.4,
    sqId: 'sq_park',
    lines: [
      'Cinder Cultists marched out of the Eastern Kiln Foundry.',
      'Only those with royal proof may enter the Crown Prince’s courtyard.'
    ],
    look: { coat: 0x7c2d26, trim: 0xf6d58e, hat: 'gat', prop: 'hwando' }
  });
  spawnNpc({
    id: 't_monk',
    name: 'Monk Beop-jeong',
    role: 'Wandering Seon Monk',
    seal: '승',
    x: 6,
    z: 32,
    rot: -0.8,
    lines: [
      'Seven days from spark to ash... yet your spirit burns unharmed.',
      'Seek the four hidden Jangseung Shrines across Joseon for ancient blessings.'
    ],
    look: { coat: 0x6b7280, prop: 'staff' }
  });
}

export function syncPrologueNpcPositions() {
  const jinho = npcs.find((n) => n.id === 'jinho');
  if (!jinho) return;
  const inPrologue = state.prologueStep < 7;
  jinho.x = inPrologue ? -2.8 : -14;
  jinho.z = inPrologue ? 16.5 : 2;
  jinho.baseRot = inPrologue ? 0.55 : 0.3;
  jinho.y = getTerrainHeight(jinho.x, jinho.z);
  jinho.rig.root.position.set(jinho.x, jinho.y, jinho.z);
}

export function updateNpcs(dt, player) {
  const nightOpen = isNightMarketOpen();
  for (const n of npcs) {
    if (n.nightOnly) {
      n.rig.root.visible = nightOpen;
      if (!nightOpen) continue;
    }
    n.phase += dt * 2.1;
    n.rig.torso.position.y = 0.86 + Math.sin(n.phase) * 0.018;
    const dx = player.x - n.x;
    const dz = player.z - n.z;
    const d = Math.hypot(dx, dz);
    const targetRot = d < 6.5 ? Math.atan2(dx, dz) : n.baseRot;
    let diff = targetRot - n.rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    n.rig.root.rotation.y += diff * Math.min(1, dt * 4.5);
  }
}
