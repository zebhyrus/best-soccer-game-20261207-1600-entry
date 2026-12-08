// Input: keyboard for movement and shooting, mouse for aiming passes.
// The game reads a direction vector and a queue of one-shot actions each
// frame; holding a key never queues the same action twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM | ACTION_SHOOT,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyX: ACTION_PASS,
  KeyC: ACTION_SHOOT,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

/** Track keys and mouse on `canvas`; `onGesture` runs on the first press or click (to unlock audio). */
export function createInput(canvas, onGesture) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseInside = false;
  let gestured = false;

  function gesture() {
    if (!gestured) {
      gestured = true;
      if (onGesture) onGesture();
    }
  }

  function keyCode(event) {
    return event.code || event.key;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(keyCode(event));
    actions |= KEY_ACTIONS[keyCode(event)] || 0;
    gesture();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyCode(event));
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseInside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouseInside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseInside = true;
    actions |= ACTION_PASS | ACTION_CONFIRM;
    gesture();
  });

  function down(...codes) {
    return codes.some((code) => keys.has(code));
  }

  return {
    /** The movement direction right now, -1..1 on each axis (keyboard). */
    direction() {
      const x = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      const y = (down('ArrowDown', 'KeyS') ? 1 : 0) - (down('ArrowUp', 'KeyW') ? 1 : 0);
      return { x, y };
    },
    get sprinting() {
      return down('ShiftLeft', 'ShiftRight');
    },
    /** The mouse position in CSS pixels over the canvas. */
    mouse() {
      return { x: mouseX, y: mouseY, inside: mouseInside };
    },
    /** Take and clear the queued one-shot actions. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
