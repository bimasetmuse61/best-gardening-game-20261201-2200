// Sunpetal Acres: the game loop and wiring. It builds the world, draws it
// every frame, and turns keys and clicks into the world's actions. A
// ?shot=start|play|harvest|end URL stages a real mid-game scene instead of
// the title screen, for screenshots; ?seed=N picks the garden's seed.
import { FIELD, STEP, BEST_KEY, CROPS } from './config.js';
import {
  createWorld, moveGardener, nearestPlot, useToolOnPlot, buySeed,
  sellHarvest, endDay, finalScore, plotAt,
} from './world.js';
import { createInput } from './input.js';
import { drawGame, buttonAt } from './render.js';
import { playSound, ensureAudio, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
world.finalScore = 0;
let screen = 'title';
let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}
let muted = false;
let hoverPlot = -1;
let hoverButton = null;
let wateringUntil = 0;
let lastMessage = '';

const view = {
  get time() { return performance.now() / 1000; },
  get screen() { return screen; },
  get best() { return best; },
  get hoverPlot() { return hoverPlot; },
  get hoverButton() { return hoverButton; },
  get watering() { return performance.now() < wateringUntil; },
};

if (shotName) {
  screen = stageShot(shotName, world);
  world.started = true;
}

function soundFor(tool, ok) {
  if (!ok) return 'error';
  if (tool === 'hoe') return world.plots.some((p) => p.weed) ? 'weed' : 'till';
  if (tool === 'can') return 'water';
  if (tool === 'seeds') return 'plant';
  if (tool === 'basket') return 'harvest';
  return 'click';
}

function useTool(index) {
  if (screen !== 'play' || world.over) return;
  const tool = world.gardener.tool;
  const ok = useToolOnPlot(world, index, tool, world.gardener.seedSel);
  if (ok && tool === 'can') wateringUntil = performance.now() + 650;
  playSound(soundFor(tool, ok));
  announce();
}

function startGame() {
  if (screen === 'title') {
    screen = 'play';
    world.started = true;
    ensureAudio();
    playSound('day');
    announce();
  }
}

function restartGame() {
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  world.finalScore = 0;
  screen = 'play';
  world.started = true;
  playSound('day');
  announce();
}

function doEndDay() {
  if (screen === 'title') {
    startGame();
    return;
  }
  if (screen !== 'play' || world.over) return;
  endDay(world);
  playSound('day');
  if (world.over) {
    screen = 'over';
    world.finalScore = finalScore(world);
    if (world.finalScore > best) {
      best = world.finalScore;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Best score is a nicety; a browser that refuses storage still plays.
      }
    }
  }
  announce();
}

function doSell() {
  if (screen !== 'play' || world.over) return;
  const earned = sellHarvest(world);
  if (earned > 0) playSound('coin');
  else playSound('error');
  announce();
}

function announce() {
  if (world.message !== lastMessage) {
    lastMessage = world.message;
    statusLine.textContent = world.message;
  }
}

const input = createInput(canvas, {
  onMove(dx, dy, dt) {
    if (screen === 'play' && !world.over) moveGardener(world, dx, dy, dt);
  },
  onUsePlot(index) {
    useTool(index);
  },
  onSelectTool(id) {
    if (screen !== 'play') return;
    world.gardener.tool = id;
    playSound('click');
  },
  onCycleSeed(dir) {
    if (screen !== 'play') return;
    const ids = CROPS.map((c) => c.id);
    const at = ids.indexOf(world.gardener.seedSel);
    world.gardener.seedSel = ids[(at + dir + ids.length) % ids.length];
    world.gardener.tool = 'seeds';
    playSound('click');
  },
  onUseNearest() {
    if (screen === 'title') {
      startGame();
      return;
    }
    if (screen !== 'play') return;
    const index = nearestPlot(world);
    if (index < 0) {
      world.message = 'Walk closer to a bed to use your tool.';
      world.messageKind = 'warn';
      playSound('error');
      announce();
      return;
    }
    useTool(index);
  },
  onEndDay() {
    doEndDay();
  },
  onSell() {
    doSell();
  },
  onToggleHelp() {
    if (screen === 'play') screen = 'help';
    else if (screen === 'help') screen = 'play';
  },
  onToggleMute() {
    muted = !muted;
    setMuted(muted);
  },
  onStart() {
    startGame();
  },
  onRestart() {
    if (screen === 'over') restartGame();
  },
  onClick(x, y) {
    ensureAudio();
    if (screen === 'title') {
      startGame();
      return;
    }
    if (screen === 'help') {
      screen = 'play';
      return;
    }
    if (screen === 'over') return;
    const button = buttonAt(x, y);
    if (button) {
      if (button.startsWith('tool:')) {
        world.gardener.tool = button.slice(5);
        playSound('click');
      } else if (button.startsWith('shop:')) {
        const id = button.slice(5);
        if (buySeed(world, id)) {
          world.gardener.seedSel = id;
          world.gardener.tool = 'seeds';
          playSound('coin');
        } else playSound('error');
        announce();
      } else if (button === 'sell') doSell();
      else if (button === 'endday') doEndDay();
      return;
    }
    const plot = plotAt(x, y);
    if (plot >= 0) useTool(plot);
  },
  onHover(x, y) {
    hoverPlot = screen === 'play' && !world.over ? plotAt(x, y) : -1;
    hoverButton = screen === 'play' ? buttonAt(x, y) : null;
  },
});

// The loop: fixed steps for movement, one draw per frame.
let last = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotName) {
    accumulator += dt;
    while (accumulator >= STEP) {
      input.update(STEP);
      accumulator -= STEP;
    }
  }
  drawGame(ctx, world, view);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);

// For play-testing from a console: the live world, nothing more.
window.__world = world;
