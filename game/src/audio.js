// Balap Pantura — WebAudio sounds, all synthesized, no audio files.
// The engine hum tracks the player's speed; the rest are short blips.
let audioCtx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function unlockAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = audioCtx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(audioCtx.destination);
      engineOsc.start();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

export function setEngine(speedKmh, racing) {
  if (!audioCtx || !engineOsc) return;
  const target = muted || !racing ? 0 : 0.035 + Math.min(0.05, (speedKmh / 240) * 0.05);
  engineGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.9, audioCtx.currentTime, 0.08);
}

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function blip(freq, dur, type, vol, slideTo) {
  if (!audioCtx || muted) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Audio is best-effort; the game plays fine without it.
  }
}

export const sounds = {
  beep() {
    blip(660, 0.12, 'square', 0.08);
  },
  go() {
    blip(880, 0.35, 'square', 0.1, 1320);
  },
  checkpoint() {
    blip(990, 0.12, 'sine', 0.1);
    setTimeout(() => blip(1320, 0.18, 'sine', 0.1), 90);
  },
  lap() {
    blip(523, 0.12, 'triangle', 0.12);
    setTimeout(() => blip(659, 0.12, 'triangle', 0.12), 110);
    setTimeout(() => blip(784, 0.25, 'triangle', 0.12), 220);
  },
  boost() {
    blip(220, 0.4, 'sawtooth', 0.07, 880);
  },
  crash() {
    blip(120, 0.25, 'sawtooth', 0.14, 50);
  },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.12), i * 140));
  },
};
