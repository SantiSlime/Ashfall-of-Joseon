import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const {
  getAmbientGain,
  getAudioVolumes,
  getMusicGain,
  getSfxGain,
  isMuted,
  setAudioVolumes,
  toggleMute
} = await import('../src/core/audio.js');
const { WEAPON_BRANCHES, WEAPON_CLASSES } = await import('../src/core/constants.js');

test('Independent Audio Volume Mixer clamps and updates Music, SFX, and Ambient channels cleanly', () => {
  setAudioVolumes({ music: 0.4, sfx: 0.9, ambient: 0.25 });
  assert.equal(getMusicGain(), 0.4);
  assert.equal(getSfxGain(), 0.9);
  assert.equal(getAmbientGain(), 0.25);

  setAudioVolumes({ music: 1.8, sfx: -0.5, ambient: 0.7 });
  assert.deepEqual(getAudioVolumes(), { music: 1, sfx: 0, ambient: 0.7 });

  // Restore sensible defaults and verify mute toggle round-trips
  setAudioVolumes({ music: 0.7, sfx: 0.85, ambient: 0.7 });
  const before = isMuted();
  assert.equal(toggleMute(), !before);
  assert.equal(toggleMute(), before);
});

test('All 3 Weapon Classes define 2 unique mutually-exclusive Weapon Art Mastery Branches', () => {
  const seenIds = new Set();
  for (const clsKey of Object.keys(WEAPON_CLASSES)) {
    const branches = WEAPON_BRANCHES[clsKey];
    assert.ok(Array.isArray(branches) && branches.length === 2, `Expected 2 branches for ${clsKey}`);
    for (const b of branches) {
      assert.ok(b.id && b.name && b.kr && b.seal && b.desc, `Incomplete branch definition for ${clsKey}`);
      assert.equal(seenIds.has(b.id), false, `Duplicate weapon branch id: ${b.id}`);
      seenIds.add(b.id);
    }
  }
  assert.equal(seenIds.size, 6);
});

test('Settings modal and HUD CSS expose Audio Mixer, Text Scale, 3 Save Slots, Threat Chevrons & Live Controller Glyphs', () => {
  const settingsSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'modals', 'settingsModal.js'), 'utf8');
  const satchelSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'modals', 'satchelModal.js'), 'utf8');
  const hudCss = ['hud.css', 'hudTop.css', 'hudOverlays.css', 'hudControls.css']
    .map((f) => fs.readFileSync(path.join(ROOT, 'src', 'styles', f), 'utf8'))
    .join('\n');
  const modalsCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'modals.css'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  assert.ok(settingsSrc.includes('vol-slider-music') && settingsSrc.includes('vol-slider-sfx') && settingsSrc.includes('vol-slider-ambient'));
  assert.ok(settingsSrc.includes('data-set-txt') && settingsSrc.includes('data-save-slot') && settingsSrc.includes('btn-export-save') && settingsSrc.includes('btn-import-save'));
  assert.ok(settingsSrc.includes('btn-toggle-follow'));
  assert.ok(satchelSrc.includes('WEAPON ART MASTERY BRANCHES'));
  assert.ok(hudCss.includes('body.gp-connected .pc-key[data-gp-key]'));
  assert.ok(hudCss.includes('#threat-indicator-layer') && hudCss.includes('.threat-chevron'));
  assert.ok(hudCss.includes('.boss-chain-pips') && hudCss.includes('#sparring-hud'));
  assert.ok(modalsCss.includes('--dlg-font-scale'));
  const gpKeyMatches = html.match(/data-gp-key="/g) || [];
  assert.ok(gpKeyMatches.length >= 13, `Expected >=13 live controller glyph badges in index.html, found ${gpKeyMatches.length}`);
});
