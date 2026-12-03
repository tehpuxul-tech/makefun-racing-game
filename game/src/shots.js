// Balap Pantura — screenshot scenes and the bot autopilot.
// `?shot=start|race|overtake|end&seed=N` freezes a composed scene for a
// screenshot; `?bot=1&seed=N` lets the autopilot race and reports the
// result in the document title.
import { RACE, TRACK } from './config.js';
import { createWorld, startRace } from './world.js';
import { curveAhead } from './track.js';

// Put a car on the centreline at a sample index, on a given lap.
function placeAt(state, car, lap, sampleIndex, lateral, speed) {
  const track = state.track;
  const s = track.samples[sampleIndex % track.count];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.angle = s.angle;
  car.speed = speed;
  car.vx = Math.cos(s.angle) * speed;
  car.vy = Math.sin(s.angle) * speed;
  car.sample = sampleIndex % track.count;
  car.lap = lap;
  car.progress = lap * track.count + sampleIndex;
  car.lapProgress = sampleIndex;
  car.nextGate = Math.min(TRACK.gates - 1, Math.floor(sampleIndex / (track.count / TRACK.gates)) + 1);
}

// Freeze a composed scene for one screenshot. Every value is fixed, so
// the same shot name always renders the same frame.
export function setupShot(state, name, seed) {
  const track = state.track;
  if (name === 'start') {
    // Title screen over the grid at the start line.
    state.mode = 'title';
    state.time = 0.2; // blink phase on: the start prompt is visible
    state.camera.x = state.cars[0].x;
    state.camera.y = state.cars[0].y;
    return;
  }
  if (name === 'race') {
    startRace(state);
    state.mode = 'play';
    state.time = 25.0; // 3.2 s countdown + lap 1 (15.2 s) + 6.6 s into lap 2
    state.countdown = 0;
    const player = state.cars[0];
    player.lapTimes = [15.2];
    player.bestLap = 15.2;
    player.lapStart = 18.4;
    player.boost = 70;
    placeAt(state, player, 1, 300, -20, 350);
    placeAt(state, state.cars[1], 1, 332, 30, 340);
    placeAt(state, state.cars[2], 1, 268, 40, 330);
    placeAt(state, state.cars[3], 1, 210, -30, 320);
    state.camera.x = player.x;
    state.camera.y = player.y;
    return;
  }
  if (name === 'overtake') {
    startRace(state);
    state.mode = 'play';
    state.time = 44.6; // 3.2 s countdown + 15.2 + 14.1 + 12.1 s into lap 3
    state.countdown = 0;
    const player = state.cars[0];
    player.lapTimes = [15.2, 14.1];
    player.bestLap = 14.1;
    player.lapStart = 32.5;
    player.boost = 55;
    player.boosting = true;
    placeAt(state, player, 2, 560, -30, 415);
    placeAt(state, state.cars[1], 2, 585, 25, 380);
    placeAt(state, state.cars[2], 2, 520, -40, 370);
    placeAt(state, state.cars[3], 2, 470, 30, 360);
    state.camera.x = player.x;
    state.camera.y = player.y;
    return;
  }
  // 'end': the results screen after a win.
  const fresh = createWorld(seed);
  fresh.mode = 'finished';
  fresh.time = 46.3;
  fresh.result = {
    place: 1,
    totalTime: 46.3,
    bestLap: 13.8,
    lapTimes: [15.2, 14.1, 13.8],
    cars: [
      { name: 'Komodo', number: 7, color: '#e33f2e', place: 1, laps: 3, bestLap: 13.8, finished: true, finishTime: 46.3 },
      { name: 'Elang', number: 11, color: '#2e7fe3', place: 2, laps: 3, bestLap: 14.6, finished: true, finishTime: 48.9 },
      { name: 'Macan', number: 23, color: '#f2a007', place: 3, laps: 3, bestLap: 15.4, finished: true, finishTime: 52.2 },
      { name: 'Garuda', number: 88, color: '#37c978', place: 4, laps: 2, bestLap: 16.1, finished: false, finishTime: null },
    ],
  };
  // Park the cars on the start straight behind the results overlay.
  fresh.cars.forEach((car, i) => {
    placeAt(fresh, car, 0, (fresh.track.count - 30 - i * 30) % fresh.track.count, i % 2 === 0 ? -34 : 34, 0);
  });
  fresh.camera.x = fresh.cars[0].x;
  fresh.camera.y = fresh.cars[0].y;
  Object.assign(state, fresh);
}

// --- the bot ----------------------------------------------------------------

// One frame of input for the autopilot: steer at a lookahead point on the
// centreline, brake for corners by the bend ahead, boost on straights.
export function botAction(state) {
  const player = state.cars[0];
  const track = state.track;
  const look = Math.floor(14 + Math.abs(player.speed) * 0.05);
  const target = track.samples[(player.sample + look) % track.count];
  const want = Math.atan2(target.y - player.y, target.x - player.x);
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const input = {
    up: true,
    down: false,
    left: steer < -0.08,
    right: steer > 0.08,
    boost: false,
    start: false,
    pause: false,
    mute: false,
  };
  const bend = curveAhead(track, player.sample, 26);
  let targetSpeed = RACE.maxSpeed;
  if (bend > 0.55) targetSpeed = 250;
  else if (bend > 0.32) targetSpeed = 320;
  if (player.speed > targetSpeed) {
    input.up = false;
    input.down = player.speed > targetSpeed + 40;
  }
  if (player.boost > 95 && bend < 0.12 && player.speed > 200) input.boost = true;
  return input;
}
