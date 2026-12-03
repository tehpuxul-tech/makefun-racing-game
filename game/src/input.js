// Balap Pantura — keyboard + mouse input, one frame's worth at a time.
export function createInput(canvas) {
  const keys = new Set();
  const frame = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    start: false,
    pause: false,
    mute: false,
  };
  let mouseDown = false;
  let mouseX = 0;

  const keyMap = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const action = keyMap[e.code];
    if (action) {
      keys.add(action);
      e.preventDefault();
    }
    if (e.code === 'Space') {
      frame.boost = true;
      frame.start = true;
      e.preventDefault();
    }
    if (e.code === 'KeyP') frame.pause = true;
    if (e.code === 'KeyM') frame.mute = true;
    if (e.code === 'KeyR') frame.start = true;
    if (e.code === 'Enter') frame.start = true;
  });
  window.addEventListener('keyup', (e) => {
    const action = keyMap[e.code];
    if (action) keys.delete(action);
    if (e.code === 'Space') frame.boost = false;
  });
  window.addEventListener('blur', () => keys.clear());

  // Mouse: hold left/right half to steer, hold anywhere to accelerate,
  // click the boost zone (bottom right) to boost, click to start.
  canvas.addEventListener('mousedown', (e) => {
    mouseDown = true;
    mouseX = e.offsetX;
    frame.start = true;
    if (e.offsetX > 1060 && e.offsetY > 600) frame.boost = true;
  });
  canvas.addEventListener('mousemove', (e) => {
    mouseX = e.offsetX;
  });
  canvas.addEventListener('mouseup', () => {
    mouseDown = false;
    frame.boost = false;
  });

  return {
    takeFrame() {
      const out = {
        up: keys.has('up') || mouseDown,
        down: keys.has('down'),
        left: keys.has('left') || (mouseDown && mouseX < 400),
        right: keys.has('right') || (mouseDown && mouseX > 880),
        boost: frame.boost,
        start: frame.start,
        pause: frame.pause,
        mute: frame.mute,
      };
      frame.start = false;
      frame.pause = false;
      frame.mute = false;
      return out;
    },
  };
}
