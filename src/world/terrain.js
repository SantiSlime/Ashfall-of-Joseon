import { buildFoliageAndTrees } from './terrain/foliageNature.js';
import { buildTerrain, updateGroundAndWater } from './terrain/groundWater.js';
import { buildRiverLife, koiFish, updateRiverLife } from './terrain/riverLife.js';

export { buildTerrain, koiFish };

export function buildFoliageAndNature() {
  buildFoliageAndTrees();
  buildRiverLife();
}

export function updateKoiFish(dt) {
  updateGroundAndWater(dt);
  updateRiverLife(dt);
}
