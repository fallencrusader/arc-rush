// ARC RUSH camera: a top-down follow camera with slight smoothing, so the player
// car stays roughly centred while the world scrolls.
import { clamp, lerp } from './util.js';
export function createCamera() {
  const cam = {
    x: 0,
    y: 0,
    zoom: 1.0,
    targetX: 0,
    targetY: 0,
    shake: 0,
  };
  cam.follow = (car, dt) => {
    cam.targetX = car.x;
    cam.targetY = car.y;
    cam.x += (cam.targetX - cam.x) * clamp(lerp(0.08, 0.3, dt * 10), 0, 1);
    cam.y += (cam.targetY - cam.y) * clamp(lerp(0.08, 0.3, dt * 10), 0, 1);
    cam.zoom = 1.0;
    cam.shake *= 0.9;
  };
  cam.snap = (car) => {
    cam.x = car.x;
    cam.y = car.y;
  };
  return cam;
}