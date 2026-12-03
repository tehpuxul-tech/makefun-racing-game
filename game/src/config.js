// Balap Pantura — shared constants: view, world, track, cars, physics.
export const VIEW = { width: 1280, height: 720 };

// The world the circuit lives in (bigger than the screen; the camera
// follows the player's car).
export const WORLD = { width: 2600, height: 1800 };

// Track centreline control points (Catmull-Rom, closed loop). A night
// Pantura coastal circuit: long straights, a fast sweeper, a tight
// chicane through the kampung, and a hairpin back onto the start straight.
export const TRACK_POINTS = [
  [520, 1480],
  [360, 1020],
  [460, 460],
  [1010, 300],
  [1520, 280],
  [2110, 400],
  [2310, 820],
  [2210, 1310],
  [1810, 1560],
  [1310, 1460],
  [1110, 1150],
  [920, 1510],
];

export const TRACK = {
  halfWidth: 88,
  samples: 640,
  gates: 8,
  boostPads: [80, 300, 480], // sample indices on the straights
  boostRadius: 46,
};

export const RACE = {
  laps: 3,
  maxSpeed: 430, // px/s on tarmac (~236 km/h on the readout)
  accel: 280,
  brake: 520,
  reverseMax: 120,
  offTrackMax: 150,
  drag: 0.35, // 1/s speed decay when coasting
  steerRate: 2.6, // rad/s at full lock
  grip: 6.0, // how fast velocity aligns with heading (1/s)
  boostAccel: 420,
  boostTime: 2.0,
  boostRegen: 6, // meter points per second
  boostPadGain: 35,
};

// The four cars on the grid. The player is index 0 (the red "Komodo").
export const CARS = [
  { name: 'Komodo', color: '#e33f2e', dark: '#8f1f14', number: 7, skill: 1.0 },
  { name: 'Elang', color: '#2e7fe3', dark: '#144a8f', number: 11, skill: 0.985 },
  { name: 'Macan', color: '#f2a007', dark: '#8f5c00', number: 23, skill: 0.97 },
  { name: 'Garuda', color: '#37c978', dark: '#0f7a3d', number: 88, skill: 0.955 },
];

export const COLORS = {
  grass: '#0b2e16',
  grassDark: '#082412',
  sand: '#3a2f1c',
  asphalt: '#23262e',
  asphaltEdge: '#3a3f4d',
  line: '#e8e4d2',
  neonCyan: '#29e6ff',
  neonPink: '#ff2e88',
  neonYellow: '#ffd23f',
  hudBg: 'rgba(8, 12, 20, 0.72)',
  hudLine: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f4f8',
  dim: '#9aa3b2',
};
