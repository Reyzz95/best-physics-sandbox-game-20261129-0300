// Runtuh — the build toolbar: which part is picked, which material, grid
// snap, rotation, and turning a mouse drag into a placed part.
// Beams, ropes and springs are drawn from drag start to drag end;
// blocks, wheels, balls and bombs drop where the drag starts.
import {
  buildBeam,
  buildBlock,
  buildWheel,
  buildRope,
  buildSpring,
  buildBall,
  buildBomb,
} from './parts.js';

const KEY_TOOLS = {
  Digit1: 'beam',
  Digit2: 'block',
  Digit3: 'wheel',
  Digit4: 'rope',
  Digit5: 'spring',
  Digit6: 'ball',
  Digit7: 'bomb',
  KeyE: 'eraser',
};

export class Toolbox {
  constructor(world, input, sfx) {
    this.world = world;
    this.input = input;
    this.sfx = sfx;
    this.tool = 'beam';
    this.material = 'wood';
    this.snap = true;
    this.angle = 0;
    this.dragging = false;
    this.dragX = 0;
    this.dragY = 0;
    this.placedCount = 0;
  }

  snapValue(v) {
    return this.snap ? Math.round(v / 20) * 20 : v;
  }

  setTool(t) {
    this.tool = t;
    this.sfx.click();
  }

  update() {
    const inp = this.input;
    for (const [code, tool] of Object.entries(KEY_TOOLS)) {
      if (inp.wasPressed(code)) this.setTool(tool);
    }
    if (inp.wasPressed('KeyQ')) {
      this.material = this.material === 'wood' ? 'steel' : 'wood';
      this.sfx.click();
    }
    if (inp.wasPressed('KeyG')) {
      this.snap = !this.snap;
      this.sfx.click();
    }
    if (inp.wasPressed('KeyR')) this.angle += Math.PI / 8;
    if (inp.wheel !== 0) this.angle += inp.wheel * Math.PI / 12;
    if (inp.justDown) {
      this.dragging = true;
      this.dragX = this.snapValue(inp.x);
      this.dragY = this.snapValue(inp.y);
    }
    if (inp.justUp && this.dragging) {
      this.dragging = false;
      const x2 = this.snapValue(inp.x);
      const y2 = this.snapValue(inp.y);
      this.commit(this.dragX, this.dragY, x2, y2);
    }
  }

  commit(x1, y1, x2, y2) {
    const world = this.world;
    if (this.tool === 'eraser') {
      const part = this.partAt(x1, y1);
      if (part) {
        world.removePart(part);
        this.sfx.pop();
      }
      return;
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const ang = dist > 8 ? Math.atan2(dy, dx) : this.angle;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    switch (this.tool) {
      case 'beam': {
        const len = Math.max(40, Math.min(220, dist > 8 ? dist : 90));
        buildBeam(world, cx, cy, ang, len, this.material);
        break;
      }
      case 'block':
        buildBlock(world, x1, y1, this.angle, 56, this.material);
        break;
      case 'wheel':
        buildWheel(world, x1, y1, this.material);
        break;
      case 'rope':
        buildRope(world, x1, y1, Math.max(60, Math.min(320, dist > 8 ? dist : 140)), this.material);
        break;
      case 'spring': {
        const len = Math.max(50, Math.min(200, dist > 8 ? dist : 90));
        buildSpring(world, cx, cy, ang, len);
        break;
      }
      case 'ball':
        buildBall(world, x1, y1);
        break;
      case 'bomb':
        buildBomb(world, x1, y1);
        break;
      default:
        break;
    }
    this.placedCount += 1;
    this.sfx.pop();
  }

  partAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const part of this.world.parts) {
      if (part.terrain) continue;
      for (const p of part.points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = part;
        }
      }
    }
    return best;
  }

  ghost() {
    if (!this.dragging) return null;
    const inp = this.input;
    const x2 = this.snapValue(inp.x);
    const y2 = this.snapValue(inp.y);
    return {
      kind: this.tool,
      x1: this.dragX,
      y1: this.dragY,
      x2,
      y2,
      angle: this.angle,
      material: this.material,
    };
  }
}
