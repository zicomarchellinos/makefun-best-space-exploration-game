// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, stranded (game over)
// and mission complete. A click sets a waypoint the ship steers to; holding the pointer
// (or E) runs the scanner.
//
// ?seed=N fixes the sector. ?shot=start|play|scan|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DOCK, EVENT_HIT, EVENT_POD, EVENT_SCAN, EVENT_STRANDED } from './world.js';
import { ACTION_CLICK, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);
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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    world.state.nearestSite = world.nearestScannable();
    renderer.draw(world.state, scene.screen, scene.best, null);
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
  let waypoint = null;
  let accumulator = 0;
  let last = performance.now();
  let lastScanTick = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    waypoint = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all six sites, then dock at Meridian Gate.');
  }

  function endGame(complete) {
    screen = complete ? SCREEN_COMPLETE : SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(complete
      ? `Survey complete. ${world.state.credits} credits.`
      : `Mission failed. ${world.state.surveyed} of 6 sites surveyed.`);
  }

  /** Steer toward the waypoint the way the screenshot autopilot does, slowed on arrival. */
  function waypointThrust() {
    if (waypoint === null) return { tx: 0, ty: 0 };
    const ship = world.state.ship;
    const dx = waypoint.x - ship.x;
    const dy = waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40) {
      waypoint = null;
      return { tx: 0, ty: 0 };
    }
    const want = Math.min(300, dist * 0.6);
    const ax = (dx / dist) * want - ship.vx;
    const ay = (dy / dist) * want - ship.vy;
    const mag = Math.hypot(ax, ay);
    if (mag < 20) return { tx: 0, ty: 0 };
    return { tx: ax / mag, ty: ay / mag };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CLICK) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      startGame();
      return;
    }
    if (actions & ACTION_CLICK && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CLICK && screen === SCREEN_PLAY) {
      const pointer = input.pointer();
      waypoint = renderer.screenToWorld(pointer.x, pointer.y);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, false);
      return;
    }
    const keys = input.thrust();
    let tx = keys.x;
    let ty = keys.y;
    if (tx === 0 && ty === 0) {
      const w = waypointThrust();
      tx = w.tx;
      ty = w.ty;
    } else {
      const mag = Math.hypot(tx, ty);
      tx /= mag;
      ty /= mag;
      waypoint = null;
    }
    const events = world.step(STEP, tx, ty, input.scanHeld());
    if (world.state.scanning && world.state.elapsed - lastScanTick > 0.4) {
      lastScanTick = world.state.elapsed;
      audio.scanTick();
    }
    if (events & EVENT_SCAN) {
      audio.discovery();
      announce(`${world.state.surveyed} of 6 sites surveyed.`);
    }
    if (events & EVENT_POD) audio.pickup();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_COMPLETE) {
      audio.complete();
      endGame(true);
    } else if (events & EVENT_STRANDED) {
      endGame(false);
    }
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
    world.state.nearestSite = world.nearestScannable();
    renderer.draw(world.state, screen, best, waypoint);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
