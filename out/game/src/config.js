// Sunpetal Acres: every tuning number, crop and colour in one place.
// The garden is a fixed 1280x720 logical field; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A season lasts this many days; the game runs four seasons, 28 days. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Coins needed by the end of Winter to earn the Master Gardener ending. */
export const WIN_COINS = 600;

/** Garden layout: 4 beds, 6 plots each. */
export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const PLOT_COUNT = BEDS * PLOTS_PER_BED;

/** Water a plot needs to grow at all, and how much a watering gives. */
export const WATER_MIN = 30;
export const WATER_PER_POUR = 55;
export const WATER_DECAY_PER_DAY = 25;
export const RAIN_WATER = 45;

/** Chance a tilled plot sprouts a weed overnight. */
export const WEED_CHANCE = 0.14;

/** Growth multipliers: a crop in its favourite season grows faster. */
export const IN_SEASON_GROWTH = 1.3;
export const OFF_SEASON_GROWTH = 0.7;

/** Selling a harvest in its crop's favourite season pays a bonus. */
export const IN_SEASON_SELL_BONUS = 1.25;

/** The gardener's walk speed, in logical pixels per second. */
export const WALK_SPEED = 300;

/**
 * The six crops. `days` is how many watered days it takes to mature,
 * `seedCost` what one seed costs in the shop, `sell` what one harvest pays.
 * `season` is the crop's favourite season (0 Spring, 1 Summer, 2 Autumn, 3 Winter).
 */
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', days: 2, seedCost: 3, sell: 6, season: 0, leaf: '#5da244', fruit: '#ffd23f', blurb: 'Fast and sunny, a spring favourite.' },
  { id: 'mooncarrot', name: 'Mooncarrot', days: 3, seedCost: 5, sell: 11, season: 0, leaf: '#4e9b47', fruit: '#ff9d4d', blurb: 'Sweet roots that love cool spring soil.' },
  { id: 'starberry', name: 'Starberry', days: 4, seedCost: 9, sell: 19, season: 1, leaf: '#3f8f4f', fruit: '#e84a7a', blurb: 'Star-shaped berries, best in high summer.' },
  { id: 'emberpepper', name: 'Emberpepper', days: 5, seedCost: 12, sell: 27, season: 1, leaf: '#4c8a3f', fruit: '#e8481f', blurb: 'A hot pepper that ripens under summer sun.' },
  { id: 'goldpumpkin', name: 'Goldpumpkin', days: 6, seedCost: 18, sell: 42, season: 2, leaf: '#5a8f3e', fruit: '#ff8c1a', blurb: 'Slow, heavy and worth the autumn wait.' },
  { id: 'frostmint', name: 'Frostmint', days: 3, seedCost: 6, sell: 13, season: 3, leaf: '#7fb8a4', fruit: '#bfeee0', blurb: 'Cool mint that thrives in winter frost.' },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

/** The four tools on the belt, in order. */
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', short: 'Hoe', key: '1', blurb: 'Till bare soil, pull weeds.' },
  { id: 'can', name: 'Watering Can', short: 'Can', key: '2', blurb: 'Water a plot so crops grow.' },
  { id: 'seeds', name: 'Seed Pouch', short: 'Seeds', key: '3', blurb: 'Plant the selected seed.' },
  { id: 'basket', name: 'Harvest Basket', short: 'Basket', key: '4', blurb: 'Gather ripe crops.' },
];

/** Weather shown on the season calendar; rain waters every plot. */
export const WEATHER = ['sunny', 'cloudy', 'rainy'];

export const PALETTE = {
  skySpring: ['#aee3f5', '#dff5e3'],
  skySummer: ['#8fd4f7', '#fff3c4'],
  skyAutumn: ['#f7c98f', '#fbeed3'],
  skyWinter: ['#c9d6e8', '#eef2f7'],
  grassSpring: '#7cc46a',
  grassSummer: '#69b455',
  grassAutumn: '#a8a05c',
  grassWinter: '#b9c4b0',
  soilDry: '#8a5f3c',
  soilWet: '#5e3d24',
  soilTilled: '#6e4526',
  fence: '#a9804f',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  ink: '#3a2a18',
  muted: '#7a6a52',
  gold: '#e8a91c',
  water: '#4db2e8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** localStorage key for the best harvest score (this browser only). */
export const BEST_KEY = 'sunpetal-acres.best';
