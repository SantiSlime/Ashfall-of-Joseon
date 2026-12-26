import { MATS, RARITY } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { emitPrologueEvent, gainXp, notifyHudUpdate, saveGame, state } from '../core/state.js';
import { completeWorldEvent, isWorldEventActive } from '../quests/worldEvents.js';
import { popWorldText, toast } from '../ui/notifications.js';
import { craftRecipe } from './craftingSystem.js';
import { gainMasteryXp, getMasteryInfo, rollBonusYield, rollSpecialDiscovery } from './mastery.js';
import { temperGear } from './tempering.js';

let active = false;
let mode = null; // 'fish' | 'mine' | 'forge' | 'alchemy'
let payload = null; // recipeIndex, temperItem, oreNode, or onComplete callback
let cursorPos = 12;
let cursorDir = 1;
let cursorSpeed = 78;
let zoneLeft = 36;
let zoneWidth = 28;
let strikesDone = 0;
let strikesHit = 0;
let simmerProg = 0;
let simmerTimeLeft = 6.5;

export function isMinigameActive() {
  return active;
}

function setUiText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function syncZoneUi(zoneBg) {
  const zoneEl = document.getElementById('fish-zone');
  if (zoneEl) {
    zoneEl.style.left = `${zoneLeft}%`;
    zoneEl.style.width = `${zoneWidth}%`;
    if (zoneBg) zoneEl.style.background = zoneBg;
  }
}

function syncProgressUi(show, pct, barColor = 'linear-gradient(90deg, #4fa890, #7ee0c3)') {
  const wrap = document.getElementById('mg-prog-wrap');
  const fill = document.getElementById('mg-prog-fill');
  if (wrap) wrap.style.display = show ? 'block' : 'none';
  if (fill) {
    fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    fill.style.background = barColor;
  }
}

export function startMinigame(newMode, data = null) {
  active = true;
  mode = newMode;
  payload = data;
  state.paused = true;
  strikesDone = 0;
  strikesHit = 0;
  simmerProg = 0;
  simmerTimeLeft = 7.0;

  if (mode === 'fish') {
    const info = getMasteryInfo('fishing');
    zoneWidth = 24 + (info.rank - 1) * 3.5;
    zoneLeft = 50 - zoneWidth / 2;
    cursorPos = 10;
    cursorDir = 1;
    cursorSpeed = 76;
    setUiText('mg-seal', '강낚시 · FISHING');
    setUiText('mg-title', 'River Angling · Spirit Koi');
    setUiText('mg-subtitle', 'Tap REEL IN (or Space) inside the golden glow to land a Spirit Koi!');
    setUiText('mg-status', `Fishing Rank ${info.roman} · Catch Zone ${Math.round(zoneWidth)}%`);
    setUiText('btn-fish-reel', 'REEL IN!');
    syncZoneUi('linear-gradient(90deg, rgba(217,174,89,0.28), rgba(246,213,142,0.72), rgba(217,174,89,0.28))');
    syncProgressUi(false, 0);
  } else if (mode === 'mine') {
    const info = getMasteryInfo('mining');
    zoneWidth = 22 + (info.rank - 1) * 3.5;
    zoneLeft = 36 + Math.random() * (64 - zoneWidth - 18);
    cursorPos = 6;
    cursorDir = 1;
    cursorSpeed = 88;
    setUiText('mg-seal', '채광 · MINING');
    setUiText('mg-title', `Ore Resonance · ${data?.node?.name || 'Mineral Vein'}`);
    setUiText('mg-subtitle', 'Strike inside the celadon fracture band for DOUBLE ORE + bonus Celadon Jade!');
    setUiText('mg-status', `Mining Rank ${info.roman} · Precision Fracture Strike`);
    setUiText('btn-fish-reel', 'STRIKE VEIN!');
    syncZoneUi('linear-gradient(90deg, rgba(79,168,144,0.3), rgba(126,224,195,0.82), rgba(79,168,144,0.3))');
    syncProgressUi(false, 0);
  } else if (mode === 'forge') {
    const info = getMasteryInfo('smithing');
    zoneWidth = 23 + (info.rank - 1) * 3.2;
    zoneLeft = 50 - zoneWidth / 2;
    cursorPos = 8;
    cursorDir = 1;
    cursorSpeed = 92;
    setUiText('mg-seal', '대장간 · SMITHING');
    setUiText('mg-title', data?.temperItem ? 'Anvil Tempering Rhythm' : 'Master Jang’s Anvil Rhythm');
    setUiText('mg-subtitle', 'Land 3 golden hammer strikes on the ember sweet spot to GUARANTEE Masterwork quality!');
    setUiText('mg-status', `Hammer Strike 1 / 3 · Golden Hits: 0`);
    setUiText('btn-fish-reel', 'HAMMER ANVIL!');
    syncZoneUi('linear-gradient(90deg, rgba(255,106,51,0.35), rgba(251,191,36,0.85), rgba(255,106,51,0.35))');
    syncProgressUi(true, 0, 'linear-gradient(90deg, #ff6a33, #fbbf24)');
  } else if (mode === 'alchemy') {
    const info = getMasteryInfo('herbalism');
    zoneWidth = 28 + (info.rank - 1) * 3.5;
    zoneLeft = 42;
    cursorPos = 45;
    cursorDir = 0;
    setUiText('mg-seal', '약탕기 · ALCHEMY');
    setUiText('mg-title', 'Medicinal Decoction Simmer');
    setUiText('mg-subtitle', 'Tap STIR FLAME (or Space) to keep the heat bobber inside the jade simmer band!');
    setUiText('mg-status', `Simmer Harmony: 0% · Time: 7.0s`);
    setUiText('btn-fish-reel', 'STIR FLAME!');
    syncZoneUi('linear-gradient(90deg, rgba(79,168,144,0.28), rgba(110,231,183,0.8), rgba(79,168,144,0.28))');
    syncProgressUi(true, 0, 'linear-gradient(90deg, #2dd4bf, #6ee7b7)');
  }

  const cur = document.getElementById('fish-cursor');
  if (cur) cur.style.left = `${cursorPos}%`;
  const modal = document.getElementById('fishing-modal');
  if (modal) modal.style.display = 'flex';
}

function finishMinigame(notifyCallback = true) {
  const doneCb = payload?.onComplete;
  active = false;
  mode = null;
  payload = null;
  state.paused = false;
  const modal = document.getElementById('fishing-modal');
  if (modal) modal.style.display = 'none';
  notifyHudUpdate();
  if (notifyCallback && typeof doneCb === 'function') {
    doneCb();
  }
}

export function cancelMinigame() {
  if (!active) return;
  finishMinigame(false);
}

export function triggerMinigameAction() {
  if (!active) return;
  const inZone = cursorPos >= zoneLeft - 2 && cursorPos <= zoneLeft + zoneWidth + 2;

  if (mode === 'fish') {
    if (inZone) {
      const bonusKoi = rollBonusYield('fishing');
      const totalKoi = 1 + bonusKoi;
      state.materials.koi = (state.materials.koi || 0) + totalKoi;
      gainXp(25);
      gainMasteryXp('fishing', 38);
      playSfx('chime');
      triggerGamepadRumble(0.25, 0.55, 130);
      toast(
        bonusKoi > 0 ? `Mastery Double Catch! Caught ${totalKoi}× Spirit Koi!` : 'Caught a Spirit Koi!',
        RARITY.rare.color
      );
      if (rollSpecialDiscovery('fishing')) {
        state.materials.pearl = (state.materials.pearl || 0) + 1;
        toast('Fishing Mastery Discovery: Moonlight Pearl!', RARITY.masterwork.color);
      }
      emitPrologueEvent('catch_fish');
      if (isWorldEventActive('dawn_koi')) {
        completeWorldEvent('dawn_koi');
      }
      saveGame();
    } else {
      playSfx('hit');
      triggerGamepadRumble(0.35, 0.15, 90);
      toast('The Spirit Koi slipped off the hook — try again!', '#f27268');
    }
    finishMinigame(true);
    return;
  }

  if (mode === 'mine') {
    const node = payload?.node;
    if (node) {
      const baseQty = 1 + rollBonusYield('mining');
      const totalQty = inZone ? baseQty + 1 : baseQty;
      state.materials[node.mat] = (state.materials[node.mat] || 0) + totalQty;
      node.cd = 32;
      if (node.mesh) node.mesh.visible = false;
      gainXp(inZone ? 30 : 18);
      gainMasteryXp('mining', inZone ? 48 : 26);
      playSfx('mine');
      triggerGamepadRumble(inZone ? 0.65 : 0.35, inZone ? 0.45 : 0.2, inZone ? 140 : 90);

      const p = state.player;
      popWorldText(
        p.x,
        p.y + 2.2,
        p.z,
        inZone ? `RESONANCE +${totalQty} ${MATS[node.mat].name}!` : `+${totalQty} ${MATS[node.mat].name}`,
        inZone ? '#7ee0c3' : '#f6d58e',
        inZone ? 18 : 15
      );

      if (inZone) {
        playSfx('chime');
        if (Math.random() < 0.45 || rollSpecialDiscovery('mining')) {
          state.materials.jade = (state.materials.jade || 0) + 1;
          toast(`Perfect Resonance Strike! +${totalQty} ${MATS[node.mat].name} & Bonus Celadon Jade!`, '#7ee0c3');
        } else {
          toast(`Perfect Resonance Strike! Harvested ${totalQty}× ${MATS[node.mat].name}!`, '#7ee0c3');
        }
      } else {
        toast(`Mined ${totalQty}× ${MATS[node.mat].name}. Hit the celadon fracture band next time for double yield!`, '#f6d58e');
      }
      emitPrologueEvent('mine_ore');
      saveGame();
    }
    finishMinigame(true);
    return;
  }

  if (mode === 'forge') {
    strikesDone++;
    if (inZone) {
      strikesHit++;
      playSfx('anvil');
      triggerGamepadRumble(0.65, 0.55, 130);
    } else {
      playSfx('hit');
      triggerGamepadRumble(0.3, 0.15, 80);
    }

    syncProgressUi(true, (strikesDone / 3) * 100, 'linear-gradient(90deg, #ff6a33, #fbbf24)');

    if (strikesDone < 3) {
      // Shift sweet spot slightly & speed up for thrilling 3-beat blacksmith rhythm!
      zoneLeft = Math.max(18, Math.min(82 - zoneWidth, 24 + Math.random() * (56 - zoneWidth)));
      cursorSpeed += 12;
      syncZoneUi('linear-gradient(90deg, rgba(255,106,51,0.35), rgba(251,191,36,0.85), rgba(255,106,51,0.35))');
      setUiText('mg-status', `Hammer Strike ${strikesDone + 1} / 3 · Golden Hits: ${strikesHit}`);
      return;
    }

    const bonus = strikesHit === 3 ? 1.0 : strikesHit === 2 ? 0.55 : strikesHit === 1 ? 0.25 : 0;
    const bonusXp = strikesHit * 12;
    const tempPayload = payload;
    finishMinigame(false);

    if (tempPayload?.temperItem) {
      temperGear(tempPayload.temperItem, bonus, bonusXp);
    } else if (typeof tempPayload?.recipeIndex === 'number') {
      craftRecipe(tempPayload.recipeIndex, bonus, bonusXp);
    }
    if (typeof tempPayload?.onComplete === 'function') tempPayload.onComplete();
    return;
  }

  if (mode === 'alchemy') {
    // Give upward flame impulse to keep heat needle suspended in the celadon band
    cursorPos = Math.min(93, cursorPos + 16);
    playSfx('stance');
  }
}

export function updateMinigame(dt) {
  if (!active) return;

  if (mode === 'alchemy') {
    simmerTimeLeft -= dt;
    // Gentle downward cooling drift + subtle organic wobble
    cursorPos -= dt * 31;
    cursorPos = Math.max(4, Math.min(94, cursorPos));
    const inZone = cursorPos >= zoneLeft - 2 && cursorPos <= zoneLeft + zoneWidth + 2;
    if (inZone) {
      simmerProg = Math.min(100, simmerProg + dt * 44);
    } else {
      simmerProg = Math.max(0, simmerProg - dt * 10);
    }
    syncProgressUi(true, simmerProg, 'linear-gradient(90deg, #2dd4bf, #6ee7b7)');
    setUiText('mg-status', `Simmer Harmony: ${Math.round(simmerProg)}% · Time: ${Math.max(0, simmerTimeLeft).toFixed(1)}s`);

    const cur = document.getElementById('fish-cursor');
    if (cur) cur.style.left = `${cursorPos}%`;

    if (simmerProg >= 100 || simmerTimeLeft <= 0) {
      const success = simmerProg >= 100;
      const bonus = success ? 1.0 : simmerProg >= 55 ? 0.45 : 0;
      const bonusXp = success ? 30 : 10;
      const tempPayload = payload;
      finishMinigame(false);
      if (typeof tempPayload?.recipeIndex === 'number') {
        craftRecipe(tempPayload.recipeIndex, bonus, bonusXp);
      }
      if (typeof tempPayload?.onComplete === 'function') tempPayload.onComplete();
    }
    return;
  }

  // Sweeping cursor for Fishing, Mining Resonance, and Forge Anvil Rhythm
  cursorPos += cursorDir * dt * cursorSpeed;
  if (cursorPos > 92) {
    cursorPos = 92;
    cursorDir = -1;
  }
  if (cursorPos < 4) {
    cursorPos = 4;
    cursorDir = 1;
  }
  const cur = document.getElementById('fish-cursor');
  if (cur) cur.style.left = `${cursorPos}%`;
}
