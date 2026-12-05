// Every tuning number and colour in one place. The sector is a fixed 3200x2400 world;
// the renderer follows the ship with a camera and scales a 1280x720 logical view to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  /** Acceleration while thrusting, in px/s^2. */
  thrust: 340,
  /** Velocity kept each second without thrust (drag): drift you can see, but not endless. */
  drag: 0.55,
  maxSpeed: 420,
  /** Fuel burned per second of full thrust. */
  fuelPerSecond: 2.2,
  /** Hull lost on an asteroid hit. */
  hitDamage: 18,
  /** Seconds of mercy after a hit before another can land. */
  hitMercy: 1.2,
};

export const FUEL = {
  /** A full tank is about 55 seconds of continuous thrust: enough to cross the
   * sector twice over, so fuel is a routing decision, not a countdown. */
  max: 120,
  /** Fuel a salvage pod restores. */
  podRefuel: 30,
  /** Fuel per second while docked at Meridian Gate. */
  dockRefuel: 25,
  /** Seconds adrift with an empty tank before the beacon gives up. */
  strandedGrace: 8,
};

export const HULL = { max: 100 };

/** How close the ship must be to scan a site, and how long a scan takes. */
export const SCAN = { range: 170, seconds: 2.2 };

export const SITES = [
  { id: 'virelia', name: 'Virelia', kind: 'ocean', x: 620, y: 520, radius: 74, colour: '#3f8fd2', dark: '#1d4e79', accent: '#7fd4ff', value: 120, find: 'Tidal kelp forests rich in bio-luminescent enzymes' },
  { id: 'kharos', name: 'Kharos', kind: 'desert', x: 2620, y: 480, radius: 62, colour: '#d29a4a', dark: '#7a4d1c', accent: '#f2c94c', value: 110, find: 'Buried aquifer under the red dunes' },
  { id: 'nimbos', name: 'Nimbos', kind: 'gas', x: 2380, y: 1780, radius: 96, colour: '#c98bd6', dark: '#6d3a80', accent: '#e8b4f2', value: 160, find: 'Helium-3 clouds in the upper bands' },
  { id: 'thessaly', name: 'Thessaly', kind: 'ice', x: 560, y: 1850, radius: 58, colour: '#bfe6f2', dark: '#5d8ba0', accent: '#ffffff', value: 130, find: 'Cryo-volcanoes venting liquid methane' },
  { id: 'pyrrhos', name: 'Pyrrhos', kind: 'volcanic', x: 2050, y: 950, radius: 66, colour: '#e5534b', dark: '#6e1f16', accent: '#ffb347', value: 150, find: 'Obsidian plains laced with rare-earth veins' },
  { id: 'derelict', name: "Astraea's Wake", kind: 'derelict', x: 2900, y: 1250, radius: 40, colour: '#9aa5b1', dark: '#4a5560', accent: '#f2c94c', value: 180, find: 'A silent survey ark, its databanks intact' },
];

/** Meridian Gate, the home station: docking here refuels and ends a finished survey. */
export const STATION = { x: 1600, y: 1200, radius: 52, dockRange: 130 };

export const ASTEROIDS = { count: 26, minRadius: 12, maxRadius: 34 };
export const PODS = { count: 8, radius: 12, value: 40 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 30, 0.82)',
  panelEdge: '#2a3a5c',
  text: '#e8eef7',
  muted: '#93a3bd',
  accent: '#7fd4ff',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee081',
  danger: '#e5534b',
  scan: '#8affc1',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';
