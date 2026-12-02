// EMBER MAZE — 3-warden.js
// The wardens: flame wraiths that hunt the lantern-bearer with breadth-first
// pathfinding, scatter when confused, and flee while the lantern flares.
// Each warden has its own speed and personality so the chase never feels
// like three copies of the same ghost.

import { COLS, ROWS, keyOf, manhattan } from './1-model.js';
import { isWall, DEN } from './2-maze.js';

export const WARDEN_COLORS = [
  { body: '#ff4d6d', glow: '#ff8fa3', name: 'Crimson' },
  { body: '#b517ff', glow: '#d88cff', name: 'Violet' },
  { body: '#00c2a8', glow: '#5fe8d4', name: 'Teal' },
  { body: '#ffb703', glow: '#ffd166', name: 'Amber' },
  { body: '#4d7cff', glow: '#8fb0ff', name: 'Azure' },
];

/** Breadth-first distances from (sx, sy) over floor cells. Returns a Map. */
export function bfsDistances(grid, sx, sy) {
  const dist = new Map();
  const queue = [[sx, sy]];
  dist.set(keyOf(sx, sy), 0);
  let head = 0;
  while (head < queue.length) {
    const [x, y] = queue[head++];
    const d = dist.get(keyOf(x, y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(grid, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest tile path from (sx, sy) to (tx, ty); [] when unreachable. */
export function bfsPath(grid, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const queue = [[sx, sy]];
  prev.set(keyOf(sx, sy), null);
  let head = 0;
  while (head < queue.length) {
    const [x, y] = queue[head++];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(grid, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, [x, y]);
      if (nx === tx && ny === ty) {
        const path = [[nx, ny]];
        let cur = [x, y];
        while (cur) { path.unshift(cur); cur = prev.get(keyOf(cur[0], cur[1])); }
        return path.slice(1); // drop the warden's own tile
      }
      queue.push([nx, ny]);
    }
  }
  return [];
}

export function createWardens(count, round, baseSpeed) {
  const wardens = [];
  const spots = [
    { x: DEN.x, y: DEN.y },
    { x: DEN.x - 1, y: DEN.y },
    { x: DEN.x + 1, y: DEN.y },
    { x: DEN.x, y: DEN.y - 1 },
    { x: DEN.x, y: DEN.y + 1 },
  ];
  for (let i = 0; i < count; i++) {
    const c = WARDEN_COLORS[i % WARDEN_COLORS.length];
    wardens.push({
      id: i,
      tx: spots[i].x, ty: spots[i].y,
      px: spots[i].x, py: spots[i].y,   // float tile position
      speed: baseSpeed * (1 + i * 0.07) + round * 0.06,
      color: c.body, glow: c.glow,
      path: [], repath: 0,
      scatter: i === 2,                 // the third warden sometimes wanders
      scatterTarget: null,
      eaten: 0,                         // seconds until it returns after being eaten
    });
  }
  return wardens;
}

/** Pick the warden's next target tile: chase, scatter, or flee from the flare. */
function pickTarget(w, state) {
  const p = state.player;
  if (state.flare > 0) {
    // Flee: the reachable floor tile farthest from the player.
    const dist = bfsDistances(state.maze.grid, Math.round(p.tx), Math.round(p.ty));
    let best = null, bestD = -1;
    for (const [k, d] of dist) {
      if (d > bestD) {
        bestD = d;
        const [x, y] = k.split(',').map(Number);
        best = [x, y];
      }
    }
    return best || [Math.round(p.tx), Math.round(p.ty)];
  }
  if (w.scatter && state.time % 7 < 2.5) {
    // Scatter: drift to a random corner for a couple of seconds.
    if (!w.scatterTarget) {
      const corners = [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]];
      w.scatterTarget = corners[Math.floor(state.rng() * corners.length)];
    }
    return w.scatterTarget;
  }
  w.scatterTarget = null;
  // Chase: the player's tile, with a small offset per warden so they fan out.
  const offsets = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]];
  const [ox, oy] = offsets[w.id % offsets.length];
  const tx = Math.max(0, Math.min(COLS - 1, Math.round(p.tx) + ox));
  const ty = Math.max(0, Math.min(ROWS - 1, Math.round(p.ty) + oy));
  return [tx, ty];
}

/** Advance one warden by dt seconds. */
export function updateWarden(w, state, dt) {
  if (w.eaten > 0) {
    w.eaten -= dt;
    if (w.eaten <= 0) {
      w.tx = DEN.x; w.ty = DEN.y; w.px = DEN.x; w.py = DEN.y; w.path = [];
    }
    return;
  }
  w.repath -= dt;
  const cx = Math.round(w.px), cy = Math.round(w.py);
  if (w.repath <= 0 || w.path.length === 0) {
    const [tx, ty] = pickTarget(w, state);
    w.path = bfsPath(state.maze.grid, cx, cy, tx, ty);
    w.repath = 0.3;
  }
  if (w.path.length === 0) return;
  const [nx, ny] = w.path[0];
  const dx = nx - w.px, dy = ny - w.py;
  const d = Math.hypot(dx, dy);
  const step = w.speed * dt * (state.flare > 0 ? 0.85 : 1);
  if (d <= step) {
    w.px = nx; w.py = ny; w.tx = nx; w.ty = ny;
    w.path.shift();
  } else {
    w.px += (dx / d) * step;
    w.py += (dy / d) * step;
  }
}

/** Distance in tiles between a warden and the player. */
export function wardenPlayerDist(w, p) {
  return Math.hypot(w.px - p.px, w.py - p.py);
}

/** Is any warden within `radius` tiles of tile (tx, ty)? */
export function wardenNear(state, tx, ty, radius) {
  for (const w of state.wardens) {
    if (w.eaten > 0) continue;
    if (manhattan(Math.round(w.px), Math.round(w.py), tx, ty) <= radius) return true;
  }
  return false;
}
