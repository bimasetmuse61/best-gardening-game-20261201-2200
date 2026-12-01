// Sunpetal Acres: everything the player sees, drawn on one canvas.
// The garden is the hero: beds with crops at every stage of growth, the
// gardener with her watering can, the seed and harvest inventory, and the
// season's calendar across the top.
import {
  FIELD, SEASONS, DAYS_PER_SEASON, TOTAL_DAYS, WIN_COINS, CROPS, CROP_BY_ID,
  TOOLS, PALETTE, FONT,
} from './config.js';
import { plotRect, seasonOf, dayInSeason, growthStage, basketValue } from './world.js';

const TOP_BAR_H = 132;
const BOTTOM_BAR_Y = 560;

/** Rounded rectangle path on `ctx`. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seasonSky(season) {
  return [PALETTE.skySpring, PALETTE.skySummer, PALETTE.skyAutumn, PALETTE.skyWinter][season];
}

function seasonGrass(season) {
  return [PALETTE.grassSpring, PALETTE.grassSummer, PALETTE.grassAutumn, PALETTE.grassWinter][season];
}

/** The sky, sun and grass behind the garden. */
function drawBackdrop(ctx, world, time) {
  const season = seasonOf(world.day);
  const [top, bottom] = seasonSky(season);
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // The sun, drifting slowly across the sky.
  const sunX = 150 + ((time * 4) % 900);
  const sunY = 52;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
  ctx.fill();

  // Grass field under the garden.
  ctx.fillStyle = seasonGrass(season);
  ctx.fillRect(0, TOP_BAR_H, FIELD.width, FIELD.height - TOP_BAR_H);

  if (season === 3) {
    // Winter frost dusts the grass.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % FIELD.width;
      const y = TOP_BAR_H + ((i * 97) % 560);
      ctx.beginPath();
      ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A wooden fence framing the garden beds. */
function drawFence(ctx) {
  ctx.fillStyle = PALETTE.fence;
  const x0 = 128;
  const x1 = 1152;
  const y0 = 140;
  const y1 = 552;
  ctx.fillRect(x0, y0, x1 - x0, 8);
  ctx.fillRect(x0, y1, x1 - x0, 8);
  ctx.fillRect(x0, y0, 8, y1 - y0 + 8);
  ctx.fillRect(x1 - 8, y0, 8, y1 - y0 + 8);
  for (let x = x0 + 20; x < x1 - 10; x += 64) {
    ctx.fillRect(x, y0 - 8, 10, 24);
    ctx.fillRect(x, y1 - 8, 10, 24);
  }
}

/** Water level at which a plot counts as watered enough to grow. */
const WATER_LINE = 30;

/** One plot of soil, its crop at its stage, water, weeds and ripe glow. */
function drawPlot(ctx, world, index, time) {
  const plot = world.plots[index];
  const r = plotRect(index);
  const ripe = plot.crop && plot.crop.growth >= 1;
  if (ripe) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + index);
    ctx.fillStyle = `rgba(255, 210, 63, ${0.25 + 0.35 * pulse})`;
    rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
    ctx.fill();
  }
  ctx.fillStyle = plot.water >= WATER_LINE ? PALETTE.soilWet : plot.tilled ? PALETTE.soilTilled : PALETTE.soilDry;
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 2;
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.stroke();
  // Furrows on tilled soil.
  if (plot.tilled) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 2;
    for (let fy = r.y + 16; fy < r.y + r.h - 8; fy += 16) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, fy);
      ctx.lineTo(r.x + r.w - 8, fy);
      ctx.stroke();
    }
  }
  // Moisture sheen on watered soil.
  if (plot.water >= 70) {
    ctx.fillStyle = 'rgba(77, 178, 232, 0.25)';
    rr(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6);
    ctx.fill();
  }
  if (plot.crop) drawCrop(ctx, plot.crop, r);
  if (plot.weed) drawWeed(ctx, r);
  if (plot.crop && plot.crop.growth < 1 && plot.water < 30) {
    // A thirsty crop droops: a small droplet warning.
    ctx.fillStyle = '#4db2e8';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 14, r.y + 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', r.x + r.w - 14, r.y + 15);
  }
}

/** A crop plant at its growth stage, centred in its plot. */
function drawCrop(ctx, crop, r) {
  const def = CROP_BY_ID[crop.id];
  const cx = r.x + r.w / 2;
  const base = r.y + r.h - 12;
  const stage = growthStage(crop);
  const sway = Math.sin(Date.now() / 900 + cx) * 1.5;
  ctx.strokeStyle = def.leaf;
  ctx.fillStyle = def.leaf;
  ctx.lineWidth = 3;
  if (stage === 0) {
    // Two seed leaves breaking the soil.
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx - 8, base - 12, cx - 14, base - 14);
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx + 8, base - 12, cx + 14, base - 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx - 12, base - 14, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 12, base - 14, 6, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const height = stage === 1 ? 22 : stage === 2 ? 34 : 44;
  // Stem.
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + sway, base - height / 2, cx + sway, base - height);
  ctx.stroke();
  // Leaves.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 12 + sway * 0.5, base - height * 0.55, 11, 5, side * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 1) return;
  // Buds.
  ctx.fillStyle = def.fruit;
  for (const [ox, oy] of [[-8, -height - 2], [6, -height - 8], [0, -height - 14]]) {
    ctx.beginPath();
    ctx.arc(cx + ox + sway * 0.4, base + oy, stage === 2 ? 3 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 3) {
    // Ripe fruit, big and bright.
    for (const [ox, oy, rad] of [[-14, -height + 6, 8], [12, -height - 2, 8], [0, -height - 18, 9]]) {
      ctx.beginPath();
      ctx.arc(cx + ox + sway * 0.4, base + oy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(cx + ox - 2 + sway * 0.4, base + oy - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.fruit;
    }
    if (crop.id === 'sunpetal') {
      // Sunpetal blooms: petals around the middle fruit.
      ctx.fillStyle = '#fff3b0';
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 11, base - height - 18 + Math.sin(a) * 11, 5, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** A weed tuft choking a plot. */
function drawWeed(ctx, r) {
  ctx.strokeStyle = '#2f6b2a';
  ctx.lineWidth = 3;
  const x = r.x + 22;
  const y = r.y + r.h - 10;
  for (const dx of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.quadraticCurveTo(x + dx + 3, y - 18, x + dx + 8, y - 24);
    ctx.stroke();
  }
}

/** Mira the gardener, watering can (or other tool) in hand. */
function drawGardener(ctx, world, view) {
  const g = world.gardener;
  const x = g.x;
  const y = g.y;
  const bob = g.moving ? Math.sin(view.time * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs and overalls.
  ctx.fillStyle = '#5b7fa6';
  ctx.fillRect(x - 11, y + 2 + bob, 9, 22);
  ctx.fillRect(x + 2, y + 2 - bob, 9, 22);
  // Body.
  ctx.fillStyle = '#e2725b';
  rr(ctx, x - 14, y - 16, 28, 22, 8);
  ctx.fill();
  // Arm + tool in hand.
  const armX = x + g.facing * 14;
  const armY = y - 6;
  if (g.tool === 'can') {
    drawWateringCan(ctx, armX, armY, g.facing, view.watering);
  } else if (g.tool === 'hoe') {
    ctx.strokeStyle = '#8a5f3c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(armX, armY);
    ctx.lineTo(armX + g.facing * 10, armY + 22);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(armX + g.facing * 10 - 7, armY + 20, 14, 6);
  } else if (g.tool === 'basket') {
    ctx.strokeStyle = '#a9804f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(armX + g.facing * 8, armY + 10, 10, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#c89b62';
    rr(ctx, armX + g.facing * 8 - 11, armY + 8, 22, 12, 4);
    ctx.fill();
  } else {
    // Seed pouch at the waist.
    ctx.fillStyle = '#e8c87a';
    rr(ctx, x - 8, y - 2, 16, 12, 4);
    ctx.fill();
    ctx.fillStyle = CROP_BY_ID[g.seedSel].fruit;
    ctx.beginPath();
    ctx.arc(x, y + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head and straw hat.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, y - 26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath();
  ctx.ellipse(x, y - 32, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 9, y - 42, 18, 10);
  ctx.fillStyle = '#e2725b';
  ctx.fillRect(x - 9, y - 34, 18, 3);
  // Eyes.
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath();
  ctx.arc(x + g.facing * 4 - 3, y - 26, 1.5, 0, Math.PI * 2);
  ctx.arc(x + g.facing * 4 + 3, y - 26, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

/** The watering can, tilted while watering, with falling droplets. */
function drawWateringCan(ctx, x, y, facing, watering) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(watering ? facing * 0.5 : facing * 0.12);
  ctx.fillStyle = '#4db2e8';
  rr(ctx, -12, -8, 24, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#3a90c4';
  ctx.fillRect(-14, -10, 28, 4);
  ctx.strokeStyle = '#3a90c4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, -2);
  ctx.lineTo(24, 4);
  ctx.stroke();
  ctx.fillStyle = '#3a90c4';
  ctx.beginPath();
  ctx.arc(26, 5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (watering) {
    ctx.fillStyle = 'rgba(77, 178, 232, 0.9)';
    for (let i = 0; i < 5; i += 1) {
      const dx = x + facing * (30 + i * 5);
      const dy = y + 12 + ((Date.now() / 12 + i * 23) % 46);
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The top bar: title, coins, the season calendar and weather. */
function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, TOP_BAR_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, TOP_BAR_H - 4, FIELD.width, 4);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 34px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('Sunpetal Acres', 24, 46);
  ctx.font = '15px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Mira's garden  ·  Day ${world.day} of ${TOTAL_DAYS}`, 24, 72);

  // Coins and goal.
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(24, 104, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9961a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8a6d00';
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('c', 24, 109);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 22px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`${world.coins} coins`, 44, 111);
  ctx.font = '14px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Goal: ${WIN_COINS}c by the end of Winter`, 180, 110);

  // Season calendar: the season's seven days, today marked.
  const season = seasonOf(world.day);
  const calX = 880;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 20px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(SEASONS[season], calX, 34);
  ctx.font = '14px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  const weatherLabel = world.weather === 'rainy' ? 'Rain — free watering!' : world.weather === 'cloudy' ? 'Cloudy' : 'Sunny';
  ctx.fillText(weatherLabel, calX + 110, 33);
  for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
    const dayNum = season * DAYS_PER_SEASON + d + 1;
    const x = calX + d * 52;
    const y = 48;
    const isToday = dayNum === world.day;
    const isPast = dayNum < world.day;
    ctx.fillStyle = isToday ? '#e2725b' : isPast ? '#d8cdb4' : '#fff';
    rr(ctx, x, y, 44, 44, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, x, y, 44, 44, 8);
    ctx.stroke();
    ctx.fillStyle = isToday ? '#fff' : PALETTE.ink;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(String(d + 1), x + 22, y + 28);
  }
  // The message line.
  ctx.font = 'italic 16px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = world.messageKind === 'warn' ? '#a33d1f' : '#4a6741';
  ctx.fillText(world.message, FIELD.width / 2, 114);
}

/** A toolbar button: icon, label and key hint. */
function drawToolButton(ctx, tool, x, y, selected, hovered) {
  ctx.fillStyle = selected ? '#ffe9a8' : hovered ? '#fff3d0' : '#fff';
  rr(ctx, x, y, 62, 62, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? '#e8a91c' : PALETTE.panelEdge;
  ctx.lineWidth = selected ? 3 : 2;
  rr(ctx, x, y, 62, 62, 10);
  ctx.stroke();
  const cx = x + 31;
  const cy = y + 26;
  if (tool.id === 'hoe') {
    ctx.strokeStyle = '#8a5f3c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 10);
    ctx.lineTo(cx + 8, cy - 10);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx + 2, cy - 16, 12, 6);
  } else if (tool.id === 'can') {
    ctx.fillStyle = '#4db2e8';
    rr(ctx, cx - 13, cy - 6, 22, 13, 4);
    ctx.fill();
    ctx.strokeStyle = '#3a90c4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 9, cy - 2);
    ctx.lineTo(cx + 18, cy + 4);
    ctx.stroke();
  } else if (tool.id === 'seeds') {
    ctx.fillStyle = '#e8c87a';
    rr(ctx, cx - 11, cy - 9, 22, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#5da244';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 2, 3, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#c89b62';
    rr(ctx, cx - 13, cy - 4, 26, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#a9804f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 9, Math.PI, 0);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(tool.short, cx, y + 50);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '10px ' + FONT;
  ctx.fillText(`[${tool.key}]`, cx + 22, y + 12);
}

/** The bottom bar: tools, seed shop, harvest basket, End Day. */
function drawBottomBar(ctx, world, view) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, BOTTOM_BAR_Y, FIELD.width, FIELD.height - BOTTOM_BAR_Y);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, BOTTOM_BAR_Y, FIELD.width, 4);

  // Tools.
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('Tools', 24, BOTTOM_BAR_Y + 24);
  TOOLS.forEach((tool, i) => {
    const x = 24 + i * 70;
    const y = BOTTOM_BAR_Y + 32;
    const hovered = view.hoverButton === `tool:${tool.id}`;
    drawToolButton(ctx, tool, x, y, world.gardener.tool === tool.id, hovered);
  });
  ctx.font = '12px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  const tool = TOOLS.find((t) => t.id === world.gardener.tool);
  ctx.fillText(`In hand: ${tool.name} — ${tool.blurb}`, 24, BOTTOM_BAR_Y + 122);
  if (world.gardener.tool === 'seeds') {
    const sel = CROP_BY_ID[world.gardener.seedSel];
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`Planting: ${sel.name} (Q to change)`, 24, BOTTOM_BAR_Y + 142);
  }

  // Seed shop.
  const shopX = 330;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillText('Seed Shop — click a seed to buy', shopX, BOTTOM_BAR_Y + 24);
  CROPS.forEach((crop, i) => {
    const x = shopX + i * 88;
    const y = BOTTOM_BAR_Y + 32;
    const selected = world.gardener.tool === 'seeds' && world.gardener.seedSel === crop.id;
    const hovered = view.hoverButton === `shop:${crop.id}`;
    const afford = world.coins >= crop.seedCost;
    ctx.fillStyle = selected ? '#ffe9a8' : hovered ? '#fff3d0' : '#fff';
    rr(ctx, x, y, 80, 76, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e8a91c' : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 2;
    rr(ctx, x, y, 80, 76, 10);
    ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(x + 40, y + 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(x + 32, y + 12, 5, 3, -0.6, 0, Math.PI * 2);
    ctx.ellipse(x + 48, y + 12, 5, 3, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(crop.name, x + 40, y + 44);
    ctx.fillStyle = afford ? '#4a6741' : '#a33d1f';
    ctx.font = '11px ' + FONT;
    ctx.fillText(`${crop.seedCost}c · own ${world.seeds[crop.id] ?? 0}`, x + 40, y + 60);
  });
  ctx.font = '12px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('Crops grow faster in their favourite season (marked by the season name).', shopX, BOTTOM_BAR_Y + 122);

  // Harvest basket and day controls.
  const bx = 880;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillText('Harvest Basket', bx, BOTTOM_BAR_Y + 24);
  const entries = Object.entries(world.harvest).filter(([, n]) => n > 0);
  if (entries.length === 0) {
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Empty — harvest ripe crops.', bx, BOTTOM_BAR_Y + 52);
  } else {
    entries.slice(0, 3).forEach(([id, n], i) => {
      const crop = CROP_BY_ID[id];
      const y = BOTTOM_BAR_Y + 48 + i * 20;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(bx + 8, y - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '13px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(`${crop.name} × ${n}`, bx + 20, y);
    });
    if (entries.length > 3) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '13px ' + FONT;
      ctx.fillText(`+ ${entries.length - 3} more kind${entries.length - 3 === 1 ? '' : 's'}`, bx, BOTTOM_BAR_Y + 108);
    }
  }
  const value = basketValue(world);
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillStyle = '#4a6741';
  ctx.fillText(`Basket worth ${value}c`, bx, BOTTOM_BAR_Y + 122);

  // Sell and End Day buttons.
  drawActionButton(ctx, 'Sell [B]', bx, BOTTOM_BAR_Y + 128, 96, 30, view.hoverButton === 'sell', value === 0);
  drawActionButton(ctx, 'End Day [Enter]', bx + 106, BOTTOM_BAR_Y + 128, 138, 30, view.hoverButton === 'endday', false);

  // Progress toward the Master Gardener goal.
  const px = 1140;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('Goal progress', px, BOTTOM_BAR_Y + 24);
  ctx.fillStyle = '#fff';
  rr(ctx, px, BOTTOM_BAR_Y + 34, 124, 18, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, px, BOTTOM_BAR_Y + 34, 124, 18, 9);
  ctx.stroke();
  const frac = Math.min(1, world.coins / WIN_COINS);
  ctx.fillStyle = '#e8a91c';
  if (frac > 0) {
    rr(ctx, px + 2, BOTTOM_BAR_Y + 36, Math.max(8, 120 * frac), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '12px ' + FONT;
  ctx.fillText(`${world.coins} / ${WIN_COINS} coins`, px, BOTTOM_BAR_Y + 70);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Master Gardener', px, BOTTOM_BAR_Y + 88);
}

function drawActionButton(ctx, label, x, y, w, h, hovered, disabled) {
  ctx.fillStyle = disabled ? '#e8e0cf' : hovered ? '#ffe9a8' : '#e8a91c';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#c9961a';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = disabled ? '#9a8f78' : PALETTE.ink;
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
}

/** The hovered plot's outline, and what the tool in hand would do there. */
function drawHover(ctx, world, view) {
  const index = view.hoverPlot;
  if (index == null || index < 0) return;
  const r = plotRect(index);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10);
  ctx.stroke();
  ctx.strokeStyle = '#e8a91c';
  ctx.lineWidth = 2;
  rr(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 12);
  ctx.stroke();
}

/** Dim the garden behind an overlay panel. */
function dim(ctx) {
  ctx.fillStyle = 'rgba(40, 30, 16, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 16);
  ctx.stroke();
}

/** The title screen: the game's name, how to play, best score. */
function drawTitle(ctx, world, best) {
  dim(ctx);
  panel(ctx, 340, 130, 600, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 44px ' + FONT;
  ctx.fillText('Sunpetal Acres', 640, 200);
  ctx.font = '18px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('A little garden, four seasons, one big harvest.', 640, 232);
  ctx.font = '16px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  const lines = [
    'Till soil with the Hoe, plant seeds, water every day.',
    'Crops grow only on watered days — rain helps for free.',
    'Harvest when ripe, sell the basket, buy better seeds.',
    `Earn ${WIN_COINS} coins before Winter ends to become a Master Gardener.`,
    '',
    'Move: WASD / arrows · Use tool: Space or click a plot',
    'Tools: 1-4 · Change seed: Q · Sell: B · End day: Enter · Help: H',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 272 + i * 26));
  if (best > 0) {
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = '#4a6741';
    ctx.fillText(`Best harvest so far: ${best} coins`, 640, 272 + lines.length * 26 + 6);
  }
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillStyle = '#e2725b';
  ctx.fillText('Click or press Enter to start', 640, 540);
}

/** The help panel over the garden. */
function drawHelp(ctx) {
  dim(ctx);
  panel(ctx, 380, 150, 520, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 28px ' + FONT;
  ctx.fillText('How to play', 640, 200);
  ctx.font = '16px ' + FONT;
  const lines = [
    '1. Hoe bare soil to till it.',
    '2. Plant a seed from your pouch (3).',
    '3. Water it with the can (2) — every day.',
    '4. Pull weeds with the hoe when they sprout.',
    '5. Harvest ripe crops with the basket (4).',
    '6. Sell the basket (B) and buy better seeds.',
    '7. End the day (Enter) and watch it grow.',
    '',
    'Crops in their favourite season grow 30% faster',
    'and sell for 25% more. Rain waters everything.',
    'Weeds stop growth until you pull them.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 240 + i * 26));
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillStyle = '#e2725b';
  ctx.fillText('Press H or click anywhere to go back', 640, 520);
}

/** The end-of-season screen with the final tally. */
function drawOver(ctx, world) {
  dim(ctx);
  panel(ctx, 340, 150, 600, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 36px ' + FONT;
  ctx.fillText(world.won ? 'Master Gardener!' : "Winter's End", 640, 220);
  ctx.font = '18px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(world.won
    ? `You earned ${world.coins} coins — the garden sings your name.`
    : `You earned ${world.coins} coins of the ${WIN_COINS} needed.`, 640, 258);
  ctx.font = '16px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  const lines = [
    `Final score: ${world.finalScore} coins`,
    `Planted: ${world.stats.planted}  ·  Watered: ${world.stats.watered}`,
    `Harvested: ${world.stats.harvested}  ·  Weeds pulled: ${world.stats.weedsPulled}`,
    `Coins earned selling: ${world.stats.earned}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 300 + i * 28));
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillStyle = '#e2725b';
  ctx.fillText('Press R to plant a new garden', 640, 510);
}

/** Draw the whole game for one frame. */
export function drawGame(ctx, world, view) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawBackdrop(ctx, world, view.time);
  drawFence(ctx);
  for (let i = 0; i < world.plots.length; i += 1) drawPlot(ctx, world, i, view.time);
  drawHover(ctx, world, view);
  drawGardener(ctx, world, view);
  drawTopBar(ctx, world);
  drawBottomBar(ctx, world, view);
  if (view.screen === 'title') drawTitle(ctx, world, view.best);
  else if (view.screen === 'help') drawHelp(ctx);
  else if (view.screen === 'over') drawOver(ctx, world);
}

/** Which bottom-bar button, if any, sits under a field point. */
export function buttonAt(x, y) {
  if (y < BOTTOM_BAR_Y) return null;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const bx = 24 + i * 70;
    const by = BOTTOM_BAR_Y + 32;
    if (x >= bx && x < bx + 62 && y >= by && y < by + 62) return `tool:${TOOLS[i].id}`;
  }
  for (let i = 0; i < CROPS.length; i += 1) {
    const bx = 330 + i * 88;
    const by = BOTTOM_BAR_Y + 32;
    if (x >= bx && x < bx + 80 && y >= by && y < by + 76) return `shop:${CROPS[i].id}`;
  }
  if (x >= 880 && x < 976 && y >= BOTTOM_BAR_Y + 128 && y < BOTTOM_BAR_Y + 158) return 'sell';
  if (x >= 986 && x < 1124 && y >= BOTTOM_BAR_Y + 128 && y < BOTTOM_BAR_Y + 158) return 'endday';
  return null;
}
