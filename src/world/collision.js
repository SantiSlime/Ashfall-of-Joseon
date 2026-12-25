import * as THREE from 'three';
import { WORLD_BOUND } from '../core/constants.js';
import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { toast } from '../ui/notifications.js';
import { RIVER_HALF_W, getTerrainHeight, isOnBridge, isOnDock, riverCenterX } from './topography.js';

export const worldColliders = []; // { type: 'circle', x, z, r } | { type: 'box', x, z, hx, hz, rot }
export const worldBarriers = []; // { id, minStep, x, z, hx, hz, mesh, msg }

const CELL_SIZE = 16;
const spatialGrid = new Map();
const _querySeen = new Set();
const _queryBuf = [];

let dungeonColliders = [];
let dungeonBounds = { minX: -14, maxX: 14, minZ: -38, maxZ: 12 };

function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

function indexCollider(c) {
  let ex;
  let ez;
  if (c.type === 'circle') {
    ex = c.r;
    ez = c.r;
  } else {
    const ca = Math.abs(Math.cos(c.rot || 0));
    const sa = Math.abs(Math.sin(c.rot || 0));
    ex = c.hx * ca + c.hz * sa;
    ez = c.hx * sa + c.hz * ca;
  }
  const minCx = Math.floor((c.x - ex) / CELL_SIZE);
  const maxCx = Math.floor((c.x + ex) / CELL_SIZE);
  const minCz = Math.floor((c.z - ez) / CELL_SIZE);
  const maxCz = Math.floor((c.z + ez) / CELL_SIZE);
  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const k = cellKey(cx, cz);
      let bucket = spatialGrid.get(k);
      if (!bucket) {
        bucket = [];
        spatialGrid.set(k, bucket);
      }
      bucket.push(c);
    }
  }
}

export function querySpatialColliders(x, z, radius) {
  _querySeen.clear();
  _queryBuf.length = 0;
  const pad = radius + 0.5;
  const minCx = Math.floor((x - pad) / CELL_SIZE);
  const maxCx = Math.floor((x + pad) / CELL_SIZE);
  const minCz = Math.floor((z - pad) / CELL_SIZE);
  const maxCz = Math.floor((z + pad) / CELL_SIZE);
  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const bucket = spatialGrid.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const c = bucket[i];
        if (!_querySeen.has(c)) {
          _querySeen.add(c);
          _queryBuf.push(c);
        }
      }
    }
  }
  return _queryBuf;
}

export function clearStaticColliders() {
  worldColliders.length = 0;
  spatialGrid.clear();
}

export function setDungeonCollision(bounds, colliders) {
  dungeonBounds = bounds;
  dungeonColliders = colliders || [];
}

export function clearDungeonCollision() {
  dungeonColliders = [];
}

export function addCircleCol(x, z, r, when = null) {
  const c = { type: 'circle', x, z, r, when };
  worldColliders.push(c);
  indexCollider(c);
}

export function addBoxCol(x, z, hx, hz, rot = 0, when = null) {
  const c = { type: 'box', x, z, hx, hz, rot, when };
  worldColliders.push(c);
  indexCollider(c);
}

export function addBarrier(id, minStep, x, z, hx, hz, msg) {
  const y = getTerrainHeight(x, z);
  const grp = new THREE.Group();
  const veil = new THREE.Mesh(
    new THREE.BoxGeometry(hx * 2, 4.4, hz * 2),
    new THREE.MeshBasicMaterial({ color: 0xd9ae59, transparent: true, opacity: 0.2 })
  );
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(hx * 2 + 0.08, 4.4, hz * 2 + 0.08),
    new THREE.MeshBasicMaterial({ color: 0xe63946, wireframe: true, transparent: true, opacity: 0.55 })
  );
  grp.add(veil, frame);
  grp.position.set(x, y + 2.2, z);
  overworldGroup.add(grp);
  worldBarriers.push({ id, minStep, x, z, hx, hz, mesh: grp, msg });
}

function solveColliderList(x, z, radius, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.when && !c.when()) continue;
    if (c.type === 'circle') {
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.00001) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      }
    } else {
      // Match Three.js Y-axis rotation: world = (lx*cos + lz*sin, -lx*sin + lz*cos)
      const cos = Math.cos(c.rot);
      const sin = Math.sin(c.rot);
      const dxW = x - c.x;
      const dzW = z - c.z;
      const lx = dxW * cos - dzW * sin;
      const lz = dxW * sin + dzW * cos;
      const cx = Math.max(-c.hx, Math.min(c.hx, lx));
      const cz = Math.max(-c.hz, Math.min(c.hz, lz));
      const dx = lx - cx;
      const dz = lz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        let px = 0;
        let pz = 0;
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          px = (dx / d) * (radius - d);
          pz = (dz / d) * (radius - d);
        } else {
          const ox = c.hx - Math.abs(lx);
          const oz = c.hz - Math.abs(lz);
          if (ox < oz) px = (lx >= 0 ? 1 : -1) * (ox + radius);
          else pz = (lz >= 0 ? 1 : -1) * (oz + radius);
        }
        x += px * cos + pz * sin;
        z += -px * sin + pz * cos;
      }
    }
  }
  return { x, z };
}

export function resolveWorldCollision(entity, radius = 0.72, isPlayer = false) {
  let x = entity.x;
  let z = entity.z;

  if (state.activeDungeon) {
    x = Math.max(dungeonBounds.minX + radius, Math.min(dungeonBounds.maxX - radius, x));
    z = Math.max(dungeonBounds.minZ + radius, Math.min(dungeonBounds.maxZ - radius, z));
    for (let iter = 0; iter < 3; iter++) {
      const res = solveColliderList(x, z, radius, dungeonColliders);
      x = Math.max(dungeonBounds.minX + radius, Math.min(dungeonBounds.maxX - radius, res.x));
      z = Math.max(dungeonBounds.minZ + radius, Math.min(dungeonBounds.maxZ - radius, res.z));
    }
    entity.x = x;
    entity.z = z;
    return;
  }

  x = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, x));
  z = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, z));

  for (let iter = 0; iter < 3; iter++) {
    const nearby = querySpatialColliders(x, z, radius);
    const res = solveColliderList(x, z, radius, nearby);
    x = res.x;
    z = res.z;

    // Story progression talisman barriers (player only)
    if (isPlayer) {
      for (const b of worldBarriers) {
        if (state.storyStep >= b.minStep) {
          if (b.mesh.visible) b.mesh.visible = false;
          continue;
        }
        b.mesh.visible = true;
        const lx = x - b.x;
        const lz = z - b.z;
        const cx = Math.max(-b.hx, Math.min(b.hx, lx));
        const cz = Math.max(-b.hz, Math.min(b.hz, lz));
        const dx = lx - cx;
        const dz = lz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 0.00001) {
            const d = Math.sqrt(d2);
            x += (dx / d) * (radius - d);
            z += (dz / d) * (radius - d);
          } else {
            z += (lz >= 0 ? 1 : -1) * (b.hz + radius);
          }
          if (!b.warnCd || performance.now() - b.warnCd > 2200) {
            b.warnCd = performance.now();
            toast(b.msg, '#f27268');
          }
        }
      }
    }

    // Deep river water prevention outside bridge and dock
    if (z > -80 && z < 112 && !isOnBridge(x, z) && !isOnDock(x, z)) {
      const rx = riverCenterX(z);
      const dx = x - rx;
      if (Math.abs(dx) < RIVER_HALF_W - 0.3) {
        x = rx + (dx >= 0 ? 1 : -1) * (RIVER_HALF_W - 0.25);
      }
    }
  }

  entity.x = x;
  entity.z = z;
}
