import * as THREE from 'three';
import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { getGroundHeight, riverCenterX } from './topography.js';

const cranes = [];
const deerList = [];

function createCraneMesh() {
  const grp = new THREE.Group();
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8f6f0 });
  const blackMat = new THREE.MeshLambertMaterial({ color: 0x1b1b1e });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xd6362b });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.72), whiteMat);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.55, 6), blackMat);
  neck.position.set(0, 0.2, 0.42);
  neck.rotation.x = 0.65;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), whiteMat);
  head.position.set(0, 0.42, 0.62);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 5), redMat);
  crown.position.set(0, 0.49, 0.61);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 5), new THREE.MeshLambertMaterial({ color: 0xd4a345 }));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.4, 0.76);

  const wingGeo = new THREE.BoxGeometry(0.95, 0.04, 0.42);
  const leftWing = new THREE.Group();
  const lwMesh = new THREE.Mesh(wingGeo, whiteMat);
  lwMesh.position.x = 0.46;
  const lwTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.38), blackMat);
  lwTip.position.x = 0.88;
  leftWing.add(lwMesh, lwTip);
  leftWing.position.set(0.12, 0.08, 0);

  const rightWing = new THREE.Group();
  const rwMesh = new THREE.Mesh(wingGeo, whiteMat);
  rwMesh.position.x = -0.46;
  const rwTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.38), blackMat);
  rwTip.position.x = -0.88;
  rightWing.add(rwMesh, rwTip);
  rightWing.position.set(-0.12, 0.08, 0);

  grp.add(body, neck, head, crown, beak, leftWing, rightWing);
  return { root: grp, leftWing, rightWing };
}

function createDeerMesh() {
  const grp = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0x9b724b });
  const bellyMat = new THREE.MeshLambertMaterial({ color: 0xd9c2a3 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 1.05), furMat);
  body.position.y = 0.85;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.85), bellyMat);
  chest.position.y = 0.65;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.55, 6), furMat);
  neck.position.set(0, 1.18, 0.44);
  neck.rotation.x = 0.32;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.36), furMat);
  head.position.set(0, 1.44, 0.6);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), bellyMat);
  tail.position.set(0, 0.96, -0.56);

  const legGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.72, 5);
  const legs = [];
  for (const [lx, lz] of [
    [-0.15, 0.36],
    [0.15, 0.36],
    [-0.15, -0.36],
    [0.15, -0.36]
  ]) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.36, lz);
    grp.add(leg);
    legs.push(leg);
  }
  grp.add(body, chest, neck, head, tail);
  return { root: grp, legs, neck };
}

export function buildWildlife() {
  // 4 Graceful Joseon Red-Crowned Cranes gliding over Miryang River & meadows
  for (let i = 0; i < 4; i++) {
    const c = createCraneMesh();
    const ang = (i / 4) * Math.PI * 2;
    overworldGroup.add(c.root);
    cranes.push({
      ...c,
      centerX: riverCenterX(-10 + i * 16),
      centerZ: -14 + i * 18,
      radius: 11 + i * 2.5,
      height: 8.5 + (i % 2) * 3.0,
      angle: ang,
      speed: 0.38 + i * 0.05
    });
  }

  // 5 Gentle Mountain Roe Deer grazing in outer Miryang meadows & pine groves
  const spots = [
    [26, 26],
    [30, 8],
    [-22, 34],
    [22, -32],
    [-38, 16]
  ];
  for (const [dx, dz] of spots) {
    const d = createDeerMesh();
    const y = getGroundHeight(dx, dz);
    d.root.position.set(dx, y, dz);
    overworldGroup.add(d.root);
    deerList.push({
      ...d,
      homeX: dx,
      homeZ: dz,
      x: dx,
      z: dz,
      facing: Math.random() * 6.28,
      tx: dx,
      tz: dz,
      wait: 2 + Math.random() * 4,
      animT: Math.random() * 6
    });
  }
}

export function updateWildlife(dt) {
  if (state.activeDungeon) return;
  const p = state.player;

  // Update gliding Red-Crowned Cranes
  for (const c of cranes) {
    c.angle += c.speed * dt;
    const x = c.centerX + Math.cos(c.angle) * c.radius;
    const z = c.centerZ + Math.sin(c.angle) * c.radius;
    const y = c.height + Math.sin(c.angle * 3) * 0.7;
    c.root.position.set(x, y, z);
    c.root.rotation.y = Math.atan2(-Math.sin(c.angle), Math.cos(c.angle));
    const flap = Math.sin(c.angle * 9) * 0.46;
    c.leftWing.rotation.z = flap;
    c.rightWing.rotation.z = -flap;
  }

  // Update grazing Mountain Roe Deer
  for (const d of deerList) {
    d.animT += dt;
    const distP = Math.hypot(p.x - d.x, p.z - d.z);
    if (distP < 7.5) {
      // Gently trot away from running hero
      const away = Math.atan2(d.x - p.x, d.z - p.z);
      d.tx = d.x + Math.sin(away) * 8;
      d.tz = d.z + Math.cos(away) * 8;
      d.wait = 0;
    }

    const dx = d.tx - d.x;
    const dz = d.tz - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.6) {
      const spd = distP < 9 ? 4.4 : 1.7;
      d.facing = Math.atan2(dx, dz);
      d.x += (dx / dist) * spd * dt;
      d.z += (dz / dist) * spd * dt;
      const sw = Math.sin(d.animT * (spd > 3 ? 12 : 6)) * 0.45;
      d.legs[0].rotation.x = sw;
      d.legs[1].rotation.x = -sw;
      d.legs[2].rotation.x = -sw;
      d.legs[3].rotation.x = sw;
      d.neck.rotation.x = 0.25;
    } else {
      d.legs.forEach((l) => (l.rotation.x = 0));
      // Grazing head bob
      d.neck.rotation.x = 0.75 + Math.sin(d.animT * 2.2) * 0.16;
      d.wait -= dt;
      if (d.wait <= 0) {
        d.wait = 3 + Math.random() * 5;
        d.tx = d.homeX + (Math.random() - 0.5) * 14;
        d.tz = d.homeZ + (Math.random() - 0.5) * 14;
      }
    }
    const y = getGroundHeight(d.x, d.z);
    d.root.position.set(d.x, y, d.z);
    d.root.rotation.y = d.facing;
  }
}
