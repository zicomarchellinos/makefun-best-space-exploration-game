// Drawing only: the world's state and the current screen in, pixels out. A 1280x720
// logical view is scaled to fit the window and centred, the margin filled with the
// backdrop colour. The sector is drawn procedurally: seeded stars, nebula washes,
// planets with craters, bands and rings, the station, asteroids and the survey ship.
// The HUD carries the fuel and hull bars, credits, the survey count, the mission clock,
// a minimap and the discovery log.
import { FONT, FUEL, HULL, PALETTE, SCAN, STATION, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_COMPLETE = 4;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatClock(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width <= maxWidth || line === '') line = test;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < 850; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 0.6 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
      depth: 0.25 + random() * 0.6,
      warm: random() < 0.25,
    });
  }
  const nebulae = [];
  const nebulaColours = ['rgba(64, 48, 120, 0.20)', 'rgba(24, 90, 110, 0.18)', 'rgba(120, 52, 84, 0.16)', 'rgba(40, 70, 140, 0.18)'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 320 + random() * 420,
      colour: nebulaColours[i % nebulaColours.length],
    });
  }
  let view = { scale: 1, ox: 0, oy: 0, w: VIEW.width, h: VIEW.height };
  let camera = { x: STATION.x, y: STATION.y };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view = {
      scale,
      ox: (canvas.width - VIEW.width * scale) / 2,
      oy: (canvas.height - VIEW.height * scale) / 2,
      w: canvas.width,
      h: canvas.height,
    };
  }
  resize();
  window.addEventListener('resize', resize);

  /** Convert a CSS-pixel pointer position to world coordinates. */
  function screenToWorld(sx, sy) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = sx * dpr;
    const py = sy * dpr;
    const vx = (px - view.ox) / view.scale;
    const vy = (py - view.oy) / view.scale;
    return { x: camera.x - VIEW.width / 2 + vx, y: camera.y - VIEW.height / 2 + vy };
  }

  function drawPlanet(site, now) {
    const { x, y, radius: r } = site;
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, site.colour);
    grad.addColorStop(1, site.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Craters and surface marks, in the planet's darker shade.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (const c of site.craters) {
      ctx.beginPath();
      ctx.arc(x + c.x, y + c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'gas') {
      ctx.strokeStyle = 'rgba(232, 180, 242, 0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.55, r * 0.34, -0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.75, r * 0.42, -0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.2, y - r * 0.15, r * 0.5, r * 0.12, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'volcanic') {
      ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.45, 3 + (i % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (site.kind === 'derelict') {
      ctx.strokeStyle = '#d7dee8';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - r * 0.7, y - r * 0.28, r * 1.4, r * 0.56);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y);
      ctx.lineTo(x - r * 1.15, y - r * 0.2);
      ctx.moveTo(x - r * 0.7, y);
      ctx.lineTo(x - r * 1.15, y + r * 0.2);
      ctx.stroke();
      const blink = 0.5 + 0.5 * Math.sin(now / 350);
      ctx.fillStyle = `rgba(242, 201, 76, ${0.35 + blink * 0.65})`;
      ctx.beginPath();
      ctx.arc(x + r * 0.4, y - r * 0.1, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.25, r * 0.7, r * 0.18, 0.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.3, r * 0.55, r * 0.14, -0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Atmosphere rim.
    ctx.strokeStyle = site.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawSiteLabel(site, inRange) {
    const { x, y, radius: r } = site;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = site.scanned ? PALETTE.scan : PALETTE.text;
    const mark = site.scanned ? '✓ ' : '';
    ctx.fillText(`${mark}${site.name}`, x, y - r - 12);
    if (!site.scanned) {
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('UNSURVEYED', x, y - r + 2 + r * 2 + 16);
    }
    if (inRange && !site.scanned) {
      ctx.strokeStyle = 'rgba(138, 255, 193, 0.35)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + SCAN.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawStation(now) {
    const { x, y, radius: r } = STATION;
    ctx.strokeStyle = '#8fa8cc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5d7296';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dfe9f7';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // Spokes and a slow beacon blink.
    ctx.strokeStyle = '#8fa8cc';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + now / 9000;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
    const blink = 0.5 + 0.5 * Math.sin(now / 400);
    ctx.fillStyle = `rgba(242, 201, 76, ${0.4 + blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y - r - 8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Meridian Gate', x, y + r + 24);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('HOME · DOCK TO REFUEL', x, y + r + 42);
  }

  function drawShip(ship, now) {
    const { x, y, angle } = ship;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 12;
      const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 16);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(229, 83, 75, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flick + 14);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept survey-ship silhouette with a glass cockpit.
    ctx.fillStyle = '#dfe9f7';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 10);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 10);
    ctx.lineTo(-5, 6);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f8fd2';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fa8cc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-11, 10);
    ctx.lineTo(-16, 14);
    ctx.moveTo(11, 10);
    ctx.lineTo(16, 14);
    ctx.stroke();
    ctx.restore();
    if (ship.invulnerable > 0 && Math.floor(now / 120) % 2 === 0) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawAsteroid(a) {
    ctx.fillStyle = '#6d7686';
    ctx.strokeStyle = '#454e5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const n = a.bumps.length;
    for (let i = 0; i < n; i += 1) {
      const ang = a.angle + (i / n) * Math.PI * 2;
      const rad = a.radius * a.bumps[i];
      const px = a.x + Math.cos(ang) * rad;
      const py = a.y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.arc(a.x - a.radius * 0.25, a.y - a.radius * 0.2, a.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(state, screen, best, now) {
    const ship = state.ship;
    // Top-left: mission panel.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 16, 300, 112, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Credits  ${state.credits}`, 30, 42);
    ctx.fillStyle = state.surveyed === state.sites.length ? PALETTE.scan : PALETTE.accent;
    ctx.fillText(`Sites surveyed  ${state.surveyed} / ${state.sites.length}`, 30, 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Mission clock  ${formatClock(state.elapsed)}`, 30, 90);
    ctx.fillText(`Best survey  ${best} credits`, 30, 112);
    // Objective line, top centre.
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = state.surveyed === state.sites.length ? PALETTE.scan : PALETTE.gold;
    const objective = state.surveyed === state.sites.length
      ? 'ALL SITES SURVEYED — RETURN TO MERIDIAN GATE'
      : `Survey the flagged sites — ${state.surveyed} of ${state.sites.length} done`;
    ctx.fillText(objective, VIEW.width / 2, 34);

    // Bottom-left: fuel and hull bars.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(16, VIEW.height - 96, 300, 80, 10);
    ctx.fill();
    ctx.stroke();
    drawBar(30, VIEW.height - 78, 272, 14, ship.fuel / FUEL.max, PALETTE.fuel, 'FUEL');
    drawBar(30, VIEW.height - 46, 272, 14, ship.hull / HULL.max, PALETTE.hull, 'HULL');
    if (ship.fuel <= 0 && !state.docked && screen === SCREEN_PLAY) {
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = PALETTE.danger;
      ctx.fillText(`ADRIFT — BEACON FAILS IN ${Math.max(0, Math.ceil(8 - state.strandedTimer))}s`, 30, VIEW.height - 18);
    }

    // Bottom-right: discovery log.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 456, VIEW.height - 196, 440, 180, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('SURVEY LOG', VIEW.width - 440, VIEW.height - 172);
    ctx.font = `12.5px ${FONT}`;
    const shown = state.log.slice(0, 5);
    shown.forEach((entry, i) => {
      const lines = wrapText(ctx, `${formatClock(entry.t)}  ${entry.text}`, 408);
      lines.slice(0, 2).forEach((line, j) => {
        ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
        ctx.fillText(line, VIEW.width - 440, VIEW.height - 150 + i * 30 + j * 14);
      });
    });

    // Top-right: minimap.
    const mapW = 200;
    const mapH = 150;
    const mapX = VIEW.width - mapW - 16;
    const mapY = 16;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX, mapY, mapW, mapH);
    ctx.clip();
    const sx = mapW / WORLD.width;
    const sy = mapH / WORLD.height;
    ctx.fillStyle = '#8fa8cc';
    ctx.beginPath();
    ctx.arc(mapX + STATION.x * sx, mapY + STATION.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const site of state.sites) {
      ctx.fillStyle = site.scanned ? PALETTE.scan : site.colour;
      ctx.beginPath();
      ctx.arc(mapX + site.x * sx, mapY + site.y * sy, site.scanned ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mapX + ship.x * sx, mapY + ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText('SECTOR MAP', mapX + mapW / 2, mapY + mapH - 8);

    // Scan prompt.
    if (screen === SCREEN_PLAY && state.scanning === null) {
      const near = state.nearestSite;
      if (near) {
        ctx.textAlign = 'center';
        ctx.font = `700 16px ${FONT}`;
        ctx.fillStyle = PALETTE.scan;
        ctx.fillText(`HOLD  E  (OR CLICK)  TO SCAN  ${near.name.toUpperCase()}`, VIEW.width / 2, VIEW.height - 210);
      }
    }
    if (state.scanning) {
      const site = state.scanning;
      ctx.textAlign = 'center';
      ctx.font = `700 16px ${FONT}`;
      ctx.fillStyle = PALETTE.scan;
      ctx.fillText(`SCANNING ${site.name.toUpperCase()} — ${Math.floor(state.scanProgress * 100)}%`, VIEW.width / 2, VIEW.height - 210);
    }
    if (state.docked && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('DOCKED AT MERIDIAN GATE — REFUELLING', VIEW.width / 2, VIEW.height - 232);
    }
  }

  function drawBar(x, y, w, h, fraction, colour, label) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x + 52, y, w - 52, h, 4);
    ctx.fill();
    ctx.fillStyle = fraction < 0.25 ? PALETTE.danger : colour;
    if (fraction > 0) {
      ctx.beginPath();
      ctx.roundRect(x + 52, y, Math.max(6, (w - 52) * clamp(fraction, 0, 1)), h, 4);
      ctx.fill();
    }
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x, y + h - 2);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(fraction * 100)}%`, x + w, y + h - 2);
    ctx.textAlign = 'left';
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5, 8, 18, 0.78)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 360, 128, 720, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 54px ${FONT}`;
    ctx.fillText('STARFALL SURVEY', VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('A survey run through the Kestrel sector', VIEW.width / 2, 246);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Pilot the survey ship Kestrel. Scan all six flagged sites,', VIEW.width / 2, 296);
    ctx.fillText('mind your fuel, dodge the rocks — and bring the data home.', VIEW.width / 2, 320);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD / ARROWS — thrust      E or hold click — scan', VIEW.width / 2, 366);
    ctx.fillText('CLICK a planet — set a waypoint      P — pause', VIEW.width / 2, 390);
    ctx.fillText('Salvage pods restore fuel. Dock at Meridian Gate to refuel.', VIEW.width / 2, 414);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 472);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best survey so far: ${best} credits`, VIEW.width / 2, 506);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 240, VIEW.height / 2 - 90, 480, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Press P or Space to keep flying', VIEW.width / 2, VIEW.height / 2 + 18);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(12, 4, 6, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 340, 150, 680, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(state.ship.hull <= 0 ? 'HULL BREACH' : 'ADRIFT IN THE DARK', VIEW.width / 2, 222);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    const reason = state.ship.hull <= 0
      ? 'The Kestrel broke apart on the rocks of the Kestrel sector.'
      : 'The tanks ran dry far from Meridian Gate, and the beacon went unanswered.';
    ctx.fillText(reason, VIEW.width / 2, 262);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Sites surveyed: ${state.surveyed} of ${state.sites.length}      Credits banked: ${state.credits}`, VIEW.width / 2, 306);
    ctx.fillText(`Mission clock: ${formatClock(state.elapsed)}      Best survey: ${best} credits`, VIEW.width / 2, 332);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', VIEW.width / 2, 392);
    drawLogSummary(state, 420);
  }

  function drawComplete(state, best) {
    ctx.fillStyle = 'rgba(4, 12, 8, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 340, 130, 680, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 202);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('All six sites filed at Meridian Gate. The Kestrel sector is charted.', VIEW.width / 2, 242);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${state.credits} credits`, VIEW.width / 2, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Mission clock: ${formatClock(state.elapsed)}      Hull: ${Math.round(state.ship.hull)}%      Best survey: ${best} credits`, VIEW.width / 2, 326);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', VIEW.width / 2, 372);
    drawLogSummary(state, 400);
  }

  function drawLogSummary(state, top) {
    ctx.textAlign = 'left';
    ctx.font = `13px ${FONT}`;
    const entries = state.log.slice(0, 3);
    entries.forEach((entry, i) => {
      ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
      const lines = wrapText(ctx, `${formatClock(entry.t)}  ${entry.text}`, 600);
      lines.slice(0, 1).forEach((line) => {
        ctx.fillText(line, VIEW.width / 2 - 300, top + i * 20);
      });
    });
  }

  function draw(state, screen, best, waypoint) {
    const now = performance.now();
    const ship = state.ship;
    if (screen === SCREEN_TITLE) {
      camera.x = STATION.x + Math.sin(now / 9000) * 260;
      camera.y = STATION.y + Math.cos(now / 11000) * 180;
    } else {
      camera.x = clamp(ship.x, VIEW.width / 2, WORLD.width - VIEW.width / 2);
      camera.y = clamp(ship.y, VIEW.height / 2, WORLD.height - VIEW.height / 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    // Nebula washes, in world space.
    for (const n of nebulae) {
      const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      grad.addColorStop(0, n.colour);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    ctx.save();
    ctx.translate(-camera.x + VIEW.width / 2, -camera.y + VIEW.height / 2);
    // Parallax stars: drawn against a camera pulled toward the view centre.
    for (const s of stars) {
      const px = s.x - (camera.x - VIEW.width / 2) * s.depth;
      const py = s.y - (camera.y - VIEW.height / 2) * s.depth;
      if (px < camera.x - VIEW.width || px > camera.x + VIEW.width) continue;
      if (py < camera.y - VIEW.height || py > camera.y + VIEW.height) continue;
      const tw = 0.65 + 0.35 * Math.sin(now / 700 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Sector edge.
    ctx.strokeStyle = 'rgba(143, 168, 204, 0.25)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, WORLD.width - 40, WORLD.height - 40);
    ctx.setLineDash([]);
    drawStation(now);
    for (const site of state.sites) drawPlanet(site, now);
    for (const a of state.asteroids) drawAsteroid(a);
    for (const p of state.pods) {
      if (p.taken) continue;
      const bob = Math.sin(p.bob) * 3;
      ctx.fillStyle = '#2a3a5c';
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(p.x - 10, p.y - 8 + bob, 20, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+F', p.x, p.y + 4 + bob);
    }
    // Waypoint marker.
    if (waypoint && screen === SCREEN_PLAY) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(waypoint.x, waypoint.y, 10 + 3 * Math.sin(now / 240), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(waypoint.x - 16, waypoint.y);
      ctx.lineTo(waypoint.x + 16, waypoint.y);
      ctx.moveTo(waypoint.x, waypoint.y - 16);
      ctx.lineTo(waypoint.x, waypoint.y + 16);
      ctx.stroke();
    }
    // Scan beam and progress ring.
    if (state.scanning) {
      const site = state.scanning;
      ctx.strokeStyle = 'rgba(138, 255, 193, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(site.x, site.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.scan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 14, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
      ctx.stroke();
    }
    drawShip(ship, now);
    for (const site of state.sites) {
      const inRange = !site.scanned && Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius < SCAN.range;
      drawSiteLabel(site, inRange);
    }
    ctx.restore();
    // HUD and screens live in view space, over the world.
    if (screen !== SCREEN_TITLE) drawHud(state, screen, best, now);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_COMPLETE) drawComplete(state, best);
  }

  return { draw, screenToWorld };
}
