import { MATS, RARITY } from "../../core/constants.js";
import { playSfx } from "../../core/audio.js";
import { notifyHudUpdate, state } from "../../core/state.js";
import { canCraftRecipe, craftRecipe } from "../../crafting/craftingSystem.js";
import { GARDEN_SEEDS, getPlotStatus, harvestGardenPlot, plantGardenSeed } from "../../crafting/homestead.js";
import { getEffectiveMasterworkChance, getMasteryInfo, LIFE_SKILLS } from "../../crafting/mastery.js";
import { startMinigame } from "../../crafting/minigames.js";
import { RECIPES } from "../../crafting/recipes.js";
import { canReforgeAffix, canTemperGear, formatGearName, getTemperCost, getTemperGain, isNearMasterJang, MAX_TEMPER, reforgeItemAffix, temperGear } from "../../crafting/tempering.js";
import { canTreatPatient, getCuredPatientCount, treatPatient, TRIAGE_PATIENTS } from "../../quests/triage.js";
import { getItemIconSvg } from "../icons.js";
import { toast } from "../notifications.js";
import { renderAffixLine, renderSetTag, renderTemperPips, renderWeaponClassTag } from "./shared.js";

export function renderCraftModal(body, title, seal, subTab, ctx) {
  const { openModal, closeModal } = ctx;
  const tab = ['temper', 'garden', 'mastery'].includes(subTab) ? subTab : 'craft';
  title.textContent =
    tab === 'temper'
      ? 'TEMPER & AFFIX REFORGING'
      : tab === 'garden'
        ? 'MIRYANG CLINIC HERB GARDEN'
        : tab === 'mastery'
          ? 'LIFE-SKILL MASTERY'
          : 'BLACKSMITH & ALCHEMY';
  seal.textContent = tab === 'temper' ? '장' : tab === 'garden' ? '약' : tab === 'mastery' ? '숙' : '단';

  const tabsHtml = `<div class="modal-tabs">
    <button data-craft-tab="craft" class="${tab === 'craft' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">FORGE & ALCHEMY</button>
    <button data-craft-tab="temper" class="${tab === 'temper' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">TEMPER & REFORGE</button>
    <button data-craft-tab="garden" class="${tab === 'garden' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">HERB GARDEN</button>
    <button data-craft-tab="mastery" class="${tab === 'mastery' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">LIFE SKILLS</button>
  </div>`;

  if (tab === 'craft') {
    const atForge = isNearMasterJang();
    const jangBonus = Math.min(0.12, (state.bonds.jang || 0) * 0.0012);
    const skBonus = state.player.masterworkSkillBonus || 0;
    const smithPct = Math.round(getEffectiveMasterworkChance('smithing', (atForge ? 0.1 : 0) + jangBonus + skBonus) * 100);
    const herbPct = Math.round(getEffectiveMasterworkChance('herbalism', skBonus) * 100);
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:8px 12px; border-radius:8px; margin-bottom:10px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; font-size:12px;">
      <span>⚒️ Smithing Masterwork: <strong style="color:#c084fc;">${smithPct}%</strong> · 🌿 Alchemy Bonus: <strong style="color:#6ee7b7;">${herbPct}%</strong></span>
      <span class="font-cinzel" style="font-size:10px; color:var(--gold-bright);">PLAY ANVIL / SIMMER FOR GUARANTEED MASTERWORK!</span>
    </div>`;

    RECIPES.forEach((r, i) => {
      const can = canCraftRecipe(r);
      const costStr = Object.entries(r.cost)
        .map(
          ([k, v]) =>
            `<span style="color:${(state.materials[k] || 0) >= v ? '#6ee7b7' : '#f87171'};">${MATS[k].icon} ${MATS[k].name} ${state.materials[k] || 0}/${v}</span>`
        )
        .join(' · ');
      const wcTag = r.out?.weaponClass ? renderWeaponClassTag({ slot: 'weapon', weaponClass: r.out.weaponClass }) : '';
      const setTag = r.out?.setId ? renderSetTag({ setId: r.out.setId }) : '';
      const isSmith = r.cat === 'Blacksmith';

      html += `<div class="lacquer-panel" style="padding:11px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:210px;">
          <div style="font-size:15px; font-weight:700; color:${RARITY[r.rarity].color};">${r.name} <span style="font-size:11px; color:var(--gold);">(${r.cat})</span>${wcTag}${setTag}</div>
          <div style="font-size:13px; color:var(--hanji-dim);">${r.desc}</div>
          <div style="font-size:12px; margin-top:4px;">${costStr}</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <button data-mg-craft="${i}" data-mg-mode="${isSmith ? 'forge' : 'alchemy'}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; font-weight:700; opacity:${can ? 1 : 0.4}; white-space:nowrap;">${isSmith ? '⚒ ANVIL' : '🔥 SIMMER'}</button>
          <button data-craft="${i}" class="gilded-btn font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; opacity:${can ? 1 : 0.4};">QUICK</button>
        </div>
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-craft]').forEach((btn) => {
      btn.onclick = () => {
        if (craftRecipe(+btn.dataset.craft)) openModal('craft', 'craft');
      };
    });
    body.querySelectorAll('[data-mg-craft]').forEach((btn) => {
      btn.onclick = () => {
        const idx = +btn.dataset.mgCraft;
        if (!canCraftRecipe(RECIPES[idx])) {
          toast('Missing materials!', '#f27268');
          return;
        }
        closeModal();
        startMinigame(btn.dataset.mgMode, {
          recipeIndex: idx,
          onComplete: () => openModal('craft', 'craft')
        });
      };
    });
  } else if (tab === 'temper') {
    const atForge = isNearMasterJang();
    const smithInfo = getMasteryInfo('smithing');
    const surgePct = Math.round(
      getEffectiveMasterworkChance('smithing', (atForge ? 0.1 : 0) + (state.player.masterworkSkillBonus || 0)) * 100
    );
    let html = tabsHtml;

    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
        <span class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">TEMPER (+1–+5) &amp; AFFIX REFORGING</span>
        <span class="font-cinzel" style="font-size:10px; color:${atForge ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${
          atForge ? "AT MASTER JANG'S FORGE (+10% SURGE)" : 'VISIT MASTER JANG FOR FORGE BONUS'
        }</span>
      </div>
      <div style="font-size:12px; color:var(--hanji-dim); margin-bottom:6px;">
        Smithing Rank ${smithInfo.roman} Surge: <strong style="color:#c084fc;">${surgePct}%</strong>. Rare/Masterwork/Relic gear can also <strong style="color:var(--jade-bright);">✦ REFORGE</strong> affixes for 1× Jade + 40 냥.
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px;">
        <span>${MATS.iron.icon} Iron: <strong>${state.materials.iron || 0}</strong></span>
        <span>${MATS.coal.icon} Coal: <strong>${state.materials.coal || 0}</strong></span>
        <span style="color:${RARITY.rare.color};">${MATS.jade.icon} Jade: <strong>${state.materials.jade || 0}</strong></span>
        <span style="color:var(--gold-bright);">Purse: <strong>${state.gold} 냥</strong></span>
      </div>
    </div>`;

    const targets = [
      ...['weapon', 'secondaryWeapon', 'armor', 'talisman']
        .filter((s) => state.equipped[s])
        .map((slot) => ({
          key: `eq:${slot}`,
          item: state.equipped[slot],
          badge: slot === 'secondaryWeapon' ? 'OFF-HAND WEAPON' : `EQUIPPED ${slot.toUpperCase()}`
        })),
      ...state.inventory.map((it, idx) => ({
        key: `inv:${idx}`,
        item: it,
        badge: `SATCHEL ${it.slot.toUpperCase()}`
      }))
    ];

    targets.forEach((entry) => {
      const it = entry.item;
      const curLvl = it.temper || 0;
      const cost = getTemperCost(it);
      const gain = getTemperGain(it);
      const can = canTemperGear(it);
      const reforgeable = ['rare', 'masterwork', 'relic'].includes(it.rarity);
      const canRef = canReforgeAffix(it);
      const costHtml = cost
        ? Object.entries(cost)
            .map(
              ([k, v]) =>
                `<span style="color:${(state.materials[k] || 0) >= v ? '#6ee7b7' : '#f87171'};">${MATS[k].icon} ${MATS[k].name} ${state.materials[k] || 0}/${v}</span>`
            )
            .join(' · ')
        : '<span style="color:var(--gold-bright);">Forged to peak Joseon perfection!</span>';

      const gainHtml = cost
        ? `<span style="color:var(--jade-bright);">Next (+${curLvl + 1}): +${gain.atk} ATK · +${gain.def} DEF · +${gain.hp} HP</span>`
        : '';

      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:200px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold); letter-spacing:0.08em;">${entry.badge} ${renderTemperPips(curLvl)}</div>
          <div style="font-size:15px; font-weight:700; color:${RARITY[it.rarity].color};">${formatGearName(it)}${renderWeaponClassTag(it)}${renderSetTag(it)}</div>
          <div style="font-size:12px; color:var(--hanji-dim);">ATK ${it.atk} · DEF ${it.def} · HP ${it.hp}${gainHtml ? ` — ${gainHtml}` : ''}</div>
          ${renderAffixLine(it)}
          <div style="font-size:12px; margin-top:4px;">${costHtml}</div>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
          ${
            reforgeable
              ? `<button data-reforge="${entry.key}" class="gilded-btn font-cinzel" style="padding:7px 9px; border-radius:7px; font-size:9.5px; border-color:var(--jade-bright); opacity:${canRef ? 1 : 0.4};" title="Reroll Affix (1 Jade + 40 냥)">✦ REFORGE</button>`
              : ''
          }
          ${
            cost
              ? `<button data-mg-temper="${entry.key}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; font-weight:700; opacity:${can ? 1 : 0.4};">⚒ ANVIL +${curLvl + 1}</button>
                 <button data-temper="${entry.key}" class="gilded-btn font-cinzel" style="padding:7px 9px; border-radius:7px; font-size:10px; opacity:${can ? 1 : 0.4};">QUICK</button>`
              : '<span class="dojang-seal" style="padding:5px 8px; font-size:10px;">MAX +5</span>'
          }
        </div>
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-temper]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.temper.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (temperGear(targetItem)) openModal('craft', 'temper');
      };
    });
    body.querySelectorAll('[data-reforge]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.reforge.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (reforgeItemAffix(targetItem)) openModal('craft', 'temper');
      };
    });
    body.querySelectorAll('[data-mg-temper]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.mgTemper.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (!canTemperGear(targetItem)) {
          toast('Missing Iron, Coal, or Celadon Jade for tempering!', '#f27268');
          return;
        }
        closeModal();
        startMinigame('forge', {
          temperItem: targetItem,
          onComplete: () => openModal('craft', 'temper')
        });
      };
    });
  } else if (tab === 'garden') {
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12.5px;">
      <span>Cultivate rare Joseon medicinal herbs in Healer Seo-yeon’s 3-bed Clinic Garden! Tap the <strong style="color:var(--gold-bright);">Time Dial (+4h)</strong> to advance growth.</span>
      <span class="font-cinzel" style="color:var(--gold-bright);">Purse: ${state.gold} 냥</span>
    </div>`;

    state.gardenPlots.forEach((plot, idx) => {
      const st = getPlotStatus(plot);
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <div class="font-cinzel" style="font-size:13px; color:var(--gold-bright);">HERB PLOT #${idx + 1} ${st.empty ? '· FALLOW SOIL' : st.ready ? '· READY TO HARVEST!' : `· GROWING (${st.pct}%)`}</div>
            <div style="font-size:12.5px; color:${st.ready ? '#6ee7b7' : 'var(--hanji-dim)'};">${
              st.empty
                ? 'Choose a cutting below to cultivate rare herbs & Moonlight Pearls.'
                : `${st.seedDef.name} (${st.seedDef.kr}) — ${st.ready ? 'Blooming at full potency!' : `${st.remHours.toFixed(1)} in-game hours left`}`
            }</div>
          </div>
          ${
            !st.empty
              ? `<button data-harvest="${idx}" class="${st.ready ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 14px; border-radius:7px; font-size:11px; opacity:${st.ready ? 1 : 0.45};">${st.ready ? 'HARVEST!' : 'GROWING...'}</button>`
              : ''
          }
        </div>
        ${!st.empty ? `<div class="mastery-track"><div class="mastery-fill" style="width:${st.pct}%; background:#6ee7b7;"></div></div>` : ''}
        ${
          st.empty
            ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:9px;">${GARDEN_SEEDS.map(
                (sd) =>
                  `<button data-plant="${idx}:${sd.id}" class="gilded-btn font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:10px; opacity:${state.gold >= sd.goldCost ? 1 : 0.45};" title="${sd.desc}">PLANT ${sd.name.split(' ')[0]} (${sd.goldCost} 냥 · ${sd.growHours}h)</button>`
              ).join('')}</div>`
            : ''
        }
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-plant]').forEach((btn) => {
      btn.onclick = () => {
        const [pid, sid] = btn.dataset.plant.split(':');
        if (plantGardenSeed(+pid, sid)) openModal('craft', 'garden');
      };
    });
    body.querySelectorAll('[data-harvest]').forEach((btn) => {
      btn.onclick = () => {
        if (harvestGardenPlot(+btn.dataset.harvest)) openModal('craft', 'garden');
      };
    });
  } else {
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Master all 4 Joseon Life-Skill disciplines — Fishing, Ore Resonance Mining, Anvil Rhythm Smithing, and Decoction Simmer Alchemy — from <strong style="color:var(--hanji);">Rank I</strong> to <strong style="color:var(--gold-bright);">Rank V</strong>.
    </div>`;

    for (const sk of LIFE_SKILLS) {
      const info = getMasteryInfo(sk.id);
      const nextLbl = info.nextXp ? `${info.xp} / ${info.nextXp} XP` : `${info.xp} XP · MAX RANK`;
      const perkDetail =
        sk.id === 'herbalism'
          ? `Bonus Herb Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Simmer Masterwork Brew: <strong style="color:#c084fc;">${Math.round(info.masterworkChance * 100)}%</strong>`
          : sk.id === 'mining'
            ? `Bonus Ore Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Resonance Jade Find: <strong style="color:#60a5fa;">${Math.round(info.specialChance * 100)}%</strong>`
            : sk.id === 'fishing'
              ? `Double Koi Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Moonlight Pearl Find: <strong style="color:#c084fc;">${Math.round(info.specialChance * 100)}%</strong>`
              : `Masterwork Craft & Anvil Surge: <strong style="color:#c084fc;">${Math.round(info.masterworkChance * 100)}%</strong> · Extra Salvage Material: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong>`;

      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:4px 6px; font-size:11px;">${sk.seal}</span>
            <div>
              <div class="font-cinzel" style="font-size:14px; font-weight:700; color:${sk.color};">${sk.icon} ${sk.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${sk.kr}</span></div>
              <div class="font-cinzel" style="font-size:11px; color:var(--gold-bright);">RANK ${info.roman} · ${info.title} (${info.kr})</div>
            </div>
          </div>
          <span class="font-cinzel" style="font-size:11px; color:var(--hanji-dim);">${nextLbl}</span>
        </div>
        <div class="mastery-track"><div class="mastery-fill" style="width:${info.pct}%; background:${sk.color};"></div></div>
        <div style="font-size:12px; color:var(--hanji-dim); margin-bottom:4px;">${sk.desc}</div>
        <div style="font-size:12px; color:var(--hanji);">${perkDetail}</div>
      </div>`;
    }

    body.innerHTML = html;
  }

  body.querySelectorAll('[data-craft-tab]').forEach((btn) => {
    btn.onclick = () => openModal('craft', btn.dataset.craftTab);
  });
}
