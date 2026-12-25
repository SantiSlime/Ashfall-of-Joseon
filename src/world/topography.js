import * as THREE from 'three';
import { WATER_Y } from '../core/constants.js';
import { state } from '../core/state.js';

// Stays cleanly in the west corridor (x ~ -34.5 ± 3.2), well west of Miryang Village
export function riverCenterX(z) {
  return -34.5 + Math.sin(z * 0.036) * 2.4 + Math.cos(z * 0.018) * 0.8;
}

export const RIVER_HALF_W = 5.4;
export const BRIDGE_Z = -2;
export const BRIDGE_RX = riverCenterX(BRIDGE_Z);
export const DOCK_Z = 6;
export const DOCK_X = riverCenterX(DOCK_Z) + 4.4;

export function isOnBridge(x, z) {
  return Math.abs(z - BRIDGE_Z) < 2.9 && Math.abs(x - BRIDGE_RX) < 11.2;
}

export function isOnDock(x, z) {
  return Math.abs(z - DOCK_Z) < 1.65 && x >= DOCK_X - 3.1 && x <= DOCK_X + 6.0;
}

// Pure terrain elevation (without bridge/dock deck) so river flows UNDER the bridge
export function getGroundHeight(x, z) {
  let h = 1.45 + Math.sin(x * 0.035) * 0.42 + Math.cos(z * 0.035) * 0.42;

  // Elevated Whispering Bamboo & Pine Woods (West, well above WATER_Y = -1.8)
  const dWoods = Math.hypot(x + 72, z + 24);
  if (dWoods < 44) {
    const w = Math.pow(1 - dWoods / 44, 1.4);
    h += w * 4.2 + Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.48 * w;
  }

  // Sunken Kiln Ruins plateau (East)
  const dKiln = Math.hypot(x - 70, z + 30);
  if (dKiln < 38) h += Math.pow(1 - dKiln / 38, 1.5) * 2.1;

  // Gyeongbok Palace flat terrace (North)
  const dPal = Math.hypot(x, z + 78);
  if (dPal < 28) h = THREE.MathUtils.lerp(h, 2.2, Math.min(1, (28 - dPal) / 10));

  // Elevated Sanctum of the Eternal Censer (Far North)
  const dSanc = Math.hypot(x, z + 126);
  if (dSanc < 26) h = THREE.MathUtils.lerp(h, 5.2, Math.min(1, (26 - dSanc) / 11));

  // Miryang Village flat square (east of x = -22, completely dry)
  const dVil = Math.hypot(x, z - 22);
  if (dVil < 23) h = THREE.MathUtils.lerp(h, 1.5, Math.min(1, (23 - dVil) / 8));

  // Carve narrow winding river channel (west of Miryang Village)
  if (z > -82 && z < 115) {
    const rx = riverCenterX(z);
    const distR = Math.abs(x - rx);
    if (distR < RIVER_HALF_W + 4.0) {
      const t = Math.max(0, Math.min(1, (distR - (RIVER_HALF_W - 1.8)) / 5.8));
      const smooth = t * t * (3 - 2 * t);
      h = THREE.MathUtils.lerp(-3.5, Math.max(1.3, h), smooth);
    }
  }

  // Gently grade earthen slipway under Miryang River Dock timber ramp so dirt never clips through planks
  const dzDock = Math.abs(z - DOCK_Z);
  if (dzDock < 3.4 && x > DOCK_X - 3.2 && x < DOCK_X + 6.2) {
    const zBlend = Math.max(0, Math.min(1, (3.4 - dzDock) / 1.4));
    const rt = Math.max(0, Math.min(1, (x - (DOCK_X + 1.0)) / 4.8));
    const underH = THREE.MathUtils.lerp(WATER_Y - 0.55, 1.48, rt);
    h = THREE.MathUtils.lerp(h, Math.min(h, underH), zBlend);
  }
  return h;
}

// Walkable height including arched stone bridge, wooden river dock + shore ramp, and flat instanced dungeons
export function getTerrainHeight(x, z) {
  if (state.activeDungeon) return 0;
  const groundH = getGroundHeight(x, z);
  if (isOnBridge(x, z)) {
    const t = Math.max(0, 1 - Math.abs(x - BRIDGE_RX) / 11.2);
    const bridgeH = 1.52 + Math.sin(t * Math.PI * 0.5) * 1.45;
    return Math.max(groundH, bridgeH);
  }
  if (isOnDock(x, z)) {
    const deckH = WATER_Y + 0.95;
    const rampStart = DOCK_X + 1.4;
    const rampEnd = DOCK_X + 5.8;
    if (x <= rampStart) return Math.max(groundH, deckH);
    const bankH = getGroundHeight(rampEnd, DOCK_Z);
    const rt = Math.max(0, Math.min(1, (x - rampStart) / (rampEnd - rampStart)));
    const rampH = THREE.MathUtils.lerp(deckH, bankH, rt);
    return Math.max(groundH, rampH);
  }
  return groundH;
}

export function getRegionAt(x, z) {
  if (state.activeDungeon === 'd_catacombs') return { en: 'Miryang Cinder Catacombs', kr: '밀양 지하 석굴' };
  if (state.activeDungeon === 'd_foundry') return { en: 'Kiln Cataclysm Foundry', kr: '가마터 용광로' };
  if (state.activeDungeon === 'd_archive') return { en: 'Forbidden Archive of the Censer', kr: '금서고 · 영원한 향로' };
  if (state.activeDungeon === 'd_gauntlet') return { en: 'Hall of Nine Cinders', kr: '구재의 회랑' };
  if (z < -104) return { en: 'Sanctum of the Eternal Censer', kr: '영원한 향로의 성소' };
  if (z < -56 && Math.abs(x) < 42) return { en: 'Gyeongbok Palace', kr: '경복궁 근정전 뜰' };
  if (x < -40 && z < 12) return { en: 'Whispering Bamboo & Pine Woods', kr: '대나무와 소나무 숲' };
  if (x > 38 && z < 8) return { en: 'Sunken Kiln Ruins', kr: '가라앉은 가마터' };
  return { en: 'Miryang Village', kr: '밀양 마을' };
}
