// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start
// or restart, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A click sets a waypoint the
// ship steers to, and holding the pointer (or E) runs the scanner.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLICK = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let scanKey = false;
  let pointerHeld = false;
  let pointerX = 0;
  let pointerY = 0;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SCAN.has(event.code)) scanKey = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SCAN.has(event.code)) scanKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    scanKey = false;
    pointerHeld = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerHeld = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    actions |= ACTION_CLICK;
  });
  window.addEventListener('pointerup', () => {
    pointerHeld = false;
  });
  target.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
  });

  return {
    /** Thrust direction, each component -1, 0 or 1, normalised by the caller. */
    thrust() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** True while the scanner should run: E held, or the pointer held down. */
    scanHeld() {
      return scanKey || pointerHeld;
    },
    /** The pointer's last position in CSS pixels, for waypoint clicks. */
    pointer() {
      return { x: pointerX, y: pointerY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
