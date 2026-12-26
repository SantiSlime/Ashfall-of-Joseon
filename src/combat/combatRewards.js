import { rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { playTaepyeongsoFanfare } from '../core/music.js';
import { gainXp, saveGame, state } from '../core/state.js';
import { onGauntletBossDefeated, unlockDungeonChest } from '../dungeons/dungeonSystem.js';
import { recordBestiaryKill } from '../quests/bestiary.js';
import { advanceStory, recordSideQuestKill } from '../quests/questSystem.js';
import { popWorldText, toast } from '../ui/notifications.js';
import { getComboGoldMultiplier } from './comboRank.js';
import { getActiveEnemies } from './enemies.js';
import { addCameraShake, spawnBurstVfx, spawnLootDrop, spawnShockwaveVfx } from './vfx.js';

let endingRunnerHook = null;
let bountyKillHook = null;

export function registerEndingRunner(fn) {
  endingRunnerHook = fn;
}

export function registerBountyKillHook(fn) {
  bountyKillHook = fn;
}

function rollEnemyLoot(e) {
  const ngRelicBoost = (state.ngPlus || 0) > 0 && Math.random() < 0.14;
  const tier = ngRelicBoost
    ? 'relic'
    : e.isNightAmbush
      ? 'rare'
      : e.isBoss
        ? e.bossType === 'censer'
          ? 'relic'
          : e.bossType === 'kiln' || e.bossType === 'assassin'
            ? 'masterwork'
            : 'rare'
        : Math.random() < 0.24
          ? 'rare'
          : Math.random() < 0.48
            ? 'uncommon'
            : 'common';
  const slots = ['weapon', 'armor', 'talisman'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const mult =
    { common: 1, uncommon: 1.35, rare: 1.8, masterwork: 2.35, relic: 3.15 }[tier] *
    (1 + (state.ngPlus || 0) * 0.25);
  const wClasses = ['hwando', 'jangchang', 'gakgung'];
  const wClass = slot === 'weapon' ? wClasses[Math.floor(Math.random() * wClasses.length)] : null;
  const idx = ['common', 'uncommon', 'rare', 'masterwork', 'relic'].indexOf(tier);
  const setId =
    tier === 'relic'
      ? 'sovereign_dragon'
      : tier === 'masterwork' || e.tag === 'kiln'
        ? 'kiln_phoenix'
        : tier === 'rare' || tier === 'uncommon'
          ? 'miryang_watch'
          : null;

  const weaponPools = {
    hwando: ['Miryang Saber', 'Pine-Steel Hwando', 'Royal Guard Blade', 'Cinder-Forged Hwando', 'Hwando of Eternal Dawn'],
    jangchang: ['Bamboo-Shaft Spear', 'Iron-Tassel Jangchang', 'Royal Halberd Spear', 'Kiln-Piercer Jangchang', 'Dragon-Fang War Spear'],
    gakgung: ['Hunter Ash Bow', 'Pine-Horn Gakgung', 'Border Guard Horn Bow', 'Cinder-Sinew Gakgung', 'Sovereign Phoenix Bow']
  };
  const otherNames = {
    armor: ['Traveler Coat', 'Quilted Brigandine', 'Gyeongbok Dujeonggap', 'Kiln-Tempered Plate', 'Sovereign Dragon Robe'],
    talisman: ['Hemp Charm', 'Celadon Knot', 'Ohaeng Seal', 'Phoenix Censer Jade', 'Royal Lotus Medallion']
  };

  return {
    id: 'it_' + Date.now() + Math.random().toString(16).slice(2, 6),
    name: slot === 'weapon' ? weaponPools[wClass][idx] : otherNames[slot][idx],
    rarity: tier,
    slot,
    ...(wClass ? { weaponClass: wClass } : {}),
    ...(setId ? { setId } : {}),
    atk: slot === 'weapon' ? Math.round(12 * mult) : Math.round(2 * mult),
    def: slot === 'armor' ? Math.round(8 * mult) : Math.round(3 * mult),
    hp: Math.round(18 * mult),
    temper: 0,
    affix: rollItemAffix(tier)
  };
}

export function handleEnemyDeath(e) {
  e.dead = true;
  e.aiState = 'death';
  e.stateTimer = 1.0;
  e.respawnTimer = e.isBoss || e.isNightAmbush || e.isBossUrn ? 9999 : 26;
  if (state.player.lockedEnemyId === e.id) state.player.lockedEnemyId = null;

  // Destructible Ash Incense Urn shattered -> heavy Posture shatter & stun burst on Eternal Censer!
  if (e.isBossUrn) {
    spawnShockwaveVfx(e.x, e.y + 0.5, e.z, 4.8, 0xfbbf24);
    spawnBurstVfx(e.x, e.y + 1.2, e.z, 0xff6a33, 18);
    playSfx('execute');
    addCameraShake(0.45);
    triggerGamepadRumble(0.8, 0.55, 160);
    const owner = getActiveEnemies().find((b) => b.id === e.ownerBossId && !b.dead);
    if (owner) {
      owner.posture = Math.min(owner.maxPosture, (owner.posture || 0) + 65);
      owner.stunTimer = Math.max(owner.stunTimer || 0, 1.6);
      owner.activeUrnCount = Math.max(0, (owner.activeUrnCount || 1) - 1);
      popWorldText(owner.x, owner.y + 2.9, owner.z, 'URN SHATTERED! +65 POSTURE', '#fbbf24', 21);
      if (owner.posture >= owner.maxPosture && owner.aiState !== 'staggered') {
        owner.posture = 0;
        owner.aiState = 'staggered';
        owner.stateTimer = 3.2;
        popWorldText(owner.x, owner.y + 3.4, owner.z, 'WARD BROKEN · EXECUTE!', '#fde68a', 23);
      }
    }
    return;
  }

  const goldMult =
    (1 + Math.min(0.3, (state.bonds.yihwan || 0) * 0.003) + (state.ngPlus || 0) * 0.35) * getComboGoldMultiplier();
  state.gold += Math.round(e.gold * goldMult);
  gainXp(Math.round(e.xp * (1 + (state.ngPlus || 0) * 0.35)));
  spawnBurstVfx(e.x, e.y + 1.2, e.z, e.isBoss ? 0xfbbf24 : 0x7ee0c3, e.isBoss ? 18 : 10);
  popWorldText(e.x, e.y + 2.4, e.z, `+${e.xp} XP`, '#7ee0c3', 15);

  if (e.isNightAmbush) {
    state.materials.pearl = (state.materials.pearl || 0) + 1;
    toast('Midnight Dokkaebi Marshal vanquished! Claimed +1 Moonlight Pearl!', '#c084fc');
  }

  // Loot Drop (Pure Color-Coded Name + Rare+ Affix + Set ID + NG+ Relic boost)
  if (!e.isGauntletWave && (e.isBoss || e.isNightAmbush || Math.random() < 0.56)) {
    spawnLootDrop(e.x, e.z, rollEnemyLoot(e));
  }

  // Side-quest, Bestiary Codex, Repeatable Bounty & Dynamic World Event kill tracking
  recordBestiaryKill(e);
  recordSideQuestKill(e.tag);
  if (bountyKillHook) bountyKillHook(e);

  if (e.isGauntletWave) {
    onGauntletBossDefeated();
  } else if (e.isDungeon && e.isBoss) {
    unlockDungeonChest();
  } else if (e.isBoss) {
    playTaepyeongsoFanfare();
  }

  const storyKey = e.storyAlias || e.id;
  if (storyKey === 'boss_guard' && state.storyStep === 5) {
    advanceStory(6, 'Corrupted Guard defeated! Brew a Blight-Ward Elixir to endure the Eastern Kilns.');
  }
  if (storyKey === 'boss_kiln' && state.storyStep === 8) {
    advanceStory(9, 'The Kiln Warden falls! Report to Prince Yi Hwan at Gyeongbok Palace.');
  }
  if (storyKey === 'boss_censer' && state.storyStep === 11) {
    state.materials.censer++;
    state.standing.village += 30;
    state.standing.court += 35;
    advanceStory(12, 'VICTORY! The Eternal Censer is shattered and the 7-Day Ash Blight is cured!');
    if (endingRunnerHook) {
      setTimeout(() => endingRunnerHook(), 950);
    }
  }
  saveGame();
}
