import * as THREE from 'three';
import './styles/main.css';

import { startAmbientAudio, updateAmbientAudio } from './core/ambientAudio.js';
import { playSfx } from './core/audio.js';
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
  syncPrologueDummy,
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
import {
  closeDialogue,
  openDialogue,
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
import {
  buildOpenWorldLandmarks,
  updateInteractables,
  updateObjectiveBeacon
} from './world/landmarks.js';
import { buildFoliageAndNature, buildTerrain, updateKoiFish } from './world/terrain.js';
import { getRegionAt, getTerrainHeight } from './world/topography.js';
import { buildWeatherSystem, updateWeather } from './world/weather.js';
import { buildWildlife, updateWildlife } from './world/wildlife.js';

const smoothCamPos = new THREE.Vector3();
const smoothCamLook = new THREE.Vector3();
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

      if (p.stRegenDelay > 0) {
        p.stRegenDelay = Math.max(0, p.stRegenDelay - dt);
      } else {
        p.st = Math.min(p.maxSt, p.st + dt * (p.moving ? 15.5 : 19.5));
      }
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
        const stepDist = spd * dt;
        p.x += wx * stepDist;
        p.z += wz * stepDist;
        resolveWorldCollision(p, 0.72, true);

        if (isPrologueActive() && !state.prologueChecks.move) {
          prologueWalkDist += stepDist;
          if (prologueWalkDist >= 2.8) emitPrologueEvent('move');
        }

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

      // Expressive Articulated Joseon Animation (Elbows, Knees, 3-Step Combo, Parry Guard & True Vertical Gakgung Draw!)
      p.animTime += dt;
      const wClass = getEquippedWeaponClass().id;
      const sw = p.moving ? Math.sin(p.animTime * 11.5) * 0.64 : 0;
      playerRig.leftLeg.rotation.x = sw;
      playerRig.rightLeg.rotation.x = -sw;
      if (playerRig.leftShin) {
        playerRig.leftShin.rotation.x = p.moving ? Math.max(0, -Math.sin(p.animTime * 11.5) * 0.62) : 0.04;
        playerRig.rightShin.rotation.x = p.moving ? Math.max(0, Math.sin(p.animTime * 11.5) * 0.62) : 0.04;
      }

      let torsoRotX = p.dodgeTimer > 0 ? 0.34 : p.moving ? 0.10 : 0;
      let torsoRotY = 0;
      const wm = playerRig.weaponMeshes;

      if (p.bowAnim > 0 && wClass === 'gakgung') {
        // Authentic Joseon Gungdo Archery Draw Stance: Sideways torso, VERTICAL horn bow in left hand, right elbow drawing string!
        const drawT = Math.min(1, p.bowAnim / 0.36);
        torsoRotY = -0.36;
        playerRig.leftArm.rotation.set(-1.52, 0.28, 0.04);
        playerRig.leftForearm.rotation.set(-0.04, 0, 0);
        playerRig.rightArm.rotation.set(-1.32, -0.34, -0.22);
        playerRig.rightForearm.rotation.set(-0.72 - drawT * 0.56, 0, -0.34);
        if (wm && wm.bowGrp) {
          // Counter-rotate bow X pitch so Gakgung stands 100% VERTICAL in world space!
          wm.bowGrp.rotation.set(-(playerRig.leftArm.rotation.x + playerRig.leftForearm.rotation.x), -0.28, -0.06);
          const pull = drawT > 0.35 ? (drawT - 0.35) * 0.52 : 0;
          wm.bowStrTop.position.z = -0.14 - pull * 0.5;
          wm.bowStrTop.rotation.x = -pull * 0.72;
          wm.bowStrBot.position.z = -0.14 - pull * 0.5;
          wm.bowStrBot.rotation.x = pull * 0.72;
          wm.nockedArrow.visible = drawT > 0.42;
          wm.nockedArrow.position.z = -pull;
        }
      } else if (p.parryTimer > 0) {
        // Diagonal Chyeonaegi Defensive Guard Pose
        torsoRotY = 0.26;
        torsoRotX = 0.08;
        playerRig.rightArm.rotation.set(-1.18, -0.48, -0.42);
        playerRig.rightForearm.rotation.set(-0.62, 0, -0.26);
        playerRig.leftArm.rotation.set(-0.90, 0.42, 0.32);
        playerRig.leftForearm.rotation.set(-0.55, 0, 0);
        if (wm && wm.bowGrp && wClass === 'gakgung') {
          wm.bowGrp.rotation.set(-(playerRig.leftArm.rotation.x + playerRig.leftForearm.rotation.x), 0, -0.12);
          wm.bowStrTop.position.z = -0.14;
          wm.bowStrTop.rotation.x = 0;
          wm.bowStrBot.position.z = -0.14;
          wm.bowStrBot.rotation.x = 0;
          wm.nockedArrow.visible = false;
        }
      } else if (p.atkCd > 0.04 && wClass !== 'gakgung') {
        const tAtk = Math.max(0, Math.min(1, 1 - p.atkCd / 0.34));
        if (wClass === 'jangchang') {
          // Explosive Two-Hand Jangchang War Spear Forward Lunge
          torsoRotY = -0.28 + tAtk * 0.58;
          torsoRotX = 0.14;
          playerRig.rightArm.rotation.set(-1.42, 0, -0.08);
          playerRig.rightForearm.rotation.set(-0.68 + tAtk * 0.65, 0, 0);
          playerRig.leftArm.rotation.set(-1.14, 0.42, 0.24);
          playerRig.leftForearm.rotation.set(-0.34, 0, 0);
        } else {
          // 3-Step Sweeping Hwando Saber Combo Arcs
          const step = p.combo % 3;
          if (step === 0) {
            torsoRotY = -0.44 + tAtk * 0.94;
            playerRig.rightArm.rotation.set(-1.72 + tAtk * 2.15, -0.34 + tAtk * 0.85, -0.42 + tAtk * 0.62);
          } else if (step === 1) {
            torsoRotY = 0.44 - tAtk * 0.92;
            playerRig.rightArm.rotation.set(-0.72 - tAtk * 0.95, 0.42 - tAtk * 0.88, 0.34 - tAtk * 0.58);
          } else {
            torsoRotX = -0.08 + tAtk * 0.38;
            playerRig.rightArm.rotation.set(-2.32 + tAtk * 2.75, 0, 0.12);
          }
          playerRig.rightForearm.rotation.set(-0.26, 0, 0);
          playerRig.leftArm.rotation.set(-0.44, 0.22, 0.24);
          playerRig.leftForearm.rotation.set(-0.56, 0, 0);
        }
      } else {
        // Natural Idle & Running Stance with Bent Elbows & Upright Bow Carry
        playerRig.leftArm.rotation.set(wClass === 'gakgung' ? -0.24 - sw * 0.35 : -sw * 0.56, 0, 0.08);
        playerRig.leftForearm.rotation.set(wClass === 'gakgung' ? -0.34 : -0.24 - Math.max(0, sw) * 0.28, 0, 0);
        playerRig.rightArm.rotation.set(sw * 0.48 - (wClass === 'jangchang' ? 0.32 : 0.12), 0, -0.08);
        playerRig.rightForearm.rotation.set(wClass === 'jangchang' ? -0.48 : -0.34 - Math.max(0, -sw) * 0.24, 0, 0);
        if (wm && wm.bowGrp) {
          // Upright heroic carry posture when walking/idle with Gakgung
          wm.bowGrp.rotation.set(-(playerRig.leftArm.rotation.x + playerRig.leftForearm.rotation.x) + 0.16, 0, -0.06);
          wm.bowStrTop.position.z = -0.14;
          wm.bowStrTop.rotation.x = 0;
          wm.bowStrBot.position.z = -0.14;
          wm.bowStrBot.rotation.x = 0;
          wm.nockedArrow.visible = false;
        }
      }

      playerRig.torso.rotation.x = torsoRotX;
      playerRig.torso.rotation.y = torsoRotY;

      if (playerRig.coatTailBack) {
        const tailLift = p.dodgeTimer > 0 ? 0.58 : p.moving ? 0.24 + Math.sin(p.animTime * 11.5) * 0.12 : Math.sin(p.animTime * 2) * 0.04;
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
      updateObjectiveBeacon(dt, getActiveObjectiveTarget());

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
