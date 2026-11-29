// Runtuh — every buildable part and how it is spawned into the world.
// Each part owns its points and constraints outright, so the eraser can
// remove a whole part without touching its neighbours.
import { Point, Constraint } from './engine.js';
import { MATERIALS } from './materials.js';

function makePart(world, kind, material, points, constraints, data = {}) {
  const part = { id: 0, kind, material, points, constraints, data };
  for (const p of points) {
    p.part = part;
    world.addPoint(p);
  }
  for (const c of constraints) {
    c.part = part;
    world.addConstraint(c);
  }
  return world.addPart(part);
}

function rod(a, b, material, kind = 'rod') {
  const m = MATERIALS[material];
  return new Constraint(a, b, {
    stiffness: m.stiffness,
    material,
    breakStrain: m.breakStrain,
    kind,
  });
}

export function buildBeam(world, x, y, angle, len = 90, material = 'wood') {
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const m = MATERIALS[material].density;
  const a = new Point(x - dx, y - dy, { mass: m, radius: 2 });
  const b = new Point(x + dx, y + dy, { mass: m, radius: 2 });
  return makePart(world, 'beam', material, [a, b], [rod(a, b, material)]);
}

export function buildBlock(world, x, y, angle, size = 56, material = 'wood') {
  const h = size / 2;
  const m = MATERIALS[material].density;
  const corners = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ].map(([cx, cy]) => {
    const rx = cx * Math.cos(angle) - cy * Math.sin(angle);
    const ry = cx * Math.sin(angle) + cy * Math.cos(angle);
    return new Point(x + rx, y + ry, { mass: m, radius: 2 });
  });
  const cs = [];
  for (let i = 0; i < 4; i += 1) {
    cs.push(rod(corners[i], corners[(i + 1) % 4], material));
  }
  cs.push(rod(corners[0], corners[2], material));
  cs.push(rod(corners[1], corners[3], material));
  return makePart(world, 'block', material, corners, cs);
}

export function buildTrussTower(world, xL, xR, levels, spacing = 80) {
  // A truss tower: two rails, rungs and diagonal bracing. Every bay is a
  // triangle, so the tower stands tall where a stack of loose blocks
  // would topple — the same trick that wins the tower challenge.
  const pts = [];
  for (let i = 0; i < levels; i += 1) {
    const y = world.groundY - i * spacing;
    pts.push([
      new Point(xL, y, { mass: 1, radius: 3 }),
      new Point(xR, y, { mass: 1, radius: 3 }),
    ]);
  }
  const steel = { stiffness: 1, material: 'steel', breakStrain: 10, kind: 'rod' };
  const cons = [];
  for (let i = 0; i < levels; i += 1) {
    cons.push(new Constraint(pts[i][0], pts[i][1], steel));
    if (i > 0) {
      cons.push(new Constraint(pts[i - 1][0], pts[i][0], steel));
      cons.push(new Constraint(pts[i - 1][1], pts[i][1], steel));
      if (i % 2 === 1) cons.push(new Constraint(pts[i - 1][0], pts[i][1], steel));
      else cons.push(new Constraint(pts[i - 1][1], pts[i][0], steel));
    }
  }
  return makePart(world, 'truss', 'steel', pts.flat(), cons, {});
}

export function buildWheel(world, x, y, material = 'wood') {
  const r = 26;
  const m = MATERIALS[material].density;
  const center = new Point(x, y, { mass: m * 1.5, radius: 6, bounce: 0.2, friction: 0.998 });
  const rim = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    rim.push(
      new Point(x + Math.cos(a) * r, y + Math.sin(a) * r, {
        mass: m,
        radius: 5,
        bounce: 0.25,
        friction: 0.998,
      }),
    );
  }
  const cs = [];
  for (let i = 0; i < 8; i += 1) {
    cs.push(rod(center, rim[i], material, 'spoke'));
    cs.push(rod(rim[i], rim[(i + 1) % 8], material, 'rim'));
  }
  return makePart(world, 'wheel', material, [center, ...rim], cs);
}

export function buildRope(world, x, y, len = 140, material = 'wood') {
  const n = Math.max(2, Math.round(len / 24));
  const pts = [new Point(x, y, { fixed: true, radius: 2 })];
  for (let i = 1; i <= n; i += 1) {
    pts.push(new Point(x, y + (len * i) / n, { mass: 0.4, radius: 2 }));
  }
  const cs = [];
  for (let i = 0; i < n; i += 1) {
    cs.push(rod(pts[i], pts[i + 1], material, 'rope'));
  }
  return makePart(world, 'rope', material, pts, cs);
}

export function buildSpring(world, x, y, angle, len = 90) {
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const a = new Point(x - dx, y - dy, { mass: 0.6, radius: 2 });
  const b = new Point(x + dx, y + dy, { mass: 0.6, radius: 2 });
  const c = new Constraint(a, b, {
    stiffness: 0.5,
    material: 'steel',
    breakStrain: 0.5,
    kind: 'spring',
  });
  return makePart(world, 'spring', 'steel', [a, b], [c]);
}

export function buildBall(world, x, y) {
  const p = new Point(x, y, { radius: 14, mass: 1.6, bounce: 0.55, friction: 0.998 });
  return makePart(world, 'ball', 'steel', [p], []);
}

export function buildBomb(world, x, y) {
  const p = new Point(x, y, { radius: 10, mass: 1.2, bounce: 0.2 });
  return makePart(world, 'bomb', 'steel', [p], [], { fuse: 4 });
}

export const PART_DEFS = [
  { id: 'beam', key: '1', label: 'Balok' },
  { id: 'block', key: '2', label: 'Kotak' },
  { id: 'wheel', key: '3', label: 'Roda' },
  { id: 'rope', key: '4', label: 'Tali' },
  { id: 'spring', key: '5', label: 'Pegas' },
  { id: 'ball', key: '6', label: 'Bola' },
  { id: 'bomb', key: '7', label: 'Bom' },
];
