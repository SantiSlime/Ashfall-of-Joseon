import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);

const PREVIEW_PORT = Number(process.env.SMOKE_PORT || 4189);
const CDP_PORT = Number(process.env.SMOKE_CDP_PORT || 9229);
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium'
  ].filter(Boolean);
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const list = this.listeners.get(msg.method) || [];
        for (const fn of list) fn(msg.params);
      }
    });
    this.ws.addEventListener('close', () => {
      for (const [, { reject }] of this.pending) {
        reject(new Error('CDP WebSocket closed unexpectedly'));
      }
      this.pending.clear();
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  async send(method, params = {}, timeoutMs = 60000) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout after ${timeoutMs}ms on ${method}`));
        }
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval failed');
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function runSmokeCheck() {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error('No headless Chrome/Chromium binary found (set CHROME_BIN or install chromium/google-chrome).');
  }
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html missing — run `npm run build` before `npm run smoke:browser`.');
  }

  const vitePkgDir = path.dirname(require.resolve('vite/package.json'));
  const viteBin = path.join(vitePkgDir, 'bin/vite.js');
  const previewProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'ashfall-smoke-'));
  let chromeProc = null;
  let cdp = null;

  try {
    await waitForHttp(BASE_URL, 15000);

    // 1. Verify PWA manifest HTTP 200 & JSON integrity
    const manRes = await fetch(`${BASE_URL}manifest.webmanifest`);
    assert.equal(manRes.status, 200, 'manifest.webmanifest should return HTTP 200');
    const manifest = await manRes.json();
    assert.ok(manifest.name && manifest.start_url && Array.isArray(manifest.icons), 'PWA manifest fields valid');

    // 2. Launch headless Chromium with SwiftShader software WebGL2
    chromeProc = spawn(
      chromeBin,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--window-size=800,500',
        `--user-data-dir=${tmpProfile}`,
        `--remote-debugging-port=${CDP_PORT}`,
        'about:blank'
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const targetsRes = await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`, 15000);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    assert.ok(pageTarget, 'Expected a CDP page target');

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    const pageErrors = [];
    const consoleErrors = [];

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Unknown exception';
      pageErrors.push(desc);
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const txt = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (!txt.includes('favicon')) consoleErrors.push(txt);
      }
    });

    await cdp.send('Page.navigate', { url: BASE_URL });

    // Wait for full main.js boot (WebGL canvas sized + setupTitleScreen rendered the 3 save slot pills!)
    let booted = false;
    for (let i = 0; i < 60; i++) {
      if (pageErrors.length > 0) break;
      booted = await cdp.eval(
        `Boolean(document.getElementById('game-canvas')?.width > 0 && document.querySelectorAll('#title-save-slots button').length === 3)`
      );
      if (booted) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.equal(pageErrors.length, 0, `Uncaught boot errors: ${pageErrors.join(' | ')}`);
    assert.equal(booted, true, 'Title Screen (3 save slots) and #game-canvas should boot cleanly');

    // 3. Assert strict 2-canvas iOS Safari invariant on boot
    const bootCanvasIds = await cdp.eval(`Array.from(document.querySelectorAll('canvas')).map(c => c.id)`);
    assert.deepEqual(bootCanvasIds, ['game-canvas', 'minimap-canvas'], 'Boot DOM must contain exactly 2 canvases');

    // 4. Begin Journey -> Skip Intro to live Day 1 gameplay
    await cdp.eval(`document.getElementById('btn-new-game').click()`);
    await new Promise((r) => setTimeout(r, 450));
    await cdp.eval(`document.getElementById('btn-intro-skip')?.click()`);
    let hudVisible = false;
    for (let i = 0; i < 20; i++) {
      hudVisible = await cdp.eval(`getComputedStyle(document.getElementById('hud-layer')).display !== 'none'`);
      if (hudVisible) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.equal(pageErrors.length, 0, `Uncaught gameplay-start errors: ${pageErrors.join(' | ')}`);
    assert.equal(hudVisible, true, 'Gameplay HUD layer should become visible after entering Day 1');

    // 5. Open every single lazy-loaded modal chunk + Martial Loadouts, Trophy Seal, Bestiary, Vaults/Rematches & Settings controls!
    const modalChecks = [
      { sel: '[data-modal="inventory"]', subClick: '[data-save-loadout="0"]', expect: 'MARTIAL BUILD LOADOUTS' },
      { sel: '[data-modal="inventory"]', subClick: '[data-inv-tab="skills"]', expect: 'MARTIAL SKILL TREE' },
      { sel: '[data-modal="craft"]', subClick: '[data-craft-tab="temper"]', expect: 'TEMPER' },
      { sel: '[data-modal="social"]', subClick: null, expect: 'INYEON' },
      { sel: '[data-modal="journal"]', subClick: null, expect: 'TROPHY SEAL' },
      { sel: '[data-modal="journal"]', subClick: '[data-j-tab="bestiary"]', expect: 'BESTIARY' },
      { sel: '#btn-dungeons-icon', subClick: null, expect: 'CINDER VOW' },
      { sel: '[data-modal="settings"]', subClick: '[data-set-scheme="souls"]', expect: 'SOULS-LIKE' }
    ];

    for (const mc of modalChecks) {
      await cdp.eval(`document.querySelector(${JSON.stringify(mc.sel)})?.click()`);
      let modalLoaded = false;
      for (let t = 0; t < 50; t++) {
        modalLoaded = await cdp.eval(`(document.getElementById('modal-body')?.textContent || '').trim().length > 10`);
        if (modalLoaded) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      if (mc.subClick) {
        await cdp.eval(`document.querySelector(${JSON.stringify(mc.subClick)})?.click()`);
        await new Promise((r) => setTimeout(r, 250));
      }
      const modalText = await cdp.eval(`(document.getElementById('modal-title')?.textContent || '') + ' ' + (document.getElementById('modal-body')?.textContent || '')`);
      assert.ok(
        modalText.toUpperCase().includes(mc.expect),
        `Modal ${mc.sel} should render expected text "${mc.expect}" (got: ${modalText.slice(0, 140)}; pageErrors=${pageErrors.join(' | ')}; consoleErrors=${consoleErrors.join(' | ')})`
      );
      if (mc.sel === '[data-modal="settings"]') {
        const hasSlotsAndBackup = await cdp.eval(
          `document.querySelectorAll('[data-save-slot]').length === 3 && Boolean(document.getElementById('btn-export-save')) && Boolean(document.getElementById('btn-import-save'))`
        );
        assert.equal(hasSlotsAndBackup, true, 'Settings modal must expose 3 save slots + JSON Export/Import');
      }
      await cdp.eval(`document.getElementById('modal-close')?.click()`);
      await new Promise((r) => setTimeout(r, 150));
    }

    // 6. Exercise Interactive Photo Mode Studio (P key -> Golden & Sumukhwa filters -> Hide/Show UI -> exit cleanly)
    await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 250));
    const studioOpen = await cdp.eval(`getComputedStyle(document.getElementById('photo-studio-bar')).display !== 'none'`);
    assert.equal(studioOpen, true, 'Pressing P should open Interactive Photo Mode Studio bar');

    await cdp.eval(`document.querySelector('#photo-filter-pills [data-filter="golden"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const goldenFilter = await cdp.eval(`document.getElementById('game-canvas').dataset.photoFilter`);
    assert.equal(goldenFilter, 'golden', `Golden filter should activate GPU/CSS golden grade (got: ${goldenFilter})`);

    await cdp.eval(`document.querySelector('#photo-filter-pills [data-filter="sumukhwa"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const inkFilter = await cdp.eval(`document.getElementById('game-canvas').dataset.photoFilter`);
    assert.equal(inkFilter, 'sumukhwa', `Sumukhwa filter should activate GPU/CSS ink grade (got: ${inkFilter})`);

    await cdp.eval(`document.getElementById('btn-photo-hide-ui')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const studioHidden = await cdp.eval(
      `getComputedStyle(document.getElementById('photo-studio-bar')).display === 'none' && getComputedStyle(document.getElementById('btn-photo-show-ui')).display !== 'none'`
    );
    assert.equal(studioHidden, true, 'HIDE UI should hide Photo Studio bar and reveal SHOW STUDIO button');

    await cdp.eval(`document.getElementById('btn-photo-show-ui')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 200));
    const exitedCleanly = await cdp.eval(
      `getComputedStyle(document.getElementById('photo-studio-bar')).display === 'none' && getComputedStyle(document.getElementById('hud-layer')).display !== 'none' && document.getElementById('game-canvas').dataset.photoFilter === 'natural' && document.getElementById('game-canvas').style.filter === ''`
    );
    assert.equal(exitedCleanly, true, 'Exiting Photo Mode should restore HUD and reset canvas photo grade cleanly');

    // 7. Verify 2-canvas invariant still holds after closing all modals & Photo Studio (including Daedong map cleanup!)
    const postCanvasIds = await cdp.eval(`Array.from(document.querySelectorAll('canvas')).map(c => c.id)`);
    assert.deepEqual(postCanvasIds, ['game-canvas', 'minimap-canvas'], 'DOM must still have strictly 2 canvases after modals & Photo Studio');

    assert.equal(pageErrors.length, 0, `Uncaught browser page errors: ${pageErrors.join(' | ')}`);
    assert.equal(consoleErrors.length, 0, `Fatal browser console errors: ${consoleErrors.join(' | ')}`);

    console.log('✅ Headless Chromium WebGL2 E2E check passed: 0 errors, 2 canvases, PWA manifest, 6 lazy modals, Loadouts, Trophy Seal, 3 Save Slots & Photo Studio!');
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) chromeProc.kill('SIGTERM');
    previewProc.kill('SIGTERM');
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

runSmokeCheck().catch((err) => {
  console.error('❌ Headless browser smoke check failed:', err);
  process.exit(1);
});
