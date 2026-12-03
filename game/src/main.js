// Balap Pantura — the entry point: the game loop, screen modes, the bot
// smoke test (?bot=1&seed=N) and the frozen screenshot scenes
// (?shot=start|race|overtake|end&seed=N).
import { VIEW } from './config.js';
import { createWorld, startRace, update } from './world.js';
import { createInput } from './input.js';
import { draw } from './render.js';
import { unlockAudio, sounds, setMuted, isMuted, setEngine } from './audio.js';
import { setupShot, botAction } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10);
const shotName = params.get('shot');
const botMode = params.get('bot') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let state = createWorld(seed);
let paused = false;

// Exposed for the play-test driver: window.__balap.state reads the live
// world.
window.__balap = { state };

// Play the sounds for this frame's events, then clear them.
function playEvents() {
  for (const event of state.events) {
    if (event === 'beep') sounds.beep();
    else if (event === 'go') sounds.go();
    else if (event === 'checkpoint') sounds.checkpoint();
    else if (event === 'lap') sounds.lap();
    else if (event === 'boost') sounds.boost();
    else if (event === 'crash') sounds.crash();
    else if (event === 'finish' || event === 'fanfare') sounds.fanfare();
  }
  state.events.length = 0;
}

// One frame of the game, given the frame's input actions.
function step(dt, frame) {
  if (frame.mute) setMuted(!isMuted());
  if (frame.pause && (state.mode === 'play' || state.mode === 'countdown')) {
    paused = !paused;
    return;
  }
  if (paused) return;
  if (state.mode === 'title' && frame.start) {
    unlockAudio();
    startRace(state);
    return;
  }
  if (state.mode === 'finished' && frame.start) {
    unlockAudio();
    startRace(state);
    return;
  }
  update(state, dt, frame);
  if (state.mode === 'play' || state.mode === 'finished') playEvents();
  setEngine(Math.round(Math.abs(state.cars[0].speed) * 0.55), state.mode === 'play');
}

// --- screenshot scenes: one frozen frame, no loop -------------------------

if (shotName) {
  setupShot(state, shotName, seed);
  draw(ctx, state, false);
  document.title = `shot-${shotName}`;
} else if (botMode) {
  runBot();
} else {
  const input = createInput(canvas);
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt, input.takeFrame());
    draw(ctx, state, paused);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// --- the bot smoke test ----------------------------------------------------

// The autopilot races with a fixed timestep, 20 steps per animation
// frame, until the race finishes or 240 simulated seconds pass. The
// result lands in #bot-result and the title becomes 'bot-done'.
function runBot() {
  startRace(state);
  const dt = 1 / 60;
  const stepsPerFrame = 20;
  const maxSimSeconds = 240;
  let simTime = 0;
  const tick = () => {
    for (let i = 0; i < stepsPerFrame && state.mode !== 'finished'; i++) {
      if (state.mode === 'countdown') {
        update(state, dt, { up: false, down: false, left: false, right: false, boost: false, start: false, pause: false, mute: false });
      } else if (state.mode === 'play') {
        update(state, dt, botAction(state));
      } else {
        break;
      }
      simTime += dt;
      if (simTime >= maxSimSeconds) break;
    }
    draw(ctx, state, false);
    if (state.mode !== 'finished' && simTime < maxSimSeconds) {
      requestAnimationFrame(tick);
      return;
    }
    const player = state.cars[0];
    const result = {
      place: player.place,
      laps: player.lap,
      lapTimes: player.lapTimes.map((t) => Math.round(t * 100) / 100),
      bestLap: player.bestLap ? Math.round(player.bestLap * 100) / 100 : null,
      time: Math.round(simTime),
      mode: state.mode,
      result: state.result
        ? { place: state.result.place, totalTime: Math.round(state.result.totalTime * 100) / 100 }
        : null,
      rivals: state.cars.slice(1).map((c) => ({
        name: c.name,
        place: c.place,
        laps: c.lap,
        finishTime: c.finishTime ? Math.round(c.finishTime * 100) / 100 : null,
      })),
    };
    let pre = document.getElementById('bot-result');
    if (!pre) {
      pre = document.createElement('pre');
      pre.id = 'bot-result';
      document.body.appendChild(pre);
    }
    pre.textContent = JSON.stringify(result);
    document.title = 'bot-done';
  };
  requestAnimationFrame(tick);
}
