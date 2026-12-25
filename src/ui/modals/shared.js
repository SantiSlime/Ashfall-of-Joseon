import { GEAR_SETS, WEAPON_CLASSES } from '../../core/constants.js';
import { MAX_TEMPER } from '../../crafting/tempering.js';

export function renderTemperPips(level = 0) {
  let pips = '<span class="temper-pips">';
  for (let i = 1; i <= MAX_TEMPER; i++) {
    pips += `<span class="temper-pip${i <= level ? ' filled' : ''}"></span>`;
  }
  pips += '</span>';
  return pips;
}

export function renderAffixLine(item) {
  if (!item || !item.affix) return '';
  return `<div style="font-size:11px; color:var(--jade-bright); margin-top:2px;">✦ ${item.affix.text}</div>`;
}

export function renderSetTag(item) {
  if (!item || !item.setId || !GEAR_SETS[item.setId]) return '';
  const s = GEAR_SETS[item.setId];
  return `<span class="font-kr" style="font-size:10px; color:${s.color}; border:1px solid ${s.color}66; border-radius:4px; padding:1px 5px; margin-left:6px;">${s.kr}</span>`;
}

export function renderWeaponClassTag(item) {
  if (!item || item.slot !== 'weapon') return '';
  const wc = WEAPON_CLASSES[item.weaponClass || 'hwando'] || WEAPON_CLASSES.hwando;
  const label = wc.name.split(' ')[0].toUpperCase();
  return `<span class="font-cinzel" style="font-size:9px; color:var(--jade-bright); border:1px solid rgba(126,224,195,0.4); border-radius:4px; padding:1px 5px; margin-left:6px;">${label} · ${wc.kr}</span>`;
}
