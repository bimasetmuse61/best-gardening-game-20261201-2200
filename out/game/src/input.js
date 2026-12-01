// Sunpetal Acres: keyboard and mouse input. Keys move the gardener and
// pick tools; the mouse clicks plots and the toolbar. All coordinates are
// converted into the game's fixed 1280x720 field before anyone uses them.
import { FIELD } from './config.js';

/**
 * Wire up input on `canvas`. `hooks` is what the game does with input:
 * onMove(dx, dy) each frame the keys are held, onUsePlot(index),
 * onSelectTool(id), onCycleSeed(dir), onEndDay(), onSell(), onToggleHelp(),
 * onStart(), onRestart(), onShopBuy(cropId), onHover(x, y).
 * Returns an object with `update(dt)` (called every frame) and `fieldPoint`
 * (the last mouse position in field coordinates).
 */
export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function updateTransform() {
    const rect = canvas.getBoundingClientRect();
    scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    offsetX = (rect.width - FIELD.width * scale) / 2;
    offsetY = (rect.height - FIELD.height * scale) / 2;
  }

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === '1') hooks.onSelectTool('hoe');
    else if (key === '2') hooks.onSelectTool('can');
    else if (key === '3') hooks.onSelectTool('seeds');
    else if (key === '4') hooks.onSelectTool('basket');
    else if (key === 'q') hooks.onCycleSeed(1);
    else if (key === 'e' && event.shiftKey) hooks.onCycleSeed(-1);
    else if (key === ' ') hooks.onUseNearest();
    else if (key === 'Enter') hooks.onEndDay();
    else if (key === 'b') hooks.onSell();
    else if (key === 'h') hooks.onToggleHelp();
    else if (key === 'm') hooks.onToggleMute();
    else if (key === 'r') hooks.onRestart();
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    hooks.onHover(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    updateTransform();
    const p = toField(event.clientX, event.clientY);
    hooks.onClick(p.x, p.y, event.button);
  });
  window.addEventListener('resize', updateTransform);
  updateTransform();

  return {
    mouse,
    update(dt) {
      let dx = 0;
      let dy = 0;
      if (keys.has('ArrowLeft') || keys.has('a')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('w')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) dy += 1;
      if (dx !== 0 || dy !== 0) hooks.onMove(dx, dy, dt);
    },
  };
}
