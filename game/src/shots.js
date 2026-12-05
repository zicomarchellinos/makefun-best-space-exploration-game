// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (fly toward the next unscanned site, slow down on arrival, scan in range, dodge rocks),
// so the frame is what a real game looks like and the same seed always gives the same frame.
import { SCAN, STEP, STATION } from './config.js';
import { EVENT_COMPLETE, EVENT_SCAN } from './world.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const MAX_SECONDS = 300;
const SAMPLE = STEP;

/** Thrust toward `target`, slowing on arrival; swerve around any rock dead ahead. */
function autopilot(world, target) {
  const ship = world.state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const want = Math.min(300, dist * 0.6);
  const dvx = (dx / dist) * want - ship.vx;
  const dvy = (dy / dist) * want - ship.vy;
  let ax = dvx;
  let ay = dvy;
  for (const a of world.state.asteroids) {
    const adx = a.x - ship.x;
    const ady = a.y - ship.y;
    const ad = Math.hypot(adx, ady);
    if (ad < a.radius + 170 && ad > 1) {
      // Push away, harder the closer the rock, biased to one side so we pass it.
      const push = (1 - ad / (a.radius + 170)) * 420;
      ax += (-adx / ad) * push - (ady / ad) * push * 0.4;
      ay += (-ady / ad) * push + (adx / ad) * push * 0.4;
    }
  }
  const mag = Math.hypot(ax, ay);
  if (mag < 20) return { tx: 0, ty: 0 };
  return { tx: ax / mag, ty: ay / mag };
}

/** The next site to visit, nearest first; the station once every site is surveyed. */
function nextTarget(world) {
  const ship = world.state.ship;
  let best = null;
  let bestD = Infinity;
  for (const site of world.state.sites) {
    if (site.scanned) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestD) { best = site; bestD = d; }
  }
  return best ?? STATION;
}

/** Step the world once under the autopilot, scanning whenever a site is in range. */
function autoStep(world) {
  const target = nextTarget(world);
  const { tx, ty } = autopilot(world, target);
  const scan = world.nearestScannable() !== null;
  return world.step(SAMPLE, tx, ty, scan);
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    // Fly to Pyrrhos and freeze mid-scan, the progress ring half drawn.
    const pyrrhos = world.state.sites.find((s) => s.id === 'pyrrhos');
    for (let index = 0; index < MAX_SECONDS / STEP; index += 1) {
      const { tx, ty } = autopilot(world, pyrrhos);
      const scan = world.nearestScannable() === pyrrhos;
      world.step(SAMPLE, tx, ty, scan);
      if (world.state.scanning === pyrrhos && world.state.scanProgress >= 0.55) break;
      if (pyrrhos.scanned) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  if (name === 'play') {
    // Survey the two nearest sites, then close on the next one so the frame holds
    // a planet, the ship and a half-told log: a mid-survey frame.
    for (let index = 0; index < MAX_SECONDS / STEP; index += 1) {
      const events = autoStep(world);
      if (world.state.surveyed >= 2 && world.state.scanning === null) {
        const target = nextTarget(world);
        for (let j = 0; j < 8 / STEP; j += 1) {
          autoStep(world);
          const ship = world.state.ship;
          if (Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius < 480) break;
        }
        break;
      }
      if (events & EVENT_COMPLETE) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  // end: survey everything, dock at Meridian Gate, file the survey.
  for (let index = 0; index < MAX_SECONDS / STEP; index += 1) {
    const events = autoStep(world);
    if (events & EVENT_COMPLETE) break;
  }
  return { screen: SCREEN_COMPLETE, best: world.state.credits };
}
