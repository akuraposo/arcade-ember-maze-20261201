// EMBER MAZE — 5-render.js
// All drawing: the HUD (score top-centre, lives top-left, round top-right),
// the maze, the lantern-bearer, the wardens, and the title / clear /
// game-over screens. Sprites are drawn in code — no image assets.

import {
  TILE, COLS, ROWS, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, VIEW_W, VIEW_H,
  MODE, tileCenterX, tileCenterY, keyOf,
} from './1-model.js';
import { isWall, DEN } from './2-maze.js';
import { wardenNear } from './3-warden.js';

const FONT = (px, weight = 'bold') => `${weight} ${px}px "Trebuchet MS", Verdana, sans-serif`;

// ---- HUD --------------------------------------------------------------------
export function drawHud(ctx, s) {
  // Top bar.
  ctx.fillStyle = '#120e1e';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, 62, VIEW_W, 2);

  // Lives, top-left, as little lanterns.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9b8e8';
  ctx.font = FONT(13);
  ctx.fillText('LIVES', 20, 20);
  for (let i = 0; i < 3; i++) {
    drawMiniLantern(ctx, 28 + i * 30, 42, i < s.lives);
  }
  if (s.shield) {
    ctx.fillStyle = '#5fe8d4';
    ctx.font = FONT(12);
    ctx.fillText('SHIELD', 118, 42);
  }

  // Score, top-centre, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a7fa8';
  ctx.font = FONT(13);
  ctx.fillText('S C O R E', VIEW_W / 2, 18);
  ctx.fillStyle = '#ffd166';
  ctx.font = FONT(30);
  ctx.fillText(String(s.score).padStart(6, '0'), VIEW_W / 2, 42);

  // Round, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a7fa8';
  ctx.font = FONT(13);
  ctx.fillText('ROUND', VIEW_W - 20, 18);
  ctx.fillStyle = '#ff8fa3';
  ctx.font = FONT(30);
  ctx.fillText(String(s.round), VIEW_W - 20, 42);

  // Combo meter under the score.
  if (s.combo >= 2 && s.mode === MODE.PLAY) {
    const w = 120 * (s.comboTimer / 2.5);
    ctx.fillStyle = '#3a2f52';
    ctx.fillRect(VIEW_W / 2 - 60, 56, 120, 4);
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(VIEW_W / 2 - 60, 56, Math.max(0, w), 4);
    ctx.fillStyle = '#ffb703';
    ctx.font = FONT(11);
    ctx.textAlign = 'center';
    ctx.fillText('COMBO x' + s.combo, VIEW_W / 2 + 78, 58);
  }

  // Flare timer bar.
  if (s.flare > 0) {
    ctx.fillStyle = '#3a2f52';
    ctx.fillRect(20, 56, 160, 5);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(20, 56, 160 * (s.flare / 6), 5);
    ctx.fillStyle = '#ffe66d';
    ctx.font = FONT(11);
    ctx.textAlign = 'left';
    ctx.fillText('LANTERN FLARE', 188, 58);
  }
}

function drawMiniLantern(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
    g.addColorStop(0, 'rgba(255, 200, 80, .9)');
    g.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
  } else {
    ctx.fillStyle = '#3a2f52';
  }
  ctx.fillRect(-4, -6, 8, 11);
  ctx.fillStyle = lit ? '#ff7a1a' : '#241d38';
  ctx.fillRect(-5, -8, 10, 3);
  ctx.restore();
}

// ---- maze -------------------------------------------------------------------
export function drawMaze(ctx, s) {
  const grid = s.maze.grid;
  const t = s.time;
  ctx.fillStyle = '#0d0a16';
  ctx.fillRect(MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12);

  // Floor glow dots (subtle grid texture).
  ctx.fillStyle = 'rgba(90, 70, 140, .18)';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (grid[y][x] === 0) ctx.fillRect(MAZE_X + x * TILE + TILE / 2 - 1, MAZE_Y + y * TILE + TILE / 2 - 1, 2, 2);
    }
  }

  // Walls: stone blocks with a warm rim light.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (grid[y][x] !== 1) continue;
      const px = MAZE_X + x * TILE, py = MAZE_Y + y * TILE;
      ctx.fillStyle = '#241d3d';
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#3d2f66';
      ctx.fillRect(px + 1, py + 1, TILE - 2, 3);
      ctx.fillRect(px + 1, py + 1, 3, TILE - 2);
      ctx.fillStyle = '#171226';
      ctx.fillRect(px + TILE - 4, py + 1, 3, TILE - 2);
      ctx.fillRect(px + 1, py + TILE - 4, TILE - 2, 3);
    }
  }

  // Warden den marker.
  ctx.strokeStyle = 'rgba(255, 77, 109, .35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(MAZE_X + (DEN.x - 1) * TILE + 3, MAZE_Y + (DEN.y - 1) * TILE + 3, TILE * 3 - 6, TILE * 3 - 6);

  // Embers.
  const pulse = 0.75 + 0.25 * Math.sin(t * 5);
  for (const k of s.maze.embers) {
    const [ex, ey] = k.split(',').map(Number);
    const cx = tileCenterX(ex), cy = tileCenterY(ey);
    const risk = wardenNear(s, ex, ey, 3);
    const r = risk ? 8 : 5;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
    const col = risk ? '255, 190, 60' : '255, 122, 26';
    g.addColorStop(0, `rgba(${col}, ${0.95 * pulse})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = risk ? '#ffe66d' : '#ffb347';
    ctx.beginPath(); ctx.arc(cx, cy, r * (risk ? pulse : 1), 0, Math.PI * 2); ctx.fill();
    if (risk) {
      ctx.strokeStyle = 'rgba(255, 230, 109, .8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r + 4 + 2 * Math.sin(t * 6), 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Power-ups.
  for (const k of s.maze.flareSpots) {
    const [x, y] = k.split(',').map(Number);
    drawFlarePickup(ctx, tileCenterX(x), tileCenterY(y), t);
  }
  for (const k of s.maze.shieldSpots) {
    const [x, y] = k.split(',').map(Number);
    drawShieldPickup(ctx, tileCenterX(x), tileCenterY(y), t);
  }
}

function drawFlarePickup(ctx, cx, cy, t) {
  const bob = Math.sin(t * 3) * 2;
  const g = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, 20);
  g.addColorStop(0, 'rgba(255, 230, 109, .9)');
  g.addColorStop(1, 'rgba(255, 230, 109, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy + bob, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11 + bob); ctx.lineTo(cx + 5, cy + bob);
  ctx.lineTo(cx + 12, cy - 2 + bob); ctx.lineTo(cx + 6, cy + 2 + bob);
  ctx.lineTo(cx + 8, cy + 11 + bob); ctx.lineTo(cx, cy + 4 + bob);
  ctx.lineTo(cx - 8, cy + 11 + bob); ctx.lineTo(cx - 6, cy + 2 + bob);
  ctx.lineTo(cx - 12, cy - 2 + bob); ctx.lineTo(cx - 5, cy + bob);
  ctx.closePath(); ctx.fill();
}

function drawShieldPickup(ctx, cx, cy, t) {
  const bob = Math.sin(t * 3 + 1.5) * 2;
  const g = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, 20);
  g.addColorStop(0, 'rgba(95, 232, 212, .85)');
  g.addColorStop(1, 'rgba(95, 232, 212, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy + bob, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5fe8d4';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10 + bob);
  ctx.quadraticCurveTo(cx + 10, cy - 8 + bob, cx + 9, cy + 1 + bob);
  ctx.quadraticCurveTo(cx + 8, cy + 9 + bob, cx, cy + 12 + bob);
  ctx.quadraticCurveTo(cx - 8, cy + 9 + bob, cx - 9, cy + 1 + bob);
  ctx.quadraticCurveTo(cx - 10, cy - 8 + bob, cx, cy - 10 + bob);
  ctx.fill();
}

// ---- actors -------------------------------------------------------------------
export function drawPlayer(ctx, s) {
  const p = s.player;
  const cx = MAZE_X + (p.px + 0.5) * TILE;
  const cy = MAZE_Y + (p.py + 0.5) * TILE;
  const blink = s.invuln > 0 && Math.floor(s.time * 10) % 2 === 0;
  if (blink) return;

  // Lantern light halo.
  const haloR = s.flare > 0 ? 78 : 52;
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR);
  g.addColorStop(0, s.flare > 0 ? 'rgba(255, 230, 109, .5)' : 'rgba(255, 170, 60, .38)');
  g.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, haloR, 0, Math.PI * 2); ctx.fill();

  // Cloak (hooded lantern-bearer).
  const bob = Math.sin(s.time * 8) * 1.2;
  ctx.fillStyle = '#7b5cff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 14 + bob);
  ctx.quadraticCurveTo(cx + 11, cy - 8 + bob, cx + 12, cy + 6 + bob);
  ctx.quadraticCurveTo(cx + 12, cy + 13 + bob, cx, cy + 13 + bob);
  ctx.quadraticCurveTo(cx - 12, cy + 13 + bob, cx - 12, cy + 6 + bob);
  ctx.quadraticCurveTo(cx - 11, cy - 8 + bob, cx, cy - 14 + bob);
  ctx.fill();
  // Hood opening + face.
  ctx.fillStyle = '#241d3d';
  ctx.beginPath(); ctx.arc(cx, cy - 4 + bob, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe6b3';
  ctx.beginPath(); ctx.arc(cx - 2.2, cy - 5 + bob, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.2, cy - 5 + bob, 1.4, 0, Math.PI * 2); ctx.fill();

  // The lantern, held to the side, swinging with movement.
  const swing = Math.sin(s.time * 6) * 2;
  const lx = cx + 14, ly = cy + 4 + swing;
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + 8, cy + 2 + bob); ctx.lineTo(lx, ly); ctx.stroke();
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 12);
  lg.addColorStop(0, 'rgba(255, 220, 120, .95)');
  lg.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(lx, ly, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(lx - 3.5, ly - 5, 7, 10);
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(lx - 4.5, ly - 7, 9, 2.5);

  if (s.shield) {
    ctx.strokeStyle = 'rgba(95, 232, 212, .85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 20 + 2 * Math.sin(s.time * 4), 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawWarden(ctx, s, w) {
  if (w.eaten > 0) return; // eaten wardens are off-board, respawning in the den
  const cx = MAZE_X + (w.px + 0.5) * TILE;
  const cy = MAZE_Y + (w.py + 0.5) * TILE;
  const fleeing = s.flare > 0;
  const body = fleeing ? '#7fb8ff' : w.color;
  const glow = fleeing ? '#cfe6ff' : w.glow;
  const wob = Math.sin(s.time * 7 + w.id * 2) * 1.5;

  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
  g.addColorStop(0, fleeing ? 'rgba(127, 184, 255, .45)' : hexA(w.glow, 0.4));
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();

  // Flame-wraith body: teardrop with a wavy hem.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 15);
  ctx.quadraticCurveTo(cx + 12, cy - 12, cx + 12, cy + 2);
  for (let i = 0; i < 4; i++) {
    const x0 = cx + 12 - i * 6;
    const x1 = cx + 6 - i * 6;
    ctx.quadraticCurveTo(x0, cy + 10 + (i % 2 === 0 ? wob : -wob), x1, cy + 4);
  }
  ctx.quadraticCurveTo(cx - 12, cy - 2, cx - 12, cy - 2);
  ctx.quadraticCurveTo(cx - 12, cy - 12, cx, cy - 15);
  ctx.fill();

  // Eyes.
  if (fleeing) {
    ctx.fillStyle = '#0d0a16';
    ctx.beginPath(); ctx.arc(cx - 4.5, cy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4.5, cy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0d0a16';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 3, Math.PI, 0); ctx.stroke(); // worried mouth
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx - 4.5, cy - 5, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4.5, cy - 5, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12081c';
    ctx.beginPath(); ctx.arc(cx - 3.6, cy - 5, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 5.4, cy - 5, 1.7, 0, Math.PI * 2); ctx.fill();
  }
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// ---- popups & banners ---------------------------------------------------------
export function drawPopups(ctx, s) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of s.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.ttl / 0.5));
    ctx.font = FONT(15);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - (1 - p.ttl) * 24);
  }
  ctx.globalAlpha = 1;
}

export function drawBanner(ctx, s) {
  if (!s.banner) return;
  const a = Math.max(0, Math.min(1, s.banner.ttl));
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 8, 18, .72)';
  ctx.fillRect(0, VIEW_H / 2 - 52, VIEW_W, 104);
  ctx.fillStyle = '#ffd166';
  ctx.font = FONT(40);
  ctx.fillText(s.banner.text, VIEW_W / 2, VIEW_H / 2 - 12);
  ctx.fillStyle = '#c9b8e8';
  ctx.font = FONT(16);
  ctx.fillText(s.banner.sub, VIEW_W / 2, VIEW_H / 2 + 26);
  ctx.globalAlpha = 1;
}

// ---- screens ------------------------------------------------------------------
export function drawTitle(ctx, s) {
  ctx.fillStyle = '#0a0812';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Ember field background.
  for (let i = 0; i < 46; i++) {
    const x = ((i * 197) % 940) + 10;
    const y = ((i * 131) % 600) + 20;
    const r = 2 + ((i * 7) % 4);
    const a = 0.25 + 0.35 * Math.abs(Math.sin(s.time * 1.4 + i));
    ctx.fillStyle = `rgba(255, ${120 + (i % 3) * 30}, 26, ${a})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a1a';
  ctx.font = FONT(15);
  ctx.fillText('· A MAZE-CHASE ARCADE ·', VIEW_W / 2, 118);
  ctx.fillStyle = '#ffd166';
  ctx.font = FONT(84);
  ctx.fillText('EMBER', VIEW_W / 2, 200);
  ctx.fillStyle = '#ff8fa3';
  ctx.font = FONT(84);
  ctx.fillText('MAZE', VIEW_W / 2, 282);
  ctx.fillStyle = '#c9b8e8';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Guide the lantern-bearer. Gather every ember.', VIEW_W / 2, 336);
  ctx.fillText('Outrun the wardens — or flare your lantern and hunt them.', VIEW_W / 2, 364);

  ctx.font = FONT(15);
  ctx.fillStyle = '#5fe8d4';
  ctx.fillText('ARROWS / WASD — MOVE', VIEW_W / 2, 424);
  ctx.fillStyle = '#ffe66d';
  ctx.fillText('GOLD EMBERS NEAR A WARDEN PAY DOUBLE  ·  CHAIN EMBERS FOR COMBO', VIEW_W / 2, 450);
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText('FLARE TURNS WARDENS BLUE — EAT THEM FOR +200', VIEW_W / 2, 476);

  if (Math.floor(s.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(24);
    ctx.fillText('PRESS ENTER TO PLAY', VIEW_W / 2, 540);
  }
  if (s.best > 0) {
    ctx.fillStyle = '#8a7fa8';
    ctx.font = FONT(14);
    ctx.fillText('BEST  ' + s.best, VIEW_W / 2, 580);
  }
}

export function drawGameOver(ctx, s) {
  ctx.fillStyle = 'rgba(8, 5, 14, .82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = FONT(64);
  ctx.fillText('GAME OVER', VIEW_W / 2, 220);
  ctx.fillStyle = '#8a7fa8';
  ctx.font = FONT(16);
  ctx.fillText('THE LANTERN GOES OUT ON ROUND ' + s.round, VIEW_W / 2, 268);
  ctx.fillStyle = '#c9b8e8';
  ctx.font = FONT(18);
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 330);
  ctx.fillStyle = '#ffd166';
  ctx.font = FONT(56);
  ctx.fillText(String(s.score).padStart(6, '0'), VIEW_W / 2, 388);
  if (s.score >= s.best && s.score > 0) {
    ctx.fillStyle = '#5fe8d4';
    ctx.font = FONT(16);
    ctx.fillText('★ NEW BEST ★', VIEW_W / 2, 436);
  }
  if (Math.floor(s.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(22);
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 500);
  }
}

export function drawPaused(ctx, s) {
  ctx.fillStyle = 'rgba(8, 5, 14, .7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(44);
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.fillStyle = '#8a7fa8';
  ctx.font = FONT(16);
  ctx.fillText('PRESS P TO RESUME', VIEW_W / 2, VIEW_H / 2 + 32);
}
