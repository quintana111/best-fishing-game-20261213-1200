// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and day over, with the
// tackle shop as an overlay on play. Holding Space (or the pointer) charges a cast and
// releases it; the same hold reels a hooked fish in.
//
// ?seed=N fixes the day's fish and weather. ?shot=start|play|shop|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BITE, EVENT_CAUGHT, EVENT_DAY_OVER, EVENT_LOST, EVENT_SNAP, EVENT_SPLASH, PHASE_AIM, PHASE_FIGHT, PHASE_WAIT } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SHOP, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best day then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wasReelHeld = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function startDay() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('A new day on Stillwater Lake. Hold Space to charge a cast.');
  }

  function endDay() {
    screen = SCREEN_OVER;
    if (world.state.totalValue > best) {
      best = world.state.totalValue;
      saveBest(best);
    }
    announce(`The day is done. ${world.state.stats.caught} catches, worth ${world.state.totalValue} coins. Best day ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_SPLASH) audio.splash();
    if (events & EVENT_BITE) {
      audio.bite();
      announce('Bite! Press Space now!');
    }
    if (events & EVENT_CAUGHT) {
      const entry = world.state.lastCatch;
      audio.catchFanfare(entry && (entry.rarity === 'Rare' || entry.rarity === 'Legendary'));
      audio.coin();
      announce(`Caught a ${entry.name}, ${entry.weightKg.toFixed(1)} kilograms, worth ${entry.value} coins.`);
    }
    if (events & EVENT_SNAP) audio.snap();
    else if (events & EVENT_LOST) audio.escape();
    if (events & EVENT_DAY_OVER) endDay();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        audio.ensure();
        startDay();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // Playing.
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_SHOP) {
      audio.ensure();
      world.state.shopOpen = !world.state.shopOpen;
      audio.click();
      return;
    }
    if (world.state.shopOpen) return;
    if (actions & ACTION_CONFIRM) {
      audio.ensure();
      if (world.state.phase === PHASE_WAIT) {
        const hooked = world.hook();
        if (hooked === 1) audio.plip();
      }
    }
  }

  function handleShopKeys(event) {
    if (screen !== SCREEN_PLAY || !world.state.shopOpen) return;
    const index = ['Digit1', 'Digit2', 'Digit3'].indexOf(event.code);
    if (index === -1) return;
    const ids = ['rod', 'reel', 'bait'];
    if (world.buy(ids[index])) {
      audio.buy();
      announce('Upgrade bought.');
    } else {
      audio.click();
    }
  }
  window.addEventListener('keydown', handleShopKeys);

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { direction: 0, reel: false }, true);
      return;
    }
    const reelHeld = input.reelHeld();
    const aim = input.aim();
    // Charging a cast: hold starts it, release throws it.
    if (world.state.phase === PHASE_AIM && !world.state.shopOpen) {
      if (reelHeld && !wasReelHeld) {
        audio.ensure();
        world.startCharge();
      } else if (!reelHeld && wasReelHeld && world.state.charging) {
        world.releaseCast(aim.x);
        audio.plip();
      }
    }
    wasReelHeld = reelHeld;
    const events = world.step(STEP, { direction: input.direction(), reel: reelHeld }, false);
    if (world.state.phase === PHASE_FIGHT && reelHeld) audio.reelTick(performance.now());
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the day run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Stillwater. Press Space or click to start the day.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
