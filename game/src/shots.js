// Sunpetal Acres: the screenshot scenes behind ?shot=start|play|harvest|end.
// Each one plays the real rules forward from a fresh garden — tilling,
// planting, watering and ending days with the same functions a player uses —
// so the frame is what a real game looks like, and the same seed always
// gives the same frame.
import { CROPS } from './config.js';
import { createWorld, useToolOnPlot, endDay } from './world.js';

function tillRow(world, row, from, to) {
  for (let i = from; i <= to; i += 1) {
    useToolOnPlot(world, row * 6 + i, 'hoe', 'sunpetal');
  }
}

/** A mid-game seed pouch: enough of every crop to stage a full garden. */
function stockSeeds(world) {
  for (const crop of CROPS) world.seeds[crop.id] = 20;
}

function plantRow(world, row, cropId, from, to) {
  world.gardener.seedSel = cropId;
  for (let i = from; i <= to; i += 1) {
    useToolOnPlot(world, row * 6 + i, 'seeds', cropId);
  }
}

function waterRow(world, row, from, to) {
  for (let i = from; i <= to; i += 1) {
    useToolOnPlot(world, row * 6 + i, 'can', 'sunpetal');
  }
}

function waterAll(world) {
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].tilled) useToolOnPlot(world, i, 'can', 'sunpetal');
  }
}

/** A day of tending between staged days: pull every weed, water every bed. */
function tend(world) {
  for (const plot of world.plots) plot.weed = false;
  waterAll(world);
}

/** Park the gardener on the grass beside the beds, watering can in hand. */
function parkGardener(world, x, y) {
  world.gardener.x = x;
  world.gardener.y = y;
  world.gardener.tool = 'can';
  world.gardener.facing = 1;
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}

/** Day 1 of Spring: first beds tilled and planted, can in hand. */
function stageStart(world) {
  tillRow(world, 0, 0, 5);
  tillRow(world, 1, 0, 3);
  plantRow(world, 0, 'sunpetal', 0, 3);
  plantRow(world, 0, 'mooncarrot', 4, 5);
  plantRow(world, 1, 'sunpetal', 0, 1);
  waterRow(world, 0, 0, 5);
  waterRow(world, 1, 0, 1);
  world.gardener.seedSel = 'mooncarrot';
  parkGardener(world, 78, 430);
  world.message = 'Day 1 — Spring. Till, plant, water. The garden wakes up!';
  return 'play';
}

/** Day 9, Summer: beds at every stage — sprouts, buds, ripe berries. */
function stagePlay(world) {
  stockSeeds(world);
  tillRow(world, 0, 0, 5);
  tillRow(world, 1, 0, 5);
  tillRow(world, 2, 0, 5);
  tillRow(world, 3, 0, 5);
  // Plant in waves so the shot shows every stage at once.
  plantRow(world, 0, 'sunpetal', 0, 5);
  waterAll(world);
  for (let d = 0; d < 3; d += 1) {
    endDay(world);
    tend(world);
  }
  plantRow(world, 1, 'goldpumpkin', 0, 5);
  waterAll(world);
  for (let d = 0; d < 2; d += 1) {
    endDay(world);
    tend(world);
  }
  plantRow(world, 2, 'starberry', 0, 5);
  waterAll(world);
  for (let d = 0; d < 2; d += 1) {
    endDay(world);
    tend(world);
  }
  plantRow(world, 3, 'mooncarrot', 0, 3);
  plantRow(world, 3, 'frostmint', 4, 5);
  waterAll(world);
  endDay(world);
  tend(world);
  world.coins = 128;
  world.seeds.starberry = 5;
  world.seeds.emberpepper = 3;
  world.seeds.goldpumpkin = 2;
  world.harvest = { sunpetal: 3, mooncarrot: 2 };
  world.gardener.seedSel = 'starberry';
  parkGardener(world, 78, 430);
  world.message = 'Day 9 — Summer. Sunpetals ripe, pumpkins budding!';
  return 'play';
}

/** Day 14: a full harvest morning, basket heavy, goldpumpkins ripening. */
function stageHarvest(world) {
  stockSeeds(world);
  tillRow(world, 0, 0, 5);
  tillRow(world, 1, 0, 5);
  tillRow(world, 2, 0, 5);
  tillRow(world, 3, 0, 5);
  plantRow(world, 0, 'sunpetal', 0, 5);
  plantRow(world, 1, 'mooncarrot', 0, 5);
  plantRow(world, 2, 'goldpumpkin', 0, 5);
  plantRow(world, 3, 'starberry', 0, 5);
  waterAll(world);
  for (let d = 0; d < 13; d += 1) {
    endDay(world);
    tend(world);
  }
  // Harvest the ripe rows into the basket.
  world.gardener.tool = 'basket';
  for (let i = 0; i < 12; i += 1) useToolOnPlot(world, i, 'basket', 'sunpetal');
  for (let i = 12; i < 18; i += 1) useToolOnPlot(world, i, 'basket', 'sunpetal');
  world.coins = 342;
  world.seeds.goldpumpkin = 4;
  world.seeds.frostmint = 6;
  world.gardener.tool = 'basket';
  parkGardener(world, 78, 430);
  world.gardener.tool = 'basket';
  world.message = 'Day 14 — Autumn nears. Basket full — sell it and buy pumpkin seeds!';
  return 'play';
}

/** Day 27, Winter: frostmint under frost, the final day almost here. */
function stageEnd(world) {
  stockSeeds(world);
  tillRow(world, 0, 0, 5);
  tillRow(world, 1, 0, 5);
  tillRow(world, 2, 0, 5);
  tillRow(world, 3, 0, 5);
  plantRow(world, 0, 'frostmint', 0, 5);
  plantRow(world, 1, 'frostmint', 0, 5);
  plantRow(world, 2, 'goldpumpkin', 0, 3);
  plantRow(world, 3, 'sunpetal', 0, 2);
  waterAll(world);
  for (let d = 0; d < 26; d += 1) {
    endDay(world);
    tend(world);
  }
  world.coins = 512;
  world.seeds.frostmint = 8;
  world.seeds.sunpetal = 3;
  world.harvest = { frostmint: 6, goldpumpkin: 2 };
  world.gardener.seedSel = 'frostmint';
  parkGardener(world, 78, 430);
  world.message = 'Day 27 — Winter. One more day to reach 600 coins!';
  return 'play';
}
