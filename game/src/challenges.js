// Runtuh — the goals beyond free play: three challenges, each with its own
// setup, its own action button and its own win check.
// Bridge: span the gap and hold a rolling load. Catapult: fling a ball
// into the target ring. Tower: build the tallest tower that still stands.
import { CFG } from './config.js';
import { Point, Constraint } from './engine.js';
import { buildBall } from './parts.js';

export const CHALLENGE_LIST = [
  { id: 'free', label: 'Bebas' },
  { id: 'bridge', label: 'Jembatan' },
  { id: 'catapult', label: 'Katapel' },
  { id: 'tower', label: 'Menara' },
];

export function setupChallenge(world, mode) {
  world.clear();
  const state = { mode, status: 'build', score: 0, message: '', timer: 0, data: {}, draw: null };
  if (mode === 'bridge') {
    world.segments = [
      { x1: -100, y1: world.groundY, x2: 520, y2: world.groundY },
      { x1: 760, y1: world.groundY, x2: CFG.width + 100, y2: world.groundY },
    ];
    state.message = 'Bangun jembatan menyeberangi jurang, lalu tekan Uji Beban.';
    state.draw = (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('JURANG — rentang 240 px', 545, world.groundY - 60);
    };
  } else if (mode === 'catapult') {
    world.setGround();
    // A lever on a fixed pivot. The short end is latched (fixed) while the
    // player builds, so the arm cannot sag before launch; the ball rests
    // in a small cup at the long end so it cannot roll off the slope.
    // Launch releases the latch and kicks the short end down.
    const pivot = new Point(300, world.groundY - 80, { fixed: true, radius: 6 });
    world.addPoint(pivot);
    const armHigh = new Point(220, world.groundY - 100, { mass: 1, radius: 5 });
    const armLow = new Point(400, world.groundY - 40, { mass: 1, radius: 5, fixed: true });
    const lip1 = new Point(214, world.groundY - 124, { mass: 0.5, radius: 4 });
    const lip2 = new Point(256, world.groundY - 114, { mass: 0.5, radius: 4 });
    world.addPoint(armHigh);
    world.addPoint(armLow);
    world.addPoint(lip1);
    world.addPoint(lip2);
    const steel = { stiffness: 1, material: 'steel', breakStrain: 10, kind: 'rod' };
    const c1 = new Constraint(pivot, armHigh, steel);
    const c2 = new Constraint(pivot, armLow, steel);
    const c3 = new Constraint(armHigh, lip1, steel);
    const c4 = new Constraint(armHigh, lip2, steel);
    const c6 = new Constraint(armHigh, armLow, steel);
    world.addConstraint(c1);
    world.addConstraint(c2);
    world.addConstraint(c3);
    world.addConstraint(c4);
    world.addConstraint(c6);
    const arm = {
      id: 0,
      kind: 'lever',
      material: 'steel',
      points: [pivot, armHigh, armLow, lip1, lip2],
      constraints: [c1, c2, c3, c4, c6],
      data: {},
      terrain: true,
    };
    world.addPart(arm);
    const ball = buildBall(world, 234, world.groundY - 114);
    state.data.ball = ball;
    state.data.armLow = armLow;
    state.data.target = { x: 980, y: world.groundY, r: 55 };
    state.message = 'Tekan Luncurkan untuk melempar bola ke lingkaran target. Tambah pegas atau pemberat untuk memperbaiki lemparan.';
    state.draw = (ctx) => {
      const t = state.data.target;
      ctx.strokeStyle = '#ff5d3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 6, t.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,93,61,0.15)';
      ctx.beginPath();
      ctx.arc(t.x, t.y - 6, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5d3d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('TARGET', t.x - 38, t.y - t.r - 12);
    };
  } else if (mode === 'tower') {
    world.setGround();
    state.message = 'Bangun menara setinggi mungkin, lalu tekan Ukur & Tetapkan.';
  } else {
    world.setGround();
    state.message = 'Mode bebas — bangun apa saja, hancurkan sesukamu.';
  }
  return state;
}

export function challengeAction(world, state, sfx) {
  if (state.status !== 'build') return;
  if (state.mode === 'bridge') {
    state.status = 'testing';
    state.timer = 0;
    const load = buildBall(world, 470, world.groundY - 60);
    load.points[0].px = load.points[0].x - 4;
    state.data.load = load;
    state.message = 'Beban menggelinding… semoga jembatanmu kuat!';
    if (sfx) sfx.pop();
  } else if (state.mode === 'catapult') {
    state.status = 'testing';
    state.timer = 0;
    const tip = state.data.armLow;
    tip.fixed = false;
    tip.invMass = 1 / tip.mass;
    tip.py = tip.y - 6;
    state.message = 'Meluncur!';
    if (sfx) sfx.thud(0.8);
  } else if (state.mode === 'tower') {
    state.status = 'testing';
    state.timer = 0;
    state.message = 'Menetap selama 3 detik… jangan goyang!';
    if (sfx) sfx.pop();
  }
}

export function updateChallenge(world, state, dt, sfx) {
  if (state.status !== 'testing') return;
  state.timer += dt;
  if (state.mode === 'bridge') {
    const load = state.data.load;
    if (!load || !world.parts.includes(load)) {
      state.status = 'lost';
      state.message = 'Beban hilang — coba uji lagi!';
      return;
    }
    const p = load.points[0];
    if (p.x > 800 && p.y > world.groundY - 40) {
      state.status = 'won';
      state.score = 100;
      state.message = 'BERHASIL! Beban sampai di seberang. Skor 100 — coba jembatan yang lebih hemat!';
      if (sfx) sfx.chime();
    } else if (p.y > world.groundY + 30 || state.timer > 8) {
      state.status = 'lost';
      state.message =
        p.y > world.groundY + 30
          ? 'Jembatan runtuh — beban jatuh ke jurang. Bangun lagi!'
          : 'Beban berhenti di tengah. Coba lagi!';
    }
  } else if (state.mode === 'catapult') {
    const ball = state.data.ball;
    const t = state.data.target;
    if (!ball || !world.parts.includes(ball)) {
      state.status = 'lost';
      state.message = 'Bola hilang — luncurkan lagi!';
      return;
    }
    const p = ball.points[0];
    const d = Math.hypot(p.x - t.x, p.y - 6 - t.y);
    const speed = Math.hypot(p.x - p.px, p.y - p.py);
    if (d < t.r && speed < 3) {
      state.status = 'won';
      const dist = Math.abs(p.x - t.x);
      state.score = Math.max(10, Math.round(100 - dist));
      state.message = `KENA TARGET! Skor ${state.score}.`;
      if (sfx) sfx.chime();
    } else if (state.timer > 6 || (p.y > world.groundY - 2 && speed < 1.5 && state.timer > 1.5)) {
      state.status = 'lost';
      state.message = 'Bola mendarat di luar target. Atur ulang dan luncurkan lagi!';
    }
  } else if (state.mode === 'tower') {
    if (state.timer > 3) {
      let top = world.groundY;
      for (const part of world.parts) {
        if (part.terrain) continue;
        for (const p of part.points) {
          if (p.y < top) top = p.y;
        }
      }
      const height = Math.round(world.groundY - top);
      state.score = height;
      state.status = height >= 300 ? 'won' : 'lost';
      state.message =
        height >= 300
          ? `Menara ${height} px dan masih berdiri! Skor ${height}.`
          : `Menara hanya ${height} px (butuh 300). Bangun lebih tinggi!`;
      if (height >= 300 && sfx) sfx.chime();
    }
  }
}
