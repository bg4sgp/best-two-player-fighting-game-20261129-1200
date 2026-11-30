// Keyboard input for both fighters on one keyboard, plus the neutral input
// object every controller (human, AI, screenshot script) fills each step.

export function emptyInput() {
  return { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false };
}

const P1_KEYS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'light',
  KeyG: 'heavy',
  KeyH: 'special',
};

const P2_KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  Comma: 'light',
  Period: 'heavy',
  Slash: 'special',
};

export class Keyboard {
  constructor(target) {
    this.p1 = emptyInput();
    this.p2 = emptyInput();
    this.pressed = new Set();
    this.anyKey = false;
    target.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.anyKey = true;
      this.pressed.add(event.code);
      const a = P1_KEYS[event.code];
      if (a) this.p1[a] = true;
      const b = P2_KEYS[event.code];
      if (b) this.p2[b] = true;
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    });
    target.addEventListener('keyup', (event) => {
      const a = P1_KEYS[event.code];
      if (a) this.p1[a] = false;
      const b = P2_KEYS[event.code];
      if (b) this.p2[b] = false;
    });
  }

  /** True once per physical press; the press is consumed. */
  wasPressed(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  endFrame() {
    this.pressed.clear();
  }
}
