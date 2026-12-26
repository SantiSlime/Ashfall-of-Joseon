import { buildArchTextures } from './textures/archTextures.js';
import { releaseScratchCanvases } from './textures/core.js';
import { buildDetailFxTextures } from './textures/detailFxTextures.js';
import { buildOrganicTextures } from './textures/organicTextures.js';

const archTextures = buildArchTextures();
const organicTextures = buildOrganicTextures();
const detailFxTextures = buildDetailFxTextures();
releaseScratchCanvases();

export const TEX = {
  ...archTextures,
  ...organicTextures,
  ...detailFxTextures
};
