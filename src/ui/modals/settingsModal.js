import { WEATHER_TYPES } from "../../core/constants.js";
import { playSfx } from "../../core/audio.js";
import { getControlScheme, getGamepadName, isGamepadConnected, triggerGamepadRumble } from "../../core/gamepad.js";
import { exportSaveJson, getActiveSaveSlot, getSaveSlotSummary, importSaveJson, loadGame, notifyAppearanceUpdate, notifyHudUpdate, notifySettingsApply, saveGame, setActiveSaveSlot, startNewGamePlus, state } from "../../core/state.js";
import { setWeatherMode } from "../../world/weather.js";
import { toast } from "../notifications.js";

export function renderSettingsModal(body, title, seal, _subTab, ctx) {
  const { openModal, closeModal, hooks } = ctx;
  title.textContent = 'JOSEON PREFERENCES & CONTROLS';
  seal.textContent = '설';
  const s = state.settings;

  const btnCls = (cond) => (cond ? 'vermilion-btn' : 'gilded-btn') + ' font-cinzel';

  const aaMode = s.antiAliasing || 'msaa_fxaa';
  const audio = Object.assign({ music: 0.7, sfx: 0.85, ambient: 0.7 }, s.audio || {});
  const textScale = s.textScale || 1.0;
  const scheme = getControlScheme();
  const camSens = Number(s.camSens ?? 1.0);
  const invertY = Boolean(s.invertY);
  const rumble = Number(s.rumbleIntensity ?? 1.0);

  let html = `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">GRAPHICS QUALITY (iPhone 18 Pro Max &amp; PC)</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-qual="high" class="${btnCls(s.quality === 'high')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HIGH (PBR + SHADOWS)</button>
      <button data-set-qual="balanced" class="${btnCls(s.quality === 'balanced')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">BALANCED</button>
      <button data-set-qual="battery" class="${btnCls(s.quality === 'battery')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">BATTERY SAVER</button>
    </div>
    <div class="font-cinzel" style="font-size:11px; color:var(--jade-bright); margin-bottom:5px;">ANTI-ALIASING (SMOOTH EDGES &amp; REDUCED SHIMMER)</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap;">
      <button data-set-aa="msaa_fxaa" class="${btnCls(aaMode === 'msaa_fxaa')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">MSAA 4× + FXAA (BEST)</button>
      <button data-set-aa="fxaa" class="${btnCls(aaMode === 'fxaa')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">FXAA LIGHT</button>
      <button data-set-aa="off" class="${btnCls(aaMode === 'off')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">OFF</button>
    </div>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:8px;">음향 조율 · AUDIO VOLUME MIXER</div>
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px;">
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Music (Gayageum / Janggu)</span><strong id="vol-lbl-music" style="color:var(--gold-bright);">${Math.round(audio.music * 100)}%</strong></div>
        <input id="vol-slider-music" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.music * 100)}" />
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Combat &amp; Craft SFX</span><strong id="vol-lbl-sfx" style="color:var(--gold-bright);">${Math.round(audio.sfx * 100)}%</strong></div>
        <input id="vol-slider-sfx" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.sfx * 100)}" />
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Ambient World Soundscape</span><strong id="vol-lbl-ambient" style="color:var(--gold-bright);">${Math.round(audio.ambient * 100)}%</strong></div>
        <input id="vol-slider-ambient" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.ambient * 100)}" />
      </div>
    </div>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">HUD, ACCESSIBILITY &amp; TOUCH SCALE</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:8px;">
      <button data-set-scale="0.85" class="${btnCls(s.hudScale === 0.85)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 85%</button>
      <button data-set-scale="1" class="${btnCls(s.hudScale === 1)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 100%</button>
      <button data-set-scale="1.15" class="${btnCls(s.hudScale === 1.15)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 115%</button>
    </div>
    <div class="font-cinzel" style="font-size:10.5px; color:var(--jade-bright); margin-bottom:5px;">DIALOGUE &amp; CHRONICLE TEXT SIZE</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-txt="1" class="${btnCls(textScale === 1)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">NORMAL (100%)</button>
      <button data-set-txt="1.15" class="${btnCls(textScale === 1.15)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">LARGE (115%)</button>
      <button data-set-txt="1.3" class="${btnCls(textScale === 1.3)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">EXTRA LARGE (130%)</button>
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button id="btn-toggle-lh" class="${btnCls(s.leftHanded)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">LEFT-HANDED LAYOUT: ${s.leftHanded ? 'ON' : 'OFF'}</button>
      <button id="btn-toggle-aim" class="${btnCls(s.autoAim)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">AUTO-AIM ASSIST: ${s.autoAim ? 'ON' : 'OFF'}</button>
      <button id="btn-toggle-mmrot" class="${btnCls(s.minimapRotate !== false)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">MINIMAP: ${s.minimapRotate !== false ? 'ROTATE WITH CAM' : 'LOCK NORTH-UP'}</button>
      <button id="btn-toggle-follow" class="${btnCls(s.companionFollow !== false)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">COMPANION FOLLOWER: ${s.companionFollow !== false ? 'ON' : 'OFF'}</button>
    </div>
  </div>`;

  // 3 Save Slots & JSON Backup Export/Import
  const activeSlot = getActiveSaveSlot();
  const slotsHtml = [1, 2, 3]
    .map((slotNum) => {
      const info = getSaveSlotSummary(slotNum);
      const isCur = slotNum === activeSlot;
      return `<div class="lacquer-panel" style="padding:9px 10px; border-radius:8px; border-color:${isCur ? 'var(--jade-bright)' : 'rgba(217,174,89,0.28)'}; display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong class="font-cinzel" style="font-size:11.5px; color:${isCur ? 'var(--jade-bright)' : 'var(--gold-bright)'};">SLOT ${slotNum} ${isCur ? '● ACTIVE' : ''}</strong>
          <span style="font-size:10.5px; color:var(--hanji-dim);">${info.exists ? info.dayLabel : 'Empty'}</span>
        </div>
        <div style="font-size:11px; color:var(--hanji-dim);">${info.exists ? `LV.${info.lvl} · ${info.gold} 냥${info.ngPlus ? ` · NG+${info.ngPlus}` : ''}` : 'No journey recorded yet.'}</div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:2px;">
          <button data-save-slot="${slotNum}" class="vermilion-btn font-cinzel" style="padding:4px 9px; border-radius:5px; font-size:9.5px; flex:1;">SAVE HERE</button>
          ${info.exists ? `<button data-load-slot="${slotNum}" class="gilded-btn font-cinzel" style="padding:4px 9px; border-radius:5px; font-size:9.5px; flex:1;">LOAD</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:7px;">기록첩 · SAVE SLOTS (1–3) &amp; JSON BACKUP</div>
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(175px,1fr)); gap:8px; margin-bottom:9px;">${slotsHtml}</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center; margin-bottom:7px;">
      <button id="btn-export-save" class="gilded-btn font-cinzel" style="padding:6px 12px; border-radius:6px; font-size:10.5px;">EXPORT SLOT ${activeSlot} JSON</button>
      <button id="btn-import-save" class="vermilion-btn font-cinzel" style="padding:6px 12px; border-radius:6px; font-size:10.5px;">IMPORT JSON TO SLOT ${activeSlot}</button>
    </div>
    <textarea id="save-json-box" rows="2" placeholder="Exported save JSON appears here — or paste a backup JSON and click IMPORT." style="width:100%; box-sizing:border-box; background:rgba(10,8,7,0.88); color:var(--hanji); border:1px solid rgba(217,174,89,0.38); border-radius:6px; padding:6px 8px; font-family:monospace; font-size:10.5px; resize:vertical;"></textarea>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">WEATHER &amp; PHOTO MODE</div>
    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-weather="auto" class="${btnCls(state.weatherOverride === 'auto')}" style="padding:6px 11px; border-radius:6px; font-size:10.5px;">AUTO CYCLE</button>
      ${Object.values(WEATHER_TYPES)
        .map(
          (w) =>
            `<button data-set-weather="${w.id}" class="${btnCls(state.weatherOverride === w.id)}" style="padding:6px 11px; border-radius:6px; font-size:10.5px;">${w.icon} ${w.name.toUpperCase()}</button>`
        )
        .join('')}
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button id="btn-enter-photo" class="vermilion-btn font-cinzel" style="padding:8px 16px; border-radius:7px; font-size:11px; font-weight:700;">ENTER HUD-FREE PHOTO MODE (KEY P)</button>
      <button id="btn-settings-rest" class="gilded-btn font-cinzel" style="padding:8px 14px; border-radius:7px; font-size:11px; font-weight:700;">MEDITATE · PASS TIME (+4H)</button>
    </div>
  </div>`;

  // Full Controller / Gamepad Presets, Camera Sensitivity, Invert Y & Rumble
  const gpOk = isGamepadConnected();
  const isSouls = scheme === 'souls';
  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; border-color:${gpOk ? 'rgba(126,224,195,0.55)' : 'rgba(217,174,89,0.3)'};">
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
      <span class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">GAMEPAD, CAMERA &amp; HAPTICS</span>
      <span class="font-cinzel" style="font-size:10px; color:${gpOk ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${gpOk ? `● CONNECTED: ${getGamepadName()}` : '○ Connect Xbox / DualSense / Backbone / MFi'}</span>
    </div>
    <div class="font-cinzel" style="font-size:10.5px; color:var(--jade-bright); margin-bottom:5px;">CONTROLLER PRESET</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:9px;">
      <button data-set-scheme="action" class="${btnCls(!isSouls)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">ACTION-RPG (X / RT ATTACK)</button>
      <button data-set-scheme="souls" class="${btnCls(isSouls)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">SOULS-LIKE (RB / RT ATTACK)</button>
    </div>
    <div class="font-cinzel" style="font-size:10.5px; color:var(--jade-bright); margin-bottom:5px;">CAMERA SENSITIVITY &amp; AXIS</div>
    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:9px;">
      ${[0.6, 1.0, 1.4, 1.8]
        .map(
          (val) =>
            `<button data-set-camsens="${val}" class="${btnCls(Math.abs(camSens - val) < 0.05)}" style="padding:6px 10px; border-radius:7px; font-size:10.5px;">${val.toFixed(1)}×</button>`
        )
        .join('')}
      <button id="btn-toggle-inverty" class="${btnCls(invertY)}" style="padding:6px 11px; border-radius:7px; font-size:10.5px;">INVERT Y: ${invertY ? 'ON' : 'OFF'}</button>
    </div>
    <div class="font-cinzel" style="font-size:10.5px; color:var(--jade-bright); margin-bottom:5px;">GAMEPAD DUAL-RUMBLE HAPTICS</div>
    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-rumble="0" class="${btnCls(rumble <= 0.05)}" style="padding:6px 11px; border-radius:7px; font-size:10.5px;">OFF</button>
      <button data-set-rumble="0.5" class="${btnCls(rumble > 0.05 && rumble < 0.8)}" style="padding:6px 11px; border-radius:7px; font-size:10.5px;">50% (GENTLE)</button>
      <button data-set-rumble="1" class="${btnCls(rumble >= 0.8)}" style="padding:6px 11px; border-radius:7px; font-size:10.5px;">100% (FULL)</button>
    </div>
    <div class="gp-bind-grid">
      <div><strong>L-Stick / R-Stick:</strong> Move / Orbit Cam</div>
      <div><strong>${isSouls ? 'RB / R1 or RT' : 'X / Square or RT'}:</strong> Attack Combo</div>
      <div><strong>LB / L1:</strong> Deflect Parry</div>
      <div><strong>B / Circle:</strong> Shadowstep Dodge</div>
      <div><strong>A / Cross:</strong> Interact / Confirm</div>
      <div><strong>Y / Triangle:</strong> Weapon Hot-Swap</div>
      <div><strong>LT / L2:</strong> Dragon / Tiger Stance</div>
      <div><strong>${isSouls ? 'X / Square' : 'RB / R1'}:</strong> Companion Assist</div>
      <div><strong>${isSouls ? 'LT + RT' : 'LB + RB'}:</strong> Ohaeng Ultimate (100% Qi)</div>
      <div><strong>D-Pad ↑ / → / ←:</strong> Qi Skills 1 / 2 / 3</div>
      <div><strong>D-Pad ↓:</strong> Blight-Ward Elixir</div>
      <div><strong>L3 / R3:</strong> Guiding Wind / Lock-On</div>
      <div><strong>Start / View:</strong> Satchel / World Map</div>
      <div><strong>Menus (LB/RB · LT/RT):</strong> Tabs · Screens</div>
    </div>
  </div>`;

  body.innerHTML = html;

  body.querySelectorAll('[data-set-qual]').forEach((b) => {
    b.onclick = () => {
      state.settings.quality = b.dataset.setQual;
      notifySettingsApply();
      saveGame();
      toast(`Graphics Quality set to ${state.settings.quality.toUpperCase()}`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-set-aa]').forEach((b) => {
    b.onclick = () => {
      state.settings.antiAliasing = b.dataset.setAa;
      notifySettingsApply();
      saveGame();
      const lbl = b.dataset.setAa === 'msaa_fxaa' ? 'MSAA 4× + FXAA' : b.dataset.setAa === 'fxaa' ? 'FXAA Light' : 'OFF';
      toast(`Anti-Aliasing set to ${lbl}`, '#7ee0c3');
      openModal('settings');
    };
  });
  for (const ch of ['music', 'sfx', 'ambient']) {
    const sl = document.getElementById(`vol-slider-${ch}`);
    const lb = document.getElementById(`vol-lbl-${ch}`);
    if (sl) {
      sl.oninput = () => {
        const pct = Number(sl.value);
        if (lb) lb.textContent = `${pct}%`;
        if (!state.settings.audio) state.settings.audio = { music: 0.7, sfx: 0.85, ambient: 0.7 };
        state.settings.audio[ch] = pct / 100;
        notifySettingsApply();
      };
      sl.onchange = () => {
        if (ch === 'sfx') playSfx('chime');
        saveGame();
      };
    }
  }
  body.querySelectorAll('[data-set-scale]').forEach((b) => {
    b.onclick = () => {
      state.settings.hudScale = parseFloat(b.dataset.setScale);
      notifySettingsApply();
      saveGame();
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-set-txt]').forEach((b) => {
    b.onclick = () => {
      state.settings.textScale = parseFloat(b.dataset.setTxt);
      notifySettingsApply();
      saveGame();
      toast(`Dialogue Text Size set to ${Math.round(state.settings.textScale * 100)}%`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-save-slot]').forEach((b) => {
    b.onclick = () => {
      const slot = Number(b.dataset.saveSlot);
      setActiveSaveSlot(slot);
      saveGame(slot);
      playSfx('chime');
      toast(`Saved current saga to Slot ${slot}!`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-load-slot]').forEach((b) => {
    b.onclick = () => {
      const slot = Number(b.dataset.loadSlot);
      setActiveSaveSlot(slot);
      if (loadGame(slot)) {
        playSfx('chime');
        notifyHudUpdate();
        notifyAppearanceUpdate();
        toast(`Loaded journey from Slot ${slot}!`, '#f6d58e');
        openModal('settings');
      }
    };
  });
  const expBtn = document.getElementById('btn-export-save');
  const impBtn = document.getElementById('btn-import-save');
  const jsonBox = document.getElementById('save-json-box');
  if (expBtn && jsonBox) {
    expBtn.onclick = () => {
      const json = exportSaveJson(getActiveSaveSlot());
      jsonBox.value = json;
      jsonBox.select();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(json).catch(() => {});
      }
      playSfx('chime');
      toast(`Exported Slot ${getActiveSaveSlot()} JSON backup (copied if permitted)!`, '#7ee0c3');
    };
  }
  if (impBtn && jsonBox) {
    impBtn.onclick = () => {
      const res = importSaveJson(jsonBox.value, getActiveSaveSlot());
      if (res.ok) {
        playSfx('chime');
        notifyAppearanceUpdate();
        toast(res.msg, '#7ee0c3');
        openModal('settings');
      } else {
        toast(res.msg, '#f27268');
      }
    };
  }
  document.getElementById('btn-toggle-lh').onclick = () => {
    state.settings.leftHanded = !state.settings.leftHanded;
    notifySettingsApply();
    saveGame();
    openModal('settings');
  };
  document.getElementById('btn-toggle-aim').onclick = () => {
    state.settings.autoAim = !state.settings.autoAim;
    saveGame();
    openModal('settings');
  };
  document.getElementById('btn-toggle-mmrot').onclick = () => {
    state.settings.minimapRotate = state.settings.minimapRotate === false;
    saveGame();
    toast(state.settings.minimapRotate ? 'Minimap rotates with camera heading' : 'Minimap locked North-Up', '#7ee0c3');
    openModal('settings');
  };
  document.getElementById('btn-toggle-follow').onclick = () => {
    state.settings.companionFollow = state.settings.companionFollow === false;
    saveGame();
    toast(state.settings.companionFollow ? '3D Companion Field Follower: ON' : '3D Companion Field Follower: OFF (held at village post)', '#7ee0c3');
    openModal('settings');
  };
  body.querySelectorAll('[data-set-weather]').forEach((b) => {
    b.onclick = () => {
      setWeatherMode(b.dataset.setWeather);
      saveGame();
      toast(`Weather set to ${b.dataset.setWeather.toUpperCase()}`, '#7ee0c3');
      openModal('settings');
    };
  });
  document.getElementById('btn-enter-photo').onclick = () => {
    closeModal();
    if (hooks.photoModeToggleHook) hooks.photoModeToggleHook(true);
  };
  document.getElementById('btn-settings-rest').onclick = () => {
    state.timeOfDay = (state.timeOfDay + 4) % 24;
    state.totalHoursElapsed = (state.totalHoursElapsed || 0) + 4;
    const isNight = state.timeOfDay >= 19 || state.timeOfDay < 5;
    playSfx('chime');
    toast(
      isNight
        ? 'Night falls (+4h) — Peddler Im’s Night Market glows & Clinic Garden herbs grew!'
        : 'You meditate as 4 hours pass (Clinic Herb Garden & daily timers advanced).',
      isNight ? '#d8b4fe' : '#f6d58e'
    );
    notifyHudUpdate();
    saveGame();
  };
  body.querySelectorAll('[data-set-scheme]').forEach((b) => {
    b.onclick = () => {
      state.settings.controlScheme = b.dataset.setScheme === 'souls' ? 'souls' : 'action';
      notifySettingsApply();
      saveGame();
      playSfx('ui');
      toast(
        state.settings.controlScheme === 'souls'
          ? 'Controller Preset: SOULS-LIKE (RB / RT Attack · X Assist · LT+RT Ultimate)'
          : 'Controller Preset: ACTION-RPG (X / RT Attack · RB Assist · LB+RB Ultimate)',
        '#7ee0c3'
      );
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-set-camsens]').forEach((b) => {
    b.onclick = () => {
      state.settings.camSens = parseFloat(b.dataset.setCamsens) || 1.0;
      saveGame();
      playSfx('ui');
      toast(`Camera Sensitivity set to ${state.settings.camSens.toFixed(1)}×`, '#7ee0c3');
      openModal('settings');
    };
  });
  const invBtn = document.getElementById('btn-toggle-inverty');
  if (invBtn) {
    invBtn.onclick = () => {
      state.settings.invertY = !state.settings.invertY;
      saveGame();
      playSfx('ui');
      toast(`Camera Invert Y-Axis: ${state.settings.invertY ? 'ON' : 'OFF'}`, '#7ee0c3');
      openModal('settings');
    };
  }
  body.querySelectorAll('[data-set-rumble]').forEach((b) => {
    b.onclick = () => {
      state.settings.rumbleIntensity = parseFloat(b.dataset.setRumble);
      saveGame();
      playSfx('ui');
      if (state.settings.rumbleIntensity > 0) {
        triggerGamepadRumble(0.5, 0.4, 120);
      }
      toast(
        state.settings.rumbleIntensity <= 0.01
          ? 'Gamepad Dual-Rumble: OFF'
          : `Gamepad Dual-Rumble set to ${Math.round(state.settings.rumbleIntensity * 100)}%`,
        '#7ee0c3'
      );
      openModal('settings');
    };
  });
}
