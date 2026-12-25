import { setTrackedModalType } from '../core/gamepad.js';
import { state } from '../core/state.js';

const hooks = {
  bondEventRunner: null,
  counselRunner: null,
  endingModalOpener: null,
  photoModeToggleHook: null,
  ngPlusHook: null
};

let modalRenderSeq = 0;

export function registerBondEventRunner(fn) {
  hooks.bondEventRunner = fn;
}

export function registerCounselRunner(fn) {
  hooks.counselRunner = fn;
}

export function registerEndingModalOpener(fn) {
  hooks.endingModalOpener = fn;
}

export function registerPhotoModeHook(fn) {
  hooks.photoModeToggleHook = fn;
}

export function registerModalNgPlusHook(fn) {
  hooks.ngPlusHook = fn;
}

export function closeModal() {
  modalRenderSeq++;
  const modal = document.getElementById('menu-modal');
  const body = document.getElementById('modal-body');
  if (body) {
    body.querySelectorAll('canvas').forEach((c) => {
      c.width = 0;
      c.height = 0;
    });
    body.innerHTML = '';
  }
  if (modal) modal.style.display = 'none';
  state.paused = false;
}

const MODAL_LOADERS = {
  inventory: async () => (await import('./modals/satchelModal.js')).renderInventoryModal,
  craft: async () => (await import('./modals/forgeModal.js')).renderCraftModal,
  market: async () => (await import('./modals/socialModal.js')).renderMarketModal,
  social: async () => (await import('./modals/socialModal.js')).renderSocialModal,
  journal: async () => (await import('./modals/journalModal.js')).renderJournalModal,
  map: async () => (await import('./modals/mapModal.js')).renderMapModal,
  settings: async () => (await import('./modals/settingsModal.js')).renderSettingsModal
};

export function openModal(type, subTab = null) {
  document.getElementById('hud-drawer')?.classList.remove('open');
  setTrackedModalType(type);
  state.paused = true;
  const body = document.getElementById('modal-body');
  const title = document.getElementById('modal-title');
  const seal = document.getElementById('modal-seal');
  const modal = document.getElementById('menu-modal');
  if (!body || !title || !seal || !modal) return;

  const seq = ++modalRenderSeq;
  body.innerHTML = '';
  modal.style.display = 'flex';

  const loader = MODAL_LOADERS[type];
  if (!loader) return;

  const ctx = { openModal, closeModal, hooks };
  loader()
    .then((renderFn) => {
      if (seq !== modalRenderSeq || modal.style.display === 'none') return;
      renderFn(body, title, seal, subTab, ctx);
    })
    .catch((err) => {
      if (seq !== modalRenderSeq) return;
      console.error('Modal chunk failed to load:', err);
      body.innerHTML = '<div style="padding:14px; color:#f27268; font-size:12px;">Unable to load scroll panel. Please retry.</div>';
    });
}
