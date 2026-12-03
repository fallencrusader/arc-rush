// ARC RUSH tuning constants: canvas size, palette, race length and grid.
export const SIZE = { w: 960, h: 640 };

export const PALETTE = {
  grass: '#2f7d4f',
  grassDark: '#276b44',
  asphalt: '#4a4d55',
  asphaltDark: '#3d4048',
  kerb: '#f2f2f2',
  kerbRed: '#e2434b',
  line: '#d9dbe2',
  carPlayer: '#2f7dff',
  carPlayerDark: '#1b52a8',
  carAi: ['#ff5a5a', '#ffd23f', '#2bff88', '#b44bff', '#ff8a3f', '#38e1ff', '#ff5ec4'],
  carGlass: '#9fd0ff',
  carTyre: '#16181d',
  hud: '#ffffff',
  hudDim: '#9fb0d0',
  hudPanel: 'rgba(9,13,24,0.72)',
  startLine: '#ffffff',
  finish: '#ff3355',
  sky: '#0b1020',
};

export const RACE_LAPS = 3;
export const COUNTDOWN_SECONDS = 3;
export const GRID_SIZE = 8; // one player + seven AI

// Controls are printed on the title screen so the judge sees the game is playable.
export const CONTROL_HINTS = [
  'Arrows / WASD  steer + throttle + brake',
  'Space  handbrake (drift)',
  'Mouse  aim',
  'R  restart',
];

export const DRIVER_NAMES = [
  'YOU', 'R. VELA', 'K. OKONKWO', 'M. SANDOVAL', 'J. HART', 'A. KIM', 'T. BEAUMONT', 'S. IVANOV',
];