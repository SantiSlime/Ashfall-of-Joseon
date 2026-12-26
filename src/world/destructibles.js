import * as THREE from 'three';
import { applyAnimeStylize } from '../core/animeShader.js';
import { playSfx } from '../core/audio.js';
import { getSharedGeometry, getSharedMaterial } from '../core/materialPool.js';
import { dungeonGroup, effectsGroup, overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { TEX } from './textures.js';
import { getGroundHeight } from './topography.js';

/**
 * Interactive Destructible World Props (Celadon Pottery Jars, Timber Supply Crates & Dungeon Cinder Urns).
 * Struck cleanly by melee slashes, arrows, or shockwaves -> shatters into physics-arcing 3D shards
 * with gravity + ground bounce + fade and occasional bonus coins or crafting materials.
 */

const overworldProps = [];
const dungeonProps = [];
const activeShards = [];
const MAX_SHARDS = 56;

let destructiblesRootOW = null;
let destructiblesRootDG = null;

function getDestructibleAssets() {
  const jarGeo = getSharedGeometry('dest_celadon_jar_geo', () => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.02),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.30, 0.50),
      new THREE.Vector2(0.16, 0.66),
      new THREE.Vector2(0.20, 0.76),
      new THREE.Vector2(0.15, 0.78)
    ];
    return new THREE.LatheGeometry(pts, 12);
  });
  const crateGeo = getSharedGeometry('dest_timber_crate_geo', () => {
    const g = new THREE.BoxGeometry(0.74, 0.68, 0.74);
    g.translate(0, 0.34, 0);
    return g;
  });
  const urnGeo = getSharedGeometry('dest_cinder_urn_geo', () => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.20, 0.03),
      new THREE.Vector2(0.36, 0.28),
      new THREE.Vector2(0.32, 0.58),
      new THREE.Vector2(0.18, 0.74),
      new THREE.Vector2(0.24, 0.84)
    ];
    return new THREE.LatheGeometry(pts, 10);
  });
  const shardGeo = getSharedGeometry('dest_shard_tetra_geo', () => new THREE.TetrahedronGeometry(0.13, 0));

  const celadonMat = getSharedMaterial('dest_celadon_mat', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x5ab89e, roughness: 0.16, metalness: 0.16 }),
      { rimStrength: 0.50, celBlend: 0.38, iridescence: 0.58 }
    )
  );
  const crateMat = getSharedMaterial('dest_crate_mat', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x9b7148,
        map: TEX.wood,
        normalMap: TEX.woodNormal,
        roughness: 0.84
      }),
      { rimStrength: 0.26, celBlend: 0.44 }
    )
  );
  const urnMat = getSharedMaterial('dest_urn_mat', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x6f3926,
        emissive: 0x451208,
        emissiveIntensity: 0.28,
        roughness: 0.42,
        metalness: 0.20
      }),
      { rimStrength: 0.44, celBlend: 0.42, iridescence: 0.30 }
    )
  );

  return { jarGeo, crateGeo, urnGeo, shardGeo, celadonMat, crateMat, urnMat };
}

function makePropEntry(kind, x, y, z, inDungeon) {
  const { jarGeo, crateGeo, urnGeo, celadonMat, crateMat, urnMat } = getDestructibleAssets();
  const geo = kind === 'crate' ? crateGeo : kind === 'urn' ? urnGeo : jarGeo;
  const mat = kind === 'crate' ? crateMat : kind === 'urn' ? urnMat : celadonMat;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = (x * 1.7 + z * 0.9) % (Math.PI * 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.dynamic = true;
  return {
    kind,
    x,
    y,
    z,
    radius: kind === 'crate' ? 0.56 : 0.46,
    broken: false,
    inDungeon,
    mesh,
    shardColor: kind === 'crate' ? 0x8f663e : kind === 'urn' ? 0x7c3e26 : 0x5ec2a6
  };
}

export function buildOverworldDestructibles() {
  if (!overworldGroup) return 0;
  if (destructiblesRootOW && destructiblesRootOW.parent) {
    destructiblesRootOW.parent.remove(destructiblesRootOW);
  }
  overworldProps.length = 0;
  destructiblesRootOW = new THREE.Group();
  destructiblesRootOW.name = 'OverworldDestructibles';

  // Coherent clusters tucked beside alleys, smithy yard, dock crates, bamboo shrine & kiln ruins
  const placements = [
    // Miryang Village alleys & Smithy yard (clear of roads, stalls & NPCs)
    { kind: 'jar', x: 10.6, z: 18.2 },
    { kind: 'jar', x: 11.4, z: 18.7 },
    { kind: 'crate', x: -11.4, z: 16.4 },
    { kind: 'crate', x: -12.3, z: 17.1 },
    { kind: 'jar', x: 10.8, z: 31.4 },
    { kind: 'crate', x: -9.8, z: 31.6 },
    // Miryang River Dock supply crates
    { kind: 'crate', x: -24.2, z: 9.2 },
    { kind: 'jar', x: -23.4, z: 9.8 },
    // Bamboo Woods roadside pots
    { kind: 'jar', x: -42.5, z: 10.2 },
    { kind: 'crate', x: -48.0, z: -2.4 },
    // Sunken Kiln outer courtyard urns & pottery
    { kind: 'urn', x: 46.5, z: -20.5 },
    { kind: 'urn', x: 47.4, z: -21.2 },
    { kind: 'jar', x: 54.0, z: -28.0 },
    { kind: 'urn', x: 60.2, z: -23.5 },
    // Palace Avenue side supply jars
    { kind: 'jar', x: -7.6, z: -58.5 },
    { kind: 'crate', x: 7.8, z: -59.2 }
  ];

  for (const p of placements) {
    const y = getGroundHeight(p.x, p.z);
    const entry = makePropEntry(p.kind, p.x, y, p.z, false);
    overworldProps.push(entry);
    destructiblesRootOW.add(entry.mesh);
  }
  overworldGroup.add(destructiblesRootOW);
  return overworldProps.length;
}

export function buildDungeonDestructibles(def) {
  clearDungeonDestructibles();
  if (!dungeonGroup || !def) return 0;
  destructiblesRootDG = new THREE.Group();
  destructiblesRootDG.name = 'DungeonDestructibles';

  const wallX = 8.4;
  const rows = [3, -11, -25];
  for (let i = 0; i < rows.length; i++) {
    const z = rows[i];
    const kindA = def.id === 'd_catacombs' ? 'jar' : 'urn';
    const kindB = i % 2 === 0 ? 'crate' : 'urn';
    for (const [sx, kind] of [
      [-wallX, kindA],
      [wallX, kindB]
    ]) {
      const entry = makePropEntry(kind, sx, 0, z, true);
      dungeonProps.push(entry);
      destructiblesRootDG.add(entry.mesh);
    }
  }
  dungeonGroup.add(destructiblesRootDG);
  return dungeonProps.length;
}

export function clearDungeonDestructibles() {
  if (destructiblesRootDG && destructiblesRootDG.parent) {
    destructiblesRootDG.parent.remove(destructiblesRootDG);
  }
  destructiblesRootDG = null;
  dungeonProps.length = 0;
}

function spawnPropShards(prop, impactDirX, impactDirZ) {
  if (!effectsGroup) return;
  const { shardGeo } = getDestructibleAssets();
  const shardMat = getSharedMaterial(`dest_shard_mat_${prop.shardColor}`, () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: prop.shardColor,
        roughness: prop.kind === 'jar' ? 0.22 : 0.74,
        metalness: prop.kind === 'jar' ? 0.16 : 0.06
      }),
      { rimStrength: 0.38, celBlend: 0.42 }
    )
  );

  const count = 7;
  for (let i = 0; i < count; i++) {
    if (activeShards.length >= MAX_SHARDS) {
      const oldest = activeShards.shift();
      if (oldest.mesh.parent) oldest.mesh.parent.remove(oldest.mesh);
    }
    const m = new THREE.Mesh(shardGeo, shardMat);
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.65;
    const spd = 2.1 + Math.random() * 2.6;
    const sc = 0.65 + Math.random() * 0.72;
    m.position.set(prop.x + Math.cos(a) * 0.16, prop.y + 0.34 + Math.random() * 0.28, prop.z + Math.sin(a) * 0.16);
    m.scale.set(sc * 1.15, sc * 0.58, sc * 0.92);
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    effectsGroup.add(m);
    activeShards.push({
      mesh: m,
      vx: Math.cos(a) * spd + impactDirX * 1.8,
      vy: 3.0 + Math.random() * 2.5,
      vz: Math.sin(a) * spd + impactDirZ * 1.8,
      rx: (Math.random() - 0.5) * 14,
      ry: (Math.random() - 0.5) * 14,
      rz: (Math.random() - 0.5) * 14,
      floorY: prop.y + 0.05,
      life: 0,
      maxLife: 1.05 + Math.random() * 0.45
    });
  }
}

function rollDestructibleReward(prop) {
  const r = Math.random();
  if (r < 0.24) {
    const coins = 4 + Math.floor(Math.random() * 6);
    state.gold = (state.gold || 0) + coins;
    return { type: 'gold', amount: coins, label: `+${coins} 냥` };
  }
  if (r < 0.38) {
    const matKey = prop.kind === 'urn' ? 'coal' : prop.kind === 'crate' ? 'iron' : 'herb';
    state.materials[matKey] = (state.materials[matKey] || 0) + 1;
    const names = { herb: 'Wild Herb', iron: 'Iron Ore', coal: 'Charcoal' };
    return { type: 'mat', key: matKey, amount: 1, label: `+1 ${names[matKey]}` };
  }
  return null;
}

function shatterProp(prop, fromX, fromZ) {
  prop.broken = true;
  if (prop.mesh) prop.mesh.visible = false;
  const dx = prop.x - fromX;
  const dz = prop.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  spawnPropShards(prop, dx / d, dz / d);
  playSfx(prop.kind === 'crate' ? 'hit' : 'gather');
  const reward = rollDestructibleReward(prop);
  return { prop, reward };
}

export function hitDestructiblesInCone(x, z, facing, range = 3.2, halfAngle = 1.15) {
  const list = state.activeDungeon ? dungeonProps : overworldProps;
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  const cosLimit = Math.cos(halfAngle);
  const hits = [];
  for (const prop of list) {
    if (prop.broken) continue;
    const dx = prop.x - x;
    const dz = prop.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > range + prop.radius) continue;
    if (dist > 0.35) {
      const dot = (dx * fx + dz * fz) / dist;
      if (dot < cosLimit) continue;
    }
    hits.push(shatterProp(prop, x, z));
  }
  return hits;
}

export function hitDestructiblesAtPoint(x, z, radius = 1.6) {
  const list = state.activeDungeon ? dungeonProps : overworldProps;
  const hits = [];
  for (const prop of list) {
    if (prop.broken) continue;
    const dist = Math.hypot(prop.x - x, prop.z - z);
    if (dist <= radius + prop.radius) {
      hits.push(shatterProp(prop, x, z));
    }
  }
  return hits;
}

export function updateDestructibles(dt) {
  if (!activeShards.length) return;
  const step = Math.min(dt, 0.05);
  for (let i = activeShards.length - 1; i >= 0; i--) {
    const s = activeShards[i];
    s.life += step;
    if (s.life >= s.maxLife) {
      if (s.mesh.parent) s.mesh.parent.remove(s.mesh);
      activeShards.splice(i, 1);
      continue;
    }
    s.vy -= 14.8 * step;
    s.mesh.position.x += s.vx * step;
    s.mesh.position.y += s.vy * step;
    s.mesh.position.z += s.vz * step;
    if (s.mesh.position.y < s.floorY) {
      s.mesh.position.y = s.floorY;
      s.vy = Math.abs(s.vy) * 0.36;
      s.vx *= 0.62;
      s.vz *= 0.62;
    }
    s.mesh.rotation.x += s.rx * step;
    s.mesh.rotation.y += s.ry * step;
    s.mesh.rotation.z += s.rz * step;
    const rem = 1 - s.life / s.maxLife;
    if (rem < 0.35) {
      s.mesh.scale.multiplyScalar(Math.max(0.86, 1 - step * 3.8));
    }
  }
}

export function getDestructiblesStats() {
  return {
    overworldTotal: overworldProps.length,
    overworldIntact: overworldProps.filter((p) => !p.broken).length,
    dungeonTotal: dungeonProps.length,
    dungeonIntact: dungeonProps.filter((p) => !p.broken).length,
    activeShards: activeShards.length
  };
}
