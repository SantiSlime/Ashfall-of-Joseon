import { WATER_Y } from '../core/constants.js';
import { state } from '../core/state.js';
import { getTerrainHeight } from './topography.js';
import { buildWorldInteractables } from './landmarks/interactablesBuilder.js';
import { buildMiryangVillageLandmarks } from './landmarks/miryangVillage.js';
import { buildOuterRealmLandmarks } from './landmarks/outerRealm.js';
import {
  addHanok,
  addHongyegyoBridge,
  addStoneWall
} from './landmarks/hanokBuilder.js';
import {
  addJangseung,
  addSeokdeung,
  animatedFlames,
  interactables,
  landmarkRefs,
  landmarkZones,
  risingSmokePuffs,
  swayingBanners,
  swayingLanterns
} from './landmarks/shared.js';

export {
  addHanok,
  addHongyegyoBridge,
  addJangseung,
  addSeokdeung,
  addStoneWall,
  interactables,
  landmarkRefs,
  landmarkZones
};

export function updateLandmarkZones(px, pz) {
  for (const z of landmarkZones) {
    if (!z.group) continue;
    const dx = px - z.cx;
    const dz = pz - z.cz;
    const vis = dx * dx + dz * dz <= z.cullDist * z.cullDist;
    if (z.group.visible !== vis) z.group.visible = vis;
  }
}

export function isNightMarketOpen() {
  const h = state.timeOfDay;
  return h >= 19.0 || h < 5.0;
}

export function buildOpenWorldLandmarks() {
  buildMiryangVillageLandmarks(isNightMarketOpen);
  buildOuterRealmLandmarks();
  buildWorldInteractables();
}

export function updateObjectiveBeacon(dt, target) {
  const objectiveBeacon = landmarkRefs.objectiveBeacon;
  if (!objectiveBeacon) return;
  if (!target || state.activeDungeon || state.storyStep >= 12) {
    objectiveBeacon.visible = false;
    return;
  }
  const dist = Math.hypot(target.x - state.player.x, target.z - state.player.z);
  const fade = Math.max(0, Math.min(1, (dist - 2.6) / 3.5));
  objectiveBeacon.visible = fade > 0.04;
  if (!objectiveBeacon.visible) return;
  const ud = objectiveBeacon.userData;
  ud.phase += dt * 2.4;
  const by = getTerrainHeight(target.x, target.z);
  objectiveBeacon.position.set(target.x, by, target.z);
  ud.ring.rotation.z += dt * 1.4;
  ud.ring.scale.setScalar(1 + Math.sin(ud.phase) * 0.12);
  ud.orb.position.y = 3.1 + Math.sin(ud.phase * 1.3) * 0.35;
  ud.orb.rotation.y += dt * 2.2;
  ud.beamMat.opacity = 0.24 * fade;
  ud.ringMat.opacity = 0.78 * fade;
}

let envAnimT = 0;

export function updateInteractables(dt) {
  envAnimT += dt;
  const windGust = state.weather === 'rain' || state.weather === 'ashstorm' ? 1.85 : 1.0;

  // Dynamic 7-Day World State & Night Market visibility
  const curedCount = Object.values(state.triage || {}).filter((t) => t?.cured).length;
  if (landmarkRefs.nightMarketGroup) landmarkRefs.nightMarketGroup.visible = isNightMarketOpen();
  if (landmarkRefs.vigilLanternGroup) {
    landmarkRefs.vigilLanternGroup.visible = state.prologueStep >= 7 && state.storyStep >= 1 && state.storyStep < 12;
  }
  if (landmarkRefs.quarantineBlightGroup) {
    landmarkRefs.quarantineBlightGroup.visible =
      state.prologueStep >= 7 && state.storyStep >= 4 && state.storyStep < 12 && curedCount < 3;
  }
  if (landmarkRefs.festivalLanternGroup) {
    landmarkRefs.festivalLanternGroup.visible =
      state.storyStep >= 12 || state.prologueStep === 5 || (state.prologueStep >= 7 && curedCount >= 3);
  }
  if (landmarkRefs.royalBannersGroup) {
    landmarkRefs.royalBannersGroup.visible = state.standing.court >= 12 || state.storyStep >= 6;
  }

  // Smooth multi-frequency wind gusts on Joseon royal banners, shop flags, hanging silk lanterns & wares
  for (const b of swayingBanners) {
    b.phase += dt * 2.1 * windGust;
    const amp = b.softSway ? 0.35 : 1.0;
    b.cloth.rotation.y = (Math.sin(b.phase) * 0.16 + Math.sin(b.phase * 2.3) * 0.05) * amp;
    b.cloth.rotation.x = Math.cos(b.phase * 1.4) * 0.045 * amp;
  }
  for (const l of swayingLanterns) {
    l.phase += dt * 1.8 * windGust;
    l.grp.rotation.z = Math.sin(l.phase) * 0.08 * windGust;
    l.grp.rotation.x = Math.cos(l.phase * 0.78) * 0.05 * windGust;
  }
  for (const f of animatedFlames) {
    f.phase += dt * 6.4;
    const flick = 0.92 + Math.sin(f.phase) * 0.1 + Math.cos(f.phase * 1.7) * 0.05;
    f.grp.scale.set(
      f.baseScale * (1.02 - (flick - 0.95) * 0.2),
      f.baseScale * flick,
      f.baseScale * (1.02 - (flick - 0.95) * 0.2)
    );
  }
  // Gentle rising hearth smoke, forge smoke, herbal decoction steam & Night Market incense wisps
  for (const s of risingSmokePuffs) {
    s.t = (s.t + dt * s.speed) % 1;
    const drift = Math.sin(envAnimT * 1.3 + s.t * 4.0) * 0.22 * s.t;
    s.sprite.position.set(
      s.baseX + drift + s.t * 0.26 * windGust,
      s.baseY + s.t * s.heightSpan,
      s.baseZ + Math.cos(envAnimT + s.t * 3.0) * 0.14 * s.t
    );
    const sc = s.baseScale * (0.65 + s.t * 1.85);
    s.sprite.scale.set(sc, sc, 1);
    s.mat.opacity = Math.sin(s.t * Math.PI) * 0.32;
  }
  // Miryang Village Well bucket gentle pendulum sway & concentric shimmering water ripple (kept inside 0.915m inner wall)
  if (landmarkRefs.wellBucketPivot) {
    landmarkRefs.wellBucketPivot.rotation.z = Math.sin(envAnimT * 1.35) * 0.045 * windGust;
    landmarkRefs.wellBucketPivot.rotation.x = Math.cos(envAnimT * 0.95) * 0.03 * windGust;
  }
  if (landmarkRefs.wellWaterRipple) {
    const rT = (envAnimT * 0.42) % 1;
    landmarkRefs.wellWaterRipple.scale.setScalar(0.55 + rT * 2.2);
    landmarkRefs.wellWaterRipple.material.opacity = (1 - rT) * 0.44;
  }
  // Gentle water bobbing & roll on moored Joseon Sampan skiff beside Miryang River Dock
  if (landmarkRefs.mooredBoat) {
    landmarkRefs.mooredBoat.position.y = WATER_Y + 0.06 + Math.sin(envAnimT * 1.45) * 0.045;
    landmarkRefs.mooredBoat.rotation.z = Math.sin(envAnimT * 1.15) * 0.045;
    landmarkRefs.mooredBoat.rotation.x = Math.cos(envAnimT * 0.95) * 0.025;
  }

  for (const it of interactables) {
    if (it.type === 'gather') {
      if (it.cd > 0) {
        it.cd -= dt;
        if (it.cd <= 0 && (!it.rainOnly || state.weather === 'rain')) it.mesh.visible = true;
      }
      if (it.rainOnly && it.mesh) {
        const shouldShow = state.weather === 'rain' && it.cd <= 0;
        if (it.mesh.visible !== shouldShow) it.mesh.visible = shouldShow;
        if (shouldShow) it.mesh.rotation.y += dt * 0.85;
      }
    }
    if (it.mesh && (it.type === 'waystone' || it.type === 'clue' || it.type === 'shrine')) {
      it.mesh.rotation.y += dt * 1.15;
      if (it.baseY !== undefined) {
        it.mesh.position.y = it.baseY + Math.sin(envAnimT * 2.0 + it.x) * 0.08;
      }
    }
    if (it.mesh && it.type === 'dungeon') {
      it.mesh.rotation.z += dt * 1.8;
    }
  }
}
