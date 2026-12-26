import { buildFoliageAndTrees, pulseGrassShockwave, updateGrassBenders } from './terrain/foliageNature.js';
import { buildTerrain, pushWaterRipple, updateGroundAndWater } from './terrain/groundWater.js';
import { buildRiverLife, koiFish, updateRiverLife } from './terrain/riverLife.js';

export { buildTerrain, koiFish, pulseGrassShockwave, pushWaterRipple, updateGrassBenders };

export function buildFoliageAndNature() {
  buildFoliageAndTrees();
  buildRiverLife();
}

export function updateKoiFish(dt) {
  updateGroundAndWater(dt);
  updateRiverLife(dt);
}
