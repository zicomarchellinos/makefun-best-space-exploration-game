// The game's rules and state, with no drawing and no browser in it: the survey ship,
// the sector's planets and hazards, fuel and hull, scanning, salvage, the discovery log
// and the win/lose conditions. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import { ASTEROIDS, FUEL, HULL, PODS, SCAN, SHIP, SITES, STATION, WORLD } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_POD = 2;
export const EVENT_HIT = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_STRANDED = 16;
export const EVENT_DOCK = 32;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: FUEL.max, hull: HULL.max, invulnerable: 0, thrusting: false };
  const sites = SITES.map((s) => ({ ...s, scanned: false, craters: [] }));
  const asteroids = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    asteroids.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 0, angle: 0, spin: 0, bumps: [] });
  }
  const pods = [];
  for (let index = 0; index < PODS.count; index += 1) {
    pods.push({ x: 0, y: 0, taken: false, bob: 0 });
  }
  const log = [];
  const state = {
    ship, sites, asteroids, pods, log,
    credits: 0, elapsed: 0, surveyed: 0, scanning: null, scanProgress: 0,
    docked: false, strandedTimer: 0, complete: false, over: false,
  };

  function addLog(text) {
    log.unshift({ t: state.elapsed, text });
    if (log.length > 40) log.length = 40;
  }

  function placeAsteroid(a) {
    // Keep the station's neighbourhood and the sites' scan ranges clear.
    for (let tries = 0; tries < 40; tries += 1) {
      a.x = 120 + random() * (WORLD.width - 240);
      a.y = 120 + random() * (WORLD.height - 240);
      if (distance(a.x, a.y, STATION.x, STATION.y) < 320) continue;
      let clear = true;
      for (const site of sites) {
        if (distance(a.x, a.y, site.x, site.y) < site.radius + SCAN.range + 40) { clear = false; break; }
      }
      if (clear) break;
    }
    a.radius = ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius);
    a.vx = (random() - 0.5) * 14;
    a.vy = (random() - 0.5) * 14;
    a.angle = random() * Math.PI * 2;
    a.spin = (random() - 0.5) * 0.4;
    a.bumps = [];
    const bumps = 5 + Math.floor(random() * 4);
    for (let i = 0; i < bumps; i += 1) a.bumps.push(0.75 + random() * 0.45);
  }

  function placePod(p) {
    for (let tries = 0; tries < 40; tries += 1) {
      p.x = 160 + random() * (WORLD.width - 320);
      p.y = 160 + random() * (WORLD.height - 320);
      if (distance(p.x, p.y, STATION.x, STATION.y) < 260) continue;
      let clear = true;
      for (const site of sites) {
        if (distance(p.x, p.y, site.x, site.y) < site.radius + 60) { clear = false; break; }
      }
      if (clear) break;
    }
    p.taken = false;
    p.bob = random() * Math.PI * 2;
  }

  function reset() {
    ship.x = STATION.x + 150;
    ship.y = STATION.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = FUEL.max;
    ship.hull = HULL.max;
    ship.invulnerable = 0;
    ship.thrusting = false;
    for (const site of sites) {
      site.scanned = false;
      site.craters = [];
      const craters = site.kind === 'derelict' ? 0 : 4 + Math.floor(random() * 4);
      for (let i = 0; i < craters; i += 1) {
        site.craters.push({
          x: (random() - 0.5) * site.radius * 1.3,
          y: (random() - 0.5) * site.radius * 1.3,
          r: 3 + random() * site.radius * 0.16,
        });
      }
    }
    for (const a of asteroids) placeAsteroid(a);
    for (const p of pods) placePod(p);
    log.length = 0;
    state.credits = 0;
    state.elapsed = 0;
    state.surveyed = 0;
    state.scanning = null;
    state.scanProgress = 0;
    state.docked = false;
    state.strandedTimer = 0;
    state.complete = false;
    state.over = false;
    addLog('Survey charter accepted. Six sites flagged in the Kestrel sector.');
    addLog('Meridian Gate is home: dock here to refuel, and to file a finished survey.');
  }

  /** The nearest site the ship could scan right now, or null. */
  function nearestScannable() {
    let best = null;
    let bestD = Infinity;
    for (const site of sites) {
      if (site.scanned) continue;
      const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < SCAN.range && d < bestD) { best = site; bestD = d; }
    }
    return best;
  }

  /**
   * One fixed step. `tx, ty` is the thrust direction (-1..1 each, already normalised by
   * the caller); `scanHeld` is true while the player holds the scan control.
   */
  function step(dt, tx, ty, scanHeld) {
    let events = 0;
    state.elapsed += dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      ship.vx += tx * SHIP.thrust * dt;
      ship.vy += ty * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      ship.angle = Math.atan2(ty, tx);
    }
    const keep = Math.pow(SHIP.drag, dt);
    ship.vx *= keep;
    ship.vy *= keep;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The sector's edge is a soft wall: the survey never leaves the charted sector.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < 30 || a.x > WORLD.width - 30) a.vx = -a.vx;
      if (a.y < 30 || a.y > WORLD.height - 30) a.vy = -a.vy;
      if (ship.invulnerable === 0 && distance(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - SHIP.hitDamage);
        ship.invulnerable = SHIP.hitMercy;
        const push = Math.hypot(ship.x - a.x, ship.y - a.y) || 1;
        ship.vx = ((ship.x - a.x) / push) * 190;
        ship.vy = ((ship.y - a.y) / push) * 190;
        addLog(`Hull strike on an asteroid. Hull ${Math.round(ship.hull)}%.`);
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          state.over = true;
          events |= EVENT_STRANDED;
          return events;
        }
      }
    }

    for (const p of pods) {
      p.bob += dt;
      if (!p.taken && distance(ship.x, ship.y, p.x, p.y) < PODS.radius + SHIP.radius + 6) {
        p.taken = true;
        ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.podRefuel);
        state.credits += PODS.value;
        addLog(`Salvage pod recovered: +${FUEL.podRefuel} fuel, +${PODS.value} credits.`);
        events |= EVENT_POD;
      }
    }

    // Scanning: hold the control near an unscanned site and the survey fills in.
    const target = nearestScannable();
    if (scanHeld && target !== null && !state.over) {
      if (state.scanning !== target) {
        state.scanning = target;
        state.scanProgress = 0;
      }
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) {
        target.scanned = true;
        state.surveyed += 1;
        state.credits += target.value;
        addLog(`${target.name} surveyed: ${target.find} (+${target.value} credits).`);
        state.scanning = null;
        state.scanProgress = 0;
        events |= EVENT_SCAN;
      }
    } else {
      state.scanning = null;
      state.scanProgress = 0;
    }

    // Docking at Meridian Gate: fuel flows back, and a finished survey files here.
    const dockD = distance(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = dockD < STATION.dockRange;
    if (state.docked) {
      if (!wasDocked) {
        addLog('Docked at Meridian Gate.');
        events |= EVENT_DOCK;
      }
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.dockRefuel * dt);
      if (state.surveyed === sites.length && !state.complete) {
        state.complete = true;
        addLog(`Survey complete. All six sites filed. Final tally: ${state.credits} credits.`);
        events |= EVENT_COMPLETE;
      }
    }

    // An empty tank far from home: the beacon counts down.
    if (ship.fuel <= 0 && !state.docked && !state.complete) {
      state.strandedTimer += dt;
      if (state.strandedTimer >= FUEL.strandedGrace) {
        state.over = true;
        addLog('Fuel exhausted. The rescue beacon went unanswered.');
        events |= EVENT_STRANDED;
      }
    } else {
      state.strandedTimer = 0;
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestScannable, sites, STATION };
}
