// EMBER MAZE — 6-main.js
// Game loop, keyboard input, scoring, round flow and the deterministic
// ?shot= states used for screenshots (title / mid-game / game over).

import {
  TILE, COLS, ROWS, MAZE_X, MAZE_Y, VIEW_W, VIEW_H,
  PLAYER_SPEED, WARDEN_BASE_SPEED, WARDEN_SPEED_PER_ROUND, WARDEN_MAX,
  COMBO_WINDOW, FLARE_TIME, RISK_RADIUS, EMBER_POINTS, EATEN_POINTS,
  ROUND_CLEAR_BONUS, MODE, createState, tileCenterX, tileCenterY, keyOf,
  manhattan, clamp,
} from './1-model.js';
import { buildMaze, isWall, SPAWN } from './2-maze.js';
import { createWardens, updateWarden, wardenPlayerDist, wardenNear } from './3-warden.js';
import { Sfx } from './4-audio.js';
import {
  drawHud, drawMaze, drawPlayer, drawWarden, drawPopups, drawBanner,
  drawTitle, drawGameOver, drawPaused,
} from './5-render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new Sfx();
const state = createState();

const DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

// ---- round setup ------------------------------------------------------------
function startRound(round, seed) {
  state.maze = buildMaze(seed);
  state.embersLeft = state.maze.embers.size;
  const count = Math.min(3 + Math.floor((round - 1) / 2), WARDEN_MAX);
  state.wardens = createWardens(count, round, WARDEN_BASE_SPEED + (round - 1) * WARDEN_SPEED_PER_ROUND);
  resetPlayer();
  state.flare = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.popups = [];
}

function resetPlayer() {
  state.player = {
    tx: SPAWN.x, ty: SPAWN.y, px: SPAWN.x, py: SPAWN.y,
    dir: [0, 0], nextDir: [0, 0],
  };
  state.invuln = 2;
}

function startGame() {
  state.score = 0;
  state.lives = 3;
  state.round = 1;
  state.shield = false;
  startRound(1, (Math.random() * 1e9) | 0);
  state.mode = MODE.PLAY;
  state.banner = { text: 'ROUND 1', sub: 'GATHER EVERY EMBER', ttl: 1.6 };
  sfx.ensure();
  sfx.start();
}

// ---- movement ---------------------------------------------------------------
function tryTurn(p, dir) {
  const nx = p.tx + dir[0], ny = p.ty + dir[1];
  if (isWall(state.maze.grid, nx, ny)) return false;
  p.dir = dir;
  return true;
}

function updatePlayer(dt) {
  const p = state.player;
  const grid = state.maze.grid;
  // Queue the newest direction; apply it as soon as the corridor allows.
  if (p.nextDir[0] !== 0 || p.nextDir[1] !== 0) {
    const atCenter = Math.abs(p.px - p.tx) < 0.02 && Math.abs(p.py - p.ty) < 0.02;
    if (atCenter) {
      if (tryTurn(p, p.nextDir)) p.nextDir = [0, 0];
      else if (p.dir[0] === 0 && p.dir[1] === 0) p.nextDir = [0, 0];
    }
  }
  if (p.dir[0] === 0 && p.dir[1] === 0) return;
  const nx = p.tx + p.dir[0], ny = p.ty + p.dir[1];
  if (isWall(grid, nx, ny)) {
    // Ran into a wall: stop at the tile centre.
    p.px = p.tx; p.py = p.ty; p.dir = [0, 0];
    return;
  }
  const step = PLAYER_SPEED * dt;
  const dx = nx - p.px, dy = ny - p.py;
  const d = Math.hypot(dx, dy);
  if (d <= step) {
    p.px = nx; p.py = ny; p.tx = nx; p.ty = ny;
    // Keep gliding if the corridor continues, else stop.
    if (isWall(grid, nx + p.dir[0], ny + p.dir[1])) p.dir = [0, 0];
  } else {
    p.px += (dx / d) * step;
    p.py += (dy / d) * step;
  }
}

// ---- scoring & pickups --------------------------------------------------------
function addPopup(tx, ty, text, color) {
  state.popups.push({ x: tileCenterX(tx), y: tileCenterY(ty), text, color, ttl: 1 });
}

function collectAt(tx, ty) {
  const k = keyOf(tx, ty);
  if (state.maze.embers.has(k)) {
    state.maze.embers.delete(k);
    state.embersLeft--;
    const risk = wardenNear(state, tx, ty, RISK_RADIUS);
    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.comboTimer = COMBO_WINDOW;
    const pts = EMBER_POINTS * (risk ? 2 : 1) + (state.combo - 1) * 5;
    state.score += pts;
    addPopup(tx, ty, '+' + pts + (risk ? '  RISK!' : ''), risk ? '#ffe66d' : '#ffb347');
    if (risk) sfx.risk(state.combo); else sfx.collect(state.combo);
  }
  const fi = state.maze.flareSpots.indexOf(k);
  if (fi >= 0) {
    state.maze.flareSpots.splice(fi, 1);
    state.flare = FLARE_TIME;
    state.score += 100;
    addPopup(tx, ty, '+100  FLARE!', '#ffe66d');
    sfx.flare();
  }
  const si = state.maze.shieldSpots.indexOf(k);
  if (si >= 0) {
    state.maze.shieldSpots.splice(si, 1);
    state.shield = true;
    state.score += 50;
    addPopup(tx, ty, '+50  SHIELD!', '#5fe8d4');
    sfx.shield();
  }
}

function checkCollisions() {
  const p = state.player;
  for (const w of state.wardens) {
    if (w.eaten > 0) continue;
    if (wardenPlayerDist(w, p) < 0.55) {
      if (state.flare > 0) {
        // Eat the warden: it vanishes back to the den.
        w.eaten = 4;
        w.path = [];
        state.score += EATEN_POINTS;
        addPopup(Math.round(w.px), Math.round(w.py), '+' + EATEN_POINTS + '  EATEN!', '#7fb8ff');
        sfx.eat();
      } else if (state.shield) {
        state.shield = false;
        w.eaten = 4;
        w.path = [];
        addPopup(Math.round(p.px), Math.round(p.py), 'SHIELD SAVED YOU!', '#5fe8d4');
        sfx.eat();
      } else if (state.invuln <= 0) {
        die();
        return;
      }
    }
  }
}

function die() {
  state.lives--;
  sfx.death();
  state.combo = 0;
  state.comboTimer = 0;
  state.flare = 0;
  if (state.lives <= 0) {
    state.mode = MODE.OVER;
    state.best = Math.max(state.best, state.score);
  } else {
    state.mode = MODE.DYING;
    state.dieTimer = 1.2;
  }
}

function afterDeath() {
  resetPlayer();
  const spots = [{ x: 10, y: 7 }, { x: 9, y: 7 }, { x: 11, y: 7 }, { x: 10, y: 6 }, { x: 10, y: 8 }];
  state.wardens.forEach((w, i) => {
    w.eaten = 0;
    w.path = [];
    w.tx = spots[i].x; w.ty = spots[i].y; w.px = spots[i].x; w.py = spots[i].y;
  });
  state.mode = MODE.PLAY;
}

// ---- update -------------------------------------------------------------------
function update(dt) {
  state.time += dt;
  if (state.banner) {
    state.banner.ttl -= dt;
    if (state.banner.ttl <= 0) state.banner = null;
  }
  for (const p of state.popups) p.ttl -= dt;
  state.popups = state.popups.filter((p) => p.ttl > 0);

  if (state.mode === MODE.PLAY) {
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.flare > 0) state.flare -= dt;
    if (state.invuln > 0) state.invuln -= dt;
    updatePlayer(dt);
    for (const w of state.wardens) updateWarden(w, state, dt);
    const p = state.player;
    collectAt(Math.round(p.px), Math.round(p.py));
    checkCollisions();
    if (state.mode !== MODE.PLAY) return;
    if (state.embersLeft <= 0) {
      const bonus = ROUND_CLEAR_BONUS * state.round;
      state.score += bonus;
      state.mode = MODE.CLEAR;
      state.clearTimer = 2;
      state.banner = { text: 'ROUND CLEAR!', sub: 'BONUS +' + bonus, ttl: 2 };
      sfx.clear();
    }
  } else if (state.mode === MODE.DYING) {
    state.dieTimer -= dt;
    if (state.dieTimer <= 0) afterDeath();
  } else if (state.mode === MODE.CLEAR) {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      state.round++;
      startRound(state.round, (Math.random() * 1e9) | 0);
      state.mode = MODE.PLAY;
      state.banner = { text: 'ROUND ' + state.round, sub: 'THE WARDENS GROW FASTER', ttl: 1.6 };
    }
  }
}

// ---- render ---------------------------------------------------------------------
function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.mode === MODE.TITLE) {
    drawHud(ctx, state);
    drawTitle(ctx, state);
    return;
  }
  drawMaze(ctx, state);
  for (const w of state.wardens) drawWarden(ctx, state, w);
  if (state.mode !== MODE.OVER) drawPlayer(ctx, state);
  drawPopups(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.mode === MODE.OVER) drawGameOver(ctx, state);
  if (state.mode === MODE.PAUSE) drawPaused(ctx, state);
}

// ---- input ----------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (DIRS[e.code]) {
    e.preventDefault();
    state.player && (state.player.nextDir = DIRS[e.code]);
    if (state.mode === MODE.TITLE) { /* arrows on title do nothing */ }
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    sfx.ensure();
    if (state.mode === MODE.TITLE || state.mode === MODE.OVER) startGame();
    return;
  }
  if (e.code === 'KeyP') {
    if (state.mode === MODE.PLAY) state.mode = MODE.PAUSE;
    else if (state.mode === MODE.PAUSE) state.mode = MODE.PLAY;
    return;
  }
  if (e.code === 'KeyM') {
    state.muted = !state.muted;
    sfx.muted = state.muted;
  }
});

// Mouse: click the title / game-over screen to start, click a corridor to steer.
canvas.addEventListener('pointerdown', (e) => {
  sfx.ensure();
  if (state.mode === MODE.TITLE || state.mode === MODE.OVER) { startGame(); return; }
  if (state.mode !== MODE.PLAY || !state.player) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  const my = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  const p = state.player;
  const cx = MAZE_X + (p.px + 0.5) * TILE;
  const cy = MAZE_Y + (p.py + 0.5) * TILE;
  const dx = mx - cx, dy = my - cy;
  state.player.nextDir = Math.abs(dx) > Math.abs(dy)
    ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
});

// ---- deterministic screenshot states (?shot=start|play|over) --------------------
function applyShot(shot) {
  state.shot = shot;
  if (shot === 'start') {
    state.mode = MODE.TITLE;
    state.score = 0; state.lives = 3; state.round = 1; state.best = 12450;
    return;
  }
  if (shot === 'play') {
    // A busy mid-game: round 2, flare burning, combo live, wardens closing in.
    state.score = 1840;
    state.lives = 3;
    state.round = 2;
    state.shield = true;
    startRound(2, 20261201);
    // startRound resets flare/combo — set the lively values after it.
    state.combo = 4;
    state.comboTimer = 1.8;
    state.flare = 4.2;
    // Pre-collect a chunk of embers so the maze reads as half-cleared.
    let n = 0;
    for (const k of [...state.maze.embers]) {
      if (n++ % 2 === 0) state.maze.embers.delete(k);
    }
    state.embersLeft = state.maze.embers.size;
    // Place the bearer mid-maze, snapped to the nearest floor cell, moving right.
    const snap = (x, y) => {
      for (let r = 0; r < 6; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (!isWall(state.maze.grid, x + dx, y + dy)) return [x + dx, y + dy];
          }
        }
      }
      return [x, y];
    };
    const [px, py] = snap(10, 11);
    const p = state.player;
    p.tx = px; p.ty = py; p.px = px; p.py = py; p.dir = [1, 0];
    state.invuln = 0;
    // Wardens close by, on the hunt — snapped to floor, clear of the popup.
    const spots = [snap(13, 10), snap(8, 9), snap(10, 7), snap(13, 13)];
    state.wardens.forEach((w, i) => {
      w.tx = spots[i][0]; w.ty = spots[i][1];
      w.px = spots[i][0]; w.py = spots[i][1];
      w.path = [];
    });
    addPopup(px, py - 1, '+40  RISK!', '#ffe66d');
    state.mode = MODE.PLAY;
    return;
  }
  if (shot === 'over') {
    state.score = 12450;
    state.lives = 0;
    state.round = 4;
    state.best = 12450;
    startRound(4, 20261201);
    state.mode = MODE.OVER;
  }
}

// ---- boot & loop ------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'start' || shot === 'play' || shot === 'over') {
  applyShot(shot);
} else {
  startRound(1, (Math.random() * 1e9) | 0);
  state.mode = MODE.TITLE;
}

// In shot mode the scene is frozen (no updates) so the render is stable;
// the title/game-over blink uses a fixed clock instead of real time.
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!state.shot) update(dt);
  else state.time += dt; // keep the glow alive, but no gameplay
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
