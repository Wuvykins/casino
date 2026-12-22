// Chip Stack (v203): the Puzzle Parlor's block-fitting puzzle, our own take on the "drag shapes onto an 8×8 board and
// clear full rows and columns" kind. You're handed three shapes at a time; place all three and three more come.
// Each round has a target score: reach it and the round is won (and pays). Run out of room first and it's over — no
// money lost, just try again. No two rounds are alike: the shapes are dealt at random, and from the middle
// difficulties up the board starts with a random scatter of blocks already on it.
import { makeRng } from './rng.js';

export const SIZE = 8;
export const COLORS = ['red', 'blue', 'green', 'purple', 'orange', 'teal', 'gold', 'pink'];

// every shape as [dx, dy] cells, with a weight for easy (small, friendly) and hard (big, awkward) dealing
const RAW = [
  ['dot', [[0, 0]], 5, 1],
  ['two', [[0, 0], [1, 0]], 6, 2], ['two-v', [[0, 0], [0, 1]], 6, 2],
  ['three', [[0, 0], [1, 0], [2, 0]], 5, 3], ['three-v', [[0, 0], [0, 1], [0, 2]], 5, 3],
  ['four', [[0, 0], [1, 0], [2, 0], [3, 0]], 3, 4], ['four-v', [[0, 0], [0, 1], [0, 2], [0, 3]], 3, 4],
  ['five', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 1, 4], ['five-v', [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 1, 4],
  ['sq2', [[0, 0], [1, 0], [0, 1], [1, 1]], 6, 4], ['sq3', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 1, 4],
  ['rect', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 2, 3], ['rect-v', [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], 2, 3],
  ['el1', [[0, 0], [0, 1], [1, 1]], 4, 3], ['el2', [[1, 0], [0, 1], [1, 1]], 4, 3], ['el3', [[0, 0], [1, 0], [0, 1]], 4, 3], ['el4', [[0, 0], [1, 0], [1, 1]], 4, 3],
  ['L1', [[0, 0], [0, 1], [0, 2], [1, 2]], 2, 4], ['L2', [[1, 0], [1, 1], [1, 2], [0, 2]], 2, 4], ['L3', [[0, 0], [1, 0], [2, 0], [0, 1]], 2, 4], ['L4', [[0, 0], [1, 0], [2, 0], [2, 1]], 2, 4],
  ['L5', [[0, 0], [1, 0], [1, 1], [1, 2]], 2, 4], ['L6', [[0, 0], [1, 0], [0, 1], [0, 2]], 2, 4], ['L7', [[0, 1], [1, 1], [2, 1], [2, 0]], 2, 4], ['L8', [[0, 0], [0, 1], [1, 1], [2, 1]], 2, 4],
  ['T1', [[0, 0], [1, 0], [2, 0], [1, 1]], 2, 4], ['T2', [[1, 0], [0, 1], [1, 1], [2, 1]], 2, 4], ['T3', [[0, 0], [0, 1], [0, 2], [1, 1]], 2, 4], ['T4', [[1, 0], [1, 1], [1, 2], [0, 1]], 2, 4],
  ['S1', [[1, 0], [2, 0], [0, 1], [1, 1]], 1, 4], ['S2', [[0, 0], [1, 0], [1, 1], [2, 1]], 1, 4], ['S3', [[0, 0], [0, 1], [1, 1], [1, 2]], 1, 4], ['S4', [[1, 0], [1, 1], [0, 1], [0, 2]], 1, 4],
  ['bigL1', [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 1, 3], ['bigL2', [[2, 0], [2, 1], [2, 2], [1, 2], [0, 2]], 1, 3], ['bigL3', [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], 1, 3], ['bigL4', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 1, 3],
];
export const SHAPES = Object.fromEntries(RAW.map(([id, cells, easy, hard]) => [id, { id, cells, easy, hard, w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 }]));
const SHAPE_LIST = Object.values(SHAPES);

// difficulty 0 (gentle) … 10 (tough) → round settings
export function settingsFor(diff) {
  const d = Math.max(0, Math.min(10, diff));
  return {
    target: Math.round((450 + d * 125) / 10) * 10,  // points to win the round: 450 … 1,700 (about 25–35 moves)
    hardMix: d / 10,                                  // 0 = friendly small shapes … 1 = big awkward ones
    fitGuarantee: Math.max(0.25, 1 - d * 0.075),      // chance a hand of three is checked to fit all together
    scatter: d < 3 ? 0 : Math.round((d - 2) * 1.6),   // blocks already on the board at the start
  };
}

const idx = (x, y) => y * SIZE + x;
export function fits(board, shape, x, y) {
  for (const [dx, dy] of shape.cells) {
    const cx = x + dx, cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= SIZE || cy >= SIZE || board[idx(cx, cy)]) return false;
  }
  return true;
}
export function spotsFor(board, shape) {
  const out = [];
  for (let y = 0; y <= SIZE - shape.h; y++) for (let x = 0; x <= SIZE - shape.w; x++) if (fits(board, shape, x, y)) out.push([x, y]);
  return out;
}
// which rows/cols are full on this board
export function fullLines(board) {
  const rows = [], cols = [];
  for (let i = 0; i < SIZE; i++) {
    let r = true, c = true;
    for (let j = 0; j < SIZE; j++) { if (!board[idx(j, i)]) r = false; if (!board[idx(i, j)]) c = false; }
    if (r) rows.push(i); if (c) cols.push(i);
  }
  return { rows, cols };
}

// put a shape down: returns what cleared and the points. Points: 1 per block placed; clearing n lines at once pays
// 10 × 8 × n × n (so two at once is worth four singles); a streak of clearing moves adds 20% per move in a row.
export function place(game, slot, x, y) {
  const piece = game.tray[slot];
  const shape = SHAPES[piece.shape];
  if (!fits(game.board, shape, x, y)) return null;
  for (const [dx, dy] of shape.cells) game.board[idx(x + dx, y + dy)] = piece.color;
  game.tray[slot] = null;
  const { rows, cols } = fullLines(game.board);
  const n = rows.length + cols.length;
  const clearedCells = [];
  for (const r of rows) for (let j = 0; j < SIZE; j++) clearedCells.push(idx(j, r));
  for (const c of cols) for (let j = 0; j < SIZE; j++) clearedCells.push(idx(c, j));
  for (const i of clearedCells) game.board[i] = null;
  game.streak = n ? (game.streak || 0) + 1 : 0;
  const pts = shape.cells.length + (n ? Math.round(10 * SIZE * n * n * (1 + 0.2 * (game.streak - 1))) : 0);
  game.score += pts;
  game.moves = (game.moves || 0) + 1;
  return { rows, cols, lines: n, pts, cleared: [...new Set(clearedCells)] };
}

// can any shape in the hand still go anywhere?
export const anyMove = (game) => game.tray.some((p) => p && spotsFor(game.board, SHAPES[p.shape]).length > 0);
export const handEmpty = (game) => game.tray.every((p) => !p);

// does a hand of three fit, in some order, on this board? (small search; lines clearing along the way count)
function handFits(board, shapes) {
  if (!shapes.length) return true;
  for (let k = 0; k < shapes.length; k++) {
    const s = shapes[k];
    for (const [x, y] of spotsFor(board, s)) {
      const b = board.slice();
      for (const [dx, dy] of s.cells) b[idx(x + dx, y + dy)] = 1;
      const { rows, cols } = fullLines(b);
      for (const r of rows) for (let j = 0; j < SIZE; j++) b[idx(j, r)] = null;
      for (const c of cols) for (let j = 0; j < SIZE; j++) b[idx(c, j)] = null;
      if (handFits(b, shapes.filter((_, i) => i !== k))) return true;
    }
  }
  return false;
}

function pickShape(rng, hardMix) {
  const w = SHAPE_LIST.map((s) => s.easy * (1 - hardMix) + s.hard * hardMix);
  let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < SHAPE_LIST.length; i++) { r -= w[i]; if (r <= 0) return SHAPE_LIST[i]; }
  return SHAPE_LIST[0];
}

// three new shapes. Usually (more often when it's easy) checked to fit together, so a deal isn't a dead end by itself.
export function dealHand(game, rng = makeRng()) {
  const s = settingsFor(game.diff);
  const guarantee = rng.chance(s.fitGuarantee);
  let shapes;
  for (let t = 0; t < 40; t++) {
    shapes = [pickShape(rng, s.hardMix), pickShape(rng, s.hardMix), pickShape(rng, s.hardMix)];
    if (!guarantee || handFits(game.board, shapes)) break;
  }
  const cols = COLORS.slice();
  game.tray = shapes.map((sh) => ({ shape: sh.id, color: cols.splice(rng.int(cols.length), 1)[0] }));
  return game.tray;
}

export function newGame(diff, seed) {
  const rng = makeRng(seed);
  const s = settingsFor(diff);
  const board = new Array(SIZE * SIZE).fill(null);
  // a random scatter of blocks to start, never a full line, so every round's board is different
  let placed = 0;
  for (let t = 0; t < 200 && placed < s.scatter; t++) {
    const x = rng.int(SIZE), y = rng.int(SIZE);
    if (board[idx(x, y)]) continue;
    board[idx(x, y)] = 'stone';
    const { rows, cols } = fullLines(board);
    if (rows.length || cols.length) { board[idx(x, y)] = null; continue; }
    placed++;
  }
  const game = { diff, target: s.target, board, tray: [], score: 0, streak: 0, moves: 0 };
  dealHand(game, rng);
  return game;
}

// after a round: won comfortably → a notch harder; won by the skin of the teeth → about the same; lost → easier
export function nextDifficulty(diff, { won, score, target, shuffles }) {
  let d = diff;
  if (won && !shuffles) d += 0.6;
  else if (won) d += 0.2;
  else d -= score > target * 0.7 ? 0.35 : 0.7;
  return Math.max(0, Math.min(10, Math.round(d * 100) / 100));
}
// $10 at the gentlest, up to $40 at the toughest, +$5 for a round won without using the reshuffle
// v210 (Nic: the casino should be where the money is): $3 + $1 a difficulty step, +$2 for a clean solve — $3–$15.
export const CLEAN_BONUS = 2;
export function payoutFor(diff, clean) { return Math.round(3 + Math.max(0, Math.min(10, diff))) + (clean ? CLEAN_BONUS : 0); }
