import { playSfx } from '../core/audio.js';
import { gainXp, notifyHudUpdate, recalcStats, saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';
import { interactables } from '../world/landmarks.js';
import { SIDE_QUESTS, STORY } from './storyData.js';

export function advanceStory(nextStep, msg) {
  if (state.storyStep >= nextStep) return;
  state.storyStep = nextStep;
  playSfx('chime');
  const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
  showBanner(`${cur.ep} · ${cur.day}`, cur.title);
  if (msg) toast(msg, '#f6d58e');
  notifyHudUpdate();
  saveGame();
}

export function canCompleteSideQuest(sq) {
  const st = state.sideQuests[sq.id];
  if (!st || st.status !== 'active') return false;
  if (sq.type === 'kill') return st.progress >= sq.count;
  return Object.entries(sq.req).every(([k, v]) => (state.materials[k] || 0) >= v);
}

export function acceptSideQuest(sq) {
  state.sideQuests[sq.id] = { status: 'active', progress: 0 };
  playSfx('chime');
  toast(`Accepted: ${sq.title}`, '#7ee0c3');
  saveGame();
}

export function completeSideQuest(sq) {
  const st = state.sideQuests[sq.id];
  if (!st || !canCompleteSideQuest(sq)) return false;

  if (sq.type === 'mat') {
    Object.entries(sq.req).forEach(([k, v]) => {
      state.materials[k] -= v;
    });
  }
  st.status = 'done';
  state.gold += sq.reward.gold || 0;
  if (sq.reward.elixirs) state.elixirs += sq.reward.elixirs;
  if (sq.reward.mat) {
    Object.entries(sq.reward.mat).forEach(([k, v]) => {
      state.materials[k] = (state.materials[k] || 0) + v;
    });
  }
  if (sq.reward.bond) {
    Object.entries(sq.reward.bond).forEach(([k, v]) => {
      state.bonds[k] = (state.bonds[k] || 0) + v;
    });
  }
  if (sq.reward.gear) {
    state.inventory.push({ id: 'sq_' + Date.now(), temper: 0, ...sq.reward.gear });
  }
  gainXp(sq.reward.xp || 80);
  playSfx('chime');
  toast(`Completed: ${sq.title}!`, '#f6d58e');
  recalcStats();
  notifyHudUpdate();
  saveGame();
  return true;
}

export function recordSideQuestKill(enemyTag) {
  if (!enemyTag) return;
  for (const sq of SIDE_QUESTS) {
    const st = state.sideQuests[sq.id];
    if (st && st.status === 'active' && sq.type === 'kill' && enemyTag === sq.targetTag && st.progress < sq.count) {
      st.progress++;
      toast(`${sq.title}: ${st.progress}/${sq.count}`, '#7ee0c3');
    }
  }
}

export function handlePuzzleTouch(node) {
  const expected = node.puzzle === 'bamboo' ? ['WATER', 'WOOD', 'FIRE'] : ['JADE', 'GOLD', 'VERMILION'];
  const arr = state.puzzles[node.puzzle];
  if (arr.length >= 3) {
    toast('This elemental seal is already unlocked.', '#7ee0c3');
    return;
  }
  if (expected[arr.length] === node.elem) {
    arr.push(node.elem);
    playSfx('chime');
    toast(`${node.label} resonated! (${arr.length}/3)`, '#7ee0c3');
    if (arr.length === 3) {
      if (node.puzzle === 'bamboo' && state.storyStep <= 4) {
        advanceStory(5, 'The Ohaeng Seal shatters! The North Palace Road is open.');
      }
      if (node.puzzle === 'palace' && state.storyStep <= 10) {
        advanceStory(11, 'The Royal Courtyard Seal parts! Ascend to the North Sanctum.');
      }
    }
  } else {
    state.puzzles[node.puzzle] = [];
    playSfx('hit');
    toast(`Wrong element! Sequence reset (${expected.join(' → ')}).`, '#f27268');
  }
  saveGame();
}

export function syncFoundClues() {
  for (const it of interactables) {
    if (it.type === 'clue' && state.clues.includes(it.id)) {
      it.mesh.visible = false;
    }
  }
}
