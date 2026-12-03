// ARC RUSH input: keyboard (arrows / WASD / space / R) and mouse aiming, held as a
// live control state the main loop reads each frame. Attach the listeners to a
// target element (the canvas) plus the window for key events.
export function createInput() {
  const state = {
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    restart: false,
    aim: null, // {x, y} in canvas space while the mouse is over the game
  };
  const keys = new Set();

  const map = {
    ArrowLeft: 'L',
    a: 'L',
    A: 'L',
    ArrowRight: 'R',
    d: 'R',
    D: 'R',
    ArrowUp: 'U',
    w: 'U',
    W: 'U',
    ArrowDown: 'D',
    s: 'D',
    S: 'D',
    ' ': 'B',
    r: 'R',
    R: 'R',
  };

  function sync() {
    state.steer = (keys.has('R') ? 1 : 0) - (keys.has('L') ? 1 : 0);
    if (state.aim && state.aim.steer !== 0) state.steer = state.aim.steer;
    state.throttle = keys.has('U') ? 1 : 0;
    state.brake = keys.has('D') ? 1 : 0;
    state.handbrake = keys.has('B');
    state.restart = keys.has('R');
  }

  state.onKeyDown = (e) => {
    const k = map[e.key];
    if (!k) return;
    keys.add(k);
    e.preventDefault();
    sync();
  };
  state.onKeyUp = (e) => {
    const k = map[e.key];
    if (!k) return;
    keys.delete(k);
    sync();
  };
  state.onMouseMove = (e) => {
    if (!state.target) return;
    const rect = state.target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    state.aim = { x, y, steer: x < y ? -1 : 1 };
    sync();
  };
  state.target = null;
  return state;
}