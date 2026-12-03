// ARC RUSH car: arcade physics. A scalar speed along a heading, steering scaled by
// speed, a handbrake that bleeds speed for extra rotation (drift), and off-track
// grip loss. Cars keep the state the renderer and lap counter need.
import { clamp } from './util.js';

export const CAR = {
  length: 34,
  width: 22,
  accel: 155,
  brake: 360,
  reverseMax: 42,
  maxSpeed: 262,
  drag: 0.014,
  steerGain: 2.3,
  handbrakeSlip: 0.93,
};

export function createCar(id, x, y, angle, color, name) {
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
    finished: false,
    progress: 0,
  };
}

// Advance one physics step. Mutates the car.
export function step(car, dt, offroadAt) {
  car.angle += car.steer * CAR.steerGain * dt * clamp(Math.abs(car.speed) / 70 + 0.35, 0.35, 1.4);
  if (car.handbrake) car.angle += car.steer * 2.0 * dt;
  if (car.throttle > 0) car.speed += CAR.accel * car.throttle * dt;
  if (car.brake > 0) car.speed -= CAR.brake * car.brake * dt;
  car.speed -= car.speed * CAR.drag * dt * Math.abs(car.speed) * 0.06;
  if (car.handbrake) car.speed *= CAR.handbrakeSlip;
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  car.speed = clamp(car.speed, -CAR.reverseMax, CAR.maxSpeed);
  car.offroad = offroadAt ? offroadAt(car.x, car.y) : false;
  if (car.offroad) car.speed *= 0.9;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  car.drift = clamp(Math.abs(car.steer) * (Math.abs(car.speed) / CAR.maxSpeed) * (car.handbrake ? 1.7 : 1), 0, 1);
}