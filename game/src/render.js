// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. The sky changes with the hour of
// the day (dawn pink, noon blue, dusk orange), the water holds swimming fish, the dock
// and angler stand on the left, the line runs from the rod tip to the bobber, and the
// interface stays at the edges: coins, clock and weather on top, the day's catch log
// on the right, the tension meter beside the fight, the shop as an overlay.

import { CAST, FIELD, FONT, PALETTE, SHOP, SPOTS } from './config.js';
import { fishLengthPx } from './fish.js';
import { PHASE_AIM, PHASE_CAUGHT, PHASE_CAST, PHASE_FIGHT, PHASE_WAIT, spotAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SKY_KEYS = [
  { hour: 6, top: '#f7b267', mid: '#f4845f', low: '#e8a87c' },
  { hour: 9, top: '#7ec8e3', mid: '#a8d8ea', low: '#cfeef2' },
  { hour: 12, top: '#4aa8dd', mid: '#8fd0ee', low: '#cfeef2' },
  { hour: 15, top: '#5aa9d6', mid: '#9fd0e8', low: '#e8d9a8' },
  { hour: 17, top: '#e8915a', mid: '#f2a65a', low: '#f7c873' },
  { hour: 18, top: '#5a4a72', mid: '#c96f4a', low: '#e89a5a' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function skyAt(hour) {
  let before = SKY_KEYS[0];
  let after = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i += 1) {
    if (hour >= SKY_KEYS[i].hour && hour <= SKY_KEYS[i + 1].hour) {
      before = SKY_KEYS[i];
      after = SKY_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, after.hour - before.hour);
  const t = Math.min(1, Math.max(0, (hour - before.hour) / span));
  return { top: mix(before.top, after.top, t), mid: mix(before.mid, after.mid, t), low: mix(before.low, after.low, t) };
}

function clockText(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function weatherLabel(weather) {
  return weather === 'clear' ? 'Clear sky' : weather === 'clouds' ? 'Cloudy' : 'Rain';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawFishShape(x, y, length, color, belly, dir, wiggle) {
    const h = length * 0.36;
    context.save();
    context.translate(x, y);
    context.scale(dir, 1);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(0, 0, length / 2, h / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(-length / 2 + 2, 0);
    context.lineTo(-length / 2 - length * 0.28, -h / 2 - wiggle);
    context.lineTo(-length / 2 - length * 0.28, h / 2 + wiggle);
    context.closePath();
    context.fill();
    context.fillStyle = belly;
    context.beginPath();
    context.ellipse(length * 0.05, h * 0.22, length * 0.32, h * 0.22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#10181d';
    context.beginPath();
    context.arc(length * 0.3, -h * 0.08, Math.max(2, length * 0.05), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSkyWater(state) {
    const sky = skyAt(state.dayHour);
    const grad = context.createLinearGradient(0, 0, 0, FIELD.waterY);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.6, sky.mid);
    grad.addColorStop(1, sky.low);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.waterY);
    // Sun or low evening sun.
    const sunT = (state.dayHour - 6) / 12;
    const sunX = 180 + sunT * 920;
    const sunY = 210 - Math.sin(sunT * Math.PI) * 130;
    context.fillStyle = state.dayHour >= 17 ? '#ffb347' : '#fff3c4';
    context.beginPath();
    context.arc(sunX, sunY, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.beginPath();
    context.arc(sunX, sunY, 48, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((state.elapsed * (6 + i * 3) + i * 430) % 1500) - 120;
      const cy = 70 + i * 55;
      context.beginPath();
      context.ellipse(cx, cy, 70, 18, 0, 0, Math.PI * 2);
      context.ellipse(cx + 40, cy + 6, 50, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Water.
    const water = context.createLinearGradient(0, FIELD.waterY, 0, FIELD.height);
    water.addColorStop(0, PALETTE.waterShallow);
    water.addColorStop(1, PALETTE.waterDeep);
    context.fillStyle = water;
    context.fillRect(0, FIELD.waterY, FIELD.width, FIELD.height - FIELD.waterY);
    // Sun glitter on the water.
    context.fillStyle = 'rgba(255,240,180,0.35)';
    for (let i = 0; i < 14; i += 1) {
      const gx = sunX - 120 + ((i * 37 + state.elapsed * 20) % 260);
      const gy = FIELD.waterY + 12 + ((i * 53) % 90);
      context.fillRect(gx, gy, 26 - (i % 3) * 6, 2);
    }
    // Wave lines.
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 2;
    for (let row = 0; row < 5; row += 1) {
      const wy = FIELD.waterY + 26 + row * 72;
      context.beginPath();
      for (let x = 0; x <= FIELD.width; x += 40) {
        const y = wy + Math.sin(x * 0.02 + state.elapsed * 1.4 + row * 2) * 4;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    // Swimming fish below the surface.
    for (const swimmer of state.swimmers) {
      context.globalAlpha = 0.55;
      drawFishShape(swimmer.x, swimmer.y, swimmer.size, swimmer.hue < 0.5 ? '#3f7d8c' : '#5a8a5a', '#9fc4c9', swimmer.dir, Math.sin(state.elapsed * 6 + swimmer.x * 0.05) * 3);
      context.globalAlpha = 1;
    }
    // Rain.
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(200,220,255,0.5)';
      context.lineWidth = 1;
      for (const drop of state.rainDrops) {
        context.beginPath();
        context.moveTo(drop.x, drop.y);
        context.lineTo(drop.x - 4, drop.y + 14);
        context.stroke();
      }
    }
  }

  function drawDockAndAngler(state) {
    // Wooden dock.
    context.fillStyle = PALETTE.dockDark;
    context.fillRect(0, FIELD.dockTop, FIELD.dockEndX, 14);
    context.fillStyle = PALETTE.dock;
    for (let i = 0; i < 6; i += 1) {
      context.fillRect(8 + i * 52, FIELD.dockTop - 6, 46, 12);
    }
    context.fillStyle = PALETTE.dockDark;
    context.fillRect(40, FIELD.dockTop + 14, 12, FIELD.height - FIELD.dockTop - 14);
    context.fillRect(260, FIELD.dockTop + 14, 12, FIELD.height - FIELD.dockTop - 14);
    // Tackle box and bucket.
    context.fillStyle = '#c94f3d';
    context.fillRect(96, FIELD.dockTop - 26, 44, 20);
    context.fillStyle = '#3d6e8c';
    context.beginPath();
    context.arc(252, FIELD.dockTop - 12, 14, 0, Math.PI * 2);
    context.fill();
    // Angler: hat, shirt, rod. Rod tip is where the line starts.
    const ax = 185;
    const ay = FIELD.dockTop - 6;
    const leaning = state.phase === PHASE_FIGHT ? -6 : state.charging ? 4 : 0;
    context.fillStyle = '#2e4a5e';
    context.fillRect(ax - 14, ay - 62, 28, 44);
    context.fillStyle = '#e8b98a';
    context.beginPath();
    context.arc(ax, ay - 72, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9a227';
    context.beginPath();
    context.ellipse(ax, ay - 80, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#22303a';
    context.fillRect(ax - 12, ay - 20, 10, 20);
    context.fillRect(ax + 4, ay - 20, 10, 20);
    // Rod.
    const tipX = ax + 96 + leaning;
    const tipY = ay - 108;
    context.strokeStyle = '#4a3220';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(ax + 8, ay - 46);
    context.lineTo(tipX, tipY);
    context.stroke();
    return { tipX, tipY };
  }

  function drawLineAndBobber(state, tip) {
    if (state.phase === PHASE_AIM) {
      // Idle line hangs from the rod tip, swaying gently.
      context.strokeStyle = PALETTE.line;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(tip.tipX, tip.tipY);
      context.quadraticCurveTo(tip.tipX + 30, tip.tipY + 60, tip.tipX + 10 + Math.sin(state.elapsed * 1.2) * 6, tip.tipY + 96);
      context.stroke();
      return;
    }
    const bob = state.bobber;
    const bx = bob.x;
    const by = bob.y;
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(tip.tipX, tip.tipY);
    const midX = (tip.tipX + bx) / 2;
    const midY = Math.min(tip.tipY, by) - 18 - (state.phase === PHASE_FIGHT ? 0 : 26);
    context.quadraticCurveTo(midX, midY, bx, by);
    context.stroke();
    // Bobber.
    const dip = state.nibble > 0 ? state.nibble * 5 : 0;
    const flash = state.biteWindow > 0 && Math.floor(state.elapsed * 8) % 2 === 0;
    context.fillStyle = flash ? '#ffe14d' : '#e5534b';
    context.beginPath();
    context.arc(bx, by - dip, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f4efe4';
    context.fillRect(bx - 2, by - dip - 16, 4, 10);
    // Ripples around the bobber.
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 2;
    const ripple = (state.elapsed * 30) % 26;
    context.beginPath();
    context.ellipse(bx, by + 2, 10 + ripple, 4 + ripple * 0.3, 0, 0, Math.PI * 2);
    context.stroke();
    // The hooked fish, thrashing just under the bobber.
    if (state.phase === PHASE_FIGHT && state.fish) {
      const fish = state.fish;
      drawFishShape(fish.x ?? bx, fish.y ?? FIELD.waterY + 60, fishLengthPx(fish.weightKg), fish.species.color, fish.species.belly, state.runDir, Math.sin(state.elapsed * 18) * 6);
    }
    // Cast power arc hint while charging.
    if (state.charging) {
      const reach = CAST.minX + state.power * (CAST.maxX - CAST.minX);
      context.strokeStyle = 'rgba(242,201,76,0.8)';
      context.setLineDash([6, 6]);
      context.beginPath();
      context.moveTo(tip.tipX, tip.tipY);
      context.quadraticCurveTo((tip.tipX + reach) / 2, tip.tipY - 90, reach, FIELD.waterY + 6);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawHud(state, best) {
    context.fillStyle = 'rgba(10,24,32,0.72)';
    roundRect(16, 12, 560, 52, 10);
    context.fill();
    text('STILLWATER LAKE', 32, 32, 15, PALETTE.gold, 'left');
    text(`${clockText(state.dayHour)}  •  ${weatherLabel(state.weather)}`, 32, 54, 15, PALETTE.text, 'left');
    text(`Coins  ${state.coins}`, 300, 34, 22, PALETTE.gold, 'left');
    text(`Day total  ${state.totalValue} coins`, 300, 54, 14, PALETTE.muted, 'left');
    text(`Catches  ${state.stats.caught}`, 470, 34, 18, PALETTE.text, 'left');
    if (state.combo >= 2) text(`Combo x${state.combo}`, 470, 54, 15, '#ff9d5c', 'left');
    // Day progress bar.
    const dayT = (state.dayHour - 6) / 12;
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(600, 30, 180, 8);
    context.fillStyle = PALETTE.gold;
    context.fillRect(600, 30, 180 * dayT, 8);
    text('06:00', 600, 56, 12, PALETTE.muted, 'left');
    text('18:00', 780, 56, 12, PALETTE.muted, 'right');
    text(`Best day ${best}`, 800, 34, 15, PALETTE.muted, 'left');
    text('B shop  •  P pause  •  M mute', 800, 54, 13, PALETTE.muted, 'left');
  }

  function drawLog(state) {
    const x = 1000;
    const y = 84;
    const w = 264;
    context.fillStyle = 'rgba(10,24,32,0.72)';
    roundRect(x, y, w, 300, 10);
    context.fill();
    text("TODAY'S CATCH LOG", x + 16, y + 28, 15, PALETTE.gold, 'left');
    text(`Day's worth: ${state.totalValue} coins`, x + 16, y + 52, 14, PALETTE.text, 'left');
    if (state.catches.length === 0) {
      text('No catches yet.', x + 16, y + 84, 14, PALETTE.muted, 'left');
      text('Cast out and watch', x + 16, y + 106, 14, PALETTE.muted, 'left');
      text('the bobber!', x + 16, y + 128, 14, PALETTE.muted, 'left');
    } else {
      const shown = state.catches.slice(0, 7);
      for (let i = 0; i < shown.length; i += 1) {
        const entry = shown[i];
        const line = `${entry.name}  ${entry.weightKg.toFixed(1)}kg  +${entry.value}`;
        text(line, x + 16, y + 84 + i * 26, 14, i === 0 ? PALETTE.text : PALETTE.muted, 'left');
      }
    }
    text('Spots: Shallows | Mid-Lake | Deep Drop', x + 16, y + 276, 12, PALETTE.muted, 'left');
  }

  function drawSpotLabels(state) {
    context.textBaseline = 'alphabetic';
    for (const spot of SPOTS) {
      const cx = (spot.minX + spot.maxX) / 2;
      const active = state.phase !== PHASE_AIM && state.bobber.tx >= spot.minX && state.bobber.tx < spot.maxX;
      text(spot.name, cx, FIELD.waterY + 26, 13, active ? PALETTE.gold : 'rgba(255,255,255,0.45)', 'center');
    }
  }

  function drawTension(state) {
    if (state.phase !== PHASE_FIGHT || !state.fish) return;
    const x = 60;
    const y = 120;
    const h = 300;
    context.fillStyle = 'rgba(10,24,32,0.72)';
    roundRect(x - 14, y - 34, 64, h + 66, 10);
    context.fill();
    text('TENSION', x + 18, y - 12, 13, PALETTE.text, 'center');
    // Green / yellow / red zones.
    context.fillStyle = '#58c98a';
    context.fillRect(x, y + h * 0.35, 36, h * 0.65);
    context.fillStyle = '#f2c94c';
    context.fillRect(x, y + h * 0.12, 36, h * 0.23);
    context.fillStyle = '#e5534b';
    context.fillRect(x, y, 36, h * 0.12);
    // Marker.
    const my = y + h * (1 - state.tension);
    context.fillStyle = '#10181d';
    context.fillRect(x - 6, my - 4, 48, 8);
    context.fillStyle = '#ffffff';
    context.fillRect(x - 6, my - 2, 48, 4);
    text('Hold to reel —', x + 18, y + h + 22, 12, PALETTE.text, 'center');
    text('follow the fish!', x + 18, y + h + 40, 12, PALETTE.text, 'center');
    const fish = state.fish;
    text(`${fish.species.name}`, 640, 108, 24, PALETTE.text, 'center');
    text(`${fish.weightKg.toFixed(1)} kg  •  ${fish.species.rarity}  •  line ${Math.max(0, Math.ceil(state.lineOut))}m`, 640, 134, 15, PALETTE.gold, 'center');
    // Reel-in progress bar.
    const progress = 1 - state.lineOut / 100;
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(440, 146, 400, 10);
    context.fillStyle = PALETTE.ok;
    context.fillRect(440, 146, 400 * Math.max(0, Math.min(1, progress)), 10);
    if (state.tension >= 0.92) text('TOO TIGHT — LET GO!', 640, 180, 20, '#ff6b5e', 'center');
    else if (state.tension <= 0.12) text('TOO SLACK — REEL!', 640, 180, 20, '#ff9d5c', 'center');
  }

  function drawPrompt(state) {
    let prompt = '';
    if (state.phase === PHASE_AIM) prompt = state.charging ? `Power ${Math.round(state.power * 100)}% — release to cast!` : 'Hold SPACE or click to charge a cast — aim with the mouse';
    else if (state.phase === PHASE_CAST) prompt = 'It flies…';
    else if (state.phase === PHASE_WAIT) {
      if (state.biteWindow > 0) prompt = 'BITE! Press SPACE or click NOW to hook it!';
      else if (state.nibble > 0) prompt = 'Something is nibbling… get ready…';
      else prompt = `Waiting in the ${spotAt(state.bobber.tx).name}…`;
    }
    if (!prompt) return;
    const flashing = state.biteWindow > 0 && Math.floor(state.elapsed * 6) % 2 === 0;
    context.fillStyle = 'rgba(10,24,32,0.72)';
    const w = 640;
    roundRect((FIELD.width - w) / 2, 648, w, 44, 10);
    context.fill();
    text(prompt, FIELD.width / 2, 677, 20, state.biteWindow > 0 ? (flashing ? '#ffe14d' : '#ff6b5e') : PALETTE.text, 'center');
  }

  function drawMessage(state) {
    if (!state.message) return;
    text(state.message, FIELD.width / 2, 620, 22, PALETTE.gold, 'center');
  }

  function drawCaught(state) {
    const entry = state.lastCatch;
    if (!entry) return;
    context.fillStyle = 'rgba(10,24,32,0.82)';
    roundRect(390, 220, 500, 220, 14);
    context.fill();
    text('CAUGHT!', 640, 272, 40, PALETTE.gold, 'center');
    text(entry.name, 640, 316, 28, PALETTE.text, 'center');
    text(`${entry.rarity}  •  ${entry.weightKg.toFixed(1)} kg  •  ${entry.spot}`, 640, 348, 17, PALETTE.muted, 'center');
    text(`+${entry.value} coins`, 640, 388, 26, PALETTE.gold, 'center');
    if (entry.weightKg >= state.stats.biggestKg && state.stats.caught >= 1) text('Biggest of the day so far!', 640, 416, 15, '#ff9d5c', 'center');
  }

  function drawShop(state) {
    context.fillStyle = 'rgba(6,14,20,0.78)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panelSolid;
    roundRect(340, 130, 600, 440, 14);
    context.fill();
    text('TACKLE SHOP', 640, 186, 36, PALETTE.gold, 'center');
    text(`Your coins: ${state.coins}`, 640, 218, 18, PALETTE.text, 'center');
    for (let i = 0; i < SHOP.length; i += 1) {
      const item = SHOP[i];
      const level = item.id === 'rod' ? state.rodLevel : item.id === 'reel' ? state.reelLevel : state.baitLevel;
      const y = 260 + i * 96;
      context.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(380, y, 520, 78, 10);
      context.fill();
      text(`${i + 1}. ${item.name}  —  Lv ${level}/2`, 400, y + 30, 20, PALETTE.text, 'left');
      text(item.desc, 400, y + 58, 15, PALETTE.muted, 'left');
      if (level >= item.costs.length) text('MAXED', 860, y + 40, 18, PALETTE.ok, 'right');
      else text(`${item.costs[level]} coins`, 860, y + 40, 18, state.coins >= item.costs[level] ? PALETTE.gold : PALETTE.muted, 'right');
    }
    text('Press 1 / 2 / 3 to buy,  B or Esc to close', 640, 548, 17, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10,24,32,0.88)';
    roundRect(x, y, width, height, 14);
    context.fill();
    text(title, FIELD.width / 2, y + 70, 44, PALETTE.gold, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.text, 'center');
  }

  /** Paint one frame: sky, water, dock, line, HUD, log and the panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSkyWater(state);
    const tip = drawDockAndAngler(state);
    drawLineAndBobber(state, tip);
    drawSpotLabels(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('STILLWATER', [
        'A day of fishing on Stillwater Lake.',
        'Cast, wait for the bite, and reel it in —',
        'keep the tension out of the red or the line snaps.',
        'Dawn trout, dusk catfish, rain brings the legends.',
      ], 'Press Space or click to start the day');
      return;
    }
    drawHud(state, best);
    drawLog(state);
    drawTension(state);
    drawPrompt(state);
    drawMessage(state);
    if (state.phase === PHASE_CAUGHT) drawCaught(state);
    if (state.shopOpen) drawShop(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The fish will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `Catches: ${state.stats.caught}   •   Lost: ${state.stats.lost}`,
        `Biggest fish: ${state.stats.biggestKg.toFixed(1)} kg   •   Best combo x${state.bestCombo}`,
        `The day was worth ${state.totalValue} coins.`,
      ];
      if (state.catches.length > 0) lines.push(`Best catch: ${state.catches.slice().sort((a, b) => b.value - a.value)[0].name} (+${state.catches.slice().sort((a, b) => b.value - a.value)[0].value})`);
      drawPanel("The day is done", lines, 'Press Space or click to fish another day');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
