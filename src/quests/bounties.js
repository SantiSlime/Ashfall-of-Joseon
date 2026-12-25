import { MATS } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { addCompanionBond, gainXp, notifyHudUpdate, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { toast } from '../ui/notifications.js';

export const BOUNTY_DEFS = [
  {
    id: 'b_dokkaebi',
    seal: '도',
    title: 'Lantern Tricksters of the Grove',
    tag: 'dokkaebi',
    need: 2,
    desc: 'Banish 2 Dokkaebi Lantern Tricksters lurking in Whispering Bamboo Woods.',
    reward: { gold: 115, xp: 95, mats: { jade: 1 } }
  },
  {
    id: 'b_tiger',
    seal: '호',
    title: 'Ash-Blighted Mountain Tigers',
    tag: 'tiger',
    need: 2,
    desc: 'Hunt 2 Ash-Blighted Mountain Tigers prowling the northern hills & kiln foothills.',
    reward: { gold: 140, xp: 120, mats: { coal: 2, mugwort: 1 } }
  },
  {
    id: 'b_halberdier',
    seal: '창',
    title: 'Break the Palace Vanguard',
    tag: 'halberdier',
    need: 2,
    desc: 'Defeat 2 Shielded Royal Halberdiers before Gyeongbok Gate (use Jangchang Spear or flanking!).',
    reward: { gold: 190, xp: 165, mats: { pearl: 1, jade: 1 } }
  },
  {
    id: 'b_kiln',
    seal: '화',
    title: 'Sunken Kiln Purge',
    tag: 'kiln',
    need: 3,
    desc: 'Defeat 3 Cinder Cultists in the Eastern Sunken Kiln Ruins or Cataclysm Foundry.',
    reward: { gold: 155, xp: 135, mats: { jade: 2 } }
  }
];

export function acceptBounty(bountyId) {
  const def = BOUNTY_DEFS.find((b) => b.id === bountyId);
  if (!def) return false;
  state.bounties[bountyId] = { prog: 0, active: true, clears: state.bounties[bountyId]?.clears || 0 };
  playSfx('chime');
  toast(`Bounty Accepted: ${def.title}`, '#7ee0c3');
  saveGame();
  return true;
}

export function recordBountyKill(tag) {
  if (!tag) return;
  for (const def of BOUNTY_DEFS) {
    const st = state.bounties[def.id];
    if (st && st.active && def.tag === tag && st.prog < def.need) {
      st.prog++;
      if (st.prog >= def.need) {
        toast(`Bounty Complete: ${def.title}! Claim your reward in LORE (Chronicle) → BOUNTIES.`, '#fbbf24');
      }
    }
  }
}

export function claimBounty(bountyId) {
  const def = BOUNTY_DEFS.find((b) => b.id === bountyId);
  const st = state.bounties[bountyId];
  if (!def || !st || !st.active || st.prog < def.need) return false;

  st.active = false;
  st.prog = 0;
  st.clears = (st.clears || 0) + 1;

  const ngBonus = 1 + (state.ngPlus || 0) * 0.35;
  const goldGain = Math.round(def.reward.gold * ngBonus);
  state.gold += goldGain;
  state.standing.village += 4;
  recordCompanionDeed('jinho', 1);
  const bondRes = addCompanionBond('jinho', 6, 'deed');
  Object.entries(def.reward.mats || {}).forEach(([k, v]) => {
    state.materials[k] = (state.materials[k] || 0) + v;
  });
  gainXp(Math.round(def.reward.xp * ngBonus));
  playSfx('chime');

  const matSummary = Object.entries(def.reward.mats || {})
    .map(([k, v]) => `${MATS[k].icon}+${v}`)
    .join(' ');
  toast(`Bounty Claimed: +${goldGain} 냥 · ${matSummary} · +${bondRes.applied} Jin-ho Bond`, '#fbbf24');
  if (bondRes.cappedReason) toast(bondRes.cappedReason, '#fbbf24');
  notifyHudUpdate();
  saveGame();
  return true;
}
