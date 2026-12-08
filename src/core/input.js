// Klawiatura girişi: basylyp saklanýan düwmeler we bir gezeklik (toggle) hereketler.
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export class Input {
  constructor() {
    this.keys = new Set();
    this.handlers = new Map();
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (BLOCK.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat) this.handlers.get(e.code)?.forEach((fn) => fn(e));
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  on(codes, fn) {
    for (const code of [].concat(codes)) {
      if (!this.handlers.has(code)) this.handlers.set(code, []);
      this.handlers.get(code).push(fn);
    }
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  /** Ulag üçin dolandyryş ýagdaýy */
  controls() {
    return {
      throttle: this.down('KeyW', 'ArrowUp'),
      brake: this.down('KeyS', 'ArrowDown'),
      left: this.down('KeyA', 'ArrowLeft'),
      right: this.down('KeyD', 'ArrowRight'),
      handbrake: this.down('Space'),
    };
  }
}
