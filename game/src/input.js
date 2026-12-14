// Keyboard and pointer input. Held keys steer the angler and hold the reel; one-shot
// presses (cast, hook, pause, shop) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The pointer aims
// the cast across the water, charges it while held, and casts on release.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SHOP = new Set(['KeyB']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let reel = false;
  let actions = 0;
  let aimX = 800;
  let aimY = 360;
  let pointerDown = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      reel = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SHOP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (CONFIRM.has(event.code)) reel = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    reel = false;
    pointerDown = false;
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    aimX = ((event.clientX - rect.left) / rect.width) * 1280;
    aimY = ((event.clientY - rect.top) / rect.height) * 720;
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    pointerDown = true;
    reel = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
    reel = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both: follows the hooked fish. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while Space or the pointer is held: charges a cast, reels a hooked fish. */
    reelHeld() {
      return reel;
    },
    pointerHeld() {
      return pointerDown;
    },
    aim() {
      return { x: aimX, y: aimY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
