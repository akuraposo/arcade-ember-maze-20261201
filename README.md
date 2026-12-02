# Ember Maze — Arcade

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/akuraposo/arcade-ember-maze-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/akuraposo/arcade-ember-maze-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A maze-chase arcade game for the [make.fun "Make the best arcade game"](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty. Vanilla JS + canvas 2D, no libraries, no network requests, all art drawn in code and all sound synthesized live with WebAudio.

## The game

You are the **lantern-bearer**. Guide them through a torch-lit labyrinth, gather every ember, and outrun the **wardens** — flame wraiths that hunt you with real pathfinding and grow faster every round.

- **Risk pays double:** an ember close to a warden is gold and worth 2× points.
- **Combo chains:** collect embers in quick succession to build a multiplier.
- **Lantern flare:** grab a flare star and the wardens turn blue and flee — eat them for +200 each.
- **Shield:** one free hit, then it's gone.
- **Escalation:** every round the maze is re-carved, wardens get faster, and more of them appear (up to 5).

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Move (or click a corridor with the mouse) |
| Enter / Space | Start / play again |
| P | Pause |
| M | Mute |

## Run it locally

```sh
# serve game/ with any static server, e.g.
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Screenshot states (deterministic, for the cover shots):

- `?shot=start` — title screen
- `?shot=play` — busy mid-game, round 2, flare burning
- `?shot=over` — game over with final score

## Layout

```
game/
  index.html            page + HUD shell
  src/
    1-model.js          constants, seeded RNG, state factory
    2-maze.js           maze carving, ember & power-up placement
    3-warden.js         warden AI (BFS chase / scatter / flee)
    4-audio.js          WebAudio synth SFX (no audio files)
    5-render.js         all drawing: HUD, maze, sprites, screens
    6-main.js           game loop, input, scoring, ?shot= states
screenshots/            real renders of the game in headless Chromium
main.ts                 copies game/ + screenshots/ to /output, writes dossier.json
vendor/makefun-game.ts  make.fun dossier library (kit copy, unchanged)
```

## License

MIT — see [LICENSE](LICENSE).
