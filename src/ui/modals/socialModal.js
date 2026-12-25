import { ASSIST_DEFS, MATS, NIGHT_MARKET_ITEMS, RARITY } from "../../core/constants.js";
import { playSfx } from "../../core/audio.js";
import { addCompanionBond, ensureRapportState, getBondTier, getCompanionGateInfo, getInGameDayIndex, notifyHudUpdate, saveGame, state } from "../../core/state.js";
import { setActiveCompanion } from "../../combat/companionAssist.js";
import { COMPANION_DEFS } from "../../quests/storyData.js";
import { toast } from "../notifications.js";
import { getPortraitSvg } from "../portraits.js";
import { renderWeaponClassTag } from "./shared.js";

export function renderMarketModal(body, title, seal, _subTab, ctx) {
  const { openModal } = ctx;
  title.textContent = 'MIRYANG NIGHT MARKET (야시장)';
  seal.textContent = '야';

  let html = `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
    <div>
      <div class="font-cinzel" style="font-size:12px; color:#d8b4fe;">PEDDLER IM’S LANTERN STALL (19:00–05:00)</div>
      <div style="font-size:12.5px; color:var(--hanji-dim);">Rare Jangchang Spears, Gakgung Horn Bows, Moonlight Pearls &amp; Relic Charms sold only under moonlight.</div>
    </div>
    <span class="font-cinzel" style="font-size:14px; font-weight:800; color:var(--gold-bright);">Purse: ${state.gold} 냥</span>
  </div>`;

  NIGHT_MARKET_ITEMS.forEach((item, idx) => {
    const canAfford = state.gold >= item.cost;
    const wcTag = item.gear?.weaponClass ? renderWeaponClassTag(item.gear) : '';
    html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:9px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
      <div>
        <div style="font-size:15px; font-weight:700; color:${RARITY[item.rarity].color};">${item.name}${wcTag}</div>
        <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:2px;">${item.desc}</div>
      </div>
      <button data-buy-nm="${idx}" class="${canAfford ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; font-weight:700; opacity:${canAfford ? 1 : 0.45}; white-space:nowrap;">${item.cost} 냥</button>
    </div>`;
  });

  body.innerHTML = html;
  body.querySelectorAll('[data-buy-nm]').forEach((btn) => {
    btn.onclick = () => {
      const entry = NIGHT_MARKET_ITEMS[+btn.dataset.buyNm];
      if (!entry) return;
      if (state.gold < entry.cost) {
        toast(`You need ${entry.cost} 냥 to buy ${entry.name}.`, '#f27268');
        return;
      }
      state.gold -= entry.cost;
      if (entry.kind === 'mat') {
        state.materials[entry.mat] = (state.materials[entry.mat] || 0) + (entry.qty || 1);
      } else if (entry.kind === 'gear' && entry.gear) {
        const bought = {
          ...entry.gear,
          id: 'nm_' + Date.now() + Math.random().toString(16).slice(2, 5)
        };
        state.inventory.push(bought);
        if (entry.unlocksAura && !state.relicAura) {
          state.relicAura = true;
          notifyAppearanceUpdate();
          toast('Eternal Celadon-Gold Relic Aura awakened around your hero!', '#fbbf24');
        }
      }
      playSfx('chime');
      toast(`Purchased ${entry.name}!`, RARITY[entry.rarity].color);
      notifyHudUpdate();
      saveGame();
      openModal('market');
    };
  });
}

export function renderSocialModal(body, title, seal, _subTab, ctx) {
  const { openModal, closeModal, hooks } = ctx;
  title.textContent = 'INYEON BONDS & COMBAT ASSISTS';
  seal.textContent = '연';

  const rap = ensureRapportState();
  const dayIdx = getInGameDayIndex();

  const followOn = state.settings?.companionFollow !== false;
  let html = `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:12px;">
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:5px;">
      <span>Village Trust: <strong style="color:var(--jade-bright);">${state.standing.village}</strong> · Court Favor: <strong style="color:var(--gold-bright);">${state.standing.court}</strong> · Joseon Day <strong>${dayIdx + 1}</strong></span>
      <button id="btn-social-follow" class="${followOn ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:5px 10px; border-radius:6px; font-size:9.5px;">3D FIELD FOLLOWER: ${followOn ? 'WALKING BESIDE YOU' : 'AT VILLAGE POST'}</button>
    </div>
    <div style="font-size:11px; color:var(--hanji-dim); line-height:1.4;">
      True <strong style="color:var(--gold-bright);">Inyeon (인연)</strong> cannot be bought in a single sitting: each companion accepts <strong style="color:var(--hanji);">1 offering &amp; 1 counsel per day</strong>, dislikes unfitting gifts, halves repeated gifts, and gates higher Tiers behind <strong style="color:var(--jade-bright);">Heart-to-Heart Events &amp; Deeds</strong>. Press <strong style="color:var(--gold-bright);">G</strong> / <strong style="color:var(--gold-bright);">RB</strong> for Sworn Ally Assist.
    </div>
  </div>`;

  for (const c of COMPANION_DEFS) {
    const aff = state.bonds[c.id] || 0;
    const tier = getBondTier(aff);
    const gate = getCompanionGateInfo(c.id);
    const pendingEv = c.events.find((ev) => aff >= ev.req && !state.bondEventsDone.includes(ev.id));
    const assist = ASSIST_DEFS.find((a) => a.id === c.id);
    const assistUnlocked = assist && aff >= assist.reqAffinity;
    const isActiveAssist = state.activeCompanion === c.id;
    const giftedToday = rap.giftedDay[c.id] === dayIdx;
    const counseledToday = rap.counseledDay[c.id] === dayIdx;
    const known = rap.knownTastes[c.id] || {};
    const options = c.giftOptions || [c.likedGift, c.lovedGift];
    const atCap = gate.cap < 100 && aff >= gate.cap;

    const tasteTag = (m) => {
      const k = known[m];
      if (k === 'loved') return '<span style="color:#6ee7b7;">★</span>';
      if (k === 'liked') return '<span style="color:#f6d58e;">♥</span>';
      if (k === 'disliked') return '<span style="color:#f87171;">✕</span>';
      if (k === 'neutral') return '<span style="color:#94a3b8;">·</span>';
      return '<span style="color:#a89b84;">?</span>';
    };

    const giftButtonsHtml = giftedToday
      ? `<span style="font-size:11px; color:var(--hanji-dim); font-style:italic;">✓ Offering received today — returns at next dawn</span>`
      : options
          .map((m) => {
            const have = state.materials[m] || 0;
            const isRepeat = rap.lastGiftMat[c.id] === m;
            const k = known[m];
            const border = k === 'loved' ? 'border-color:var(--jade-bright);' : k === 'disliked' ? 'border-color:rgba(248,113,113,0.55);' : '';
            return `<button data-gift="${c.id}" data-mat="${m}" class="gilded-btn font-cinzel" style="padding:5px 8px; border-radius:6px; font-size:9.5px; ${border} opacity:${have > 0 ? 1 : 0.42};" title="${MATS[m].name}${isRepeat ? ' (Gifted yesterday: 50% gain)' : ''}">${MATS[m].icon} ${MATS[m].name.split(' ').pop().toUpperCase()} ${tasteTag(m)} (${have})${isRepeat ? ' ½' : ''}</button>`;
          })
          .join('');

    html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:9px; margin-bottom:9px; border-color:${isActiveAssist ? 'var(--jade-bright)' : atCap ? 'rgba(251,191,36,0.5)' : ''};">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:220px;">
          ${getPortraitSvg(c.id, c.seal, 52)}
          <div>
            <div class="font-cinzel" style="font-size:14px; font-weight:700; color:var(--gold-bright);">${c.name} <span style="font-size:11px; color:var(--hanji-dim);">· ${c.role}</span></div>
            <div style="font-size:12px; color:var(--jade-bright);">Affinity <strong>${aff}</strong>/100 · ${tier.label} (${tier.kr}) · Deeds: <strong style="color:var(--gold-bright);">${gate.deeds}/3</strong></div>
            <div style="font-size:11.5px; color:var(--hanji-dim);">Perk: ${c.perk}</div>
            <div style="font-size:11px; color:#c8b89b; margin-top:2px;"><em>Hint:</em> ${c.giftHint || ''}</div>
            <div style="font-size:11px; color:var(--gold); margin-top:1px;">Deed: ${c.deedDesc || ''}</div>
            ${
              atCap
                ? `<div style="font-size:11px; color:#fbbf24; margin-top:3px; font-weight:700;">🔒 Trust Gate (${gate.cap}): Complete ${gate.reqText} to unlock ${gate.lockedTier}</div>`
                : ''
            }
            ${
              assist
                ? `<div style="font-size:11.5px; color:${assistUnlocked ? assist.color : '#8b8175'}; margin-top:2px;">⚔ Assist (${assist.skill}): ${assist.desc}${assistUnlocked ? '' : ` (Req. ${assist.reqAffinity} Affinity)`}</div>`
                : ''
            }
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          ${
            assist
              ? isActiveAssist
                ? '<span class="dojang-seal font-cinzel" style="padding:4px 8px; font-size:9.5px; background:linear-gradient(135deg,#2b6e5c,#4fa890);">ACTIVE ALLY</span>'
                : `<button data-set-assist="${c.id}" class="${assistUnlocked ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:6px 9px; border-radius:6px; font-size:9.5px; opacity:${assistUnlocked ? 1 : 0.45};">SET ALLY</button>`
              : ''
          }
          ${
            pendingEv
              ? `<button data-bond-ev="${c.id}:${pendingEv.id}" class="vermilion-btn font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:9.5px; font-weight:700;">★ ${pendingEv.title.toUpperCase()}</button>`
              : ''
          }
          <button data-counsel="${c.id}" class="${counseledToday ? 'gilded-btn' : 'vermilion-btn'} font-cinzel" style="padding:6px 9px; border-radius:6px; font-size:9.5px; opacity:${counseledToday ? 0.52 : 1};">${counseledToday ? '✓ COUNSELED' : 'COUNSEL (1/DAY)'}</button>
        </div>
      </div>
      <div style="margin-top:8px; padding-top:7px; border-top:1px solid rgba(217,174,89,0.18); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <span class="font-cinzel" style="font-size:9.5px; color:var(--gold); letter-spacing:0.06em;">DAILY OFFERING:</span>
        ${giftButtonsHtml}
      </div>
    </div>`;
  }

  body.innerHTML = html;

  body.querySelectorAll('[data-set-assist]').forEach((btn) => {
    btn.onclick = () => {
      if (setActiveCompanion(btn.dataset.setAssist)) openModal('social');
    };
  });

  body.querySelectorAll('[data-counsel]').forEach((btn) => {
    btn.onclick = () => {
      if (hooks.counselRunner) {
        closeModal();
        hooks.counselRunner(btn.dataset.counsel);
      }
    };
  });

  body.querySelectorAll('[data-gift]').forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.mat;
      const id = btn.dataset.gift;
      const comp = COMPANION_DEFS.find((x) => x.id === id);
      if (!comp) return;
      const rState = ensureRapportState();
      const today = getInGameDayIndex();
      if (rState.giftedDay[id] === today) {
        toast(`${comp.name} has already accepted a gift today. Return at next dawn!`, '#fbbf24');
        return;
      }
      if ((state.materials[m] || 0) < 1) {
        toast(`You need 1× ${MATS[m].name} to offer this gift.`, '#f27268');
        return;
      }
      state.materials[m]--;
      rState.giftedDay[id] = today;
      const prevMat = rState.lastGiftMat[id];
      rState.lastGiftMat[id] = m;
      rState.knownTastes[id] = rState.knownTastes[id] || {};

      let baseGain = 2;
      let taste = 'neutral';
      if (m === comp.lovedGift) {
        baseGain = 14;
        taste = 'loved';
      } else if (m === comp.likedGift) {
        baseGain = 7;
        taste = 'liked';
      } else if (m === comp.dislikedGift) {
        baseGain = -4;
        taste = 'disliked';
      }
      rState.knownTastes[id][m] = taste;

      // Diminishing return if gifting the exact same positive item on consecutive days
      let repeated = false;
      if (baseGain > 0 && prevMat === m) {
        baseGain = Math.max(1, Math.round(baseGain * 0.5));
        repeated = true;
      }

      const res = addCompanionBond(id, baseGain, 'gift');
      if (taste === 'disliked') {
        playSfx('hit');
        toast(comp.dislikedReply || `${comp.name} disliked ${MATS[m].name}! (${res.applied} Affinity)`, '#f27268');
      } else if (res.cappedReason) {
        playSfx('chime');
        toast(res.cappedReason, '#fbbf24');
      } else {
        playSfx('chime');
        const tag = taste === 'loved' ? 'Loved Gift!' : taste === 'liked' ? 'Appreciated Gift!' : 'Polite Offering';
        const repNote = repeated ? ' (Repeated gift: ½ gain)' : '';
        toast(`${comp.name}: ${tag} (+${res.applied} Affinity)${repNote}`, taste === 'loved' ? '#6ee7b7' : '#7ee0c3');
      }
      notifyHudUpdate();
      saveGame();
      openModal('social');
    };
  });

  const followBtn = document.getElementById('btn-social-follow');
  if (followBtn) {
    followBtn.onclick = () => {
      state.settings.companionFollow = state.settings.companionFollow === false;
      saveGame();
      playSfx('chime');
      toast(
        state.settings.companionFollow
          ? 'Your active Sworn Companion will now travel & skirmish beside you!'
          : 'Your active Sworn Companion will hold their village post (Assist still active).',
        '#7ee0c3'
      );
      openModal('social');
    };
  }

  body.querySelectorAll('[data-bond-ev]').forEach((btn) => {
    btn.onclick = () => {
      const [compId, evId] = btn.dataset.bondEv.split(':');
      const comp = COMPANION_DEFS.find((x) => x.id === compId);
      const ev = comp?.events.find((x) => x.id === evId);
      if (ev && hooks.bondEventRunner) {
        closeModal();
        hooks.bondEventRunner(compId, ev);
      }
    };
  });
}
