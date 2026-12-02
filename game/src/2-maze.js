// EMBER MAZE — 2-maze.js
// Maze carving (recursive backtracker on an odd grid), ember placement and
// power-up spots. A fresh maze is generated every round so no two rounds
// play the same. Layout is original: a warden den in the centre, the
// lantern-bearer starts in the south-west corner.

import { COLS, ROWS, keyOf, manhattan, mulberry32 } from './1-model.js';

export const DEN = { x: 10, y: 7 };       // warden den, centre of the maze
export const SPAWN = { x: 1, y: 13 };    // player start, south-west corner

/** Carve a perfect maze into a COLS x ROWS grid of 1 (wall) / 0 (floor). */
export function carveMaze(rng) {
  const grid = [];
  for (let y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx > 0 && nx < COLS - 1 && ny > 0 && ny < ROWS - 1 && grid[ny][nx] === 1) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (options.length === 0) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[wy][wx] = 0;
    grid[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  // Open the warden den: a 3x3 room in the centre so wardens can leave.
  for (let y = DEN.y - 1; y <= DEN.y + 1; y++) {
    for (let x = DEN.x - 1; x <= DEN.x + 1; x++) grid[y][x] = 0;
  }
  // Guarantee the den connects to the maze (open one wall on each side).
  grid[DEN.y][DEN.x - 2] = 0;
  grid[DEN.y][DEN.x + 2] = 0;
  grid[DEN.y - 2][DEN.x] = 0;
  grid[DEN.y + 2][DEN.x] = 0;
  return grid;
}

export function isWall(grid, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
  return grid[ty][tx] === 1;
}

/** All floor cells of the grid, as [x, y] pairs. */
export function floorCells(grid) {
  const out = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (grid[y][x] === 0) out.push([x, y]);
    }
  }
  return out;
}

/**
 * Build a round's maze: the grid, an ember on (almost) every floor cell,
 * and two flare spots plus one shield spot placed far from the player spawn.
 */
export function buildMaze(seed) {
  const rng = mulberry32(seed);
  const grid = carveMaze(rng);
  const embers = new Set();
  const cells = floorCells(grid);
  for (const [x, y] of cells) {
    if (manhattan(x, y, SPAWN.x, SPAWN.y) <= 2) continue;   // clear start area
    if (manhattan(x, y, DEN.x, DEN.y) <= 2) continue;       // keep the den clear
    embers.add(keyOf(x, y));
  }
  // Power-up spots: floor cells at least 6 tiles from the spawn.
  const far = cells.filter(([x, y]) => manhattan(x, y, SPAWN.x, SPAWN.y) >= 6 &&
    manhattan(x, y, DEN.x, DEN.y) > 2);
  const shuffled = far.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const flareSpots = shuffled.slice(0, 2).map(([x, y]) => keyOf(x, y));
  const shieldSpots = shuffled.slice(2, 3).map(([x, y]) => keyOf(x, y));
  return { grid, embers, flareSpots, shieldSpots, seed };
}
