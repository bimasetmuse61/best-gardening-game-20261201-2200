// Sunpetal Acres: the garden's rules, with no DOM in them, so the same
// code runs in the browser and in a plain Node check. A plot is one square
// of soil; a crop on it grows only on days it was watered, weeds stall it,
// and the season rewards planting the right crop at the right time.
import {
  BEDS, PLOTS_PER_BED, PLOT_COUNT, DAYS_PER_SEASON, SEASONS, TOTAL_DAYS,
  WIN_COINS, WATER_MIN, WATER_PER_POUR, WATER_DECAY_PER_DAY, RAIN_WATER,
  WEED_CHANCE, IN_SEASON_GROWTH, OFF_SEASON_GROWTH, IN_SEASON_SELL_BONUS,
  CROPS, CROP_BY_ID, WALK_SPEED,
} from './config.js';
import { createRandom } from './random.js';

/** Where the garden sits on the 1280x720 field: 4 beds (rows) of 6 plots. */
export const LAYOUT = {
  gridX: 150, gridY: 148,
  plotW: 150, plotH: 86, gapX: 16, gapY: 18,
};

/** The rectangle of plot `index` on the field. */
export function plotRect(index) {
  const row = Math.floor(index / PLOTS_PER_BED);
  const col = index % PLOTS_PER_BED;
  return {
    x: LAYOUT.gridX + col * (LAYOUT.plotW + LAYOUT.gapX),
    y: LAYOUT.gridY + row * (LAYOUT.plotH + LAYOUT.gapY),
    w: LAYOUT.plotW,
    h: LAYOUT.plotH,
  };
}

/** The plot under a field point, or -1. */
export function plotAt(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

/** Season index (0-3) of a day number (1-based). */
export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** Day inside its season (1-based). */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth stage 0-3 of a crop: sprout, leaves, buds, ripe. */
export function growthStage(crop) {
  if (!crop) return -1;
  if (crop.growth >= 1) return 3;
  if (crop.growth >= 0.66) return 2;
  if (crop.growth >= 0.33) return 1;
  return 0;
}

/** A fresh garden: some coins, a starter pouch of seeds, bare soil. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const seeds = {};
  for (const c of CROPS) seeds[c.id] = 0;
  seeds.sunpetal = 4;
  seeds.mooncarrot = 2;
  seeds.starberry = 2;
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    plots.push({ tilled: false, crop: null, water: 0, weed: false });
  }
  return {
    seed,
    random,
    day: 1,
    coins: 30,
    seeds,
    harvest: {},
    plots,
    gardener: { x: 640, y: 640, tool: 'can', seedSel: 'sunpetal', facing: 1, moving: false },
    weather: 'sunny',
    message: 'Welcome to Sunpetal Acres! Till soil, plant seeds, water daily.',
    messageKind: 'info',
    stats: { planted: 0, watered: 0, harvested: 0, earned: 0, weedsPulled: 0 },
    over: false,
    won: false,
    started: false,
  };
}

/** Move the gardener with a direction (-1/0/1 each axis) for `dt` seconds. */
export function moveGardener(world, dx, dy, dt) {
  const g = world.gardener;
  const len = Math.hypot(dx, dy);
  if (len === 0) {
    g.moving = false;
    return;
  }
  g.x = Math.min(1260, Math.max(20, g.x + (dx / len) * WALK_SPEED * dt));
  g.y = Math.min(700, Math.max(120, g.y + (dy / len) * WALK_SPEED * dt));
  if (dx !== 0) g.facing = dx > 0 ? 1 : -1;
  g.moving = true;
}

/** The plot nearest the gardener, for the keyboard's use-tool key. */
export function nearestPlot(world) {
  const g = world.gardener;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const d = Math.hypot(cx - g.x, cy - g.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return bestD <= 170 ? best : -1;
}

function say(world, message, kind = 'info') {
  world.message = message;
  world.messageKind = kind;
}

/**
 * Use `tool` on plot `index`. Returns true when something happened.
 * `seedSel` is the crop id the seed pouch plants.
 */
export function useToolOnPlot(world, index, tool, seedSel) {
  if (index < 0 || index >= PLOT_COUNT || world.over) return false;
  const plot = world.plots[index];
  if (tool === 'hoe') {
    if (plot.weed) {
      plot.weed = false;
      world.stats.weedsPulled += 1;
      say(world, 'Weed pulled. The bed breathes again.');
      return true;
    }
    if (plot.crop) {
      say(world, 'A crop is growing there — no hoeing!', 'warn');
      return false;
    }
    if (plot.tilled) {
      say(world, 'That soil is already tilled.', 'warn');
      return false;
    }
    plot.tilled = true;
    say(world, 'Soil tilled and ready for seed.');
    return true;
  }
  if (tool === 'can') {
    if (!plot.tilled) {
      say(world, 'Till the soil with the hoe first.', 'warn');
      return false;
    }
    if (plot.water >= 100) {
      say(world, 'That plot is already soaked.', 'warn');
      return false;
    }
    plot.water = Math.min(100, plot.water + WATER_PER_POUR);
    world.stats.watered += 1;
    say(world, 'Splish! Watered the plot.');
    return true;
  }
  if (tool === 'seeds') {
    const crop = CROP_BY_ID[seedSel];
    if (!crop) return false;
    if (!plot.tilled) {
      say(world, 'Till the soil with the hoe first.', 'warn');
      return false;
    }
    if (plot.crop) {
      say(world, 'Something is already growing there.', 'warn');
      return false;
    }
    if ((world.seeds[seedSel] ?? 0) <= 0) {
      say(world, `No ${crop.name} seeds left — buy more in the shop.`, 'warn');
      return false;
    }
    world.seeds[seedSel] -= 1;
    plot.crop = { id: seedSel, growth: 0 };
    world.stats.planted += 1;
    say(world, `${crop.name} planted. Keep it watered!`);
    return true;
  }
  if (tool === 'basket') {
    if (!plot.crop) {
      say(world, 'Nothing to harvest on that plot.', 'warn');
      return false;
    }
    if (plot.crop.growth < 1) {
      say(world, `${CROP_BY_ID[plot.crop.id].name} is not ripe yet — stage ${growthStage(plot.crop) + 1} of 4.`, 'warn');
      return false;
    }
    const id = plot.crop.id;
    world.harvest[id] = (world.harvest[id] ?? 0) + 1;
    plot.crop = null;
    world.stats.harvested += 1;
    say(world, `Harvested a ${CROP_BY_ID[id].name}! It waits in your basket.`);
    return true;
  }
  return false;
}

/** Buy one seed of `cropId` from the shop. Returns true when bought. */
export function buySeed(world, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop || world.over) return false;
  if (world.coins < crop.seedCost) {
    say(world, `Not enough coins for ${crop.name} seeds (${crop.seedCost}c).`, 'warn');
    return false;
  }
  world.coins -= crop.seedCost;
  world.seeds[cropId] = (world.seeds[cropId] ?? 0) + 1;
  say(world, `Bought a ${crop.name} seed for ${crop.seedCost} coins.`);
  return true;
}

/** Sell everything in the harvest basket. Returns coins earned. */
export function sellHarvest(world) {
  if (world.over) return 0;
  const season = seasonOf(world.day);
  let total = 0;
  let count = 0;
  for (const [id, n] of Object.entries(world.harvest)) {
    if (!n) continue;
    const crop = CROP_BY_ID[id];
    const bonus = crop.season === season ? IN_SEASON_SELL_BONUS : 1;
    total += Math.round(n * crop.sell * bonus);
    count += n;
  }
  if (count === 0) {
    say(world, 'Your basket is empty — harvest something first.', 'warn');
    return 0;
  }
  world.harvest = {};
  world.coins += total;
  world.stats.earned += total;
  say(world, `Sold ${count} harvest for ${total} coins!`);
  return total;
}

/** Roll tomorrow's weather from the seeded stream. */
function rollWeather(world) {
  const r = world.random();
  if (r < 0.15) return 'rainy';
  if (r < 0.45) return 'cloudy';
  return 'sunny';
}

/**
 * End the day: rain waters, watered crops grow, dry ones stall, weeds may
 * sprout, then tomorrow dawns. Returns the new weather.
 */
export function endDay(world) {
  if (world.over) return world.weather;
  const season = seasonOf(world.day);
  const rainy = world.weather === 'rainy';
  for (const plot of world.plots) {
    if (rainy) plot.water = Math.min(100, plot.water + RAIN_WATER);
    if (plot.crop) {
      if (plot.weed) {
        // Weeds choke the crop: no growth today.
      } else if (plot.water >= WATER_MIN) {
        const crop = CROP_BY_ID[plot.crop.id];
        const mult = crop.season === season ? IN_SEASON_GROWTH : OFF_SEASON_GROWTH;
        plot.crop.growth = Math.min(1, plot.crop.growth + (mult / crop.days));
      }
      plot.water = Math.max(0, plot.water - WATER_DECAY_PER_DAY);
    } else if (plot.tilled) {
      plot.water = Math.max(0, plot.water - WATER_DECAY_PER_DAY);
      if (!plot.weed && world.random() < WEED_CHANCE) plot.weed = true;
    } else if (plot.weed) {
      plot.weed = false;
    }
  }
  world.day += 1;
  if (world.day > TOTAL_DAYS) {
    world.over = true;
    world.won = world.coins >= WIN_COINS;
    say(world, world.won
      ? `Winter ends — ${world.coins} coins! You are a Master Gardener!`
      : `Winter ends with ${world.coins} coins. The garden will wait for spring.`);
    return world.weather;
  }
  world.weather = rollWeather(world);
  const ripe = world.plots.filter((p) => p.crop && p.crop.growth >= 1).length;
  say(world, `Day ${world.day} — ${SEASONS[seasonOf(world.day)]}, ${world.weather}.`
    + (ripe > 0 ? ` ${ripe} crop${ripe === 1 ? '' : 's'} ripe for harvest!` : ''));
  return world.weather;
}

/** Coins the harvest basket would pay right now. */
export function basketValue(world) {
  const season = seasonOf(world.day);
  let total = 0;
  for (const [id, n] of Object.entries(world.harvest)) {
    if (!n) continue;
    const crop = CROP_BY_ID[id];
    total += Math.round(n * crop.sell * (crop.season === season ? IN_SEASON_SELL_BONUS : 1));
  }
  return total;
}

/** Final score: coins, plus basket value, plus a little for crops still growing. */
export function finalScore(world) {
  let growing = 0;
  for (const plot of world.plots) {
    if (plot.crop) growing += Math.round(CROP_BY_ID[plot.crop.id].sell * plot.crop.growth);
  }
  return world.coins + basketValue(world) + growing;
}
