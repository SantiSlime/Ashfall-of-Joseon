import * as THREE from 'three';
import './styles/main.css';

import { startAmbientAudio, updateAmbientAudio } from './core/ambientAudio.js';
import { playSfx } from './core/audio.js';
import { initInput, joy, keys } from './core/input.js';
import { startMusic, updateMusic } from './core/music.js';
import { camera, initScene, renderFrame, updateDayNight } from './core/scene.js';
import {
  loadGame,
  recalcStats,
  registerAppearanceHook,
  registerHudUpdateHook,
  registerSettingsHook,
  state
} from './core/state.js';
import { clearBossHazards, updateBossHazards } from './bosses/hazards.js';
import {
  applyPlayerArrowHit,
  damagePlayer,
  doAttack,
  doCompanionAssist,
  doDodge,
  doParry,
  doSkill,
  doUltimate,
  getLockedEnemy,
  isPlayerInCombat,
  registerBountyKillHook,
  registerEndingRunner,
  swapWeapons,
  toggleLockOn,
  toggleStance,
  updateAshHeat,
  useElixir
} from './combat/combatSystem.js';
import {
  buildEnemies,
  clearDungeonEnemies,
  getActiveEnemies,
  spawnDungeonEnemies,
  syncDefeatedBosses,
  updateEnemies
} from './combat/enemies.js';
import {
  clearTransientVfx,
  spawnFootstepVfx,
  spawnGuidingWind,
  updateEnemyProjectiles,
  updatePlayerArrows,
  updateSlashVfx
} from './combat/vfx.js';
import { drinkBuffElixir, updateActiveBuffs } from './crafting/buffs.js';
import { isFishingActive, stopFishing, updateFishing } from './crafting/fishing.js';
import {
  exitDungeon,
  getActiveDungeonDef,
  registerDungeonHooks,
  updateDungeonObjects
} from './dungeons/dungeonSystem.js';
import { buildAmbientNpcs, updateAmbientNpcs } from './models/ambientNpcs.js';
import { createPlayerRig, updatePlayerAppearance } from './models/characterBuilder.js';
import { buildNpcs, updateNpcs } from './models/npcs.js';
import { recordBountyKill } from './quests/bounties.js';
import { getNearestInteraction, triggerInteraction } from './quests/interactions.js';
import { syncFoundClues } from './quests/questSystem.js';
import { STORY } from './quests/storyData.js';
import {
  closeDialogue,
  openEndingModal,
  registerNgPlusResetHook,
  triggerBondEvent
} from './ui/dialogue.js';
import {
  applyMobileSettings,
  setupTitleScreen,
  showGameHud,
  togglePhotoMode,
  updateCombatContextHud,
  updateHud,
  updateInteractButton
} from './ui/hud.js';
import { drawMinimap } from './ui/minimap.js';
import {
  closeModal,
  openModal,
  registerBondEventRunner,
  registerEndingModalOpener,
  registerModalNgPlusHook,
  registerPhotoModeHook
} from './ui/modals.js';
import { showBanner, toast } from './ui/notifications.js';
import { updateWorldTags } from './ui/worldLabels.js';
import { buildAtmosphere, updateAtmosphere } from './world/atmosphere.js';
import { resolveWorldCollision } from './world/collision.js';
import { buildOpenWorldLandmarks, updateInteractables } from './world/landmarks.js';
import { buildFoliageAndNature, buildTerrain, updateKoiFish } from './world/terrain.js';
import { getRegionAt, getTerrainHeight } from './world/topography.js';
import { buildWeatherSystem, updateWeather } from './world/weather.js';
import { buildWildlife, updateWildlife } from './world/wildlife.js';

const smoothCamPos = new THREE.Vector3();
const smoothCamLook = new THREE.Vector3();
let camInit = false;
let footstepTimer = 0;

function boot() {
  const resetWorldForNgPlus = () => {
    if (state.activeDungeon) exitDungeon();
    syncFoundClues();
    syncDefeatedBosses();
    recalcStats();
    updateHud();
  };

  registerHudUpdateHook(updateHud);
  registerAppearanceHook(updatePlayerAppearance);
  registerSettingsHook(applyMobileSettings);
  registerBondEventRunner(triggerBondEvent);
  registerEndingRunner(openEndingModal);
  registerEndingModalOpener(openEndingModal);
  registerPhotoModeHook(togglePhotoMode);
  registerBountyKillHook(recordBountyKill);
  registerNgPlusResetHook(resetWorldForNgPlus);
  registerModalNgPlusHook(resetWorldForNgPlus);
  registerDungeonHooks({
    spawnDungeonEnemies,
    clearDungeonEnemies,
    clearCombatEffects: () => {
      clearTransientVfx();
      clearBossHazards();
    }
  });

  const { canvas } = initScene();

  buildTerrain();
  buildFoliageAndNature();
  buildOpenWorldLandmarks();
  buildAtmosphere();
  buildWeatherSystem();
  buildWildlife();
  buildNpcs();
  buildAmbientNpcs();
  buildEnemies();

  const playerRig = createPlayerRig();
  recalcStats();

  const triggerGuidingWind = () => {
    if (!state.started || state.paused || state.activeDungeon) return;
    const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
    const p = state.player;
    spawnGuidingWind(p.x, p.z, cur.target.x, cur.target.z);
    playSfx('chime');
    const dist = Math.round(Math.hypot(cur.target.x - p.x, cur.target.z - p.z));
    toast(`🌬️ Guiding Qi Wind flows toward ${cur.title} (${dist}m)`, '#7ee0c3');
  };

  initInput(canvas, {
    doAttack,
    doDodge,
    doParry,
    doSkill,
    doUltimate,
    swapWeapons,
    doCompanionAssist,
    togglePhotoMode,
    triggerGuidingWind,
    useElixir,
    drinkBuffElixir,
    toggleStance,
    toggleLockOn,
    exitDungeon,
    triggerInteraction,
    openModal,
    closeModal,
    closeDialogue,
    stopFishing,
    isMinigameActive: isFishingActive
  });

  function startGame(isContinue) {
    if (isContinue) loadGame();
    recalcStats();
    updatePlayerAppearance();
    applyMobileSettings();
    syncFoundClues();
    syncDefeatedBosses();
    state.started = true;
    startMusic();
    startAmbientAudio();
    showGameHud();
    updateHud();
    const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
    showBanner(`밀양 마을 · ${cur.day}`, 'Miryang Village');
  }

  setupTitleScreen(startGame);

  // Main Game Loop
  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    updateFishing(dt);
    updateDayNight(dt);
    updateAtmosphere(dt, now * 0.001);
    updateWeather(dt, now * 0.001);

    const p = state.player;
    if (state.started) {
      updateMusic(dt, isPlayerInCombat());
      updateAmbientAudio();
    }

    if (state.started && !state.paused) {
      if (p.hitstop > 0) {
        p.hitstop -= dt;
        renderFrame();
        return;
      }

      p.atkCd = Math.max(0, p.atkCd - dt);
      p.bowAnim = Math.max(0, (p.bowAnim || 0) - dt);
      p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
      p.dodgeCd = Math.max(0, p.dodgeCd - dt);
      p.shadowstepBuff = Math.max(0, p.shadowstepBuff - dt);
      p.parryTimer = Math.max(0, p.parryTimer - dt);
      p.parryCd = Math.max(0, p.parryCd - dt);
      p.counterBuff = Math.max(0, p.counterBuff - dt);
      state.assistCd = Math.max(0, (state.assistCd || 0) - dt);
      state.cam.zoomPulse = Math.max(0, (state.cam.zoomPulse || 0) - dt * 1.4);

      // Companion temporary combat buff expiry
      let needRecalc = false;
      if (p.allyCritBuff > 0) {
        p.allyCritBuff = Math.max(0, p.allyCritBuff - dt);
        if (p.allyCritBuff === 0) needRecalc = true;
      }
      if (p.allyRoyalBuff > 0) {
        p.allyRoyalBuff = Math.max(0, p.allyRoyalBuff - dt);
        if (p.allyRoyalBuff === 0) needRecalc = true;
      }
      if (needRecalc) recalcStats();

      p.st = Math.min(p.maxSt, p.st + dt * 21);
      for (let i = 0; i < 3; i++) p.skillCds[i] = Math.max(0, p.skillCds[i] - dt);
      updateActiveBuffs(dt);
      updateAshHeat(dt);

      // Camera-relative movement -> unified +Z facing
      let ix = joy.dx;
      let iz = joy.dy;
      if (keys.KeyW || keys.ArrowUp) iz -= 1;
      if (keys.KeyS || keys.ArrowDown) iz += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      const mag = Math.hypot(ix, iz);
      p.moving = mag > 0.08;
      if (p.moving) {
        const nx = ix / Math.max(1, mag);
        const nz = iz / Math.max(1, mag);
        const sinY = Math.sin(state.cam.yaw);
        const cosY = Math.cos(state.cam.yaw);
        const wx = nx * cosY + nz * sinY;
        const wz = -nx * sinY + nz * cosY;
        p.facing = Math.atan2(wx, wz);
        const spd = (p.dodgeTimer > 0 ? 11.8 : 7.6) * (p.moveBonus || 1.0);
        p.x += wx * spd * dt;
        p.z += wz * spd * dt;
        resolveWorldCollision(p, 0.72, true);

        footstepTimer -= dt;
        if (footstepTimer <= 0 && state.settings?.quality !== 'battery') {
          footstepTimer = p.dodgeTimer > 0 ? 0.14 : 0.34;
          spawnFootstepVfx(p.x, p.y, p.z, !state.activeDungeon && state.weather === 'rain');
        }
      }

      // Target Lock-On ground reticle & gentle camera yaw assist
      const locked = getLockedEnemy();
      if (locked) {
        playerRig.lockRing.visible = true;
        playerRig.lockRing.position.set(locked.x, locked.y + 0.14, locked.z);
        playerRig.lockRing.rotation.z += dt * 3.0;
        const desiredYaw = Math.atan2(p.x - locked.x, p.z - locked.z);
        let diff = desiredYaw - state.cam.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.cam.yaw += diff * Math.min(1, dt * 3.2);
      } else {
        playerRig.lockRing.visible = false;
      }

      // Player Articulated Animation (including Bow-Draw Pose & Flowing Dopo Coat Tails!)
      p.animTime += dt;
      const sw = p.moving ? Math.sin(p.animTime * 11.5) * 0.65 : 0;
      playerRig.leftLeg.rotation.x = sw;
      playerRig.rightLeg.rotation.x = -sw;
      if (p.bowAnim > 0) {
        playerRig.leftArm.rotation.x = -1.48;
        playerRig.rightArm.rotation.x = -1.35 + (0.36 - p.bowAnim) * 2.2;
      } else {
        playerRig.leftArm.rotation.x = -sw * 0.6;
        playerRig.rightArm.rotation.x = p.atkCd > 0.05 ? -1.45 + (0.3 - p.atkCd) * 7.2 : sw * 0.5;
      }
      if (playerRig.coatTailBack) {
        const tailLift = p.dodgeTimer > 0 ? 0.55 : p.moving ? 0.24 + Math.sin(p.animTime * 11.5) * 0.12 : Math.sin(p.animTime * 2) * 0.04;
        playerRig.coatTailBack.rotation.x = tailLift;
        if (playerRig.coatTailFront) playerRig.coatTailFront.rotation.x = -tailLift * 0.55;
      }
      playerRig.torso.position.y =
        0.86 + (p.moving ? Math.abs(Math.sin(p.animTime * 11.5)) * 0.04 : Math.sin(p.animTime * 2.4) * 0.015);
      if (playerRig.relicAuraGroup && playerRig.relicAuraGroup.visible) {
        playerRig.relicAuraGroup.rotation.y += dt * 1.45;
      }

      // Region transition banner
      const reg = getRegionAt(p.x, p.z);
      if (reg.en !== state.region) {
        state.region = reg.en;
        showBanner(reg.kr, reg.en);
      }

      if (state.activeDungeon) {
        updateDungeonObjects(dt);
      } else {
        updateInteractables(dt);
        updateNpcs(dt, p);
        updateAmbientNpcs(dt, p);
        updateWildlife(dt);
      }

      const activePool = getActiveEnemies();
      const hasNearbyEnemy = activePool.some((e) => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 28);
      updateCombatContextHud(hasNearbyEnemy);

      updateInteractButton(getNearestInteraction());
      updateEnemies(dt, damagePlayer);
      updateBossHazards(dt, damagePlayer);
      updateEnemyProjectiles(dt, damagePlayer);
      updatePlayerArrows(dt, activePool, applyPlayerArrowHit);
      updateHud();
      drawMinimap();
    }

    if (!state.activeDungeon) {
      updateKoiFish(dt);
    }
    updateSlashVfx(dt);

    // Position player & third-person / cinematic dialogue camera
    p.y = getTerrainHeight(p.x, p.z);
    playerRig.root.position.set(p.x, p.y, p.z);
    playerRig.root.rotation.y = p.facing;

    if (!state.started) {
      const t = now * 0.00024;
      camera.position.set(Math.sin(t) * 24, 14, 24 + Math.cos(t) * 24);
      camera.lookAt(0, 3, 18);
    } else if (state.cinematicCam) {
      // Smooth over-the-shoulder cinematic framing during NPC dialogues & epilogue
      const c = state.cinematicCam;
      const ang = c.facing + 0.42;
      const goalX = c.x + Math.sin(ang) * 4.4;
      const goalZ = c.z + Math.cos(ang) * 4.4;
      const goalY = Math.max(getTerrainHeight(goalX, goalZ) + 1.4, c.y + 0.65);
      smoothCamPos.lerp(new THREE.Vector3(goalX, goalY, goalZ), Math.min(1, dt * 6));
      smoothCamLook.lerp(new THREE.Vector3(c.x, c.y, c.z), Math.min(1, dt * 7));
      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothCamLook);
    } else {
      const shakeAmt = state.cam.shake || 0;
      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.55 : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.45 : 0;
      state.cam.shake = Math.max(0, shakeAmt - dt * 2.6);

      const effDist = state.cam.dist - (state.cam.zoomPulse || 0) * 3.0;
      let cx = p.x + Math.sin(state.cam.yaw) * Math.cos(state.cam.pitch) * effDist + sx;
      let cy = p.y + 1.8 + Math.sin(state.cam.pitch) * effDist + sy;
      let cz = p.z + Math.cos(state.cam.yaw) * Math.cos(state.cam.pitch) * effDist;
      const dgDef = getActiveDungeonDef();
      if (dgDef) {
        cx = Math.max(dgDef.bounds.minX + 1.0, Math.min(dgDef.bounds.maxX - 1.0, cx));
        cz = Math.max(dgDef.bounds.minZ + 1.0, Math.min(dgDef.bounds.maxZ - 0.8, cz));
        cy = Math.min(6.7, cy);
      }
      const minCamY = dgDef ? 1.6 : getTerrainHeight(cx, cz) + 1.2;
      const goalPos = new THREE.Vector3(cx, Math.max(minCamY, cy), cz);
      const goalLook = new THREE.Vector3(p.x, p.y + 1.5, p.z);
      if (!camInit) {
        smoothCamPos.copy(goalPos);
        smoothCamLook.copy(goalLook);
        camInit = true;
      } else {
        smoothCamPos.lerp(goalPos, Math.min(1, dt * 14));
        smoothCamLook.lerp(goalLook, Math.min(1, dt * 16));
      }
      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothCamLook);
      if (!state.photoMode) updateWorldTags();
    }

    renderFrame();
  }

  requestAnimationFrame(animate);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
