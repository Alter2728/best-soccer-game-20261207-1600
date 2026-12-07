// Keyboard and mouse: WASD/arrows move, mouse aims, click (hold for power) shoots,
// Space passes, Shift sprints, R restarts, M mutes, Enter/click starts the match.
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_PAUSE = 16;
export const ACTION_ALL = 31;
/** Everything except the pass, which the world step takes for itself. */
export const ACTION_DEFAULT = ACTION_CONFIRM | ACTION_RESTART | ACTION_MUTE | ACTION_PAUSE;

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    actions: 0,
    shotReleased: false,
    shotPower: 0,
  };
  let chargeStart = 0;

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') {
      state.actions |= ACTION_PASS;
      event.preventDefault();
    }
    if (event.code === 'Enter') state.actions |= ACTION_CONFIRM;
    if (event.code === 'KeyR') state.actions |= ACTION_RESTART;
    if (event.code === 'KeyM') state.actions |= ACTION_MUTE;
    if (event.code === 'KeyP' || event.code === 'Escape') state.actions |= ACTION_PAUSE;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const point = toGame(event.clientX, event.clientY);
    state.mouseX = point.x;
    state.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toGame(event.clientX, event.clientY);
    state.mouseX = point.x;
    state.mouseY = point.y;
    state.mouseDown = true;
    chargeStart = performance.now();
    state.actions |= ACTION_CONFIRM;
  });
  window.addEventListener('mouseup', () => {
    if (state.mouseDown) {
      state.shotPower = Math.min(1, (performance.now() - chargeStart) / 800);
      state.shotReleased = true;
    }
    state.mouseDown = false;
  });

  return {
    /** Normalised move direction from WASD/arrows. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const length = Math.hypot(x, y);
      return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
    },
    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    charging() {
      return state.mouseDown;
    },
    /** Charge built while the mouse is held, 0 to 1. */
    charge() {
      if (!state.mouseDown) return 0;
      return Math.min(1, (performance.now() - chargeStart) / 800);
    },
    takeShot() {
      if (!state.shotReleased) return -1;
      state.shotReleased = false;
      return state.shotPower;
    },
    aim() {
      return { x: state.mouseX, y: state.mouseY };
    },
    /** Take (and clear) only the masked actions, leaving the rest queued. */
    takeActions(mask = ACTION_DEFAULT) {
      const taken = state.actions & mask;
      state.actions &= ~mask;
      return taken;
    },
  };
}
