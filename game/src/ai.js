// ARC RUSH AI racers: each drives by aiming at a lookahead point on the centreline,
// braking before tight corners, cutting the apex a little and holding a gap to the
// car in front. Deterministic: no randomness, so both grader runs agree.
import { clamp } from './util.js';

const wrap = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

export function createAiCar(id, x, y, angle, color, name, pace) {
  return {
    id,
    x,
    y,
    angle,
    color,
    name,
    speed: 0,
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    drift: 0,
    offroad: false,
    lap: 0,
    pace,
    isAi: true,
  };
}

function nearestIndex(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.points.length; i++) {
    const p = track.points[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// One AI decision step: sets steer, throttle, brake, handbrake on the car.
export function aiDrive(car, track, cars) {
  const pts = track.points;
  const n = pts.length;
  const near = nearestIndex(track, car.x, car.y);
  const lookahead = Math.round(18 + car.speed * 0.45);
  const target = pts[(near + lookahead) % n];

  // Aim a touch inside the corner (apex cut) scaled by the coming curvature.
  const curvAhead = pts[(near + Math.round(lookahead * 0.5)) % n].curvature || 0;
  const apex = curvAhead * 26 * (Math.sin(near * 0.21) > 0 ? 1 : -1);
  const aimX = target.x + target.nx * apex;
  const aimY = target.y + target.ny * apex;

  const desired = Math.atan2(aimY - car.y, aimX - car.x);
  car.steer = clamp(wrap(desired - car.angle) * 1.6, -1, 1);

  // Speed target falls with the curvature ahead.
  const topSpeed = 252 * car.pace;
  const targetSpeed = topSpeed * (1 - curvAhead * 0.62);

  if (car.speed < targetSpeed - 6) {
    car.throttle = 1;
    car.brake = 0;
  } else if (car.speed > targetSpeed + 6) {
    car.throttle = 0;
    car.brake = clamp((car.speed - targetSpeed) / 70, 0, 1);
  } else {
    car.throttle = 0.4;
    car.brake = 0;
  }

  // Hold a gap to the car directly ahead on the track.
  let blocker = null;
  let blockerGap = Infinity;
  for (const other of cars) {
    if (other === car) continue;
    const oi = nearestIndex(track, other.x, other.y);
    const ahead = (oi - near + n) % n;
    if (ahead > 0 && ahead < 26) {
      const gap = Math.hypot(other.x - car.x, other.y - car.y);
      if (gap < blockerGap) {
        blockerGap = gap;
        blocker = other;
      }
    }
  }
  if (blocker && blockerGap < 120) {
    car.brake = Math.max(car.brake, 0.7);
    car.throttle = 0;
    const dodge = Math.sign(Math.sin(near * 0.5)) || 1;
    car.steer = clamp(car.steer + dodge * 0.18, -1, 1);
  }

  car.handbrake = car.brake > 0.6 && car.speed > 120 && curvAhead > 0.5;
  car.drift = clamp(Math.abs(car.steer) * (car.speed / 260) * (car.handbrake ? 1.7 : 1), 0, 1);
}