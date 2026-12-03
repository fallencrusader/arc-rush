// ARC RUSH renderer: draws the world top-down — grass, the asphalt ribbon, kerbs,
// the checkered start/finish line, trackside scenery, skid marks and the cars.
import { PALETTE, SIZE } from './config.js';
import { TRACK_WIDTH, KERB_WIDTH } from './track.js';

// Set up the transform so world coordinates map onto the canvas around the camera.
function applyCamera(ctx, cam) {
  ctx.setTransform(cam.zoom, 0, 0, cam.zoom, SIZE.w / 2 - cam.x * cam.zoom, SIZE.h / 2 - cam.y * cam.zoom);
}

export function drawWorld(ctx, track, scenery, cam) {
  // Grass background, with a subtle mown-stripe pattern that scrolls with the camera.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, SIZE.w, SIZE.h);
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = PALETTE.grassDark;
  ctx.lineWidth = 46;
  const stripe = 120;
  const offset = ((-cam.x * 0.5) % (stripe * 2) + stripe * 2) % (stripe * 2);
  for (let x = -SIZE.w; x < SIZE.w * 2; x += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(x + offset, -SIZE.h);
    ctx.lineTo(x + offset + stripe, SIZE.h * 2);
    ctx.stroke();
  }
  ctx.restore();

  applyCamera(ctx, cam);
  drawTrack(ctx, track);
  drawScenery(ctx, scenery);
}

// The road: stroke the centreline wide for asphalt, then draw edge lines and kerbs.
function drawTrack(ctx, track) {
  const pts = track.points;
  const w = TRACK_WIDTH;

  // Outer kerb band (red/white segments drawn along the whole loop).
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  // Grass run-off edging.
  strokeLoop(ctx, pts, w + 26, '#1f5c3a');

  // Kerb base (white), then red segments over it.
  strokeLoop(ctx, pts, w + KERB_WIDTH * 2, PALETTE.kerb);
  drawKerbSegments(ctx, pts, w + KERB_WIDTH);

  // Asphalt.
  strokeLoop(ctx, pts, w, PALETTE.asphalt);
  // A darker centre band adds depth to the tarmac.
  ctx.globalAlpha = 0.35;
  strokeLoop(ctx, pts, w * 0.62, PALETTE.asphaltDark);
  ctx.globalAlpha = 1;

  // White edge lines just inside the asphalt.
  ctx.globalAlpha = 0.85;
  strokeLoop(ctx, pts, w - 6, PALETTE.line, 3);
  ctx.globalAlpha = 1;

  drawStartFinish(ctx, track);
}

function strokeLoop(ctx, pts, width, color, alphaLine) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (alphaLine) {
    ctx.strokeStyle = color;
    ctx.lineWidth = alphaLine;
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Red kerb segments every few samples around the loop, drawn as short thick strokes.
function drawKerbSegments(ctx, pts, radius) {
  ctx.strokeStyle = PALETTE.kerbRed;
  ctx.lineWidth = KERB_WIDTH;
  const seg = 5;
  for (let i = 0; i < pts.length; i += seg * 2) {
    ctx.beginPath();
    for (let j = 0; j < seg; j++) {
      const p = pts[(i + j) % pts.length];
      if (j === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

// The start/finish line: a checkered band across the road at the start index, plus a
// painted finish banner so it "means something" in a screenshot.
function drawStartFinish(ctx, track) {
  const pts = track.points;
  const p = pts[track.startIndex];
  const half = TRACK_WIDTH / 2;
  const cols = 10;
  const rows = 2;
  const cell = TRACK_WIDTH / cols;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx) + Math.PI / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111318';
      ctx.fillRect(-half + c * cell, r * cell - rows * cell / 2, cell, cell);
    }
  }
  ctx.restore();

  // The finish gantry: a bright bar across the road, in world space.
  const nx = p.nx;
  const ny = p.ny;
  ctx.strokeStyle = PALETTE.finish;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x - nx * (half + 34), p.y - ny * (half + 34));
  ctx.lineTo(p.x + nx * (half + 34), p.y + ny * (half + 34));
  ctx.stroke();
}

// Tyre stacks, marshal posts and grandstands beside the track.
function drawScenery(ctx, scenery) {
  for (const s of scenery) {
    if (s.kind === 'tyre') {
      ctx.fillStyle = '#1b1e24';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#33373f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (s.kind === 'post') {
      ctx.fillStyle = '#e8b23a';
      ctx.fillRect(s.x - 2, s.y - 8, 4, 16);
    } else if (s.kind === 'grandstand') {
      ctx.fillStyle = '#243044';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = '#33415c';
      for (let i = 0; i < s.w; i += 12) ctx.fillRect(s.x + i, s.y + 4, 8, s.h - 8);
      // A crowd of little dots on the stand.
      ctx.fillStyle = '#f0c060';
      for (let i = 0; i < s.w; i += 9) {
        ctx.fillRect(s.x + i + 2, s.y + 6 + ((i * 7) % (s.h - 14)), 3, 3);
      }
    }
  }
}

// A car seen from above: body, roof, windscreen, wheels, and a headlight glow.
export function drawCar(ctx, car, isPlayer) {
  const L = 34;
  const W = 22;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 3, L, W, 6);
  ctx.fill();

  // Wheels.
  ctx.fillStyle = PALETTE.carTyre;
  roundRect(ctx, -L / 2 + 2, -W / 2 - 2, 9, 6, 2);
  ctx.fill();
  roundRect(ctx, -L / 2 + 2, W / 2 - 4, 9, 6, 2);
  ctx.fill();
  roundRect(ctx, L / 2 - 11, -W / 2 - 2, 9, 6, 2);
  ctx.fill();
  roundRect(ctx, L / 2 - 11, W / 2 - 4, 9, 6, 2);
  ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
  grad.addColorStop(0, isPlayer ? PALETTE.carPlayerDark : shade(car.color, -0.35));
  grad.addColorStop(0.5, car.color);
  grad.addColorStop(1, isPlayer ? PALETTE.carPlayerDark : shade(car.color, -0.2));
  ctx.fillStyle = grad;
  roundRect(ctx, -L / 2, -W / 2, L, W, 6);
  ctx.fill();

  // Nose highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, L / 2 - 9, -W / 2 + 3, 6, W - 6, 3);
  ctx.fill();

  // Windscreen and roof.
  ctx.fillStyle = PALETTE.carGlass;
  roundRect(ctx, 1, -W / 2 + 4, 8, W - 8, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(ctx, -L / 2 + 6, -W / 2 + 4, 10, W - 8, 3);
  ctx.fill();

  // Headlights.
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(L / 2 - 2, -W / 2 + 4, 2, 3);
  ctx.fillRect(L / 2 - 2, W / 2 - 7, 2, 3);

  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Darken/lighten a hex colour by a ratio (-1..1).
export function shade(hex, ratio) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (ratio < 0) {
    r = Math.round(r * (1 + ratio));
    g = Math.round(g * (1 + ratio));
    b = Math.round(b * (1 + ratio));
  } else {
    r = Math.round(r + (255 - r) * ratio);
    g = Math.round(g + (255 - g) * ratio);
    b = Math.round(b + (255 - b) * ratio);
  }
  return `rgb(${r},${g},${b})`;
}

// Skid marks and a speed blur behind a drifting car.
export function drawSkid(ctx, x, y, angle, strength) {
  if (strength <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(20,20,24,${Math.min(0.4, strength * 0.5)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-26, -8);
  ctx.moveTo(-14, 8);
  ctx.lineTo(-26, 8);
  ctx.stroke();
  ctx.restore();
}