import * as THREE from 'three';
import './styles/main.css';

import { startAmbientAudio, updateAmbientAudio } from './core/ambientAudio.js';
import { playSfx } from './core/audio.js';
import { updateGlobalClothWind, updateRigClothAndSprings } from './core/clothPhysics.js';
import { gpMove, initGamepad, updateGamepad } from './core/gamepad.js';
import { initInput, joy, keys } from './core/input.js';
import { startMusic, updateMusic } from './core/music.js';
import { camera, initScene, renderFrame, updateDayNight } from './core/scene.js';
import {
  emitPrologueEvent,
  getEquippedWeaponClass,
  loadGame,
  recalcStats,
  registerAppearanceHook,
  registerHudUpdateHook,
  registerPrologueEventHook,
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
  handleEnemyDeath,
  getActiveBossPhase,
  isPlayerInCombat,
  registerBountyKillHook,
  registerEndingRunner,
  swapWeapons,
  toggleLockOn,
  toggleStance,
  updateAshHeat,
  useElixir
} from './combat/combatSystem.js';
import { getComboQiMultiplier, updateComboRank } from './combat/comboRank.js';
import {
  buildEnemies,
  clearDungeonEnemies,
  getActiveEnemies,
  registerEnemyHudHooks,
  spawnDungeonEnemies,
  syncDefeatedBosses,
  syncPrologueDummy,
  updateEnemies
} from './combat/enemies.js';
import { STANCES, WATER_Y } from './core/constants.js';
import {
  registerSparringDummySync,
  stopSparringTrial,
  updateSparringTrial
} from './combat/sparringTrial.js';
import {
  clearTransientVfx,
  spawnFootstepVfx,
  spawnGuidingWind,
  spawnWaterRippleVfx,
  updateEnemyProjectiles,
  updatePlayerArrows,
  updateSlashVfx,
  updateWeaponTrail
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
import {
  createPlayerRig,
  setCharacterExpression,
  updateCharacterBlink,
  updatePlayerAppearance
} from './models/characterBuilder.js';
import {
  getCompanionFollowerState,
  initCompanionFollower,
  updateCompanionFollower
} from './models/companionFollower.js';
import { buildNpcs, syncPrologueNpcPositions, updateNpcs } from './models/npcs.js';
import { recordBountyKill } from './quests/bounties.js';
import { getNearestInteraction, triggerInteraction } from './quests/interactions.js';
import {
  PROLOGUE_DONE,
  getActiveObjectiveTarget,
  getCurrentPrologueStep,
  handlePrologueEvent,
  isPrologueActive,
  openIntroSequence,
  registerPrologueHooks,
  skipPrologueToDay1,
  updatePrologueCoachHud
} from './quests/prologue.js';
import { syncFoundClues } from './quests/questSystem.js';
import { STORY } from './quests/storyData.js';
import { recordWorldEventKill, updateWorldEvents } from './quests/worldEvents.js';
import {
  closeDialogue,
  openCompanionCounsel,
  openDialogue,
  openEndingModal,
  registerNgPlusResetHook,
  triggerBondEvent
} from './ui/dialogue.js';
import {
  applyMobileSettings,
  bindPhotoStudioEvents,
  cyclePhotoFilter,
  scrubPhotoTime,
  setupTitleScreen,
  showGameHud,
  togglePhotoMode,
  togglePhotoStudioUi,
  updateBossHud,
  updateCombatContextHud,
  updateHud,
  updateInteractButton,
  updateOffscreenThreats,
  updateParryAlert
} from './ui/hud.js';
import { drawMinimap } from './ui/minimap.js';
import {
  closeModal,
  openModal,
  registerBondEventRunner,
  registerCounselRunner,
  registerEndingModalOpener,
  registerModalNgPlusHook,
  registerPhotoModeHook
} from './ui/modals.js';
import { popWorldText, registerNotificationCamera, showBanner, toast } from './ui/notifications.js';
import { updateWorldTags } from './ui/worldLabels.js';
import { buildAtmosphere, updateAtmosphere } from './world/atmosphere.js';
import { resolveWorldCollision } from './world/collision.js';
import {
  buildOpenWorldLandmarks,
  landmarkRefs,
  updateInteractables,
  updateLandmarkZones,
  updateObjectiveBeacon
} from './world/landmarks.js';
import {
  buildFoliageAndNature,
  buildTerrain,
  pushWaterRipple,
  updateGrassBenders,
  updateKoiFish
} from './world/terrain.js';
import { getRegionAt, getTerrainHeight } from './world/topography.js';
import { buildWeatherSystem, getWeatherBlend, updateWeather } from './world/weather.js';
import { buildWildlife, updateWildlife } from './world/wildlife.js';

const smoothCamPos = new THREE.Vector3();
const smoothCamLook = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
let camInit = false;
let footstepTimer = 0;
let prologueWalkDist = 0;

function boot() {
  const syncPrologueWorld = () => {
    syncPrologueDummy();
    syncPrologueNpcPositions();
  };

  const resetWorldForNgPlus = () => {
    if (state.activeDungeon) exitDungeon();
    syncFoundClues();
    syncDefeatedBosses();
    syncPrologueWorld();
    recalcStats();
    updateHud();
    updatePrologueCoachHud();
  };

  registerHudUpdateHook(updateHud);
  registerAppearanceHook(updatePlayerAppearance);
  registerSettingsHook(applyMobileSettings);
  registerPrologueEventHook(handlePrologueEvent);
  registerPrologueHooks({
    openDialogue,
    closeDialogue,
    spawnGuidingWind,
    syncPrologueWorld,
    updateHud
  });
  registerBondEventRunner(triggerBondEvent);
  registerCounselRunner(openCompanionCounsel);
  registerEndingRunner(openEndingModal);
  registerEndingModalOpener(openEndingModal);
  registerPhotoModeHook(togglePhotoMode);
  registerBountyKillHook((enemy) => {
    recordBountyKill(typeof enemy === 'string' ? enemy : enemy?.tag);
    if (enemy && typeof enemy === 'object') recordWorldEventKill(enemy);
  });
  registerNgPlusResetHook(resetWorldForNgPlus);
  registerModalNgPlusHook(resetWorldForNgPlus);
  registerSparringDummySync(syncPrologueDummy);
  registerEnemyHudHooks({ updateBossHud, updateParryAlert });
  registerDungeonHooks({
    spawnDungeonEnemies,
    clearDungeonEnemies,
    clearCombatEffects: () => {
      clearTransientVfx();
      clearBossHazards();
    }
  });

  const { canvas } = initScene();
  registerNotificationCamera(camera);

  buildTerrain();
  buildFoliageAndNature();
  buildOpenWorldLandmarks();
  buildAtmosphere();
  buildWeatherSystem();
  buildWildlife();
  buildNpcs();
  buildAmbientNpcs();
  buildEnemies();
  initCompanionFollower();

  const playerRig = createPlayerRig();
  recalcStats();

  const triggerGuidingWind = () => {
    if (!state.started || state.paused || state.activeDungeon) return;
    const p = state.player;
    const target = getActiveObjectiveTarget();
    const ch = getCurrentPrologueStep();
    const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
    const label = ch ? ch.title : cur.title;
    spawnGuidingWind(p.x, p.z, target.x, target.z);
    playSfx('chime');
    const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
    toast(`🌬️ Guiding Qi Wind flows toward ${label} (${dist}m)`, '#7ee0c3');
    emitPrologueEvent('qi_wind');
  };

  const skipPrologueBtn = document.getElementById('btn-skip-prologue');
  if (skipPrologueBtn) {
    skipPrologueBtn.addEventListener('click', () => {
      if (isPrologueActive()) skipPrologueToDay1();
    });
  }

  const coachTipBtn = document.getElementById('btn-coach-tip');
  if (coachTipBtn) {
    coachTipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const coachEl = document.getElementById('guide-coach');
      if (!coachEl) return;
      const collapsed = coachEl.classList.toggle('coach-collapsed');
      coachTipBtn.textContent = collapsed ? '+' : '−';
    });
  }

  const stopSparBtn = document.getElementById('btn-stop-sparring');
  if (stopSparBtn) {
    stopSparBtn.addEventListener('click', () => stopSparringTrial(false));
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  const inputHandlers = {
    doAttack,
    doDodge,
    doParry,
    doSkill,
    doUltimate,
    swapWeapons,
    doCompanionAssist,
    togglePhotoMode,
    cyclePhotoFilter,
    scrubPhotoTime,
    togglePhotoStudioUi,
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
  };
  initInput(canvas, inputHandlers);
  initGamepad(inputHandlers);
  bindPhotoStudioEvents();

  function launchGameplay(bannerKr, bannerEn, autoWind = false) {
    recalcStats();
    updatePlayerAppearance();
    applyMobileSettings();
    syncFoundClues();
    syncDefeatedBosses();
    syncPrologueWorld();
    state.started = true;
    startMusic();
    startAmbientAudio();
    showGameHud();
    updateHud();
    updatePrologueCoachHud();
    showBanner(bannerKr, bannerEn);
    if (autoWind && !state.activeDungeon) {
      const t = getActiveObjectiveTarget();
      spawnGuidingWind(state.player.x, state.player.z, t.x, t.z);
    }
  }

  function startGame(isContinue) {
    if (isContinue) {
      loadGame();
      const bannerKr = isPrologueActive()
        ? '전야 · EVE OF ASH'
        : `밀양 마을 · ${STORY[Math.min(state.storyStep, STORY.length - 1)].day}`;
      launchGameplay(bannerKr, 'Miryang Village', false);
      return;
    }

    // New Game -> 4-Slide Illustrated Narrative Intro -> Playable "Eve of Ash" Prologue (or optional Skip to Day 1)
    openIntroSequence(
      () => {
        state.prologueStep = 0;
        state.prologueChecks = {};
        state.storyStep = 0;
        state.timeOfDay = 8.25;
        state.player.x = 0;
        state.player.z = 26;
        prologueWalkDist = 0;
        launchGameplay('전야 · EVE OF ASH', 'Miryang Village · Prologue', false);
        toast('Follow the golden Guide Coach at the top & 3D Beacon ahead to begin!', '#f6d58e');
      },
      () => {
        state.prologueStep = PROLOGUE_DONE;
        state.prologueChecks = {};
        state.storyStep = 0;
        state.timeOfDay = 8.5;
        if (!state.loreUnlocked.includes('lore_eve')) state.loreUnlocked.push('lore_eve');
        launchGameplay('밀양 마을 · DAY 1/7', 'Miryang Village', true);
        toast('Speak with Healer Seo-yeon at Miryang Clinic to begin Day 1!', '#f6d58e');
      }
    );
  }

  setupTitleScreen(startGame);

  // Main Game Loop
  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Poll W3C Gamepad API every frame so Title, Intro, Dialogue, Modals, Mini-games & Combat all respond natively!
    updateGamepad(dt);
    updateFishing(dt);
    updateDayNight(dt);
    updateAtmosphere(dt, now * 0.001);
    updateWeather(dt, now * 0.001);
    updateGlobalClothWind(dt, state.activeDungeon ? 'clear' : state.weather, now * 0.001);

    const p = state.player;
    if (state.started) {
      updateMusic(dt, isPlayerInCombat(), getActiveBossPhase());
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

      if (p.stRegenDelay > 0) {
        p.stRegenDelay = Math.max(0, p.stRegenDelay - dt);
      } else {
        p.st = Math.min(p.maxSt, p.st + dt * (p.moving ? 15.5 : 19.5));
      }
      for (let i = 0; i < 3; i++) p.skillCds[i] = Math.max(0, p.skillCds[i] - dt);
      updateActiveBuffs(dt);
      updateAshHeat(dt);

      // Camera-relative movement with fluid momentum & shortest-arc turning (+Z facing)
      let ix = joy.dx + gpMove.dx;
      let iz = joy.dy + gpMove.dy;
      if (keys.KeyW || keys.ArrowUp) iz -= 1;
      if (keys.KeyS || keys.ArrowDown) iz += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      const mag = Math.hypot(ix, iz);
      p.moving = mag > 0.08;

      if (p.vx === undefined) {
        p.vx = 0;
        p.vz = 0;
        p.stridePhase = 0;
        p.turnLean = 0;
      }

      let targetVx = 0;
      let targetVz = 0;
      let turnDelta = 0;
      if (p.moving) {
        const nx = ix / Math.max(1, mag);
        const nz = iz / Math.max(1, mag);
        const sinY = Math.sin(state.cam.yaw);
        const cosY = Math.cos(state.cam.yaw);
        const wx = nx * cosY + nz * sinY;
        const wz = -nx * sinY + nz * cosY;
        const desiredFacing = Math.atan2(wx, wz);
        let fDiff = desiredFacing - p.facing;
        while (fDiff > Math.PI) fDiff -= Math.PI * 2;
        while (fDiff < -Math.PI) fDiff += Math.PI * 2;
        turnDelta = fDiff;
        const turnAlpha = 1 - Math.exp(-(p.dodgeTimer > 0 ? 22 : 14) * dt);
        p.facing += fDiff * turnAlpha;
        const spd = (p.dodgeTimer > 0 ? 11.8 : 7.6) * (p.moveBonus || 1.0);
        targetVx = wx * spd;
        targetVz = wz * spd;
      }

      const accelRate = p.moving ? (p.dodgeTimer > 0 ? 22 : 16) : 13;
      const velAlpha = 1 - Math.exp(-accelRate * dt);
      p.vx += (targetVx - p.vx) * velAlpha;
      p.vz += (targetVz - p.vz) * velAlpha;
      const curSpeed = Math.hypot(p.vx, p.vz);
      const speedNorm = Math.min(1.4, curSpeed / 7.6);

      if (curSpeed > 0.05) {
        const stepDist = curSpeed * dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        resolveWorldCollision(p, 0.72, true);

        if (isPrologueActive() && !state.prologueChecks.move) {
          prologueWalkDist += stepDist;
          if (prologueWalkDist >= 2.8) emitPrologueEvent('move');
        }

        footstepTimer -= dt;
        if (footstepTimer <= 0 && curSpeed > 1.8 && state.settings?.quality !== 'battery') {
          footstepTimer = p.dodgeTimer > 0 ? 0.14 : 0.34;
          const wb = getWeatherBlend();
          if (!state.activeDungeon && p.y < WATER_Y + 0.55) {
            spawnWaterRippleVfx(p.x, Math.max(p.y, WATER_Y), p.z, 0xa5f3fc, 2.05, 2);
            pushWaterRipple(p.x, p.z, p.dodgeTimer > 0 ? 1.35 : 0.95);
          } else if (!state.activeDungeon && wb.rainWetness > 0.35) {
            spawnWaterRippleVfx(p.x, p.y, p.z, 0xc8eef8, 1.55, 2);
          } else {
            spawnFootstepVfx(p.x, p.y, p.z, false);
          }
        }
      } else {
        p.vx = 0;
        p.vz = 0;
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

      // Fluid Physics-Damped Anime Multi-Joint Animation (Split Pelvis/Spine, Ankles, Wrists, Combat Kinetic Chain & Flowing Cloth!)
      p.animTime += dt;
      if (speedNorm > 0.04) {
        p.stridePhase += dt * (7.8 + speedNorm * 4.2);
      }
      const wClass = getEquippedWeaponClass().id;
      const strideAmp = Math.min(1, speedNorm);
      const sw = Math.sin(p.stridePhase) * 0.66 * strideAmp;
      const isCombatPose =
        (p.bowAnim > 0 && wClass === 'gakgung') || p.parryTimer > 0 || (p.atkCd > 0.04 && wClass !== 'gakgung');
      const poseAlpha = 1 - Math.exp(-(isCombatPose ? 26 : 15) * dt);
      const limbAlpha = 1 - Math.exp(-16 * dt);

      const dodgeCrouch = p.dodgeTimer > 0 ? 0.24 : 0;
      const targetLeftLegX = sw - dodgeCrouch * 0.45;
      const targetRightLegX = -sw - dodgeCrouch * 0.45;
      const targetLeftShinX =
        (strideAmp > 0.06 ? Math.max(0, -Math.sin(p.stridePhase) * 0.72 * strideAmp) + 0.04 : 0.04) + dodgeCrouch;
      const targetRightShinX =
        (strideAmp > 0.06 ? Math.max(0, Math.sin(p.stridePhase) * 0.72 * strideAmp) + 0.04 : 0.04) + dodgeCrouch;
      const targetLeftFootX = strideAmp > 0.06 ? Math.sin(p.stridePhase - 0.9) * 0.34 * strideAmp : 0;
      const targetRightFootX = strideAmp > 0.06 ? -Math.sin(p.stridePhase - 0.9) * 0.34 * strideAmp : 0;

      playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(playerRig.leftLeg.rotation.x, targetLeftLegX, limbAlpha);
      playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(playerRig.rightLeg.rotation.x, targetRightLegX, limbAlpha);
      if (playerRig.leftShin) {
        playerRig.leftShin.rotation.x = THREE.MathUtils.lerp(playerRig.leftShin.rotation.x, targetLeftShinX, limbAlpha);
        playerRig.rightShin.rotation.x = THREE.MathUtils.lerp(playerRig.rightShin.rotation.x, targetRightShinX, limbAlpha);
      }
      if (playerRig.leftFoot) {
        playerRig.leftFoot.rotation.x = THREE.MathUtils.lerp(playerRig.leftFoot.rotation.x, targetLeftFootX, limbAlpha);
        playerRig.rightFoot.rotation.x = THREE.MathUtils.lerp(playerRig.rightFoot.rotation.x, targetRightFootX, limbAlpha);
      }

      const targetLean = p.moving ? THREE.MathUtils.clamp(-turnDelta * 0.28, -0.17, 0.17) : 0;
      p.turnLean = THREE.MathUtils.lerp(p.turnLean, targetLean, 1 - Math.exp(-10 * dt));
      const breathWave = Math.sin(p.animTime * 2.2);

      // Split Spine: Pelvis (`torso`) drives rhythmic hip yaw & banking, while Upper Spine (`chestPivot`) counter-twists & whips into strikes!
      let hipRotX = p.dodgeTimer > 0 ? 0.14 : 0.05 * strideAmp;
      let hipRotY = strideAmp > 0.05 ? Math.sin(p.stridePhase) * 0.09 * strideAmp : Math.sin(p.animTime * 1.1) * 0.02;
      let hipRotZ =
        p.turnLean * 0.58 +
        (strideAmp > 0.05 ? -Math.sin(p.stridePhase) * 0.042 * strideAmp : Math.sin(p.animTime * 0.95) * 0.018);

      let chestRotX = p.dodgeTimer > 0 ? 0.32 : 0.09 * strideAmp + breathWave * 0.024 * (1 - strideAmp);
      let chestRotY = strideAmp > 0.05 ? -Math.sin(p.stridePhase) * 0.18 * strideAmp : Math.sin(p.animTime * 1.1 + 0.5) * 0.02;
      let chestRotZ =
        p.turnLean * 0.52 + (strideAmp > 0.05 ? Math.sin(p.stridePhase) * 0.036 * strideAmp : Math.sin(p.animTime * 0.95 + 0.4) * 0.015);
      let headRotY = THREE.MathUtils.clamp(turnDelta * 0.36, -0.38, 0.38) - (hipRotY + chestRotY) * 0.65;
      let headRotX = p.dodgeTimer > 0 ? -0.18 : 0;

      let lArmX = 0, lArmY = 0, lArmZ = 0.08;
      let lForeX = -0.24, lForeZ = 0;
      let lWristX = 0, lWristZ = 0;
      let rArmX = -0.12, rArmY = 0, rArmZ = -0.08;
      let rForeX = -0.34, rForeZ = 0;
      let rWristX = 0.06, rWristZ = 0;
      let bowYaw = 0, bowRoll = -0.06, bowPitchOffset = 0.16;
      let bowPull = 0, bowShowArrow = false;
      let atkVisualHop = 0;
      let atkVisualSpin = 0;
      const wm = playerRig.weaponMeshes;

      // Compute normalized attack progress across any combo/skill/ultimate duration
      const atkDur = Math.max(0.18, p.atkDur || 0.34);
      const rawAtkT = p.atkCd > 0 ? Math.max(0, Math.min(1, 1 - p.atkCd / atkDur)) : 0;
      const tAtk = rawAtkT < 0.15 ? (rawAtkT / 0.15) * 0.06 : 0.06 + (1 - Math.pow(1 - (rawAtkT - 0.15) / 0.85, 3.0)) * 0.94;
      if (p.atkCd > 0.01) {
        if (p.atkHop > 0) atkVisualHop = Math.sin(rawAtkT * Math.PI) * p.atkHop;
        if (p.atkSpin) atkVisualSpin = tAtk * p.atkSpin;
      }

      if (p.atkCd > 0.02 && p.atkKind === 'skill_lotus') {
        // Hovering Joseon Lotus Purification Mudra — serene levitation + outward blooming palms!
        const bloom = Math.sin(rawAtkT * Math.PI);
        hipRotX = -0.08 * bloom;
        chestRotX = -0.14 * bloom;
        chestRotY = Math.sin(rawAtkT * Math.PI * 2) * 0.12;
        lArmX = -1.25 - bloom * 0.38; lArmY = 0.35 + bloom * 0.45; lArmZ = 0.42 + bloom * 0.55;
        lForeX = -0.62 + bloom * 0.42;
        rArmX = -1.25 - bloom * 0.38; rArmY = -0.35 - bloom * 0.45; rArmZ = -0.42 - bloom * 0.55;
        rForeX = -0.62 + bloom * 0.42;
        headRotX = -0.18 * bloom;
      } else if (p.bowAnim > 0 && wClass === 'gakgung') {
        // Authentic Joseon Gungdo Archery Draw Stance + Dramatic Vaulting Finisher / Rain of Nine Arrows Zenith Pose!
        const bowMax = p.atkKind === 'ult_bow' ? 0.62 : p.atkKind === 'bow_fin' ? 0.46 : 0.34;
        const drawT = Math.min(1, p.bowAnim / bowMax);
        const snapDraw = 1 - Math.pow(1 - drawT, 2.4);
        const isVault = p.atkKind === 'bow_fin' || p.atkKind === 'ult_bow';
        hipRotY = -0.16;
        hipRotX = isVault ? -0.14 * Math.sin(rawAtkT * Math.PI) : 0;
        hipRotZ = 0;
        chestRotY = -0.32;
        chestRotX = isVault ? -0.22 * Math.sin(rawAtkT * Math.PI) : -0.02;
        chestRotZ = 0;
        headRotY = 0.44;
        lArmX = isVault ? -1.78 : -1.52; lArmY = 0.28; lArmZ = 0.04;
        lForeX = -0.04;
        rArmX = isVault ? -1.48 : -1.32; rArmY = -0.36; rArmZ = -0.24;
        rForeX = -0.70 - snapDraw * 0.68; rForeZ = -0.34;
        rWristX = -0.16;
        bowPitchOffset = isVault ? -0.14 : 0;
        bowYaw = -0.28;
        bowRoll = -0.06;
        bowPull = drawT > 0.28 ? (drawT - 0.28) * 0.62 : 0;
        bowShowArrow = drawT > 0.34;
      } else if (p.parryTimer > 0) {
        // Diagonal Chyeonaegi Defensive Guard Pose with coiled hips, braced ribcage & angled wrist
        hipRotY = 0.10;
        hipRotX = 0.04;
        hipRotZ = -0.02;
        chestRotY = 0.22;
        chestRotX = 0.08;
        chestRotZ = -0.03;
        headRotY = -0.28;
        rArmX = -1.20; rArmY = -0.50; rArmZ = -0.44;
        rForeX = -0.64; rForeZ = -0.28;
        rWristX = -0.28; rWristZ = -0.22;
        lArmX = -0.92; lArmY = 0.44; lArmZ = 0.34;
        lForeX = -0.58;
        bowPitchOffset = 0;
        bowRoll = -0.12;
      } else if (p.atkCd > 0.03 && wClass !== 'gakgung') {
        hipRotZ = 0;
        chestRotZ = 0;
        const kind = p.atkKind || '';
        if (kind === 'ult_hwando' || kind === 'slash3' || kind === 'skill_dash') {
          // Explosive 360° Dragon Whirlwind / Tempest Spinning Cut — arms flared horizontally for dramatic rotational silhouette!
          const flare = Math.sin(rawAtkT * Math.PI);
          hipRotX = 0.14 * flare;
          chestRotX = 0.22 * flare;
          hipRotY = 0.25;
          chestRotY = 0.48;
          headRotY = -0.5;
          rArmX = -1.18; rArmY = -0.82 + tAtk * 1.45; rArmZ = -1.05;
          rForeX = -0.16;
          rWristX = -0.18; rWristZ = -0.35;
          lArmX = -0.78; lArmY = 0.68; lArmZ = 0.82;
          lForeX = -0.38;
        } else if (wClass === 'jangchang') {
          if (kind === 'spear_sweep') {
            // Wide 220° Two-Handed Halberd Crescent Sweep
            const totalYaw = 0.72 - tAtk * 1.54;
            hipRotY = totalYaw * 0.38;
            chestRotY = totalYaw * 0.62;
            chestRotX = 0.12 + Math.sin(tAtk * Math.PI) * 0.16;
            headRotY = -totalYaw * 0.7;
            rArmX = -1.36; rArmY = 0.56 - tAtk * 1.24; rArmZ = -0.36;
            rForeX = -0.22;
            lArmX = -1.24; lArmY = 0.72 - tAtk * 0.92; lArmZ = 0.34;
            lForeX = -0.32;
          } else {
            // Explosive Dragon-Lance Forward Lunge (enhanced snap on spear_fin / ult_spear!)
            const heavyBoost = kind === 'ult_spear' || kind === 'spear_fin' ? 1.25 : 1.0;
            const totalYaw = (-0.44 + tAtk * 0.90) * heavyBoost;
            hipRotY = totalYaw * 0.36;
            chestRotY = totalYaw * 0.64;
            hipRotX = 0.06;
            chestRotX = 0.08 + Math.sin(tAtk * Math.PI) * 0.22 * heavyBoost;
            headRotY = -totalYaw * 0.72;
            rArmX = -1.52; rArmY = 0; rArmZ = -0.08;
            rForeX = -0.86 + tAtk * 0.84;
            rWristX = -0.16 + tAtk * 0.26;
            lArmX = -1.18; lArmY = 0.44; lArmZ = 0.24;
            lForeX = -0.34;
          }
        } else {
          // Expressive Joseon Hwando Saber Choreography (slash1 Rising Diagonal -> slash2 Reverse Backhand -> slash_fin / skill_cleave Leaping Moon Cleave)
          let totalYaw = 0;
          if (kind === 'slash_fin' || kind === 'skill_cleave') {
            totalYaw = -0.28 + tAtk * 0.56;
            hipRotX = -0.10 + tAtk * 0.28;
            chestRotX = -0.28 + tAtk * 0.64;
            rArmX = -2.68 + tAtk * 3.24; rArmY = -0.12 + tAtk * 0.26; rArmZ = 0.16;
            rWristX = -0.48 + tAtk * 0.98;
          } else if (kind === 'slash2') {
            totalYaw = 0.64 - tAtk * 1.32;
            chestRotX = 0.09 + Math.sin(tAtk * Math.PI) * 0.14;
            rArmX = -0.64 - tAtk * 1.14; rArmY = 0.52 - tAtk * 1.08; rArmZ = 0.42 - tAtk * 0.74;
            rWristX = 0.28 - tAtk * 0.72; rWristZ = 0.22 - tAtk * 0.44;
          } else {
            totalYaw = -0.62 + tAtk * 1.32;
            chestRotX = 0.08 + Math.sin(tAtk * Math.PI) * 0.14;
            rArmX = -1.86 + tAtk * 2.38; rArmY = -0.42 + tAtk * 1.04; rArmZ = -0.50 + tAtk * 0.78;
            rWristX = -0.38 + tAtk * 0.80; rWristZ = -0.20 + tAtk * 0.42;
          }
          hipRotY = totalYaw * 0.34;
          chestRotY = totalYaw * 0.66;
          headRotY = -totalYaw * 0.68;
          rForeX = -0.24 - Math.sin(tAtk * Math.PI) * 0.22;
          lArmX = -0.54; lArmY = 0.28; lArmZ = 0.30;
          lForeX = -0.62;
          lWristX = 0.16;
        }
      } else {
        // Natural Idle & Running Stance with Smooth Breathing, Bent Elbows, Relaxed Wrists & Upright Bow Carry
        const idleBreath = breathWave * 0.04 * (1 - strideAmp);
        lArmX = wClass === 'gakgung' ? -0.24 - sw * 0.32 : -sw * 0.58 + idleBreath;
        lArmZ = 0.08 + idleBreath * 0.4;
        lForeX = wClass === 'gakgung' ? -0.34 : -0.24 - Math.max(0, sw) * 0.30;
        lWristX = wClass === 'gakgung' ? 0 : Math.sin(p.stridePhase) * 0.14 * strideAmp;
        rArmX = sw * 0.50 - (wClass === 'jangchang' ? 0.32 : 0.12) - idleBreath;
        rArmZ = -0.08 - idleBreath * 0.4;
        rForeX = wClass === 'jangchang' ? -0.48 : -0.34 - Math.max(0, -sw) * 0.26;
        rWristX = 0.08 - Math.sin(p.stridePhase) * 0.14 * strideAmp;
      }

      playerRig.leftArm.rotation.x = THREE.MathUtils.lerp(playerRig.leftArm.rotation.x, lArmX, poseAlpha);
      playerRig.leftArm.rotation.y = THREE.MathUtils.lerp(playerRig.leftArm.rotation.y, lArmY, poseAlpha);
      playerRig.leftArm.rotation.z = THREE.MathUtils.lerp(playerRig.leftArm.rotation.z, lArmZ, poseAlpha);
      playerRig.leftForearm.rotation.x = THREE.MathUtils.lerp(playerRig.leftForearm.rotation.x, lForeX, poseAlpha);
      playerRig.leftForearm.rotation.z = THREE.MathUtils.lerp(playerRig.leftForearm.rotation.z, lForeZ, poseAlpha);
      if (playerRig.leftWrist) {
        playerRig.leftWrist.rotation.x = THREE.MathUtils.lerp(playerRig.leftWrist.rotation.x, lWristX, poseAlpha);
        playerRig.leftWrist.rotation.z = THREE.MathUtils.lerp(playerRig.leftWrist.rotation.z, lWristZ, poseAlpha);
      }

      playerRig.rightArm.rotation.x = THREE.MathUtils.lerp(playerRig.rightArm.rotation.x, rArmX, poseAlpha);
      playerRig.rightArm.rotation.y = THREE.MathUtils.lerp(playerRig.rightArm.rotation.y, rArmY, poseAlpha);
      playerRig.rightArm.rotation.z = THREE.MathUtils.lerp(playerRig.rightArm.rotation.z, rArmZ, poseAlpha);
      playerRig.rightForearm.rotation.x = THREE.MathUtils.lerp(playerRig.rightForearm.rotation.x, rForeX, poseAlpha);
      playerRig.rightForearm.rotation.z = THREE.MathUtils.lerp(playerRig.rightForearm.rotation.z, rForeZ, poseAlpha);
      if (playerRig.rightWrist) {
        playerRig.rightWrist.rotation.x = THREE.MathUtils.lerp(playerRig.rightWrist.rotation.x, rWristX, poseAlpha);
        playerRig.rightWrist.rotation.z = THREE.MathUtils.lerp(playerRig.rightWrist.rotation.z, rWristZ, poseAlpha);
      }

      playerRig.torso.rotation.x = THREE.MathUtils.lerp(playerRig.torso.rotation.x, hipRotX, poseAlpha);
      playerRig.torso.rotation.y = THREE.MathUtils.lerp(playerRig.torso.rotation.y, hipRotY, poseAlpha);
      playerRig.torso.rotation.z = THREE.MathUtils.lerp(playerRig.torso.rotation.z, hipRotZ, poseAlpha);
      if (playerRig.chestPivot) {
        playerRig.chestPivot.rotation.x = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.x, chestRotX, poseAlpha);
        playerRig.chestPivot.rotation.y = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.y, chestRotY, poseAlpha);
        playerRig.chestPivot.rotation.z = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.z, chestRotZ, poseAlpha);
        playerRig.chestPivot.scale.y = 1 + breathWave * 0.013 * (1 - strideAmp);
      }

      // Keep Gakgung Horn Bow 100% VERTICAL in world space using live smoothed full spine + arm + wrist chain!
      if (wm && wm.bowGrp && wClass === 'gakgung') {
        const chestPitch = playerRig.chestPivot ? playerRig.chestPivot.rotation.x : 0;
        const wristPitch = playerRig.leftWrist ? playerRig.leftWrist.rotation.x : 0;
        wm.bowGrp.rotation.x =
          -(playerRig.torso.rotation.x + chestPitch + playerRig.leftArm.rotation.x + playerRig.leftForearm.rotation.x + wristPitch) +
          bowPitchOffset;
        wm.bowGrp.rotation.y = THREE.MathUtils.lerp(wm.bowGrp.rotation.y, bowYaw, poseAlpha);
        wm.bowGrp.rotation.z = THREE.MathUtils.lerp(wm.bowGrp.rotation.z, bowRoll, poseAlpha);
        wm.bowStrTop.position.z = -0.14 - bowPull * 0.5;
        wm.bowStrTop.rotation.x = -bowPull * 0.72;
        wm.bowStrBot.position.z = -0.14 - bowPull * 0.5;
        wm.bowStrBot.rotation.x = bowPull * 0.72;
        wm.nockedArrow.visible = bowShowArrow;
        wm.nockedArrow.position.z = -bowPull;
      }

      const headAlpha = 1 - Math.exp(-10 * dt);
      if (playerRig.neckPivot && playerRig.head) {
        playerRig.neckPivot.rotation.y = THREE.MathUtils.lerp(playerRig.neckPivot.rotation.y, headRotY * 0.36, headAlpha);
        playerRig.neckPivot.rotation.x = THREE.MathUtils.lerp(playerRig.neckPivot.rotation.x, headRotX * 0.35, headAlpha);
        playerRig.head.rotation.y = THREE.MathUtils.lerp(playerRig.head.rotation.y, headRotY * 0.64, headAlpha);
        playerRig.head.rotation.x = THREE.MathUtils.lerp(playerRig.head.rotation.x, headRotX * 0.65, headAlpha);
      } else if (playerRig.head) {
        playerRig.head.rotation.y = THREE.MathUtils.lerp(playerRig.head.rotation.y, headRotY, headAlpha);
      }
      updateCharacterBlink(playerRig, dt);
      if ((p.hurtExprTimer || 0) > 0) p.hurtExprTimer = Math.max(0, p.hurtExprTimer - dt);
      let playerMood = 'calm';
      if (state.cinematicCam) playerMood = 'joy';
      else if ((p.hurtExprTimer || 0) > 0) playerMood = 'wince';
      else if (p.parryTimer > 0 || (p.atkCd > 0.04 && (p.atkKind || '').startsWith('ult_'))) playerMood = 'awe';
      else if (p.atkCd > 0.04 || locked) playerMood = 'combat';
      let gazeX = 0;
      if (locked) {
        let gDiff = Math.atan2(locked.x - p.x, locked.z - p.z) - p.facing;
        while (gDiff > Math.PI) gDiff -= Math.PI * 2;
        while (gDiff < -Math.PI) gDiff += Math.PI * 2;
        gazeX = THREE.MathUtils.clamp(gDiff * 1.4, -1, 1);
      } else {
        gazeX = THREE.MathUtils.clamp(turnDelta * 2.2, -0.75, 0.75);
      }
      setCharacterExpression(playerRig, playerMood, gazeX, p.dodgeTimer > 0 ? 0.35 : 0);

      // Live GPU-rippling Hanbok cloth + multi-segment spring physics for Dopo coat tails, ribbons, hair tail & Norigae!
      const combatImpulse =
        p.dodgeTimer > 0 ? 1.35 : p.atkCd > 0.08 ? (p.atkSpin ? 1.55 : 1.08) : p.parryTimer > 0 ? 0.55 : p.bowAnim > 0 ? 0.45 : 0;
      updateRigClothAndSprings(playerRig, dt, {
        speed: speedNorm,
        swirl: THREE.MathUtils.clamp(-turnDelta * 0.85 + (p.atkSpin ? 1.1 : isCombatPose ? -chestRotY * 0.5 : 0), -1.15, 1.15),
        impulse: combatImpulse,
        stridePhase: p.stridePhase,
        time: p.animTime
      });

      const hipBase = playerRig.hipBaseY ?? 0.94;
      const dodgeDrop = p.dodgeTimer > 0 ? -0.075 : 0;
      const targetTorsoY =
        hipBase + dodgeDrop + Math.abs(Math.sin(p.stridePhase)) * 0.044 * strideAmp + breathWave * 0.012 * (1 - strideAmp);
      playerRig.torso.position.y = THREE.MathUtils.lerp(playerRig.torso.position.y, targetTorsoY, 1 - Math.exp(-16 * dt));
      if (playerRig.relicAuraGroup && playerRig.relicAuraGroup.visible) {
        playerRig.relicAuraGroup.rotation.y += dt * 1.45;
      }
      if (playerRig.talismanOrb && playerRig.talismanOrb.visible) {
        playerRig.talismanOrb.rotation.y += dt * 2.1;
        playerRig.talismanOrb.position.y = 1.06 + Math.sin(p.animTime * 2.6) * 0.08;
      }

      // Save transient combat leap/spin offsets for visual root placement below
      p._visualHop = atkVisualHop;
      p._visualSpin = atkVisualSpin;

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
        updateLandmarkZones(p.x, p.z);
        updateNpcs(dt, p);
        updateAmbientNpcs(dt, p);
        updateWildlife(dt);
        const compFollower = getCompanionFollowerState();
        updateGrassBenders(dt, p.x, p.z, compFollower ? compFollower.x : 9999, compFollower ? compFollower.z : 9999);
      }
      updateWorldEvents(dt, landmarkRefs.eventMarkers);
      updateObjectiveBeacon(dt, getActiveObjectiveTarget());

      const activePool = getActiveEnemies();
      const hasNearbyEnemy = activePool.some((e) => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 28);
      updateCombatContextHud(hasNearbyEnemy);

      updateCompanionFollower(dt, activePool, (enemy, dmg, _compId, colHex) => {
        if (!enemy || enemy.dead) return;
        enemy.hp = Math.max(0, enemy.hp - dmg);
        enemy.posture = Math.min(enemy.maxPosture || 100, (enemy.posture || 0) + 9);
        enemy.hitFlash = 0.14;
        const hexCss = '#' + colHex.toString(16).padStart(6, '0');
        popWorldText(enemy.x, enemy.y + 2.0, enemy.z, `✦ ${dmg}`, hexCss, 14);
        if (enemy.hp <= 0) handleEnemyDeath(enemy);
      });

      updateInteractButton(getNearestInteraction());
      updateEnemies(dt, damagePlayer);
      updateSparringTrial(dt);
      updateComboRank(dt);
      const comboQiMult = getComboQiMultiplier();
      if (comboQiMult > 1.0 && p.qi < p.maxQi) {
        p.qi = Math.min(p.maxQi, p.qi + dt * (comboQiMult - 1) * 9.5);
      }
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

    // Position player (with combat leap/360° spin flourish) & trace live weapon-tip motion ribbon trail
    p.y = getTerrainHeight(p.x, p.z);
    playerRig.root.position.set(p.x, p.y + (p._visualHop || 0), p.z);
    playerRig.root.rotation.y = p.facing + (p._visualSpin || 0);
    playerRig.root.updateMatrixWorld(true);
    const activeWClass = getEquippedWeaponClass().id;
    const trailActive =
      state.started &&
      !state.paused &&
      p.atkCd > 0.03 &&
      activeWClass !== 'gakgung' &&
      p.atkKind !== 'skill_lotus';
    const stanceCol = (STANCES[p.stance] || STANCES.dragon).hex;
    updateWeaponTrail(playerRig, dt, trailActive, stanceCol, activeWClass);

    // Smooth impact FOV punch & Photo Studio zoom FOV (only updates projection matrix when active!)
    const baseFov = state.photoMode ? state.photoStudio?.fov || 46 : 46;
    if ((state.cam.fovPunch || 0) > 0.01 || Math.abs(camera.fov - baseFov) > 0.02) {
      state.cam.fovPunch = Math.max(0, (state.cam.fovPunch || 0) - dt * 14);
      const targetFov = baseFov + (state.photoMode ? 0 : state.cam.fovPunch || 0);
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 18));
        camera.updateProjectionMatrix();
      }
    }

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
      _camGoalPos.set(goalX, goalY, goalZ);
      _camGoalLook.set(c.x, c.y, c.z);
      smoothCamPos.lerp(_camGoalPos, Math.min(1, dt * 6));
      smoothCamLook.lerp(_camGoalLook, Math.min(1, dt * 7));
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
      _camGoalPos.set(cx, Math.max(minCamY, cy), cz);
      _camGoalLook.set(p.x, p.y + 1.5, p.z);
      if (!camInit) {
        smoothCamPos.copy(_camGoalPos);
        smoothCamLook.copy(_camGoalLook);
        camInit = true;
      } else {
        smoothCamPos.lerp(_camGoalPos, Math.min(1, dt * 14));
        smoothCamLook.lerp(_camGoalLook, Math.min(1, dt * 16));
      }
      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothCamLook);
      if (!state.photoMode) {
        updateWorldTags();
        updateOffscreenThreats(camera, getActiveEnemies());
      }
    }

    renderFrame();
  }

  requestAnimationFrame(animate);
}

function safeBoot() {
  try {
    boot();
  } catch (err) {
    console.error('Ashfall of Joseon boot error:', err);
    const box = document.createElement('div');
    box.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:#0d0b09;color:#f0e2c8;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:Georgia,serif;';
    box.innerHTML = `<div style="max-width:420px;border:1px solid #d9ae59;border-radius:12px;padding:20px;background:#191410;">
      <div style="font-size:16px;font-weight:700;color:#f6d58e;margin-bottom:8px;">ASHFALL OF JOSEON</div>
      <div style="font-size:13px;color:#c9b898;margin-bottom:14px;">The 3D renderer encountered an error while starting on this browser:<br/><code style="color:#f87171;font-size:11px;word-break:break-word;">${String(err?.message || err)}</code></div>
      <button onclick="location.reload()" style="background:#b52b23;color:#f9ebd2;border:1px solid #d9ae59;border-radius:8px;padding:10px 18px;font-weight:700;cursor:pointer;">RELOAD GAME</button>
    </div>`;
    document.body.appendChild(box);
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', safeBoot, { once: true });
} else {
  safeBoot();
}
