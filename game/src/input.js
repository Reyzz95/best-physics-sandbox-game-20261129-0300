// Runtuh — raw mouse and keyboard state, translated into canvas pixels.
// The game loop polls this once per frame; edge events (just pressed,
// just released, wheel ticks) are cleared at the end of each frame.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.x = 0;
    this.y = 0;
    this.down = false;
    this.downX = 0;
    this.downY = 0;
    this.justDown = false;
    this.justUp = false;
    this.wheel = 0;
    this.keys = new Set();
    this.pressed = new Set();

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) * canvas.width) / r.width,
        y: ((e.clientY - r.top) * canvas.height) / r.height,
      };
    };

    canvas.addEventListener('pointerdown', (e) => {
      const p = toLocal(e);
      this.x = p.x;
      this.y = p.y;
      this.down = true;
      this.downX = p.x;
      this.downY = p.y;
      this.justDown = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Not all browsers grant capture; the game works without it.
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = toLocal(e);
      this.x = p.x;
      this.y = p.y;
    });
    canvas.addEventListener('pointerup', (e) => {
      const p = toLocal(e);
      this.x = p.x;
      this.y = p.y;
      this.down = false;
      this.justUp = true;
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  endFrame() {
    this.justDown = false;
    this.justUp = false;
    this.wheel = 0;
    this.pressed.clear();
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }
}
