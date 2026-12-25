import { RARITY, WAYSTONES } from "../../core/constants.js";
import { playSfx } from "../../core/audio.js";
import { saveGame, state } from "../../core/state.js";
import { getOverworldBossStatuses, respawnOverworldBoss } from "../../combat/enemies.js";
import { DUNGEON_DEFS } from "../../dungeons/dungeonDefs.js";
import { enterDungeon, exitDungeon, formatGauntletTime } from "../../dungeons/dungeonSystem.js";
import { CINDER_VOWS, getActiveCinderVowCount, toggleCinderVow } from "../../quests/bestiary.js";
import { showBanner, toast } from "../notifications.js";

export function renderMapModal(body, title, seal, subTab, ctx) {
  const { openModal, closeModal } = ctx;
  const tab = subTab === 'dungeons' ? 'dungeons' : subTab === 'waystones' ? 'waystones' : 'parchment';
  title.textContent =
    tab === 'dungeons'
      ? 'JOSEON VAULTS & BOSS REMATCHES'
      : tab === 'waystones'
        ? 'FAST-TRAVEL WAYSTONES'
        : 'DAEDONGYEOJIDO · JOSEON MAP';
  seal.textContent = tab === 'dungeons' ? '굴' : '도';

  const tabsHtml = `<div class="modal-tabs">
    <button data-map-tab="parchment" class="${tab === 'parchment' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">WORLD MAP (대동여지도)</button>
    <button data-map-tab="waystones" class="${tab === 'waystones' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">WAYSTONES</button>
    <button data-map-tab="dungeons" class="${tab === 'dungeons' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">VAULTS &amp; REMATCHES</button>
  </div>`;

  let html = tabsHtml;

  if (tab === 'parchment') {
    const quickWsHtml = WAYSTONES.map((w) => {
      const ok = !!state.waystones[w.id];
      return `<button data-tp-quick="${w.id}" class="${ok ? 'gilded-btn' : 'lacquer-panel'} font-cinzel" style="padding:5px 10px; border-radius:6px; font-size:10px; color:${ok ? 'var(--jade-bright)' : 'var(--hanji-dim)'}; opacity:${ok ? 1 : 0.48};">${ok ? '✦ ' : '🔒 '}${w.name}</button>`;
    }).join('');
    html += `<div style="text-align:center;">
      <canvas id="daedong-map-canvas" width="560" height="430" style="width:100%; max-width:560px; height:auto; border-radius:10px; cursor:pointer; box-shadow:0 8px 26px rgba(0,0,0,0.65);"></canvas>
      <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:12px; margin-top:9px; font-size:11.5px; color:var(--hanji-dim);">
        <span><strong style="color:#ef4444;">▲</strong> You</span>
        <span><strong style="color:#2dd4bf;">● 도</strong> Attuned Waystone (Click or Select Below)</span>
        <span><strong style="color:#c084fc;">◆</strong> Vault Portal</span>
        <span><strong style="color:#fbbf24;">●</strong> Hidden Shrine</span>
        <span><strong style="color:#93c5fd;">•</strong> Living Villagers</span>
      </div>
      <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:6px; margin-top:10px;">
        ${quickWsHtml}
      </div>
    </div>`;
    body.innerHTML = html;
    const travelToWaystone = (ws, unlocked) => {
      if (!unlocked) {
        toast(`Attune ${ws.name} in the world first to fast-travel there!`, '#f27268');
        return;
      }
      if (state.activeDungeon) exitDungeon();
      state.player.x = ws.x;
      state.player.z = ws.z + 2.5;
      closeModal();
      playSfx('chime');
      toast(`Traveled to ${ws.name}`, '#7ee0c3');
    };
    const mapCanvas = document.getElementById('daedong-map-canvas');
    import('../worldMap.js')
      .then(({ renderDaedongMap }) => {
        if (mapCanvas && mapCanvas.isConnected) {
          renderDaedongMap(mapCanvas, travelToWaystone);
        }
      })
      .catch(() => {});
    body.querySelectorAll('[data-tp-quick]').forEach((btn) => {
      btn.onclick = () => {
        const w = WAYSTONES.find((x) => x.id === btn.dataset.tpQuick);
        if (w) travelToWaystone(w, Boolean(state.waystones[w.id]));
      };
    });
  } else if (tab === 'waystones') {
    html += WAYSTONES.map((w) => {
      const ok = !!state.waystones[w.id];
      return `<div class="lacquer-panel" style="padding:11px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><div class="font-cinzel" style="font-size:14px; color:var(--gold-bright);">${w.name}</div><div class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${w.kr}</div></div>
        <button data-tp="${w.id}" class="${ok ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 14px; border-radius:6px; font-size:11px; opacity:${ok ? 1 : 0.45};">${ok ? 'TRAVEL' : 'LOCKED'}</button>
      </div>`;
    }).join('');
    body.innerHTML = html;
    body.querySelectorAll('[data-tp]').forEach((btn) => {
      btn.onclick = () => {
        const w = WAYSTONES.find((x) => x.id === btn.dataset.tp);
        if (!state.waystones[w.id]) {
          toast('Attune this Waystone in the world first!', '#f27268');
          return;
        }
        if (state.activeDungeon) exitDungeon();
        state.player.x = w.x;
        state.player.z = w.z + 2.5;
        closeModal();
        playSfx('chime');
        toast(`Traveled to ${w.name}`, '#7ee0c3');
      };
    });
  } else {
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Delve into instanced Joseon vaults, swear <strong style="color:#ff9b42;">Cinder Vow</strong> trials in the <strong style="color:#fbbf24;">Hall of Nine Cinders</strong>, or re-summon defeated story bosses!
    </div>`;

    for (const d of DUNGEON_DEFS) {
      const unlocked = state.storyStep >= d.minStep || (d.isGauntlet && (state.ngPlus || 0) > 0);
      const isInside = state.activeDungeon === d.id;
      const clears = state.dungeonsCleared[d.id] || 0;
      const rewCol = unlocked ? RARITY[d.chestReward.rarity].color : '#94a3b8';
      const bossLine = d.isGauntlet
        ? `End-Game LV.${d.recLvl} · 5-Wave Boss Rush · Best: ${formatGauntletTime(state.gauntletBestTime)} · Cleared: ${clears}×${state.cinderVowBestCount ? ` · Max Vows: ${state.cinderVowBestCount}/3` : ''}`
        : `Rec. LV.${d.recLvl} · Boss: ${d.boss?.name || 'Vault Guardian'} · Cleared: ${clears}×`;

      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; border-color:${d.isGauntlet && unlocked ? 'rgba(251,191,36,0.55)' : ''};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div style="flex:1; min-width:210px;">
            <div class="font-cinzel" style="font-size:14px; font-weight:700; color:${rewCol};">${d.isGauntlet ? (unlocked ? '🔥 ' : '🔒 ') : ''}${d.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${d.kr}</span></div>
            <div style="font-size:12px; color:var(--gold-bright);">${bossLine}</div>
            <div style="font-size:12px; color:var(--hanji-dim); margin-top:3px;">${d.desc}</div>
          </div>
          ${
            isInside
              ? '<button data-dg-exit="1" class="gilded-btn font-cinzel" style="padding:8px 12px; border-radius:7px; font-size:11px; white-space:nowrap;">EXIT VAULT</button>'
              : `<button data-dg-enter="${d.id}" class="${unlocked ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; opacity:${unlocked ? 1 : 0.5}; white-space:nowrap;">${unlocked ? (d.isGauntlet ? 'START RUSH' : 'ENTER VAULT') : d.isGauntlet ? 'CLEAR DAY 7' : 'LOCKED'}</button>`
          }
        </div>`;

      if (d.isGauntlet) {
        const activeVows = getActiveCinderVowCount();
        html += `<div style="margin-top:9px; padding-top:8px; border-top:1px solid rgba(217,174,89,0.22);">
          <div class="font-cinzel" style="font-size:10.5px; color:#ff9b42; margin-bottom:6px;">CINDER VOW CHALLENGE MODIFIERS (재의 서약 · ${activeVows}/3 ACTIVE${activeVows ? ` · BONUS +${activeVows * 2} JADE, +${activeVows * 150} 냥` : ''})</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:6px;">
            ${CINDER_VOWS.map((v) => {
              const on = Boolean(state.cinderVows?.[v.id]);
              return `<button data-vow-toggle="${v.id}" class="${on ? 'vermilion-btn' : 'gilded-btn'}" style="padding:7px 9px; border-radius:7px; text-align:left; font-size:11px; opacity:${unlocked && !isInside ? 1 : 0.5};">
                <div class="font-cinzel" style="font-weight:700; color:${on ? '#fff7ed' : 'var(--gold-bright)'};">${on ? '🔥 ' : '○ '}${v.name} <span class="font-kr" style="font-size:10px; opacity:0.85;">${v.kr}</span></div>
                <div style="font-size:10.5px; color:${on ? '#fde68a' : 'var(--hanji-dim)'}; margin-top:2px; line-height:1.3;">${v.desc}</div>
              </button>`;
            }).join('')}
          </div>
        </div>`;
      }
      html += '</div>';
    }

    // Overworld Story Boss Rematches (보스 재전)
    const bosses = getOverworldBossStatuses();
    html += `<div class="font-cinzel" style="font-size:11px; color:var(--gold-bright); margin:13px 0 7px;">OVERWORLD STORY BOSS REMATCHES (보스 재전)</div>`;
    for (const b of bosses) {
      html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; opacity:${b.unlocked ? 1 : 0.56};">
        <div>
          <div class="font-cinzel" style="font-size:13.5px; color:${b.unlocked ? 'var(--gold-bright)' : 'var(--hanji-dim)'};">${b.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${b.kr}</span></div>
          <div style="font-size:11.5px; color:var(--hanji-dim);">LV.${b.lvl} Story Boss · ${b.alive ? 'Currently Active in Overworld' : b.unlocked ? `Defeated (${b.kills}× slain) — Ready to Re-Summon` : 'Defeat in Main Saga to Unlock Rematch'}</div>
        </div>
        <button data-boss-rematch="${b.id}" class="${b.unlocked ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 12px; border-radius:7px; font-size:10.5px; opacity:${b.unlocked ? 1 : 0.45}; white-space:nowrap;">${b.alive ? 'TRAVEL TO ARENA' : 'SUMMON &amp; DUEL'}</button>
      </div>`;
    }

    body.innerHTML = html;

    body.querySelectorAll('[data-dg-enter]').forEach((btn) => {
      btn.onclick = () => {
        if (enterDungeon(btn.dataset.dgEnter)) closeModal();
      };
    });
    const exitBtn = body.querySelector('[data-dg-exit]');
    if (exitBtn) {
      exitBtn.onclick = () => {
        exitDungeon();
        closeModal();
      };
    }
    body.querySelectorAll('[data-vow-toggle]').forEach((btn) => {
      btn.onclick = () => {
        if (toggleCinderVow(btn.dataset.vowToggle)) {
          saveGame();
          playSfx('ui');
          openModal('map', 'dungeons');
        }
      };
    });
    body.querySelectorAll('[data-boss-rematch]').forEach((btn) => {
      btn.onclick = () => {
        const res = respawnOverworldBoss(btn.dataset.bossRematch);
        if (!res.ok) {
          toast(res.msg, '#f27268');
          return;
        }
        if (state.activeDungeon) exitDungeon();
        state.player.x = res.approachX;
        state.player.z = res.approachZ;
        closeModal();
        playSfx('portal');
        showBanner('보스 재전 · BOSS REMATCH', res.boss.name);
        toast(res.msg, '#fbbf24');
      };
    });
  }

  body.querySelectorAll('[data-map-tab]').forEach((btn) => {
    btn.onclick = () => openModal('map', btn.dataset.mapTab);
  });
}
