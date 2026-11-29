// Runtuh — boot and the game loop.
// With ?shot= in the URL the game builds one deterministic scene, renders
// a single frame and stops (that is how the screenshots are taken).
// Without it, this is the interactive sandbox: toolbar, challenges, loop.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import { World } from './engine.js';
import { Toolbox } from './tools.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { drawWorld } from './render.js';
import { setupChallenge, updateChallenge, challengeAction } from './challenges.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1);

function freshWorld(seedValue) {
  const world = new World(makeRng(seedValue));
  world.setGround();
  return world;
}

if (shotName) {
  // Screenshot mode: one deterministic frame, no loop, no sound.
  const world = freshWorld(seed);
  const info = buildShot(world, shotName, seed);
  drawWorld(ctx, world, {});
  document.title = `Runtuh — ${info.label}`;
} else {
  const world = freshWorld((Date.now() % 2147483647) || 1);
  const input = new Input(canvas);
  const sfx = new Sfx();
  const tools = new Toolbox(world, input, sfx);
  let challenge = setupChallenge(world, 'free');

  const $ = (id) => document.getElementById(id);
  const hudMode = $('hud-mode');
  const hudScore = $('hud-score');
  const hudMsg = $('hud-msg');
  const btnAction = $('btn-action');
  const btnPlay = $('btn-play');
  const btnSnap = $('btn-snap');
  const btnSound = $('btn-sound');

  const MODE_LABELS = { free: 'Bebas', bridge: 'Jembatan', catapult: 'Katapel', tower: 'Menara' };
  const ACTION_LABELS = {
    bridge: 'Uji Beban',
    catapult: 'Luncurkan',
    tower: 'Ukur & Tetapkan',
  };

  function resetChallenge(mode) {
    challenge = setupChallenge(world, mode);
    tools.placedCount = 0;
  }

  function setMode(mode) {
    resetChallenge(mode);
    document.querySelectorAll('#modes button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
  }

  function togglePlay() {
    world.playing = !world.playing;
    btnPlay.textContent = world.playing ? 'Jeda (Spasi)' : 'Lanjut (Spasi)';
  }

  document.querySelectorAll('#tools button').forEach((b) => {
    b.addEventListener('click', () => {
      tools.setTool(b.dataset.tool);
      sfx.ensure();
      document.querySelectorAll('#tools button').forEach((x) => {
        x.classList.toggle('active', x === b);
      });
    });
  });
  document.querySelectorAll('#materials button').forEach((b) => {
    b.addEventListener('click', () => {
      tools.material = b.dataset.material;
      sfx.ensure();
      sfx.click();
      document.querySelectorAll('#materials button').forEach((x) => {
        x.classList.toggle('active', x === b);
      });
    });
  });
  document.querySelectorAll('#modes button').forEach((b) => {
    b.addEventListener('click', () => {
      setMode(b.dataset.mode);
      sfx.ensure();
      sfx.click();
    });
  });
  btnAction.addEventListener('click', () => {
    sfx.ensure();
    if (challenge.status === 'won' || challenge.status === 'lost') {
      resetChallenge(challenge.mode);
    } else {
      challengeAction(world, challenge, sfx);
    }
  });
  $('btn-retry').addEventListener('click', () => {
    sfx.ensure();
    resetChallenge(challenge.mode);
  });
  btnPlay.addEventListener('click', () => {
    sfx.ensure();
    togglePlay();
  });
  $('btn-gravity').addEventListener('click', () => {
    sfx.ensure();
    world.gravity = -world.gravity;
    sfx.pop();
  });
  $('btn-clear').addEventListener('click', () => {
    sfx.ensure();
    resetChallenge(challenge.mode);
  });
  btnSnap.addEventListener('click', () => {
    tools.snap = !tools.snap;
    btnSnap.classList.toggle('active', tools.snap);
    sfx.ensure();
    sfx.click();
  });
  btnSound.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSound.classList.toggle('active', sfx.enabled);
    sfx.ensure();
    sfx.click();
  });
  canvas.addEventListener('pointerdown', () => sfx.ensure());

  let lastTool = tools.tool;
  let lastMaterial = tools.material;

  function drainEvents() {
    let thuds = 0;
    for (const e of world.events) {
      if (e.type === 'break') sfx.snap();
      else if (e.type === 'explosion') sfx.boom();
      else if (e.type === 'impact' && e.strength > 0.35 && thuds < 3) {
        thuds += 1;
        sfx.thud(e.strength);
      }
    }
    world.events.length = 0;
  }

  function updateHud() {
    hudMode.textContent = `Mode: ${MODE_LABELS[challenge.mode] || challenge.mode}`;
    hudScore.textContent = `Skor: ${challenge.score}`;
    hudMsg.textContent = challenge.message;
    if (challenge.mode === 'free') {
      btnAction.disabled = true;
      btnAction.textContent = '—';
    } else if (challenge.status === 'won' || challenge.status === 'lost') {
      btnAction.disabled = false;
      btnAction.textContent = 'Bangun Lagi';
    } else if (challenge.status === 'testing') {
      btnAction.disabled = true;
      btnAction.textContent = 'Menguji…';
    } else {
      btnAction.disabled = false;
      btnAction.textContent = ACTION_LABELS[challenge.mode] || 'Mulai';
    }
    if (tools.tool !== lastTool) {
      lastTool = tools.tool;
      document.querySelectorAll('#tools button').forEach((b) => {
        b.classList.toggle('active', b.dataset.tool === tools.tool);
      });
    }
    if (tools.material !== lastMaterial) {
      lastMaterial = tools.material;
      document.querySelectorAll('#materials button').forEach((b) => {
        b.classList.toggle('active', b.dataset.material === tools.material);
      });
    }
  }

  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.wasPressed('Space')) togglePlay();
    if (input.wasPressed('KeyC')) resetChallenge(challenge.mode);
    if (input.wasPressed('KeyF')) {
      world.gravity = -world.gravity;
      sfx.pop();
    }
    if (input.wasPressed('KeyM')) {
      sfx.enabled = !sfx.enabled;
      btnSound.classList.toggle('active', sfx.enabled);
    }
    tools.update();
    if (world.playing) {
      acc += dt;
      while (acc >= CFG.dt) {
        world.step(CFG.dt);
        acc -= CFG.dt;
      }
      updateChallenge(world, challenge, CFG.dt, sfx);
      drainEvents();
    }
    drawWorld(ctx, world, { ghost: tools.ghost(), challenge });
    updateHud();
    input.endFrame();
    requestAnimationFrame(frame);
  }

  updateHud();
  requestAnimationFrame(frame);
}
