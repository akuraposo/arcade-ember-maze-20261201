// EMBER MAZE — 1-model.js
// Constants, the seeded random generator and the game-state factory.
// Every other module reads from this one; nothing here touches the DOM.

// ---- board geometry -------------------------------------------------------
export const TILE = 36;                 // pixels per maze cell
export const COLS = 21;                 // maze cells wide (odd, for the carver)
export const ROWS = 15;                 // maze cells tall (odd)
export const MAZE_W = COLS * TILE;      // 756 px
export const MAZE_H = ROWS * TILE;      // 540 px
export const VIEW_W = 960;              // canvas width
export const VIEW_H = 640;              // canvas height
export const MAZE_X = (VIEW_W - MAZE_W) / 2;   // 102 — maze left edge
export const MAZE_Y = 76;               // maze top edge (HUD occupies the top)
export const HUD_H = 64;

// ---- tuning ---------------------------------------------------------------
export const PLAYER_SPEED = 6.4;        // tiles per second
export const WARDEN_BASE_SPEED = 3.35;  // tiles per second, round 1
export const WARDEN_SPEED_PER_ROUND = 0.28;
export const WARDEN_MAX = 5;            // wardens cap
export const COMBO_WINDOW = 2.5;        // seconds a combo chain stays alive
export const FLARE_TIME = 6;            // seconds wardens flee after a flare
export const RISK_RADIUS = 3;           // tiles: an ember this close to a warden pays double
export const EMBER_POINTS = 10;
export const EATEN_POINTS = 200;
export const ROUND_CLEAR_BONUS = 250;

// ---- modes ----------------------------------------------------------------
export const MODE = { TITLE: 'title', PLAY: 'play', CLEAR: 'clear', DYING: 'dying', OVER: 'over', PAUSE: 'pause' };

// ---- seeded random (mulberry32) -------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- state ------------------------------------------------------------------
export function createState() {
  return {
    mode: MODE.TITLE,
    score: 0,
    best: 0,
    lives: 3,
    round: 1,
    combo: 0,            // current chain length
    comboTimer: 0,       // seconds left on the chain
    flare: 0,            // seconds of lantern flare left
    shield: false,       // one-hit protection held
    maze: null,          // { grid, embers:Set, flareSpots, shieldSpots }
    embersLeft: 0,
    player: null,        // { tx, ty, px, py, dir, nextDir, moving }
    wardens: [],         // [{ id, tx, ty, px, py, speed, color, path, repath, home }]
    popups: [],          // [{ x, y, text, color, ttl }]
    banner: null,        // { text, sub, ttl }
    dieTimer: 0,         // dying animation clock
    clearTimer: 0,
    invuln: 0,           // seconds of spawn protection
    time: 0,             // total running time (drives glow animation)
    muted: false,
    shot: null,          // 'start' | 'play' | 'over' when screenshotting
    rng: Math.random,
  };
}

// ---- small helpers ----------------------------------------------------------
export function tileCenterX(tx) { return MAZE_X + (tx + 0.5) * TILE; }
export function tileCenterY(ty) { return MAZE_Y + (ty + 0.5) * TILE; }
export function keyOf(tx, ty) { return tx + ',' + ty; }
export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
