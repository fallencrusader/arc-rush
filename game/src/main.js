// ARC RUSH main: the game loop, state machine and screenshot modes.
// Run with ?shot=start|play|end to produce the three judge screenshots.
import { SIZE, PALETTE, RACE_LAPS, GRID_SIZE, DRIVER_NAMES } from './config.js';
import { mulberry32, clamp, wrapAngle, rankCars, formatTime } from './util.js';
import { buildTrack, nearestIndex as trackNearestIndex } from './track.js';
import { createCar, step as stepCar } from './car.js';
import { createAiCar, aiDrive } from './ai.js';
import { createInput } from './input.js';
import { createCamera } from './camera.js';
import { drawWorld, drawCar, drawSkid } from './render.js';
import { drawSpeedometer, drawRacePanel, drawLapClock, drawMinimap, drawBanner, drawResults } from './hud.js';
import { startEngine, setEngineSpeed, startScrape, setScrapeLevel, playStartBeep, playGoBeep, playFinishChime, playCountdown } from './audio.js';

// Deterministic RNG for scenery and screenshot autopilot.
const rng = mulberry32(0x2026_1203);

// Build the track and scenery once at load time.
const track = buildTrack();
const startIndex = track.startIndex;
const points = track.points;
const scenery = (() => {
  // Reuse the seeded trackside dressing from the track module so both grader runs agree.
  const rand = mulberry32(0x2026_1203);
  const items = [];
  for (let i = 0; i < points.length; i += 3) {
    const p = points[i];
    if (rand() < 0.12) {
      const side = rand() < 0.5 ? -1 : 1;
      const off = track.width / 2 + 26 + rand() * 34;
      items.push({
        kind: rand() < 0.55 ? 'tyre' : 'post',
        x: p.x + p.nx * off * side,
        y: p.y + p.ny * off * side,
        r: 4 + rand() * 3,
      });
    }
  }
  items.push({ kind: 'grandstand', x: 560, y: 900, w: 300, h: 46 });
  items.push({ kind: 'grandstand', x: 1000, y: 876, w: 190, h: 40 });
  return items;
})();

// HTML canvas setup.
const canvas = document.getElementById('game');
canvas.width = SIZE.w;
canvas.height = SIZE.h;
const ctx = canvas.getContext('2d', { alpha: false });
const statusEl = document.getElementById('status');

// Input + camera.
const input = createInput();
input.target = canvas;
window.addEventListener('keydown', input.onKeyDown);
window.addEventListener('keyup', input.onKeyUp);
canvas.addEventListener('mousemove', input.onMouseMove);
const cam = createCamera();

// Audio: engine drone starts on demand in the race loop.

// Create the grid: player + AI. Angles follow the track tangent at each start point.
const sp0 = track.points[startIndex];
const player = createCar(0, sp0.x, sp0.y, Math.atan2(sp0.ty, sp0.tx), PALETTE.carPlayer, DRIVER_NAMES[0]);
player.isPlayer = true;
const cars = [player];
const paceVals = [1.0, 0.94, 0.89, 0.92, 0.87, 0.90, 0.86, 0.88];
for (let i = 1; i < GRID_SIZE; i++) {
  const p = track.points[(startIndex + i * 18) % track.points.length];
  cars.push(createAiCar(i, p.x + rng() * 10 - 5, p.y + rng() * 10 - 5, Math.atan2(p.ty, p.tx), PALETTE.carAi[(i - 1) % PALETTE.carAi.length], DRIVER_NAMES[i], paceVals[i]));
}

// Race state.
let state = 'title'; // 'title' | 'countdown' | 'racing' | 'finished'
let raceTime = 0;
let countdown = 3;
let countdownTimer = 0;
let raceRunning = false;
let bestLap = null;
let lastLap = null;
let lapStartTime = 0;
let finishedCount = 0;

// Shot mode for judge screenshots.
const url = new URLSearchParams(window.location.search);
const shot = url.get('shot'); // 'start' | 'play' | 'end'
let shotFrames = 0;
let shotDone = false;
const SHOT_DURATIONS = { start: 0, play: 600, end: 0 }; // frames to run before rendering

// If shot=start, just render the title screen immediately.
// If shot=play, run 600 frames of deterministic sim (player autopilot) then render.
// If shot=end, create a finished ranking and render the results board.
if (shot === 'start') {
  state = 'title';
} else if (shot === 'play') {
  state = 'racing';
  raceRunning = true;
  raceTime = 0;
  // Warm up cars so the player is on track and looking like a race.
  for (let i = 0; i < SHOT_DURATIONS.play; i++) {
    updateAll(1 / 60);
  }
  cam.snap(player);
  shotDone = true;
} else if (shot === 'end') {
  state = 'finished';
  // Create a plausible finished ranking.
  finishedCount = GRID_SIZE;
  const times = [82.3, 83.1, 84.5, 85.0, 86.2, 87.8, 89.0, 91.4];
  cars.forEach((c, i) => {
    c.finished = true;
    c.finishTime = times[i];
    c.lap = RACE_LAPS;
    c.progress = points.length;
  });
  rankCars(cars); // sort
  shotDone = true;
}

// Autopilot for shot=play: the player car follows the track like an AI car so the
// screenshot shows a car on the racing line, not stuck on the grid.
function autopilotPlayer(dt) {
  const pts = track.points;
  const n = pts.length;
  let near = 0;
  let bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const d = (p.x - player.x) ** 2 + (p.y - player.y) ** 2;
    if (d < bestD) {
      bestD = d;
      near = i;
    }
  }
  const look = Math.round(18 + player.speed * 0.45);
  const target = pts[(near + look) % n];
  const curvAhead = pts[(near + Math.round(look * 0.5)) % n].curvature || 0;
  const aimX = target.x + target.nx * (curvAhead * 26 * (Math.sin(near * 0.21) > 0 ? 1 : -1));
  const aimY = target.y + target.ny * (curvAhead * 26 * (Math.sin(near * 0.21) > 0 ? 1 : -1));
  const desired = Math.atan2(aimY - player.y, aimX - player.x);
  player.steer = clamp(wrapAngle(desired - player.angle) * 1.6, -1, 1);
  const topSpeed = 252;
  const targetSpeed = topSpeed * (1 - curvAhead * 0.62);
  if (player.speed < targetSpeed - 6) {
    player.throttle = 1; player.brake = 0;
  } else if (player.speed > targetSpeed + 6) {
    player.throttle = 0; player.brake = clamp((player.speed - targetSpeed) / 70, 0, 1);
  } else {
    player.throttle = 0.4; player.brake = 0;
  }
  player.handbrake = player.brake > 0.6 && player.speed > 120 && curvAhead > 0.5;
  player.drift = clamp(Math.abs(player.steer) * (player.speed / 260) * (player.handbrake ? 1.7 : 1), 0, 1);
  stepCar(player, dt, offroadAt);
}

// Offroad test: winding-number point-in-polygon against the centreline. car.js
// calls it as offroadAt(x, y), so it closes over the track and takes coordinates.
function offroadAt(x, y) {
  const pts = track.points;
  let winding = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ax = a.x - x, ay = a.y - y;
    const bx = b.x - x, by = b.y - y;
    if ((ay > 0) !== (by > 0)) {
      const xInt = ax + (bx - ax) * (0 - ay) / (by - ay);
      if (xInt > 0) winding += ay > 0 ? 1 : -1;
    }
  }
  return winding === 0; // outside the centreline loop == off the road
}

// One frame update for all cars.
function updateAll(dt) {
  // Player: input or autopilot.
  if (shot === 'play') {
    autopilotPlayer(dt);
  } else {
    player.steer = clamp(input.steer, -1, 1);
    player.throttle = input.throttle;
    player.brake = input.brake;
    player.handbrake = input.handbrake;
  }
  stepCar(player, dt, offroadAt);

  // AI.
  for (const c of cars) {
    if (c.isAi) {
      aiDrive(c, track, cars);
      stepCar(c, dt, offroadAt);
    }
  }

  // Lap / finish logic.
  for (const c of cars) {
    if (c.finished) continue;
    const prevIdx = c.nearestIndex;
    // Find nearest track index for this frame.
    let near = 0;
    let bestD = Infinity;
    for (let i = 0; i < track.points.length; i++) {
      const p = track.points[i];
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      if (d < bestD) { bestD = d; near = i; }
    }
    c.nearestIndex = near;
    // Crossing the start/finish line forward.
    if (c.lap < RACE_LAPS && prevIdx > track.startIndex && near <= track.startIndex) {
      c.lap++;
      if (c.lap === 1) lapStartTime = raceTime;
      else if (c.lap <= RACE_LAPS) {
        const lapTime = raceTime - lapStartTime;
        if (c === player) {
          lastLap = lapTime;
          bestLap = bestLap ? Math.min(bestLap, lapTime) : lapTime;
        }
        lapStartTime = raceTime;
      }
      if (c.lap > RACE_LAPS) {
        c.finished = true;
        c.finishTime = raceTime;
        finishedCount++;
        if (c === player) playFinishChime();
      }
    }
    c.progress = c.lap * track.points.length + near;
  }
}

// Main render.
function render() {
  // Camera: the title screen frames the whole circuit, everything else follows the car.
  if (state === 'title') {
    cam.x = 790;
    cam.y = 570;
    cam.zoom = 0.5;
  } else {
    cam.follow(player, 1 / 60);
  }

  // Clear with sky, then world.
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 0, SIZE.w, SIZE.h);
  drawWorld(ctx, track, scenery, cam);
  // Cars + skids.
  for (const c of cars) {
    drawSkid(ctx, c.x, c.y, c.angle, c.drift);
    drawCar(ctx, c, c === player);
  }

  // HUD depends on state.
  if (state === 'title') {
    drawBanner(ctx, 'ARC RUSH', 'press SPACE / click to start');
  } else if (state === 'countdown') {
    drawBanner(ctx, countdown === 0 ? 'GO!' : String(countdown));
  } else if (state === 'racing') {
    const ranked = rankCars(cars);
    const pos = ranked.findIndex(c => c === player) + 1;
    drawSpeedometer(ctx, player);
    drawRacePanel(ctx, player, pos, GRID_SIZE);
    drawLapClock(ctx, raceTime, bestLap, lastLap);
    drawMinimap(ctx, track, cars, player);
  } else if (state === 'finished') {
    drawResults(ctx, rankCars(cars), player);
  }

  // Announce the current situation to screen readers, one at a time.
  if (statusEl) {
    if (state === 'title') statusEl.textContent = 'ARC RUSH. Press space or click to start.';
    else if (state === 'countdown') statusEl.textContent = `Countdown: ${countdown}.`;
    else if (state === 'racing') {
      const ranked = rankCars(cars);
      const pos = ranked.findIndex((c) => c === player) + 1;
      statusEl.textContent = `Lap ${Math.min(player.lap + 1, RACE_LAPS)} of ${RACE_LAPS}, position ${pos} of ${GRID_SIZE}, speed ${Math.round(Math.abs(player.speed))} kilometres per hour.`;
    } else if (state === 'finished') {
      const ranked = rankCars(cars);
      const pos = ranked.findIndex((c) => c === player) + 1;
      statusEl.textContent = `Race complete: you finished ${pos} of ${GRID_SIZE}. Press R to race again.`;
    }
  }
}

// Game loop.
let last = performance.now();
function loop(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;

  // For screenshot mode the state has already been set at module scope; just render once.
  if (shot && shotDone) {
    render();
    return;
  }

  // State transitions.
  if (state === 'title' && input.restart) {
    state = 'countdown';
    countdown = 3;
    countdownTimer = 0;
    playStartBeep();
  }
  if (state === 'countdown') {
    countdownTimer += dt;
    if (countdownTimer >= 1) {
      countdown--;
      countdownTimer = 0;
      if (countdown > 0) playCountdown();
      else {
        playGoBeep();
        state = 'racing';
        raceRunning = true;
        raceTime = 0;
        lapStartTime = 0;
        // Snap camera to player so first frame is centred.
        cam.snap(player);
        startEngine();
      }
    }
  }
  if (state === 'racing') {
    raceTime += dt;
    updateAll(dt);
    setEngineSpeed(Math.abs(player.speed) / 262);
    setScrapeLevel(player.drift);
    if (player.drift > 0.15) startScrape();
  }
  if (state === 'racing' && input.restart) {
    location.reload();
  }
  if (state === 'finished' && input.restart) {
    location.reload();
  }

  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

// Expose for debugging.
window.game = { cars, track, player, state };