import {
  cancelMinigame,
  isMinigameActive,
  startMinigame,
  triggerMinigameAction,
  updateMinigame
} from './minigames.js';

export function isFishingActive() {
  return isMinigameActive();
}

export function startFishing() {
  startMinigame('fish');
}

export function stopFishing(reel) {
  if (reel) {
    triggerMinigameAction();
  } else {
    cancelMinigame();
  }
}

export function updateFishing(dt) {
  updateMinigame(dt);
}
