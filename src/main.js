import * as THREE from 'three';
import './styles/main.css';

import { startAmbientAudio, updateAmbientAudio } from './core/ambientAudio.js';
import { playSfx } from './core/audio.js';
import { updateGlobalClothWind } from './core/clothPhysics.js';
import { gpMove, initGamepad, updateGamepad } from './core/gamepad.js';
import { initInput, joy, keys } from './core/input.js';
import { startMusic, updateMusic } from './core/music.js';
import {
  camera,
  initScene,
  prewarmSceneShaders,
  registerDepthReadyHook,
  renderFrame,
  setCinemaFocusDistance,
  updateDayNight
} from './core/scene.js';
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
import { clearBossArenaEffects, updateBossArenaEffects } from './bosses/bossPhases.js';
import {
  checkBossRevealProximity,
  isBossCinematicActive,
  resetSeenBossCinematics,
  skipBossCinematic,
  updateBossCinematic
} from './bosses/cinematicDirector.js';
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
  spawnFootprintDecal,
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
import { createPlayerRig, updatePlayerAppearance } from './models/characterBuilder.js';
import {
  getCompanionFollowerState,
  initCompanionFollower,
  updateCompanionFollower
} from './models/companionFollower.js';
import { buildNpcs, syncPrologueNpcPositions, updateDialogueLipSync, updateNpcs } from './models/npcs.js';
import { updatePlayerRigAnimation } from './models/playerAnimator.js';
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
import { captureHeroPortrait3D } from './ui/heroPortrait3d.js';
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
import { buildOverworldDestructibles, updateDestructibles } from './world/destructibles.js';
import { getRegionAt, getTerrainHeight } from './world/topography.js';
import { updateVolumetricFires } from './world/volumetricFire.js';
import {
  buildOverworldVolumetricFog,
  syncVolumetricFogDepth,
  updateVolumetricFog
} from './world/volumetricFog.js';
import { buildWeatherSystem, getWeatherBlend, updateWeather } from './world/weather.js';
import { buildWildlife, updateWildlife } from './world/wildlife.js';

const smoothCamPos = new THREE.Vector3();
const smoothCamLook = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
let camInit = false;
let footstepTimer = 0;
let leftFootStep = true;
let prologueWalkDist = 0;

function boot() {
  const syncPrologueWorld = () => {
    syncPrologueDummy();
    syncPrologueNpcPositions();
  };

  const resetWorldForNgPlus = () => {
    if (state.activeDungeon) exitDungeon();
    resetSeenBossCinematics();
    syncFoundClues();
    syncDefeatedBosses();
    syncPrologueWorld();
    recalcStats();
    updateHud();
    updatePrologueCoachHud();
  };

  registerHudUpdateHook(updateHud);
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
      skipBossCinematic();
      clearTransientVfx();
      clearBossHazards();
      clearBossArenaEffects();
    }
  });
  registerDepthReadyHook(syncVolumetricFogDepth);

  const { canvas } = initScene();
  registerNotificationCamera(camera);

  buildTerrain();
  buildFoliageAndNature();
  buildOpenWorldLandmarks();
  buildOverworldDestructibles();
  buildAtmosphere();
  buildOverworldVolumetricFog();
  buildWeatherSystem();
  buildWildlife();
  buildNpcs();
  buildAmbientNpcs();
  buildEnemies();
  initCompanionFollower();

  const playerRig = createPlayerRig();
  const refreshHeroAppearance = () => {
    updatePlayerAppearance();
    setTimeout(() => captureHeroPortrait3D(playerRig), 40);
  };
  registerAppearanceHook(refreshHeroAppearance);
  recalcStats();

  const bossCineOverlay = document.getElementById('boss-cine-overlay');
  if (bossCineOverlay) bossCineOverlay.addEventListener('click', () => skipBossCinematic());
  window.addEventListener('keydown', (e) => {
    if (isBossCinematicActive() && (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter')) {
      e.preventDefault();
      skipBossCinematic();
    }
  });

  // Non-blocking progressive shader warmup (compileAsync when available) with calligraphy seal feedback
  const warmupPill = document.getElementById('boot-warmup');
  const warmupText = document.getElementById('boot-warmup-text');
  const finishWarmupUi = () => {
    if (warmupText) warmupText.textContent = 'Realm Shaders Ready';
    if (warmupPill) warmupPill.classList.add('done');
    captureHeroPortrait3D(playerRig);
  };
  setTimeout(() => {
    prewarmSceneShaders((_p, label) => {
      if (warmupText && label) warmupText.textContent = label;
    }).finally(finishWarmupUi);
  }, 60);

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
    refreshHeroAppearance();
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
          leftFootStep = !leftFootStep;
          const wb = getWeatherBlend();
          const isWetStep = !state.activeDungeon && (wb.rainWetness > 0.28 || p.y < WATER_Y + 1.35);
          if (!state.activeDungeon && p.y < WATER_Y + 0.55) {
            spawnWaterRippleVfx(p.x, Math.max(p.y, WATER_Y), p.z, 0xa5f3fc, 2.05, 2);
            pushWaterRipple(p.x, p.z, p.dodgeTimer > 0 ? 1.35 : 0.95);
            spawnFootprintDecal(p.x, p.z, p.facing, leftFootStep, true);
          } else if (!state.activeDungeon && wb.rainWetness > 0.35) {
            spawnWaterRippleVfx(p.x, p.y, p.z, 0xc8eef8, 1.55, 2);
            spawnFootprintDecal(p.x, p.z, p.facing, leftFootStep, true);
          } else {
            spawnFootstepVfx(p.x, p.y, p.z, false);
            if (!state.activeDungeon && (isWetStep || Math.abs(p.x) > 42 || p.z < -42)) {
              spawnFootprintDecal(p.x, p.z, p.facing, leftFootStep, isWetStep);
            }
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

      updatePlayerRigAnimation(playerRig, p, dt, speedNorm, turnDelta, locked);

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
      if (!state.photoMode && !state.cinematicCam) {
        checkBossRevealProximity(activePool, p.x, p.z, Boolean(state.activeDungeon));
      }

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
      updateBossArenaEffects(dt);
      updateEnemyProjectiles(dt, damagePlayer);
      updatePlayerArrows(dt, activePool, applyPlayerArrowHit);
      updateHud();
      drawMinimap();
    }

    if (!state.activeDungeon) {
      updateKoiFish(dt);
      if (state.dialogueSpeaker) {
        updateDialogueLipSync(dt);
      }
    }
    updateSlashVfx(dt);
    updateDestructibles(dt);
    updateVolumetricFires(dt);
    updateVolumetricFog(dt);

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
    } else if (isBossCinematicActive()) {
      updateBossCinematic(dt, camera, smoothCamPos, smoothCamLook, Boolean(state.activeDungeon));
    } else {
      const shakeAmt = state.cam.shake || 0;
      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.55 : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.45 : 0;
      state.cam.shake = Math.max(0, shakeAmt - dt * 2.6);

      const effDist = state.cam.dist - (state.cam.zoomPulse || 0) * 3.0;
      if (state.photoMode) setCinemaFocusDistance(effDist);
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
