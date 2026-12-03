// Balap Pantura — all drawing: night circuit, cars, HUD, minimap,
// title / countdown / results screens.
import { VIEW, COLORS, RACE, TRACK, WORLD } from './config.js';
import { fmtTime } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, car, isPlayer, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Headlight cone (night race).
  const grad = ctx.createRadialGradient(26, 0, 6, 60, 0, 190);
  grad.addColorStop(0, 'rgba(255, 246, 200, 0.28)');
  grad.addColorStop(1, 'rgba(255, 246, 200, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(24, -14);
  ctx.lineTo(200, -70);
  ctx.lineTo(200, 70);
  ctx.lineTo(24, 14);
  ctx.closePath();
  ctx.fill();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -24, -13, 50, 30, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.spec.dark;
  roundRect(ctx, -26, -15, 52, 30, 9);
  ctx.fill();
  ctx.fillStyle = car.spec.color;
  roundRect(ctx, -24, -13, 48, 26, 8);
  ctx.fill();
  // Cabin + nose stripe.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.85)';
  roundRect(ctx, -6, -9, 16, 18, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(14, -13, 4, 26);
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.spec.number), -14, 0);
  // Boost flames.
  if (car.boosting) {
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-26, -8);
    ctx.lineTo(-26 - 14 - Math.random() * 10, 0);
    ctx.lineTo(-26, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Player marker.
  if (isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-7, -46);
    ctx.lineTo(7, -46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function draw(ctx, state, paused) {
  const cam = state.camera;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  // Camera transform: world -> screen, centred on the camera.
  ctx.save();
  ctx.translate(-cam.x + 640 + shakeX, -cam.y + 360 + shakeY);
  drawTrackWorld(ctx, state);
  ctx.restore();
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'finished') drawResults(ctx, state);
  else drawHUD(ctx, state);
  if (paused && state.mode === 'play') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JEDA — TEKAN P UNTUK LANJUT', VIEW.width / 2, VIEW.height / 2);
  }
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMinimap(ctx, state) {
  const mw = 210;
  const mh = 146;
  const x0 = 16;
  const y0 = VIEW.height - mh - 16;
  hudPanel(ctx, x0, y0, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x0, y0, mw, mh, 10);
  ctx.clip();
  ctx.strokeStyle = '#5a6274';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = state.track.samples;
  ctx.moveTo(x0 + s[0].x * sx, y0 + s[0].y * sy);
  for (let i = 1; i < s.length; i++) ctx.lineTo(x0 + s[i].x * sx, y0 + s[i].y * sy);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#c8ccd6';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car === state.cars[0] ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car === state.cars[0]) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SIRKUIT PANTURA', x0 + 8, y0 + mh - 8);
}

function drawHUD(ctx, state) {
  const player = state.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.55);
  // Lap counter, top centre.
  hudPanel(ctx, VIEW.width / 2 - 130, 12, 260, 64);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lapShown = Math.min(player.lap + 1, RACE.laps);
  ctx.fillText(`PUTARAN ${lapShown}/${RACE.laps}`, VIEW.width / 2, 34);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px sans-serif';
  const lapPct = Math.max(0, Math.min(1, player.lapProgress / state.track.count));
  ctx.fillText(`Putaran ${player.lap + 1} · ${Math.round(lapPct * 100)}%`, VIEW.width / 2, 60);
  // Lap progress bar under the lap panel.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW.width / 2 - 110, 72, 220, 4);
  ctx.fillStyle = COLORS.neonCyan;
  ctx.fillRect(VIEW.width / 2 - 110, 72, 220 * lapPct, 4);

  // Position + lap times, top left.
  hudPanel(ctx, 16, 12, 210, 122);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.neonYellow;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`POS ${player.place}/4`, 32, 48);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px sans-serif';
  ctx.fillText(`Terbaik  ${fmtTime(player.bestLap)}`, 32, 74);
  ctx.fillText(`Terakhir ${fmtTime(player.lapTimes[player.lapTimes.length - 1])}`, 32, 94);
  ctx.fillText(`Waktu    ${fmtTime(state.time)}`, 32, 114);

  // Speed readout + boost, top right.
  hudPanel(ctx, VIEW.width - 226, 12, 210, 108);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(kmh), VIEW.width - 92, 52);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('km/jam', VIEW.width - 32, 52);
  ctx.textAlign = 'left';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = player.boosting ? COLORS.neonCyan : COLORS.dim;
  ctx.fillText('BOOST [SPASI]', VIEW.width - 210, 80);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW.width - 210, 90, 178, 8);
  ctx.fillStyle = player.boost > 25 ? COLORS.neonCyan : COLORS.neonPink;
  ctx.fillRect(VIEW.width - 210, 90, 178 * (player.boost / 100), 8);

  drawMinimap(ctx, state);

  // Controls hint, bottom right.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD / Panah gas & belok · Spasi boost · P jeda · M suara', VIEW.width - 16, VIEW.height - 16);

  // Countdown overlay.
  if (state.mode === 'countdown') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = state.countdownShown > 0 ? COLORS.text : COLORS.neonYellow;
    ctx.font = 'bold 150px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.countdown <= 0 ? 'GO!' : String(state.countdownShown), VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('BALAP PANTURA · 3 PUTARAN', VIEW.width / 2, VIEW.height / 2 + 90);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.neonYellow;
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('BALAP PANTURA', VIEW.width / 2, 190);
  ctx.fillStyle = COLORS.neonCyan;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('— SIRKUIT MALAM PANTAI UTARA JAWA —', VIEW.width / 2, 248);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px sans-serif';
  ctx.fillText('3 putaran · 4 mobil · boost pad · tikungan kampung', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '18px sans-serif';
  ctx.fillText('WASD / Panah: gas, rem, belok    ·    Spasi: boost    ·    Klik: gas', VIEW.width / 2, 340);
  ctx.fillText('Kalahkan Elang, Macan dan Garuda — jangan keluar jalur!', VIEW.width / 2, 372);
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('TEKAN SPASI / KLIK UNTUK MULAI', VIEW.width / 2, 460);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px sans-serif';
  ctx.fillText('Mobilmu: Komodo #7 (merah) — panah kuning di atas mobil', VIEW.width / 2, 520);
}

function drawResults(ctx, state) {
  const r = state.result;
  ctx.fillStyle = 'rgba(4, 8, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placeWord = r.place === 1 ? 'JUARA 1!' : r.place === 2 ? 'POSISI 2' : r.place === 3 ? 'POSISI 3' : `POSISI ${r.place}`;
  ctx.fillStyle = r.place === 1 ? COLORS.neonYellow : COLORS.text;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FINISH!', VIEW.width / 2, 130);
  ctx.fillStyle = COLORS.neonCyan;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(placeWord, VIEW.width / 2, 190);
  ctx.fillStyle = COLORS.text;
  ctx.font = '22px sans-serif';
  ctx.fillText(`Waktu total  ${fmtTime(r.totalTime)}      Putaran terbaik  ${fmtTime(r.bestLap)}`, VIEW.width / 2, 250);
  // Standings.
  const rows = [...r.cars].sort((a, b) => a.place - b.place);
  let y = 310;
  ctx.font = 'bold 20px sans-serif';
  for (const c of rows) {
    ctx.fillStyle = c.color;
    ctx.fillRect(VIEW.width / 2 - 260, y - 13, 18, 18);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText(`${c.place}.  ${c.name}  #${c.number}`, VIEW.width / 2 - 230, y);
    ctx.textAlign = 'right';
    ctx.fillText(c.finished ? fmtTime(c.finishTime) : `Putaran ${c.laps + 1}`, VIEW.width / 2 + 260, y);
    y += 34;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px sans-serif';
  ctx.fillText('Putaran: ' + r.lapTimes.map((t) => fmtTime(t)).join('  ·  '), VIEW.width / 2, y + 16);
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('TEKAN SPASI / R UNTUK BALAPAN LAGI', VIEW.width / 2, y + 64);
  }
}

// World-space drawing (track, cars, particles) under the camera transform.
function drawTrackWorld(ctx, state) {
  const { track } = state;
  // Ground: fill the visible area with grass.
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Decor.
  for (const d of state.decor) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#0a3d1e';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0e5230';
      ctx.beginPath();
      ctx.arc(d.x - 4, d.y - 4, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1c2433';
      ctx.fillRect(d.x - 12, d.y - 8, 24, 16);
      ctx.fillStyle = 'rgba(255, 214, 120, 0.75)';
      ctx.fillRect(d.x - 8, d.y - 5, 5, 5);
      ctx.fillRect(d.x + 3, d.y - 5, 5, 5);
    }
  }
  const path = () => {
    ctx.beginPath();
    const s = track.samples;
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK.halfWidth * 2 + 14;
  path();
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  path();
  ctx.stroke();
  ctx.strokeStyle = COLORS.neonCyan;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  path();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  // Checkered start/finish band.
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f4f8' : '#11141a';
      ctx.fillRect(r * 8, -TRACK.halfWidth + (c * TRACK.halfWidth * 2) / 8, 8, TRACK.halfWidth * 2 / 8);
    }
  }
  ctx.restore();
  // Boost pads.
  for (const pad of track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(41, 230, 255, 0.85)';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 16 - 8, -26);
      ctx.lineTo(k * 16 + 8, 0);
      ctx.lineTo(k * 16 - 8, 26);
      ctx.lineTo(k * 16 - 20, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Skid marks.
  for (const s of state.skids) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.max) * 0.5;
    ctx.strokeStyle = '#0a0a0c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.angle) * 14, s.y - Math.sin(s.angle) * 14);
    ctx.lineTo(s.x + Math.cos(s.angle) * 14, s.y + Math.sin(s.angle) * 14);
    ctx.stroke();
    ctx.restore();
  }
  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.8;
    ctx.fillStyle = p.kind === 'flame' ? '#ff9d00' : '#8a7a5a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Cars, player on top.
  const sorted = [...state.cars].sort((a, b) => (a === state.cars[0] ? 1 : b === state.cars[0] ? -1 : 0));
  for (const car of sorted) drawCar(ctx, car, car === state.cars[0], state.time);
  // Popups.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of state.popups) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}
