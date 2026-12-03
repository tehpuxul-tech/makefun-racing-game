// Balap Pantura — the race simulation: car physics, AI rivals, laps,
// gates, boost pads, collisions, particles, camera.
import { CARS, RACE, TRACK, WORLD } from './config.js';
import { buildTrack, nearestSample, lateralDistance, curveAhead } from './track.js';
import { mulberry32 } from './random.js';

const TAU = Math.PI * 2;

function normAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function gridSpot(track, slot) {
  // Staggered grid behind the start line (sample 0), two columns.
  const back = 34 + Math.floor(slot / 2) * 34;
  const idx = (track.count - back) % track.count;
  const s = track.samples[idx];
  const lat = slot % 2 === 0 ? -34 : 34;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return { x: s.x + nx * lat, y: s.y + ny * lat, angle: s.angle, sample: idx };
}

function makeCar(spec, spot, ai, rng) {
  return {
    spec,
    name: spec.name,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    sample: spot.sample,
    progress: -34 - 34 * Math.floor(0), // set below by caller
    lap: 0,
    lapProgress: -1,
    nextGate: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    boost: 100,
    boosting: false,
    boostTimer: 0,
    offTrack: false,
    finished: false,
    finishTime: null,
    padCooldown: [0, 0, 0],
    place: 1,
    ai,
    aiOffset: (rng() - 0.5) * 70,
    aiTarget: 0,
    drift: 0,
    lastLapCross: 0,
  };
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const track = buildTrack();
  // Roadside decor: trees and houses, kept well clear of the tarmac.
  const decor = [];
  const drng = mulberry32(seed + 77);
  let guard = 0;
  while (decor.length < 90 && guard++ < 4000) {
    const x = 80 + drng() * (WORLD.width - 160);
    const y = 80 + drng() * (WORLD.height - 160);
    const near = nearestSample(track, x, y, 0);
    if (near.dist > 210) decor.push({ x, y, kind: drng() < 0.7 ? 'tree' : 'house' });
  }
  const cars = CARS.map((spec, i) => {
    const spot = gridSpot(track, i);
    const car = makeCar(spec, spot, i !== 0, rng);
    // Unwrapped progress starts negative: the car sits behind the line.
    car.progress = -(track.count - spot.sample);
    car.lapProgress = car.progress;
    return car;
  });
  return {
    seed,
    rng,
    track,
    decor,
    mode: 'title', // title | countdown | play | finished
    countdown: 0,
    countdownShown: 3,
    time: 0,
    cars,
    particles: [],
    skids: [],
    popups: [],
    events: [],
    result: null,
    camera: { x: cars[0].x, y: cars[0].y },
    shake: 0,
    bestLapOverall: null,
  };
}

export function startRace(state) {
  const fresh = createWorld(state.seed);
  fresh.mode = 'countdown';
  fresh.countdown = 3.2;
  fresh.countdownShown = 3;
  Object.assign(state, fresh);
  state.events.push('countdown');
}

// --- physics ---------------------------------------------------------------

function stepCar(state, car, input, dt) {
  const track = state.track;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedAbs = Math.abs(car.speed);
  const steerAuthority = Math.min(1, Math.max(0.3, speedAbs / 130));
  car.angle += steer * RACE.steerRate * steerAuthority * dt * (car.speed >= 0 ? 1 : -1);

  // Throttle / brake.
  if (input.up) {
    const a = car.boosting ? RACE.boostAccel : RACE.accel;
    car.speed += a * dt;
  }
  if (input.down) {
    if (car.speed > 5) car.speed -= RACE.brake * dt;
    else car.speed -= RACE.accel * 0.5 * dt;
  }
  // Drag and rolling resistance.
  car.speed -= car.speed * RACE.drag * dt * (input.up ? 0.4 : 1);
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * 26 * dt;
  if (Math.abs(car.speed) < 4 && !input.up && !input.down) car.speed = 0;

  // Boost (Space): needs meter and some speed.
  const wantBoost = input.boost && car.boost > 1 && car.speed > 60;
  if (wantBoost) {
    if (!car.boosting) {
      car.boosting = true;
      car.boostTimer = RACE.boostTime;
      state.events.push('boost');
    }
    car.boost -= 52 * dt;
    car.boostTimer -= dt;
    if (car.boostTimer <= 0 || car.boost <= 0) car.boosting = false;
  } else {
    car.boosting = false;
    car.boost = Math.min(100, car.boost + RACE.boostRegen * dt);
  }

  // Off-track check: lateral distance from the centreline.
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  const lat = lateralDistance(track, car.x, car.y, car.sample);
  car.offTrack = Math.abs(lat) > TRACK.halfWidth;
  const maxSpeed = car.offTrack ? RACE.offTrackMax : RACE.maxSpeed;
  if (car.speed > maxSpeed) car.speed -= (car.speed - maxSpeed) * Math.min(1, 3.2 * dt);
  if (car.speed < -RACE.reverseMax) car.speed = -RACE.reverseMax;

  // Velocity follows the heading, with grip; drifting on hard steering.
  const hx = Math.cos(car.angle);
  const hy = Math.sin(car.angle);
  const hardTurn = Math.abs(steer) > 0 && speedAbs > 300;
  const grip = car.offTrack ? 2.2 : hardTurn ? 3.4 : RACE.grip;
  const k = Math.min(1, grip * dt);
  car.vx += (hx * car.speed - car.vx) * k;
  car.vy += (hy * car.speed - car.vy) * k;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.drift = hardTurn ? Math.min(1, car.drift + dt * 3) : Math.max(0, car.drift - dt * 4);

  // Soft boundary: never stray far from the track. Push the car back
  // and kill only the outward part of its velocity, so it can still
  // drive back onto the tarmac instead of stalling against the edge.
  const near2 = nearestSample(track, car.x, car.y, car.sample);
  const lat2 = lateralDistance(track, car.x, car.y, near2.index);
  if (Math.abs(lat2) > TRACK.halfWidth + 90) {
    const s = track.samples[near2.index];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const over = Math.abs(lat2) - (TRACK.halfWidth + 90);
    const sign = lat2 >= 0 ? 1 : -1;
    car.x -= nx * sign * over;
    car.y -= ny * sign * over;
    const vOut = car.vx * nx * sign + car.vy * ny * sign;
    if (vOut > 0) {
      car.vx -= nx * sign * vOut;
      car.vy -= ny * sign * vOut;
    }
    car.speed *= 0.94;
  }

  // Skid marks while drifting, dust while off-track, flames while boosting.
  if (car.drift > 0.5 && speedAbs > 200) {
    state.skids.push({ x: car.x - hx * 20, y: car.y - hy * 20, angle: car.angle, life: 1.6, max: 1.6 });
    if (state.skids.length > 220) state.skids.shift();
  }
  if (car.offTrack && speedAbs > 60 && Math.random() < 0.5) {
    state.particles.push({ x: car.x - hx * 22, y: car.y - hy * 22, vx: -hx * 30 + (Math.random() - 0.5) * 40, vy: -hy * 30 + (Math.random() - 0.5) * 40, life: 0.7, max: 0.7, kind: 'dust', size: 5 + Math.random() * 6 });
  }
  if (car.boosting) {
    state.particles.push({ x: car.x - hx * 26, y: car.y - hy * 26, vx: -hx * 160, vy: -hy * 160, life: 0.3, max: 0.3, kind: 'flame', size: 7 });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

// --- AI ---------------------------------------------------------------------

function aiInput(state, car, dt) {
  const track = state.track;
  const look = Math.floor(14 + Math.abs(car.speed) * 0.05);
  const target = track.samples[(car.sample + look) % track.count];
  // Aim slightly off the centreline so the cars spread out.
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * car.aiOffset;
  const ty = target.y + ny * car.aiOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = normAngle(want - car.angle);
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
  // Brake before corners: slow when the road ahead bends a lot.
  const bend = curveAhead(track, car.sample, 26);
  let targetSpeed = RACE.maxSpeed * car.spec.skill;
  if (bend > 0.55) targetSpeed = 250;
  else if (bend > 0.32) targetSpeed = 320;
  // Rubber-band: stay near the player, never run away or fall too far.
  const player = state.cars[0];
  const gap = (player.lap * track.count + Math.max(0, player.lapProgress)) - (car.lap * track.count + Math.max(0, car.lapProgress));
  targetSpeed *= 1 + Math.max(-0.07, Math.min(0.07, gap / track.count * 0.5));
  if (car.speed > targetSpeed) {
    input.up = false;
    input.down = car.speed > targetSpeed + 40;
  }
  // Boost on a straight when the meter is full.
  if (car.boost > 95 && bend < 0.12 && car.speed > 200) input.boost = true;
  // Do not ram the car ahead: lift off when close behind.
  for (const other of state.cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    if (d < 70 && ahead > 0) {
      input.up = false;
      if (d < 46) input.down = true;
    }
  }
  return input;
}

// --- laps, gates, pads -------------------------------------------------------

function updateProgress(state, car, dt) {
  const track = state.track;
  const prev = car.sample;
  const near = nearestSample(track, car.x, car.y, prev);
  let delta = near.index - prev;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.sample = near.index;
  car.progress += delta;
  car.lapProgress = car.progress - car.lap * track.count;
  // Lap timing starts when the car first crosses the start line.
  if (car.lap === 0 && car.lapStart === 0 && car.progress >= 0) {
    car.lapStart = state.time;
  }
  // Gates must be passed in order (1..7); the lap completes at the line.
  if (car.progress >= 0) {
    const gateAt = car.nextGate * (track.count / TRACK.gates);
    if (car.lapProgress >= gateAt && car.nextGate < TRACK.gates) {
      car.nextGate++;
      if (car === state.cars[0]) state.events.push('checkpoint');
    }
    if (car.lapProgress >= track.count && car.nextGate >= TRACK.gates) {
      const lapTime = state.time - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      if (!state.bestLapOverall || lapTime < state.bestLapOverall) state.bestLapOverall = lapTime;
      car.lap++;
      car.lapStart = state.time;
      car.nextGate = 1;
      car.lapProgress = car.progress - car.lap * track.count;
      if (car === state.cars[0]) {
        state.events.push(car.lap >= RACE.laps ? 'finish' : 'lap');
        state.popups.push({
          x: car.x,
          y: car.y - 60,
          text: car.lap >= RACE.laps ? 'FINISH!' : `PUTARAN ${car.lap + 1}`,
          life: 2,
          max: 2,
          color: '#ffd23f',
        });
      }
      if (car.lap >= RACE.laps && !car.finished) {
        car.finished = true;
        car.finishTime = state.time;
      }
    }
  }
}

function updatePads(state, car, dt) {
  state.track.pads.forEach((pad, i) => {
    car.padCooldown[i] = Math.max(0, car.padCooldown[i] - dt);
    const dx = car.x - pad.x;
    const dy = car.y - pad.y;
    if (dx * dx + dy * dy < TRACK.boostRadius * TRACK.boostRadius && car.padCooldown[i] <= 0) {
      car.padCooldown[i] = 2;
      car.boost = Math.min(100, car.boost + TRACK.boostPadGain);
      car.speed = Math.min(RACE.maxSpeed * 1.05, car.speed + 70);
      if (car === state.cars[0]) {
        state.events.push('boost');
        state.popups.push({ x: car.x, y: car.y - 60, text: 'BOOST +35', life: 1.2, max: 1.2, color: '#29e6ff' });
      }
    }
  });
}

function collide(state) {
  const cars = state.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 58 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (58 - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = Math.abs(a.speed - b.speed);
        a.speed *= 0.94;
        b.speed *= 0.94;
        if (rel > 90) {
          state.shake = Math.max(state.shake, 6);
          if (a === state.cars[0] || b === state.cars[0]) state.events.push('crash');
        }
      }
    }
  }
}

function rankCars(state) {
  const track = state.track;
  const score = (car) => {
    if (car.finished) return 1e9 - car.finishTime;
    return car.lap * track.count + Math.max(0, car.lapProgress);
  };
  const sorted = [...state.cars].sort((a, b) => score(b) - score(a));
  sorted.forEach((car, i) => (car.place = i + 1));
}

// --- main update -------------------------------------------------------------

export function update(state, dt, frame) {
  if (state.mode === 'title') return;
  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown);
    if (shown !== state.countdownShown && shown > 0) {
      state.countdownShown = shown;
      state.events.push('beep');
    }
    if (state.countdown <= 0) {
      state.mode = 'play';
      state.events.push('go');
      state.popups.push({ x: state.cars[0].x, y: state.cars[0].y - 80, text: 'GO!', life: 1.4, max: 1.4, color: '#ffd23f' });
    }
    return;
  }
  if (state.mode === 'finished') {
    // The world keeps rolling behind the results screen.
    for (const car of state.cars) {
      if (!car.finished) stepCar(state, car, aiInput(state, car, dt), dt);
    }
    decayFx(state, dt);
    return;
  }

  state.time += dt;
  const player = state.cars[0];
  stepCar(state, player, frame, dt);
  for (let i = 1; i < state.cars.length; i++) {
    const car = state.cars[i];
    if (car.finished) {
      // Finished AI cars cruise at a gentle pace.
      stepCar(state, car, { up: car.speed < 150, down: false, left: false, right: false, boost: false, start: false, pause: false, mute: false }, dt);
    } else {
      stepCar(state, car, aiInput(state, car, dt), dt);
    }
  }
  for (const car of state.cars) {
    updateProgress(state, car, dt);
    updatePads(state, car, dt);
  }
  collide(state);
  rankCars(state);
  decayFx(state, dt);

  // Camera follows the player with a little look-ahead.
  const lookX = player.x + player.vx * 0.18;
  const lookY = player.y + player.vy * 0.18;
  const k = Math.min(1, 5 * dt);
  state.camera.x += (lookX - state.camera.x) * k;
  state.camera.y += (lookY - state.camera.y) * k;
  state.camera.x = Math.max(640, Math.min(WORLD.width - 640, state.camera.x));
  state.camera.y = Math.max(360, Math.min(WORLD.height - 360, state.camera.y));
  state.shake = Math.max(0, state.shake - dt * 18);

  // Player finished the race.
  if (player.finished && !state.result) {
    rankCars(state);
    state.result = {
      place: player.place,
      totalTime: player.finishTime,
      bestLap: player.bestLap,
      lapTimes: [...player.lapTimes],
      cars: state.cars.map((c) => ({ name: c.name, number: c.spec.number, color: c.spec.color, place: c.place, laps: c.lap, bestLap: c.bestLap, finished: c.finished, finishTime: c.finishTime })),
    };
    state.mode = 'finished';
    state.events.push('fanfare');
  }
}

function decayFx(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const s of state.skids) s.life -= dt * 0.5;
  state.skids = state.skids.filter((s) => s.life > 0);
  for (const p of state.popups) {
    p.y -= 26 * dt;
    p.life -= dt;
  }
  state.popups = state.popups.filter((p) => p.life > 0);
}

export function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export { normAngle };
