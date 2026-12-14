// The game's rules and state, with no drawing and no browser in it: the angler on the
// dock, the cast, the wait for a bite, the fight on the line, the catch, the day clock
// from 06:00 to 18:00, the weather, the shop and the day's log. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except one log entry per catch.

import { BITE, CAST, DAY_END_HOUR, DAY_SECONDS, DAY_START_HOUR, FIELD, FIGHT, SHOP, SPOTS } from './config.js';
import { pickSpecies, rollCatch } from './fish.js';

export const PHASE_AIM = 'aim';
export const PHASE_CAST = 'cast';
export const PHASE_WAIT = 'wait';
export const PHASE_FIGHT = 'fight';
export const PHASE_CAUGHT = 'caught';

export const EVENT_BITE = 1;
export const EVENT_CAUGHT = 2;
export const EVENT_LOST = 4;
export const EVENT_SPLASH = 8;
export const EVENT_DAY_OVER = 16;
export const EVENT_BUY = 32;
export const EVENT_SNAP = 64;

const WEATHERS = ['clear', 'clouds', 'rain'];

export function spotAt(x) {
  for (const spot of SPOTS) if (x >= spot.minX && x < spot.maxX) return spot;
  return SPOTS[SPOTS.length - 1];
}

export function createWorld(random) {
  const swimmers = [];
  for (let i = 0; i < 9; i += 1) {
    swimmers.push({ x: 0, y: 0, dir: 1, speed: 0, size: 0, hue: 0 });
  }
  const state = {
    phase: PHASE_AIM,
    elapsed: 0,
    dayHour: DAY_START_HOUR,
    weather: 'clear',
    weatherTimer: 55,
    power: 0,
    charging: false,
    castT: 0,
    castFrom: { x: 0, y: 0 },
    castTo: { x: 0, y: 0 },
    bobber: { x: 800, y: FIELD.waterY + 6, tx: 800, bob: 0 },
    waitTimer: 0,
    biteWindow: 0,
    nibble: 0,
    fish: null,
    tension: 0,
    lineOut: FIGHT.lineOutStart,
    snapTimer: 0,
    slackTimer: 0,
    runTimer: 0,
    runDir: 1,
    caughtTimer: 0,
    lastCatch: null,
    coins: 0,
    totalValue: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    catches: [],
    rodLevel: 0,
    reelLevel: 0,
    baitLevel: 0,
    shopOpen: false,
    message: '',
    messageTimer: 0,
    dayOver: false,
    stats: { casts: 0, caught: 0, lost: 0, biggestKg: 0 },
    swimmers,
    rainDrops: [],
  };
  for (let i = 0; i < 40; i += 1) state.rainDrops.push({ x: random() * FIELD.width, y: random() * FIELD.height, speed: 500 + random() * 300 });

  function reset() {
    state.phase = PHASE_AIM;
    state.elapsed = 0;
    state.dayHour = DAY_START_HOUR;
    state.weather = 'clear';
    state.weatherTimer = 55;
    state.power = 0;
    state.charging = false;
    state.castT = 0;
    state.bobber.x = 800;
    state.bobber.tx = 800;
    state.waitTimer = 0;
    state.biteWindow = 0;
    state.nibble = 0;
    state.fish = null;
    state.tension = 0;
    state.lineOut = FIGHT.lineOutStart;
    state.snapTimer = 0;
    state.slackTimer = 0;
    state.caughtTimer = 0;
    state.lastCatch = null;
    state.coins = 0;
    state.totalValue = 0;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.catches.length = 0;
    state.rodLevel = 0;
    state.reelLevel = 0;
    state.baitLevel = 0;
    state.shopOpen = false;
    state.message = '';
    state.messageTimer = 0;
    state.dayOver = false;
    state.stats.casts = 0;
    state.stats.caught = 0;
    state.stats.lost = 0;
    state.stats.biggestKg = 0;
    for (let i = 0; i < swimmers.length; i += 1) {
      const swimmer = swimmers[i];
      swimmer.x = 380 + random() * 820;
      swimmer.y = FIELD.waterY + 40 + random() * 320;
      swimmer.dir = random() < 0.5 ? -1 : 1;
      swimmer.speed = 12 + random() * 26;
      swimmer.size = 16 + random() * 26;
      swimmer.hue = random();
    }
  }

  function say(text, seconds) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function nextWeather() {
    const roll = random();
    state.weather = roll < 0.55 ? 'clear' : roll < 0.85 ? 'clouds' : 'rain';
    state.weatherTimer = 45 + random() * 30;
  }

  function biteDelay() {
    const base = BITE.min + random() * (BITE.max - BITE.min);
    const baitFactor = 1 - 0.15 * state.baitLevel;
    const weatherFactor = state.weather === 'rain' ? 1.3 : state.weather === 'clouds' ? 1.1 : 1;
    const spot = spotAt(state.bobber.tx);
    const depthFactor = spot.depth === 3 ? 1.25 : 1;
    return base * baitFactor * weatherFactor * depthFactor;
  }

  /** Begin charging a cast; the power climbs while the button is held. */
  function startCharge() {
    if (state.phase !== PHASE_AIM || state.shopOpen) return;
    state.charging = true;
    state.power = 0;
  }

  /** Release the cast: the bobber flies to the aimed spot, further with more power. */
  function releaseCast(aimX) {
    if (state.phase !== PHASE_AIM || !state.charging) return 0;
    state.charging = false;
    const reach = CAST.minX + state.power * (CAST.maxX - CAST.minX);
    const rodBonus = state.rodLevel * 60;
    const targetX = Math.min(CAST.maxX, Math.max(CAST.minX, Math.min(aimX, reach + rodBonus)));
    state.castFrom.x = 190;
    state.castFrom.y = 210;
    state.castTo.x = targetX;
    state.castTo.y = FIELD.waterY + 6;
    state.bobber.tx = targetX;
    state.castT = 0;
    state.phase = PHASE_CAST;
    state.stats.casts += 1;
    return 1;
  }

  /** Strike while the bite window is open; too early or too late and the fish is gone. */
  function hook() {
    if (state.phase !== PHASE_WAIT) return 0;
    if (state.biteWindow > 0 && state.fish) {
      state.phase = PHASE_FIGHT;
      state.lineOut = FIGHT.lineOutStart;
      state.tension = 0.3;
      state.snapTimer = 0;
      state.slackTimer = 0;
      state.runTimer = 0.8 + random() * 1.2;
      state.runDir = random() < 0.5 ? -1 : 1;
      return 1;
    }
    state.fish = null;
    state.biteWindow = 0;
    state.nibble = 0;
    state.phase = PHASE_AIM;
    say('Too slow — it stole the bait.', 2);
    return -1;
  }

  /** Buy one shop upgrade with the day's coins; returns true when it was bought. */
  function buy(itemId) {
    const item = SHOP.find((entry) => entry.id === itemId);
    if (!item) return false;
    const level = itemId === 'rod' ? state.rodLevel : itemId === 'reel' ? state.reelLevel : state.baitLevel;
    if (level >= item.costs.length) return false;
    const cost = item.costs[level];
    if (state.coins < cost) return false;
    state.coins -= cost;
    if (itemId === 'rod') state.rodLevel += 1;
    else if (itemId === 'reel') state.reelLevel += 1;
    else state.baitLevel += 1;
    say(`${item.name} upgraded!`, 2);
    return true;
  }

  function loseFish(reason) {
    state.stats.lost += 1;
    state.combo = 0;
    state.fish = null;
    state.tension = 0;
    state.phase = PHASE_AIM;
    say(reason, 2.5);
  }

  function landFish() {
    const caught = state.fish;
    const multiplier = 1 + 0.1 * state.combo;
    const value = Math.round(caught.baseValue * multiplier);
    state.coins += value;
    state.totalValue += value;
    state.score += value + 10;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.stats.caught += 1;
    state.stats.biggestKg = Math.max(state.stats.biggestKg, caught.weightKg);
    const entry = {
      name: caught.species.name,
      rarity: caught.species.rarity,
      weightKg: caught.weightKg,
      value,
      hour: state.dayHour,
      spot: spotAt(state.bobber.tx).name,
    };
    state.catches.unshift(entry);
    if (state.catches.length > 24) state.catches.pop();
    state.lastCatch = entry;
    state.fish = null;
    state.tension = 0;
    state.caughtTimer = 2.6;
    state.phase = PHASE_CAUGHT;
    return value;
  }

  /**
   * One fixed step. `ctl` carries the steering direction (-1/0/1, to follow a running
   * fish), whether the reel is held, and the cast aim. With `harmless` set (the title
   * screen's backdrop) the lake just lives: fish swim, the clock holds at dawn.
   */
  function step(dt, ctl, harmless) {
    let events = 0;
    if (harmless) {
      state.elapsed += dt;
      for (const swimmer of swimmers) {
        swimmer.x += swimmer.dir * swimmer.speed * dt;
        if (swimmer.x < 360) swimmer.dir = 1;
        if (swimmer.x > 1240) swimmer.dir = -1;
      }
      state.bobber.bob += dt;
      return 0;
    }
    if (state.dayOver) return 0;

    state.elapsed += dt;
    state.dayHour = DAY_START_HOUR + (state.elapsed / DAY_SECONDS) * (DAY_END_HOUR - DAY_START_HOUR);
    if (state.dayHour >= DAY_END_HOUR) {
      state.dayOver = true;
      state.phase = PHASE_AIM;
      state.shopOpen = false;
      return EVENT_DAY_OVER;
    }
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) nextWeather();

    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }

    for (const swimmer of swimmers) {
      swimmer.x += swimmer.dir * swimmer.speed * dt;
      if (swimmer.x < 360) swimmer.dir = 1;
      if (swimmer.x > 1240) swimmer.dir = -1;
    }
    if (state.weather === 'rain') {
      for (const drop of state.rainDrops) {
        drop.y += drop.speed * dt;
        if (drop.y > FIELD.height) {
          drop.y = FIELD.waterY - 10;
          drop.x = random() * FIELD.width;
        }
      }
    }

    if (state.charging && state.phase === PHASE_AIM) {
      state.power = Math.min(1, state.power + dt * 0.85);
    }

    if (state.phase === PHASE_CAST) {
      state.castT += dt / CAST.flySeconds;
      const t = Math.min(1, state.castT);
      const arc = Math.sin(t * Math.PI) * 120;
      state.bobber.x = state.castFrom.x + (state.castTo.x - state.castFrom.x) * t;
      state.bobber.y = state.castFrom.y + (state.castTo.y - state.castFrom.y) * t - arc;
      if (state.castT >= 1) {
        state.bobber.x = state.castTo.x;
        state.bobber.y = state.castTo.y;
        state.phase = PHASE_WAIT;
        state.waitTimer = biteDelay();
        state.biteWindow = 0;
        state.nibble = 0;
        events |= EVENT_SPLASH;
      }
    } else if (state.phase === PHASE_WAIT) {
      state.bobber.bob += dt;
      state.waitTimer -= dt;
      if (state.waitTimer <= BITE.nibbleSeconds && state.waitTimer > 0) {
        state.nibble = 1 - state.waitTimer / BITE.nibbleSeconds;
        if (!state.fish) {
          const spot = spotAt(state.bobber.tx);
          const species = pickSpecies(random, spot.id, state.dayHour, state.weather, state.baitLevel);
          state.fish = rollCatch(random, species);
        }
      }
      if (state.waitTimer <= 0 && state.biteWindow <= 0) {
        state.biteWindow = BITE.windowSeconds;
        events |= EVENT_BITE;
      }
      if (state.biteWindow > 0) {
        state.biteWindow -= dt;
        if (state.biteWindow <= 0) {
          state.fish = null;
          state.nibble = 0;
          state.phase = PHASE_AIM;
          say('It got away…', 2);
        }
      }
    } else if (state.phase === PHASE_FIGHT) {
      const fish = state.fish;
      state.runTimer -= dt;
      if (state.runTimer <= 0) {
        state.runDir = random() < 0.5 ? -1 : 1;
        state.runTimer = 0.7 + random() * 1.4;
      }
      fish.x = Math.min(1240, Math.max(360, (fish.x ?? state.bobber.tx) + state.runDir * (60 + fish.species.strength * 55) * dt));
      fish.y = FIELD.waterY + 60 + Math.sin(state.elapsed * 3) * 14;
      state.bobber.x = fish.x;
      state.bobber.y = FIELD.waterY + 4 + Math.sin(state.elapsed * 9) * 3;
      const following = ctl.direction === state.runDir;
      const pull = (FIGHT.pullBase + FIGHT.pullPerStrength * fish.species.strength) * (following ? 1 - FIGHT.followRelief : 1);
      if (ctl.reel) {
        state.lineOut -= (FIGHT.reelBase + FIGHT.reelPerLevel * state.reelLevel) * dt;
        state.tension += pull * dt;
      } else {
        state.lineOut += FIGHT.driftOut * dt;
        state.tension -= 0.55 * dt;
      }
      state.tension = Math.max(0, Math.min(1, state.tension));
      if (state.tension >= FIGHT.snapTension) {
        state.snapTimer += dt;
        if (state.snapTimer >= FIGHT.snapSeconds) {
          events |= EVENT_SNAP;
          loseFish('SNAP! The line broke.');
          return events | EVENT_LOST;
        }
      } else {
        state.snapTimer = 0;
      }
      if (state.tension <= FIGHT.slackTension) {
        state.slackTimer += dt;
        if (state.slackTimer >= FIGHT.slackSeconds) {
          loseFish('Too much slack — it slipped the hook.');
          return events | EVENT_LOST;
        }
      } else {
        state.slackTimer = 0;
      }
      if (state.lineOut >= FIGHT.escapeLineOut) {
        loseFish('It ran too far and got away.');
        return events | EVENT_LOST;
      }
      if (state.lineOut <= 0) {
        landFish();
        return events | EVENT_CAUGHT;
      }
    } else if (state.phase === PHASE_CAUGHT) {
      state.caughtTimer -= dt;
      if (state.caughtTimer <= 0) state.phase = PHASE_AIM;
    }
    return events;
  }

  reset();
  return { state, reset, step, startCharge, releaseCast, hook, buy };
}
