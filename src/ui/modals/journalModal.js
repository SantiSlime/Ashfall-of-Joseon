import { MATS, SHRINE_DEFS } from "../../core/constants.js";
import { startNewGamePlus, state } from "../../core/state.js";
import { BESTIARY_DEFS, getBestiaryProgress } from "../../quests/bestiary.js";
import { acceptBounty, BOUNTY_DEFS, claimBounty } from "../../quests/bounties.js";
import { canDeduceCase, DEDUCTION_CASES, performDeduction } from "../../quests/deduction.js";
import { canCompleteSideQuest } from "../../quests/questSystem.js";
import { LORE_SCROLLS, SIDE_QUESTS, STORY } from "../../quests/storyData.js";
import { canTreatPatient, getCuredPatientCount, treatPatient, TRIAGE_PATIENTS } from "../../quests/triage.js";
import { showBanner, toast } from "../notifications.js";

export function renderJournalModal(body, title, seal, subTab, ctx) {
  const { openModal, closeModal, hooks } = ctx;
  const tab = ['triage', 'deduction', 'bounties', 'bestiary', 'lore'].includes(subTab) ? subTab : 'saga';
  const bestProg = getBestiaryProgress();
  title.textContent =
    tab === 'triage'
      ? 'MIRYANG CLINIC TRIAGE (의원)'
      : tab === 'deduction'
        ? 'ROYAL INVESTIGATION BOARD (추리)'
        : tab === 'bounties'
          ? 'BOUNTIES & TOWNSFOLK'
          : tab === 'bestiary'
            ? 'JOSEON BESTIARY CODEX (요괴 도감)'
            : 'CHRONICLE & LORE';
  seal.textContent =
    tab === 'triage' ? '의' : tab === 'deduction' ? '추' : tab === 'bounties' ? '현' : tab === 'bestiary' ? '감' : '록';

  const tabsHtml = `<div class="modal-tabs">
    <button data-j-tab="saga" class="${tab === 'saga' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">7-DAY SAGA</button>
    <button data-j-tab="triage" class="${tab === 'triage' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">TRIAGE (${getCuredPatientCount()}/3)</button>
    <button data-j-tab="deduction" class="${tab === 'deduction' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">DEDUCTION (${state.deductionsDone.length}/3)</button>
    <button data-j-tab="bounties" class="${tab === 'bounties' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">BOUNTIES</button>
    <button data-j-tab="bestiary" class="${tab === 'bestiary' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">BESTIARY (${bestProg.discovered}/${bestProg.total})</button>
    <button data-j-tab="lore" class="${tab === 'lore' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">LORE (${state.loreUnlocked.length}/${Object.keys(LORE_SCROLLS).length})</button>
  </div>`;

  let html = tabsHtml;

  if (tab === 'saga') {
    const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
    html += `<div class="lacquer-panel" style="padding:13px; border-radius:9px; margin-bottom:12px; border-left:3px solid var(--vermilion);">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <div class="font-cinzel" style="font-size:13px; color:var(--gold-bright);">${cur.ep} · ${cur.day}${state.ngPlus ? ` (NG+ CYCLE ${state.ngPlus})` : ''} — ${cur.title}</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${state.storyStep >= 12 || state.endingSeen ? '<button id="btn-replay-ending" class="gilded-btn font-cinzel" style="padding:5px 9px; border-radius:6px; font-size:10px;">EPILOGUE</button>' : ''}
          ${state.storyStep >= 12 ? '<button id="btn-start-ngplus" class="vermilion-btn font-cinzel" style="padding:5px 10px; border-radius:6px; font-size:10px; font-weight:700;">START NEW GAME+</button>' : ''}
        </div>
      </div>
      <div style="font-size:14px; color:var(--hanji); margin-top:5px;">${cur.obj}</div>
      <div style="font-size:13px; color:var(--hanji-dim); margin-top:6px; font-style:italic;">${cur.summary || ''}</div>
    </div>`;
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12px;">
      <span>Village Trust: <strong style="color:var(--jade-bright);">${state.standing.village}</strong></span>
      <span>Court Favor: <strong style="color:var(--gold-bright);">${state.standing.court}</strong></span>
      <span>Clinic Cured: <strong style="color:#6ee7b7;">${getCuredPatientCount()}/3</strong></span>
      <span>Deductions: <strong style="color:#fbbf24;">${state.deductionsDone.length}/3</strong></span>
      <span>Bestiary: <strong style="color:#fbbf24;">${bestProg.discovered}/${bestProg.total}</strong></span>
      <span>Shrines: <strong style="color:#fbbf24;">${state.shrinesFound.length}/${SHRINE_DEFS.length}</strong></span>
    </div>`;

    const fmtSec = (sec) => {
      if (typeof sec !== 'number' || !Number.isFinite(sec)) return 'Unclaimed';
      const mins = Math.floor(sec / 60);
      const rem = (sec - mins * 60).toFixed(1).padStart(4, '0');
      return `${mins}:${rem}`;
    };
    const spModes = state.sparringBestByMode || {};
    const peakGrade = state.peakComboGrade || '—';
    const peakHits = state.peakComboHits || 0;
    const evCount = state.worldEventsCompletedCount || 0;
    html += `<div id="trophy-seal-card" class="lacquer-panel" style="padding:11px 13px; border-radius:9px; margin-bottom:12px; border-color:rgba(246,213,142,0.52); background:linear-gradient(155deg, rgba(35,24,18,0.92), rgba(16,13,11,0.95));">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:7px;">
          <span class="dojang-seal font-kr" style="padding:2px 6px; font-size:11px;">훈</span>
          <span class="font-cinzel" style="font-size:12px; font-weight:700; color:var(--gold-bright);">무공 훈장 · JOSEON MARTIAL RECORDS (TROPHY SEAL)</span>
        </div>
        <span class="font-cinzel" style="font-size:10px; color:var(--jade-bright);">LV.${state.player.lvl}${state.ngPlus ? ` · NG+${state.ngPlus}` : ''}</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:7px; font-size:11.5px;">
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">BOSS RUSH BEST</div>
          <div style="font-size:13px; font-weight:700; color:#fbbf24; margin-top:2px;">${fmtSec(state.gauntletBestTime)}</div>
        </div>
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">MAX CINDER VOWS</div>
          <div style="font-size:13px; font-weight:700; color:#fb923c; margin-top:2px;">${state.cinderVowBestCount || 0} / 3 Vows</div>
        </div>
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">PEAK COMBO FLOW</div>
          <div style="font-size:13px; font-weight:700; color:#ff6a33; margin-top:2px;">Rank ${peakGrade} · ${peakHits} Hits</div>
        </div>
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">WORLD EVENTS</div>
          <div style="font-size:13px; font-weight:700; color:#7ee0c3; margin-top:2px;">${evCount} Completed</div>
        </div>
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">BESTIARY CODEX</div>
          <div style="font-size:13px; font-weight:700; color:#f6d58e; margin-top:2px;">${bestProg.discovered}/${bestProg.total} (${bestProg.totalKills} Slain)</div>
        </div>
        <div class="lacquer-panel" style="padding:7px 9px; border-radius:6px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold);">SPARRING DPS BESTS</div>
          <div style="font-size:11px; color:var(--hanji); margin-top:2px;">Post <strong>${Math.round(spModes.standard || state.sparringBestDps || 0)}</strong> · Shield <strong>${Math.round(spModes.shield || 0)}</strong> · Parry <strong>${Math.round(spModes.parry || 0)}</strong></div>
        </div>
      </div>
    </div>`;

    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold); margin-bottom:6px;">HIDDEN JANGSEUNG SHRINES</div><div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:6px; margin-bottom:12px;">';
    for (const sh of SHRINE_DEFS) {
      const found = state.shrinesFound.includes(sh.id);
      html += `<div class="lacquer-panel" style="padding:8px 10px; border-radius:7px; opacity:${found ? 1 : 0.6};">
        <div class="font-cinzel" style="font-size:11px; color:${found ? '#fbbf24' : 'var(--hanji-dim)'};">⛩ ${sh.name} ${found ? '✓' : ''}</div>
        <div style="font-size:11.5px; color:${found ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${found ? sh.blessing : 'Explore Joseon’s riverbends, bamboo groves & cliffs.'}</div>
      </div>`;
    }
    html += '</div>';
  } else if (tab === 'triage') {
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Three Miryang villagers bear the 7-Day Ash mark inside Healer Seo-yeon’s clinic. Administer medicinal remedies twice each to cure them, earn <strong style="color:var(--jade-bright);">Village Trust &amp; Seo-yeon Affinity</strong>, and unlock <strong style="color:#fbbf24;">+1 Skill Point</strong> when all 3 recover!
    </div>`;

    for (const pt of TRIAGE_PATIENTS) {
      const st = state.triage[pt.id] || { treats: 0, cured: false };
      const can = canTreatPatient(pt);
      const have = pt.remedyType === 'elixir' ? state.elixirs || 0 : state.materials[pt.remedyKey] || 0;
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-color:${st.cured ? 'var(--jade-bright)' : ''};">
        <div style="flex:1; min-width:210px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:3px 6px; font-size:11px;">${pt.seal}</span>
            <strong class="font-cinzel" style="font-size:14px; color:${st.cured ? '#6ee7b7' : 'var(--gold-bright)'};">${pt.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${pt.kr}</span></strong>
          </div>
          <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:4px;">${st.cured ? 'Fever completely broken — resting warmly and praising your kindness!' : pt.symptom}</div>
          <div style="font-size:12px; margin-top:4px; color:${st.cured ? '#6ee7b7' : 'var(--hanji)'};">Recovery: <strong>${st.treats}/${pt.reqTreats}</strong> · Remedy: <span style="color:${have > 0 ? '#6ee7b7' : '#f87171'};">${pt.remedyLabel} (Have: ${have})</span></div>
        </div>
        ${
          st.cured
            ? '<span class="dojang-seal font-cinzel" style="padding:5px 9px; font-size:10px; background:linear-gradient(135deg,#2b6e5c,#4fa890);">✓ CURED</span>'
            : `<button data-treat="${pt.id}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; opacity:${can ? 1 : 0.45};">TREAT</button>`
        }
      </div>`;
    }
  } else if (tab === 'deduction') {
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Connect investigation clues discovered across Miryang Well, Bamboo Woods, Royal Carriage, and Sunken Kilns to expose the court conspiracy behind the Ash Blight!
    </div>`;

    for (const d of DEDUCTION_CASES) {
      const done = state.deductionsDone.includes(d.id);
      const ready = canDeduceCase(d);
      const cluesHtml = d.reqClues
        .map((cid, idx) => {
          const has = state.clues.includes(cid);
          return `<span style="color:${has ? '#6ee7b7' : '#f87171'}; margin-right:10px;">${has ? '✓' : '✗'} ${d.clueLabels[idx]}</span>`;
        })
        .join('');
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; border-color:${done ? '#fbbf24' : ''};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:3px 6px; font-size:11px;">${d.seal}</span>
            <strong class="font-cinzel" style="font-size:14px; color:${done ? '#fbbf24' : 'var(--gold-bright)'};">${d.title}</strong>
          </div>
          ${
            done
              ? '<span class="font-cinzel" style="font-size:10px; color:#6ee7b7; font-weight:700;">✓ CONSPIRACY PROVEN</span>'
              : `<button data-deduce="${d.id}" class="${ready ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px; opacity:${ready ? 1 : 0.45};">DEDUCE LINK</button>`
          }
        </div>
        <div style="font-size:12px; margin-top:6px;">Evidence: ${cluesHtml}</div>
        <div style="font-size:13px; color:${done ? 'var(--hanji)' : 'var(--hanji-dim)'}; margin-top:5px; line-height:1.4;">${done ? d.conclusion : `Reward upon deduction: ${d.rewardText}`}</div>
      </div>`;
    }
  } else if (tab === 'bounties') {
    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold-bright); margin-bottom:7px;">REPEATABLE MIRYANG BOUNTY BOARD (FOLKLORE HUNTS)</div>';
    for (const b of BOUNTY_DEFS) {
      const st = state.bounties[b.id];
      const active = Boolean(st?.active);
      const ready = active && st.prog >= b.need;
      const matStr = Object.entries(b.reward.mats || {})
        .map(([k, v]) => `${MATS[k].icon}+${v}`)
        .join(' ');
      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:210px;">
          <div style="display:flex; align-items:center; gap:7px;">
            <span class="dojang-seal" style="padding:2px 6px; font-size:10px;">${b.seal}</span>
            <strong class="font-cinzel" style="font-size:13.5px; color:var(--gold-bright);">${b.title}</strong>
            ${st?.clears ? `<span style="font-size:10px; color:var(--jade-bright);">(${st.clears}× cleared)</span>` : ''}
          </div>
          <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:3px;">${b.desc}</div>
          <div style="font-size:12px; margin-top:3px; color:var(--hanji);">Reward: <strong style="color:var(--gold-bright);">+${b.reward.gold} 냥</strong> · ${matStr}${active ? ` · Progress: <strong style="color:#7ee0c3;">${st.prog}/${b.need}</strong>` : ''}</div>
        </div>
        ${
          ready
            ? `<button data-claim-bounty="${b.id}" class="vermilion-btn font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px;">CLAIM REWARD</button>`
            : active
              ? '<span class="font-cinzel" style="font-size:10px; color:var(--jade-bright);">ACTIVE</span>'
              : `<button data-accept-bounty="${b.id}" class="gilded-btn font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px;">ACCEPT</button>`
        }
      </div>`;
    }

    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold); margin:12px 0 7px;">TOWNSFOLK REQUESTS</div>';
    SIDE_QUESTS.forEach((sq) => {
      const st = state.sideQuests[sq.id];
      const badge = !st ? 'AVAILABLE' : st.status === 'done' ? 'COMPLETED' : canCompleteSideQuest(sq) ? 'READY' : 'ACTIVE';
      const bCol = badge === 'COMPLETED' ? '#6ee7b7' : badge === 'READY' ? '#fbbf24' : '#c9b898';
      html += `<div class="lacquer-panel" style="padding:9px 11px; border-radius:8px; margin-bottom:6px;">
        <div style="display:flex; justify-content:space-between;"><strong style="color:var(--hanji);">${sq.title}</strong><span class="font-cinzel" style="font-size:10px; color:${bCol};">${badge}</span></div>
        <div style="font-size:12.5px; color:var(--hanji-dim);">${sq.desc}</div>
      </div>`;
    });
  } else if (tab === 'bestiary') {
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12.5px;">
      <span>Cataloged Joseon Foes &amp; Folklore: <strong style="color:#fbbf24;">${bestProg.discovered}/${bestProg.total}</strong></span>
      <span>Total Vanquished: <strong style="color:var(--jade-bright);">${bestProg.totalKills}</strong></span>
    </div>`;
    for (const def of BESTIARY_DEFS) {
      const kills = state.bestiaryKills?.[def.id] || 0;
      const seen = kills > 0;
      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; opacity:${seen ? 1 : 0.56}; border-color:${seen && def.category.includes('Boss') ? 'rgba(251,191,36,0.45)' : ''};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:2px 6px; font-size:10px;">${seen ? def.seal : '?'}</span>
            <strong class="font-cinzel" style="font-size:13.5px; color:${seen ? 'var(--gold-bright)' : 'var(--hanji-dim)'};">${seen ? def.name : 'Unrecorded Joseon Entity'}</strong>
            <span class="font-kr" style="font-size:11px; color:var(--jade-bright);">${seen ? def.kr : '미확인'}</span>
          </div>
          <span class="font-cinzel" style="font-size:10px; color:${seen ? '#7ee0c3' : 'var(--hanji-dim)'};">${def.category} · ${seen ? `${kills}× Slain` : 'Undiscovered'}</span>
        </div>
        <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:4px; line-height:1.42;">${seen ? def.lore : `Encountered in: ${def.region}. Defeat this foe to record its chronicle and combat counter.`}</div>
        ${seen ? `<div style="font-size:12px; color:#fde68a; margin-top:5px;"><strong>Tactical Counter:</strong> ${def.weakness}</div>` : ''}
      </div>`;
    }
  } else {
    Object.entries(LORE_SCROLLS).forEach(([id, sc]) => {
      const has = state.loreUnlocked.includes(id);
      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; opacity:${has ? 1 : 0.5};">
        <div style="display:flex; justify-content:space-between; align-items:baseline;">
          <strong class="font-cinzel" style="font-size:13px; color:${has ? 'var(--gold-bright)' : 'var(--hanji-dim)'};">${has ? sc.title : 'Sealed Joseon Scroll'}</strong>
          <span class="font-kr" style="font-size:11px; color:var(--jade-bright);">${has ? sc.kr : '미해독'}</span>
        </div>
        <div style="font-size:13px; color:var(--hanji-dim); margin-top:4px; line-height:1.45;">${
          has ? sc.body : 'Uncover clues, clear subterranean vaults, or deepen Inyeon bonds to decode this record.'
        }</div>
      </div>`;
    });
  }

  body.innerHTML = html;
  const endBtn = document.getElementById('btn-replay-ending');
  if (endBtn && hooks.endingModalOpener) {
    endBtn.onclick = () => {
      closeModal();
      hooks.endingModalOpener();
    };
  }
  const ngBtn = document.getElementById('btn-start-ngplus');
  if (ngBtn) {
    ngBtn.onclick = () => {
      const cycle = startNewGamePlus();
      if (hooks.ngPlusReset) hooks.ngPlusReset();
      closeModal();
      showBanner(`재의 윤회 · CYCLE ${cycle}`, 'New Game+ Begun!');
      toast(`New Game+ Cycle ${cycle} started! Kept all Gear, Skills & Dyes (+2 SP, +2 Pearls, +3 Jade)!`, '#fbbf24');
    };
  }
  body.querySelectorAll('[data-treat]').forEach((btn) => {
    btn.onclick = () => {
      if (treatPatient(btn.dataset.treat)) openModal('journal', 'triage');
    };
  });
  body.querySelectorAll('[data-deduce]').forEach((btn) => {
    btn.onclick = () => {
      if (performDeduction(btn.dataset.deduce)) openModal('journal', 'deduction');
    };
  });
  body.querySelectorAll('[data-accept-bounty]').forEach((btn) => {
    btn.onclick = () => {
      if (acceptBounty(btn.dataset.acceptBounty)) openModal('journal', 'bounties');
    };
  });
  body.querySelectorAll('[data-claim-bounty]').forEach((btn) => {
    btn.onclick = () => {
      if (claimBounty(btn.dataset.claimBounty)) openModal('journal', 'bounties');
    };
  });
  body.querySelectorAll('[data-j-tab]').forEach((btn) => {
    btn.onclick = () => openModal('journal', btn.dataset.jTab);
  });
}
