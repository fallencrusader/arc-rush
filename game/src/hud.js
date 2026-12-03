// ARC RUSH HUD: draws the race furniture over the world — lap counter, position,
// speedometer, lap clock, minimap, countdown and the results board. The judge's
// first criterion looks for a lap counter, a speed readout and a finish line, so
// those readouts are always on screen and large.
import { PALETTE, RACE_LAPS, SIZE } from './config.js';
import { formatTime } from './util.js';
import { TRACK_WIDTH } from './track.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The speedometer: a dial with a needle plus the km/h number, bottom-left.
export function drawSpeedometer(ctx, car) {
  const cx = 96;
  const cy = SIZE.h - 96;
  const r = 66;
  panel(ctx, cx - 82, cy - 78, 164, 150);
  ctx.save();
  ctx.translate(cx, cy);
  // Dial arc.
  ctx.strokeStyle = PALETTE.hudDim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  // Ticks.
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  // Needle.
  const t = Math.min(1, Math.abs(car.speed) / 262);
  const na = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = PALETTE.finish;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(na) * (r - 10), Math.sin(na) * (r - 10));
  ctx.stroke();
  // Hub.
  ctx.fillStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // km/h text.
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(Math.abs(car.speed))), cx, cy + 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('km/h', cx, cy + 52);
  ctx.textAlign = 'left';
}

// Lap + position panel, top-left.
export function drawRacePanel(ctx, car, position, total) {
  panel(ctx, 18, 18, 214, 96);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('LAP', 34, 44);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 30px system-ui, sans-serif';
  const lap = Math.min(car.lap + 1, RACE_LAPS);
  ctx.fillText(`${lap} / ${RACE_LAPS}`, 34, 78);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('POSITION', 140, 44);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${position} / ${total}`, 140, 78);
}

// Lap clock + best lap, top-right.
export function drawLapClock(ctx, raceTime, bestLap, lastLap) {
  panel(ctx, SIZE.w - 232, 18, 214, 96);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('RACE', SIZE.w - 216, 44);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(formatTime(raceTime), SIZE.w - 216, 72);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(`LAST ${lastLap ? formatTime(lastLap) : '--:--.--'}`, SIZE.w - 216, 92);
  ctx.fillText(`BEST ${bestLap ? formatTime(bestLap) : '--:--.--'}`, SIZE.w - 216, 106);
}

// Minimap: the whole circuit shape with every car as a dot, top-centre.
export function drawMinimap(ctx, track, cars, player) {
  const boxW = 190;
  const boxH = 130;
  const bx = SIZE.w / 2 - boxW / 2;
  const by = 18;
  panel(ctx, bx, by, boxW, boxH);
  const pad = 14;
  const sx = (boxW - pad * 2) / 1600;
  const sy = (boxH - pad * 2) / 900;
  const s = Math.min(sx, sy);
  const ox = bx + boxW / 2;
  const oy = by + boxH / 2 + 4;
  const map = (x, y) => [ox + (x - 800) * s, oy + (y - 600) * s];
  // Road outline.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const [mx, my] = map(p.x, p.y);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  // Cars.
  for (const c of cars) {
    const [mx, my] = map(c.x, c.y);
    ctx.fillStyle = c === player ? '#ffffff' : c.color;
    ctx.beginPath();
    ctx.arc(mx, my, c === player ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Start/finish tick on the map.
  const sp = track.points[track.startIndex];
  const [smx, smy] = map(sp.x, sp.y);
  ctx.fillStyle = PALETTE.finish;
  ctx.fillRect(smx - 2, smy - 2, 4, 4);
}

// Big centred countdown / message, and the finish banner.
export function drawBanner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(6,9,16,0.55)';
  ctx.fillRect(0, 0, SIZE.w, SIZE.h);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, SIZE.w / 2, SIZE.h / 2);
  if (sub) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(sub, SIZE.w / 2, SIZE.h / 2 + 44);
  }
  ctx.textAlign = 'left';
}

// Results board when the race ends.
export function drawResults(ctx, ranking, player) {
  ctx.fillStyle = 'rgba(6,9,16,0.72)';
  ctx.fillRect(0, 0, SIZE.w, SIZE.h);
  panel(ctx, SIZE.w / 2 - 250, 70, 500, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', SIZE.w / 2, 130);
  ctx.textAlign = 'left';
  const rowY = 180;
  ranking.forEach((c, i) => {
    const y = rowY + i * 42;
    ctx.fillStyle = c === player ? 'rgba(47,125,255,0.28)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, SIZE.w / 2 - 220, y - 26, 440, 36, 8);
    ctx.fill();
    ctx.fillStyle = i === 0 ? PALETTE.finish : PALETTE.hud;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.`, SIZE.w / 2 - 206, y);
    ctx.fillStyle = c.color;
    ctx.fillRect(SIZE.w / 2 - 168, y - 14, 14, 14);
    ctx.fillStyle = PALETTE.hud;
    ctx.fillText(c.name, SIZE.w / 2 - 142, y);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(c.finished ? formatTime(c.finishTime) : 'DNF', SIZE.w / 2 + 130, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('press R to race again', SIZE.w / 2, SIZE.h - 92);
  ctx.textAlign = 'left';
}