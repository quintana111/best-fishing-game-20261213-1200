// The screenshot scenes behind ?shot=start|play|shop|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (charge a strong cast, strike on the bite, reel when the tension is safe
// and let go when it climbs, steer with the running fish), so the frame is what a
// real game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_DAY_OVER, PHASE_AIM, PHASE_FIGHT, PHASE_WAIT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Aim the cast at the deep drop, where the big fish live. */
function autopilot(world, dt) {
  const state = world.state;
  if (state.phase === PHASE_AIM) {
    if (!state.charging) world.startCharge();
    else if (state.power >= 0.85) world.releaseCast(1050);
    return { direction: 0, reel: false };
  }
  if (state.phase === PHASE_WAIT) {
    if (state.biteWindow > 0) world.hook();
    return { direction: 0, reel: false };
  }
  if (state.phase === PHASE_FIGHT) {
    const safe = state.tension < 0.72;
    return { direction: state.runDir, reel: safe };
  }
  return { direction: 0, reel: false };
}

/** Step the world with the autopilot until `test` is true or the step budget runs out. */
function runUntil(world, test, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    const ctl = autopilot(world, STEP);
    world.step(STEP, ctl, false);
    if (test(world.state)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Cast, hook a fish and fight it halfway in: line, tension meter, fish and log.
    runUntil(world, (state) => state.phase === PHASE_FIGHT, 60 * 40);
    for (let i = 0; i < 60 * 6; i += 1) {
      const ctl = autopilot(world, STEP);
      world.step(STEP, ctl, false);
      if (world.state.phase !== PHASE_FIGHT) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'shop') {
    // Land one catch first so the log and the coins are real, then open the shop.
    runUntil(world, (state) => state.stats.caught >= 1, 60 * 120);
    world.state.coins = Math.max(world.state.coins, 95);
    world.state.shopOpen = true;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Fish the whole day out on autopilot, then show the day's summary.
    for (let i = 0; i < 60 * 400; i += 1) {
      const ctl = autopilot(world, STEP);
      const events = world.step(STEP, ctl, false);
      if (events & EVENT_DAY_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.totalValue };
  }
  for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { direction: 0, reel: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
