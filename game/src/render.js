// Runtuh — all drawing lives here: sky, terrain, parts, particles and the
// placement ghost. Nothing is an image file; every pixel is canvas paint.
import { CFG } from './config.js';
import { MATERIALS, strainColor } from './materials.js';

export function drawWorld(ctx, world, opts = {}) {
  const { ghost = null, challenge = null } = opts;
  ctx.save();
  if (world.shake > 0.2) {
    const s = world.shake;
    ctx.translate((world.rng.next() - 0.5) * s, (world.rng.next() - 0.5) * s);
  }
  drawSky(ctx, world);
  drawTerrain(ctx, world);
  if (challenge && challenge.draw) challenge.draw(ctx);
  drawConstraints(ctx, world);
  drawPoints(ctx, world);
  drawParticles(ctx, world);
  if (ghost) drawGhost(ctx, ghost);
  ctx.restore();
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.height);
  g.addColorStop(0, '#7ec8f7');
  g.addColorStop(0.55, '#bfe6fb');
  g.addColorStop(1, '#ffe9b8');
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, CFG.width + 40, CFG.height + 40);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 90, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,176,0.35)';
  ctx.beginPath();
  ctx.arc(1120, 90, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of world.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 30 * c.s, c.y + 6 * c.s, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 34 * c.s, c.y + 7 * c.s, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrain(ctx, world) {
  for (const s of world.segments) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.fillStyle = '#8a6a45';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(s.x2 + nx * 90, s.y2 + ny * 90);
    ctx.lineTo(s.x1 + nx * 90, s.y1 + ny * 90);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5da244';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = '#79c25e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1 - 3);
    ctx.lineTo(s.x2, s.y2 - 3);
    ctx.stroke();
  }
}

function drawSpringCoil(ctx, a, b, color) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const coils = 7;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i += 1) {
    const t = i / coils;
    const off = i % 2 === 0 ? 9 : -9;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawConstraints(ctx, world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    // Wheel spokes are drawn thin in drawPoints; skip the chunky pass.
    if (
      c.part &&
      c.part.kind === 'wheel' &&
      (c.a === c.part.points[0] || c.b === c.part.points[0])
    ) {
      continue;
    }
    const m = MATERIALS[c.material] || MATERIALS.wood;
    if (c.kind === 'spring') {
      drawSpringCoil(ctx, c.a, c.b, m.dark);
      continue;
    }
    if (c.kind === 'rope') {
      ctx.strokeStyle = '#6b4a26';
      ctx.lineWidth = 2;
      line(ctx, c.a, c.b);
      continue;
    }
    const strain = c.peak || 0;
    const w = c.material === 'steel' ? 7 : 9;
    if (strain > c.breakStrain * 0.45) {
      ctx.strokeStyle = strainColor(strain, c.breakStrain);
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = w + 7;
      line(ctx, c.a, c.b);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = w + 2;
    line(ctx, c.a, c.b);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = w;
    line(ctx, c.a, c.b);
    ctx.strokeStyle = m.light;
    ctx.lineWidth = 1.5;
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * (w / 4);
    const ny = (dx / d) * (w / 4);
    ctx.beginPath();
    ctx.moveTo(c.a.x + nx, c.a.y + ny);
    ctx.lineTo(c.b.x + nx, c.b.y + ny);
    ctx.stroke();
  }
}

function drawPoints(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'wheel') {
      const c = part.points[0];
      const rim = part.points.slice(1);
      let r = 0;
      for (const p of rim) r += Math.hypot(p.x - c.x, p.y - c.y);
      r /= rim.length;
      const m = MATERIALS[part.material] || MATERIALS.wood;
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 2;
      for (const p of rim) {
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#33465a';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.kind === 'ball') {
      const p = part.points[0];
      ctx.fillStyle = '#3d4a57';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#222d36';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (part.kind === 'bomb') {
      const p = part.points[0];
      ctx.fillStyle = '#222222';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#888888';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.radius);
      ctx.quadraticCurveTo(p.x + 6, p.y - p.radius - 8, p.x + 10, p.y - p.radius - 6);
      ctx.stroke();
      const blinking =
        part.data && part.data.fuse > 0 ? part.data.fuse % 0.5 < 0.25 : true;
      ctx.fillStyle = blinking ? '#ffdd55' : '#ff5d3d';
      ctx.beginPath();
      ctx.arc(p.x + 10, p.y - p.radius - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (const p of part.points) {
        if (p.fixed) {
          ctx.fillStyle = '#33465a';
          ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
          continue;
        }
        ctx.fillStyle = '#2c3a46';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, g) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (g.kind === 'beam' || g.kind === 'spring' || g.kind === 'rope') {
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
  } else if (g.kind === 'block') {
    ctx.strokeRect(g.x1 - 28, g.y1 - 28, 56, 56);
  } else if (g.kind === 'wheel') {
    ctx.beginPath();
    ctx.arc(g.x1, g.y1, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(g.x1, g.y1, g.kind === 'ball' ? 14 : 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
