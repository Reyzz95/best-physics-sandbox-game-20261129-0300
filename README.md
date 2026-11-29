# Runtuh — physics sandbox game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Reyzz95/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Reyzz95/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Runtuh** ("collapse" in Indonesian) is an original 2D physics sandbox game, built from scratch for the make.fun bounty [Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## The game

A verlet physics engine written from zero — points, distance constraints, iterative relaxation, gravity, ground and wall collision — with no libraries, no network requests, no image or audio files. All art is drawn on canvas; all sound is synthesized with WebAudio.

- **Build toolbar** (mouse + keyboard): beams, blocks, wheels, ropes, springs, balls, bombs; wood and steel materials with visible stress colouring (green → amber → red) and breaking past the strain limit; eraser, grid snap, rotate, play/pause, clear, gravity flip.
- **Three challenges plus free build**: Bridge (span a gap and hold a rolling load), Catapult (fling a ball into the target ring), Tower (build the tallest tower that still stands). Each detects success, shows a score, and lets you rebuild and improve.
- **Feel**: screen shake on hard impacts, dust and particle bursts, snap sounds, explosion impulses, fixed timestep, capped iterations — the simulation stays fair when it gets chaotic.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is static files under `game/`, no build step.

## Layout

```
game/
  index.html        toolbar (DOM) + canvas
  shots.json        the four deterministic screenshot scenes
  src/
    main.js         boot + game loop
    engine.js       verlet solver
    materials.js    wood/steel properties + stress colour
    parts.js        part definitions + spawning
    tools.js        toolbar + placement
    challenges.js   bridge / catapult / tower goals + scoring
    audio.js        WebAudio synth sounds
    render.js       canvas drawing
    input.js        mouse / keyboard
    random.js       seeded RNG
    shots.js        deterministic ?shot= scenes
    config.js       constants
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4jw1320n&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
