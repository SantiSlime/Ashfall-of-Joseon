import { buildArchTextures } from './textures/archTextures.js';
import { releaseScratchCanvases } from './textures/core.js';
import { buildOrganicTextures } from './textures/organicTextures.js';

const archTextures = buildArchTextures();
const organicTextures = buildOrganicTextures();
releaseScratchCanvases();

export const TEX = {
  ...archTextures,
  ...organicTextures
};
