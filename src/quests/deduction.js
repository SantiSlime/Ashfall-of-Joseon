import { playSfx } from '../core/audio.js';
import { addCompanionBond, gainXp, notifyHudUpdate, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';

export const DEDUCTION_CASES = [
  {
    id: 'ded_aqueduct',
    seal: '수',
    title: 'Aqueduct Cinnabar Sabotage',
    reqClues: ['c_well'],
    clueLabels: ['Miryang Village Well'],
    conclusion:
      'The Ash Blight did not arise naturally—royal-stamped cinnabar vessels were deliberately emptied into Miryang’s underground well cistern.',
    rewardText: '+10 Court Favor · +55 냥 · +65 XP',
    reward: { court: 10, gold: 55, xp: 65 }
  },
  {
    id: 'ded_dispatch',
    seal: '서',
    title: 'Ambush of the Royal Medicine Bureau',
    reqClues: ['c_well', 'c_carriage'],
    clueLabels: ['Miryang Village Well', 'Shattered Royal Carriage'],
    conclusion:
      'Linking Miryang’s tainted well to the burned dispatch boxes proves a high official in Gyeongbok actively ambushed provincial healers to hide the outbreak.',
    rewardText: '+14 Court Favor · +1 Moonlight Pearl · +110 XP',
    reward: { court: 14, pearl: 1, xp: 110 }
  },
  {
    id: 'ded_minister',
    seal: '죄',
    title: 'Unmasking Chief State Councilor Cho',
    reqClues: ['c_carriage', 'c_ledger'],
    clueLabels: ['Shattered Royal Carriage', 'Sunken Kiln Ledger'],
    conclusion:
      'The vermilion seal on the Sunken Kiln shipping ledger matches the suppression decree: Chief State Councilor Lord Cho himself is firing the cursed Eternal Censer inside Gyeongbok Palace!',
    rewardText: '+1 Martial Skill Point · +20 Court Favor · +160 XP',
    reward: { skillPoint: 1, court: 20, xp: 160, loreId: 'lore_minister' }
  }
];

export function canDeduceCase(ded) {
  if (state.deductionsDone.includes(ded.id)) return false;
  return ded.reqClues.every((cid) => state.clues.includes(cid));
}

export function performDeduction(dedId) {
  const ded = DEDUCTION_CASES.find((d) => d.id === dedId);
  if (!ded || state.deductionsDone.includes(ded.id)) return false;
  if (!canDeduceCase(ded)) {
    toast('Gather the required investigation clues across Joseon first!', '#f27268');
    return false;
  }

  state.deductionsDone.push(ded.id);
  const rw = ded.reward;
  if (rw.court) state.standing.court += rw.court;
  if (rw.gold) state.gold += rw.gold;
  if (rw.pearl) state.materials.pearl = (state.materials.pearl || 0) + rw.pearl;
  if (rw.skillPoint) state.skillPoints = (state.skillPoints || 0) + rw.skillPoint;
  if (rw.loreId && !state.loreUnlocked.includes(rw.loreId)) state.loreUnlocked.push(rw.loreId);
  recordCompanionDeed('yoon', 1);
  const bondRes = addCompanionBond('yoon', 9, 'deed');
  if (rw.xp) gainXp(rw.xp);

  playSfx('shrine');
  playSfx('chime');
  showBanner('진실 규명 · ROYAL DEDUCTION', ded.title);
  toast(`Conspiracy Deduced: ${ded.title}! (${ded.rewardText} · +${bondRes.applied} Lady Yoon Bond)`, '#fbbf24');
  if (bondRes.cappedReason) toast(bondRes.cappedReason, '#fbbf24');
  notifyHudUpdate();
  saveGame();
  return true;
}
