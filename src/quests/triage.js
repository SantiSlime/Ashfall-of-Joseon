import { playSfx } from '../core/audio.js';
import { addCompanionBond, gainXp, notifyHudUpdate, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { gainMasteryXp } from '../crafting/mastery.js';
import { showBanner, toast } from '../ui/notifications.js';

export const TRIAGE_PATIENTS = [
  {
    id: 'chulsoo',
    name: 'Woodcutter Chul-soo',
    kr: '나무꾼 철수',
    seal: '목',
    symptom: 'Scorched palms and Day-3 ember fever from drinking at Miryang Well.',
    remedyLabel: '1× Moon-Root Ginseng',
    remedyType: 'mat',
    remedyKey: 'ginseng',
    reqTreats: 2
  },
  {
    id: 'mina',
    name: 'Seamstress Mi-na',
    kr: '침모 미나',
    seal: '침',
    symptom: 'Cinder cough and trembling chills worsening each dusk.',
    remedyLabel: '1× Blight-Ward Elixir',
    remedyType: 'elixir',
    remedyKey: 'elixir',
    reqTreats: 2
  },
  {
    id: 'taeho',
    name: 'Scholar-Boy Tae-ho',
    kr: '서당 동자 태호',
    seal: '학',
    symptom: 'Ash-ember blisters along his collarbone — entering critical Day-5 fever.',
    remedyLabel: '1× Ash-Bloom Mugwort',
    remedyType: 'mat',
    remedyKey: 'mugwort',
    reqTreats: 2
  }
];

export function getCuredPatientCount() {
  return TRIAGE_PATIENTS.filter((pt) => state.triage?.[pt.id]?.cured).length;
}

export function canTreatPatient(patient) {
  const st = state.triage?.[patient.id];
  if (!st || st.cured) return false;
  if (patient.remedyType === 'elixir') return (state.elixirs || 0) >= 1;
  return (state.materials[patient.remedyKey] || 0) >= 1;
}

export function treatPatient(patientId) {
  const pt = TRIAGE_PATIENTS.find((x) => x.id === patientId);
  if (!pt) return false;
  const st = state.triage[pt.id] || (state.triage[pt.id] = { treats: 0, cured: false });
  if (st.cured) {
    toast(`${pt.name} has already recovered completely!`, '#6ee7b7');
    return false;
  }
  if (!canTreatPatient(pt)) {
    toast(`Requires ${pt.remedyLabel} to treat ${pt.name}.`, '#f27268');
    return false;
  }

  if (pt.remedyType === 'elixir') {
    state.elixirs -= 1;
  } else {
    state.materials[pt.remedyKey] -= 1;
  }

  st.treats = (st.treats || 0) + 1;
  state.standing.village += 8;
  recordCompanionDeed('seoyeon', 1);
  const bondRes = addCompanionBond('seoyeon', 7, 'deed');
  state.gold += 35;
  gainMasteryXp('herbalism', 30);
  gainXp(45);
  playSfx('chime');

  if (st.treats >= pt.reqTreats) {
    st.cured = true;
    toast(`${pt.name} is CURED! (+8 Village Trust · +${bondRes.applied} Seo-yeon Affinity · +35 냥)`, '#6ee7b7');
    if (getCuredPatientCount() === TRIAGE_PATIENTS.length) {
      state.skillPoints = (state.skillPoints || 0) + 1;
      state.standing.village += 20;
      playSfx('shrine');
      showBanner('밀양 의원 · MIRYANG WARD SAVED', 'All Clinic Patients Cured! (+1 Skill Point)');
      toast('All 3 Miryang Clinic patients cured! +1 Martial Skill Point & Special Epilogue Tribute unlocked!', '#fbbf24');
    }
  } else {
    toast(`Administered ${pt.remedyLabel} to ${pt.name} (${st.treats}/${pt.reqTreats} · +${bondRes.applied} Seo-yeon Bond).`, '#7ee0c3');
  }
  if (bondRes.cappedReason) toast(bondRes.cappedReason, '#fbbf24');

  notifyHudUpdate();
  saveGame();
  return true;
}
