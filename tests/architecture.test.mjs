import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src');

function collectJsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

test('ES module graph across src/ has zero circular static imports', () => {
  const files = collectJsFiles(SRC_DIR);
  assert.ok(files.length >= 45, `Expected >=45 source modules, found ${files.length}`);

  const adj = new Map();
  const staticImportRe = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.\.?\/[^'"]+)['"]/g;

  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const deps = [];
    for (const m of src.matchAll(staticImportRe)) {
      const resolved = path.resolve(path.dirname(file), m[1]);
      if (fs.existsSync(resolved)) deps.push(resolved);
    }
    adj.set(file, deps);
  }

  const state = new Map(); // 0=unvisited, 1=visiting, 2=done
  const cycles = [];

  function dfs(node, stack) {
    state.set(node, 1);
    stack.push(node);
    for (const next of adj.get(node) || []) {
      const st = state.get(next) || 0;
      if (st === 1) {
        const idx = stack.indexOf(next);
        cycles.push(stack.slice(idx).concat(next).map((p) => path.relative(ROOT, p)));
      } else if (st === 0) {
        dfs(next, stack);
      }
    }
    stack.pop();
    state.set(node, 2);
  }

  for (const f of files) {
    if (!state.get(f)) dfs(f, []);
  }

  assert.deepEqual(cycles, [], `Detected circular ES module imports: ${JSON.stringify(cycles)}`);
});

test('No unbound Material.prototype.customProgramCacheKey calls exist in src/', () => {
  const files = collectJsFiles(SRC_DIR);
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(
      src.includes('Material.prototype.customProgramCacheKey'),
      false,
      `Found unsafe Material.prototype.customProgramCacheKey in ${path.relative(ROOT, file)}`
    );
  }
});

test('index.html preserves 2-canvas iOS Safari invariant and exposes new HUD hooks', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const canvases = html.match(/<canvas\b/gi) || [];
  assert.equal(canvases.length, 2, `Expected exactly 2 <canvas> elements in index.html, found ${canvases.length}`);
  assert.ok(html.includes('id="game-canvas"'), 'Missing #game-canvas');
  assert.ok(html.includes('id="minimap-canvas"'), 'Missing #minimap-canvas');
  assert.ok(html.includes('id="threat-indicator-layer"'), 'Missing #threat-indicator-layer');
  assert.ok(html.includes('id="title-save-slots"'), 'Missing #title-save-slots');
  assert.ok(html.includes('data-gp-key="LB+RB"'), 'Missing live controller HUD glyph attributes');
});

test('modals.js lazy-loads worldMap.js via dynamic import instead of top-level static import', () => {
  const modalsSrc = fs.readFileSync(path.join(SRC_DIR, 'ui', 'modals.js'), 'utf8');
  assert.equal(/import\s+\{[^}]*\}\s+from\s+['"]\.\/worldMap\.js['"]/.test(modalsSrc), false);
  assert.ok(modalsSrc.includes("import('./worldMap.js')"), 'Expected dynamic import of ./worldMap.js');
});
