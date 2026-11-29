// Runtuh — the verlet physics engine, written from scratch.
// Points carry an implicit velocity (current minus previous position).
// Constraints pull pairs of points back to their rest length, and break
// when stretched past their material's limit. Static terrain is a list of
// segments; points also collide with each constraint's own segment, so a
// ball can genuinely roll across a bridge made of beams.
import { CFG } from './config.js';
import { makeRng } from './random.js';

let nextPartId = 1;

export class Point {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.radius = options.radius ?? 4;
    this.mass = options.mass ?? 1;
    this.invMass = options.fixed ? 0 : 1 / this.mass;
    this.fixed = !!options.fixed;
    this.bounce = options.bounce ?? 0.1;
    this.friction = options.friction ?? 0.9;
    this.part = null;
  }
}

export class Constraint {
  constructor(a, b, options = {}) {
    this.a = a;
    this.b = b;
    this.rest = options.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = options.stiffness ?? 1;
    this.material = options.material ?? 'wood';
    this.breakStrain = options.breakStrain ?? 0.1;
    this.kind = options.kind ?? 'rod';
    this.broken = false;
    this.part = null;
  }

  length() {
    return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
  }

  strain() {
    return Math.abs(this.length() - this.rest) / this.rest;
  }
}

export class Particle {
  constructor(x, y, vx, vy, life, color, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.size = size;
  }
}

export class World {
  constructor(rng) {
    this.rng = rng;
    this.points = [];
    this.constraints = [];
    this.parts = [];
    this.segments = [];
    this.particles = [];
    this.events = [];
    this.shake = 0;
    this.time = 0;
    this.gravity = CFG.gravity;
    this.groundY = CFG.groundY;
    this.playing = true;
    // Clouds are drawn from a fixed seed so a screenshot scene renders
    // the same sky every time it is built.
    this.clouds = [];
    const crng = makeRng(20261129);
    for (let i = 0; i < 7; i++) {
      this.clouds.push({
        x: crng.range(0, CFG.width),
        y: crng.range(40, 180),
        s: crng.range(0.6, 1.4),
        v: crng.range(4, 10),
      });
    }
  }

  addPoint(p) {
    this.points.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addPart(part) {
    part.id = nextPartId;
    nextPartId += 1;
    this.parts.push(part);
    return part;
  }

  removePart(part) {
    const pts = new Set(part.points);
    const cs = new Set(part.constraints);
    this.points = this.points.filter((p) => !pts.has(p));
    this.constraints = this.constraints.filter((c) => !cs.has(c));
    this.parts = this.parts.filter((pp) => pp !== part);
  }

  setGround() {
    this.segments = [
      { x1: -100, y1: this.groundY, x2: CFG.width + 100, y2: this.groundY },
    ];
  }

  addSegment(x1, y1, x2, y2) {
    this.segments.push({ x1, y1, x2, y2 });
  }

  clear() {
    this.points = [];
    this.constraints = [];
    this.parts = [];
    this.particles = [];
    this.events = [];
    this.shake = 0;
    this.time = 0;
    this.setGround();
  }

  step(dt) {
    if (!this.playing) return;
    const h = dt / CFG.substeps;
    for (let s = 0; s < CFG.substeps; s += 1) {
      this.integrate(h);
      // Contacts are solved inside the relaxation loop, not after it:
      // the shape constraints and the contacts then converge together
      // instead of fighting each other in turns, which is what keeps a
      // stack of blocks standing instead of walking itself apart.
      for (let i = 0; i < CFG.iterations; i += 1) {
        this.relax();
        this.collide(i === 0);
      }
    }
    this.checkBroken();
    this.time += dt;
    this.updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > CFG.width + 130) c.x = -130;
    }
    for (const part of [...this.parts]) {
      if (part.kind === 'bomb' && part.data) {
        part.data.fuse -= dt;
        if (part.data.fuse <= 0) this.detonate(part);
      }
    }
  }

  integrate(h) {
    for (const p of this.points) {
      if (p.fixed) continue;
      const vx = (p.x - p.px) * 0.995;
      const vy = (p.y - p.py) * 0.995;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + this.gravity * h * h;
    }
  }

  relax() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      // Strain is judged before the solver pulls the pair back together:
      // that is what catches the spike from an explosion or a hard landing.
      // Only tension breaks a beam — being squashed does not snap it.
      const stretch = (d - c.rest) / c.rest;
      if (stretch > (c.peak || 0)) c.peak = stretch;
      if (stretch > c.breakStrain) {
        c.broken = true;
        const mx = (c.a.x + c.b.x) / 2;
        const my = (c.a.y + c.b.y) / 2;
        this.events.push({ type: 'break', x: mx, y: my, material: c.material, strength: stretch });
        this.spawnDust(mx, my, c.material === 'steel' ? '#9aa7b5' : '#b57e3f', 10);
        continue;
      }
      const diff = (d - c.rest) / d;
      const w1 = c.a.invMass;
      const w2 = c.b.invMass;
      const wsum = w1 + w2;
      if (wsum === 0) continue;
      const k = c.kind === 'spring' ? c.stiffness * 0.12 : c.stiffness;
      const off = diff * k;
      c.a.x += dx * off * (w1 / wsum);
      c.a.y += dy * off * (w1 / wsum);
      c.b.x -= dx * off * (w2 / wsum);
      c.b.y -= dy * off * (w2 / wsum);
    }
  }

  checkBroken() {
    // Drop broken constraints and let the strain glow fade.
    this.constraints = this.constraints.filter((c) => !c.broken);
    for (const c of this.constraints) {
      if (c.peak) c.peak *= 0.92;
    }
  }

  collideSegment(p, x1, y1, x2, y2, thickness, bounce, friction, onHardHit, oneSided = false, aPoint = null, bPoint = null, resolveVelocity = true) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
    const minD = p.radius + thickness;
    if (oneSided && t > 0 && t < 1) {
      // Terrain is solid on one side only: the point must stay minD above
      // the line. A point that slipped below the line is pushed back up
      // onto the surface, never further down into the solid.
      const nx = -dy / len;
      const ny = dx / len;
      const s = (p.x - x1) * nx + (p.y - y1) * ny;
      if (s <= -minD) return false;
      const mx = -nx;
      const my = -ny;
      const ivx = p.x - p.px;
      const ivy = p.y - p.py;
      const push = s + minD;
      p.x += mx * push;
      p.y += my * push;
      if (resolveVelocity) {
        const vn = ivx * mx + ivy * my;
        const ux = dx / len;
        const uy = dy / len;
        const vt = ivx * ux + ivy * uy;
        const vn2 = -vn * bounce;
        const nvx = ux * vt * friction + mx * vn2;
        const nvy = uy * vt * friction + my * vn2;
        p.px = p.x - nvx;
        p.py = p.y - nvy;
        if (onHardHit && vn < -3) onHardHit(-vn, p.x, p.y);
      } else {
        p.px += mx * push;
        p.py += my * push;
      }
      return true;
    }
    // Two-sided (beams) or the segment's endpoints: push radially away
    // from the closest point on the segment, so a ball can roll around
    // a cliff corner or either side of a beam. The push is shared with
    // the segment's own endpoints, so a beam sags under a load instead
    // of shoving the load's neighbour aside.
    const tClamped = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = x1 + dx * tClamped;
    const cy = y1 + dy * tClamped;
    let rx = p.x - cx;
    let ry = p.y - cy;
    let d = Math.hypot(rx, ry);
    if (d >= minD) return false;
    if (d < 0.0001) {
      rx = 0;
      ry = -1;
      d = 1;
    } else {
      rx /= d;
      ry /= d;
    }
    const ivx = p.x - p.px;
    const ivy = p.y - p.py;
    const vn = ivx * rx + ivy * ry;
    const pen = minD - d;
    const wP = p.invMass;
    const wA = aPoint ? aPoint.invMass : 0;
    const wB = bPoint ? bPoint.invMass : 0;
    const denom = wP + wA * (1 - tClamped) * (1 - tClamped) + wB * tClamped * tClamped;
    const scale = denom > 0 ? 1 / denom : 0;
    const moveP = pen * wP * scale;
    p.x += rx * moveP;
    p.y += ry * moveP;
    if (aPoint && wA > 0) {
      const moveA = pen * wA * (1 - tClamped) * scale;
      aPoint.x -= rx * moveA;
      aPoint.y -= ry * moveA;
      aPoint.px -= rx * moveA;
      aPoint.py -= ry * moveA;
    }
    if (bPoint && wB > 0) {
      const moveB = pen * wB * tClamped * scale;
      bPoint.x -= rx * moveB;
      bPoint.y -= ry * moveB;
      bPoint.px -= rx * moveB;
      bPoint.py -= ry * moveB;
    }
    if (resolveVelocity) {
      const tx = -ry;
      const ty = rx;
      const vt = ivx * tx + ivy * ty;
      const vn2 = -vn * bounce;
      const nvx = tx * vt * friction + rx * vn2;
      const nvy = ty * vt * friction + ry * vn2;
      p.px = p.x - nvx;
      p.py = p.y - nvy;
      if (onHardHit && vn < -3) onHardHit(-vn, p.x, p.y);
    } else {
      p.px += rx * moveP;
      p.py += ry * moveP;
    }
    return true;
  }

  collide(fireEvents = true) {
    for (const p of this.points) {
      if (p.fixed) continue;
      const vx0 = p.x - p.px;
      const vy0 = p.y - p.py;
      if (p.x < p.radius) {
        p.x = p.radius;
        p.px = p.x + vx0 * p.bounce;
      }
      if (p.x > CFG.width - p.radius) {
        p.x = CFG.width - p.radius;
        p.px = p.x + vx0 * p.bounce;
      }
      if (p.y < p.radius) {
        p.y = p.radius;
        p.py = p.y + vy0 * p.bounce;
      }
      const onHit = fireEvents
        ? (speed, x, y) => {
            this.events.push({ type: 'impact', x, y, strength: Math.min(1, speed / 8) });
            if (speed > 5) this.shake = Math.min(8, this.shake + (speed - 5) * 0.3);
            this.spawnDust(x, y, '#cbb98f', 3);
            if (p.part && p.part.kind === 'bomb' && speed > 8 && p.part.data) {
              p.part.data.fuse = 0;
            }
          }
        : null;
      for (const s of this.segments) {
        this.collideSegment(p, s.x1, s.y1, s.x2, s.y2, 0, p.bounce, p.friction, onHit, true, null, null, fireEvents);
      }
      for (const c of this.constraints) {
        if (c.broken) continue;
        if (p === c.a || p === c.b) continue;
        if (p.part && c.part === p.part) continue;
        const minX = c.a.x < c.b.x ? c.a.x : c.b.x;
        const maxX = c.a.x > c.b.x ? c.a.x : c.b.x;
        const minY = c.a.y < c.b.y ? c.a.y : c.b.y;
        const maxY = c.a.y > c.b.y ? c.a.y : c.b.y;
        if (p.x < minX - 20 || p.x > maxX + 20 || p.y < minY - 20 || p.y > maxY + 20) continue;
        this.collideSegment(p, c.a.x, c.a.y, c.b.x, c.b.y, 1.5, 0.15, p.friction, null, false, c.a, c.b, fireEvents);
      }
    }
  }

  spawnDust(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng.next() * Math.PI * 2;
      const sp = this.rng.range(20, 90);
      this.particles.push(
        new Particle(
          x,
          y,
          Math.cos(a) * sp,
          Math.sin(a) * sp - 30,
          this.rng.range(0.3, 0.7),
          color,
          this.rng.range(2, 5),
        ),
      );
    }
    if (this.particles.length > 400) {
      this.particles.splice(0, this.particles.length - 400);
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.vy += 300 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  explodeAt(x, y, radius = 170, power = 12) {
    for (const p of this.points) {
      if (p.fixed) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const f = power * (1 - d / radius);
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f;
      }
    }
    this.events.push({ type: 'explosion', x, y, strength: 1 });
    this.shake = Math.max(this.shake, 12);
    this.spawnDust(x, y, '#ff9a3d', 22);
    this.spawnDust(x, y, '#5a5a5a', 12);
  }

  detonate(part) {
    const p = part.points[0];
    if (!p) return;
    this.explodeAt(p.x, p.y, 180, 13);
    this.removePart(part);
  }
}
