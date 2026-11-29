// Runtuh — the four deterministic screenshot scenes.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps with a fixed seed, so the same seed always gives the
// same frame. main.js renders exactly one frame and stops.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import {
  buildBeam,
  buildBlock,
  buildWheel,
  buildBall,
  buildTrussTower,
} from './parts.js';
import { setupChallenge, challengeAction } from './challenges.js';

export const SHOT_DEFS = [
  { name: '1-collapse.jpg', query: '?shot=collapse&seed=1' },
  { name: '2-bridge.jpg', query: '?shot=bridge&seed=1' },
  { name: '3-flight.jpg', query: '?shot=flight&seed=1' },
  { name: '4-tower.jpg', query: '?shot=tower&seed=1' },
];

const nullSfx = {
  pop() {},
  boom() {},
  chime() {},
  thud() {},
  click() {},
  snap() {},
  creak() {},
};

export function buildShot(world, name, seed) {
  const rng = makeRng(seed);
  world.rng = rng;
  world.clear();
  const dt = CFG.dt;

  if (name === 'collapse') {
    // A tall, slightly crooked tower of beams and blocks, settled, then
    // kicked at its base so the frame catches it mid-collapse.
    const cx = 640;
    let y = world.groundY;
    for (let i = 0; i < 5; i += 1) {
      const w = 200 - i * 22;
      buildBlock(world, cx + rng.range(-8, 8), y - 28, rng.range(-0.06, 0.06), 56, i % 2 ? 'steel' : 'wood');
      buildBeam(world, cx - w / 2 + 20, y - 62, rng.range(-0.1, 0.1), w, 'wood');
      buildBeam(world, cx + w / 2 - 20, y - 62, rng.range(-0.1, 0.1), w, 'wood');
      y -= 62;
    }
    buildWheel(world, cx + 130, world.groundY - 26, 'wood');
    buildBall(world, cx - 160, world.groundY - 60);
    for (let i = 0; i < 90; i += 1) world.step(dt);
    world.explodeAt(cx - 60, world.groundY - 20, 130, 10);
    for (let i = 0; i < 70; i += 1) world.step(dt);
    return { steps: 160, label: 'Menara runtuh' };
  }

  if (name === 'bridge') {
    // One long deck beam anchored on both cliffs, loaded with blocks,
    // with the test ball caught mid-roll on the bridge.
    const st = setupChallenge(world, 'bridge');
    buildBeam(world, 640, world.groundY - 4, 0, 320, 'wood');
    buildBlock(world, 560, world.groundY - 24, 0, 40, 'wood');
    buildBlock(world, 720, world.groundY - 24, 0, 40, 'wood');
    buildWheel(world, 300, world.groundY - 26, 'wood');
    buildBall(world, 900, world.groundY - 14);
    for (let i = 0; i < 60; i += 1) world.step(dt);
    challengeAction(world, st, nullSfx);
    for (let i = 0; i < 38; i += 1) world.step(dt);
    return { steps: 98, label: 'Jembatan menahan beban' };
  }

  if (name === 'flight') {
    // The catapult lever kicked, the ball caught mid-flight toward the ring.
    const st = setupChallenge(world, 'catapult');
    for (let i = 0; i < 60; i += 1) world.step(dt);
    challengeAction(world, st, nullSfx);
    for (let i = 0; i < 42; i += 1) world.step(dt);
    return { steps: 102, label: 'Bola melayang ke target' };
  }

  if (name === 'tower') {
    // A tall truss tower, settled and still standing. Every bay is a
    // triangle, so it holds 400 px where a stack of loose blocks topples.
    setupChallenge(world, 'tower');
    buildTrussTower(world, 600, 660, 6, 80);
    buildBeam(world, 630, world.groundY - 410, 0, 120, 'wood');
    buildWheel(world, 760, world.groundY - 26, 'wood');
    buildBall(world, 520, world.groundY - 40);
    for (let i = 0; i < 150; i += 1) world.step(dt);
    return { steps: 150, label: 'Menara berdiri' };
  }

  return { steps: 0, label: 'Adegan tidak dikenal' };
}
