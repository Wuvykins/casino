// Vault Break (v202): the Puzzle Parlor's slide-out puzzle, our own take on the "tap a bar, it slides off" kind.
// Bars sit on a grid, each with an arrow. Tap one and it slides off the board that way — if nothing is in its path.
// Frozen bars can't move until enough other bars have left; crates block until enough bars have left, then break.
//
// Every board is generated fresh and is always solvable, by construction:
//   bars are placed one at a time, and each new bar's exit path must be clear of the bars already placed. So taking
//   them off in reverse order always works. And because taking a bar off only ever frees space (counters only go
//   down), the puzzle is monotone: ANY order of legal taps finishes it. Ice and crate counts are then set from that
//   reverse order, so they never make it impossible either.
import { makeRng } from './rng.js';

export const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
export const COLORS = ['red', 'blue', 'green', 'purple', 'orange', 'teal', 'gold', 'pink'];

// difficulty 0 (gentle) … 10 (tough) → board settings
export function settingsFor(diff) {
  const d = Math.max(0, Math.min(10, diff));
  return {
    cols: 6 + Math.round(d * 0.4),             // 6 … 10 across (landscape)
    rows: 5 + Math.round(d * 0.2),             // 5 … 7 down
    fill: 0.5 + d * 0.04,                      // how much of the board is covered: 50% … 90%
    long: 0.2 + d * 0.05,                      // share of 3-long bars (the rest are 2-long)
    ice: d < 2 ? 0 : Math.min(4, Math.floor((d - 1) / 2.2)),
    crates: d < 4 ? 0 : d < 8 ? 1 : 2,
    openness: Math.max(0.12, 0.6 - d * 0.045), // share of bars free at the start we aim for (fewer = harder to spot)
  };
}

const cellsOf = (b) => { const out = []; for (let i = 0; i < b.len; i++) out.push(b.horiz ? [b.x + i, b.y] : [b.x, b.y + i]); return out; };

// every cell from the bar to the board edge in its direction (the lane it sweeps through)
export function pathOf(b, cols, rows) {
  const [dx, dy] = DIRS[b.dir]; const out = [];
  for (const [cx, cy] of cellsOf(b)) {
    let x = cx + dx, y = cy + dy;
    while (x >= 0 && y >= 0 && x < cols && y < rows) { out.push([x, y]); x += dx; y += dy; }
  }
  return out;
}

// what's on each cell right now: bar id, 'crate:<id>' or undefined
export function occupancy(board) {
  const g = new Map();
  for (const b of board.bars) if (!b.gone) for (const [x, y] of cellsOf(b)) g.set(x + ',' + y, b.id);
  for (const c of board.crates) if (!c.gone) g.set(c.x + ',' + c.y, 'crate:' + c.id);
  return g;
}

// can this bar leave right now? → { ok } or { ok:false, frozen } or { ok:false, steps, by } (how far it gets first)
export function canLeave(board, bar) {
  if (bar.gone) return { ok: false };
  if (bar.ice > 0) return { ok: false, frozen: true };
  const g = occupancy(board);
  const [dx, dy] = DIRS[bar.dir];
  let best = Infinity, by = null;
  for (const [cx, cy] of cellsOf(bar)) {
    let x = cx + dx, y = cy + dy, n = 0;
    while (x >= 0 && y >= 0 && x < board.cols && y < board.rows) {
      const o = g.get(x + ',' + y);
      if (o !== undefined && o !== bar.id) { if (n < best) { best = n; by = o; } break; }
      x += dx; y += dy; n++;
    }
  }
  return best === Infinity ? { ok: true } : { ok: false, steps: best, by };
}

// take a bar off and tick every counter down; returns the crates that broke
export function removeBar(board, bar) {
  bar.gone = true; board.removed++;
  for (const b of board.bars) if (!b.gone && b.ice > 0) b.ice--;
  const broke = [];
  for (const c of board.crates) if (!c.gone && --c.count <= 0) { c.gone = true; broke.push(c); }
  return broke;
}
export const solved = (board) => board.bars.every((b) => b.gone);
export const freeBars = (board) => board.bars.filter((b) => canLeave(board, b).ok);

// the whole thing, greedily: how many "waves" of free bars it takes (a rough hardness), and proof it finishes
export function solveInfo(board) {
  const sim = JSON.parse(JSON.stringify(board));
  let waves = 0;
  while (!solved(sim)) {
    const free = freeBars(sim);
    if (!free.length) return { solvable: false, waves };
    for (const b of free) if (canLeave(sim, b).ok) removeBar(sim, b);
    waves++;
  }
  return { solvable: true, waves };
}

function buildOnce(rng, s) {
  const { cols, rows } = s;
  const taken = new Set();
  const crates = [];
  // crates go in first, toward the middle, so lanes have to pass them
  for (let i = 0; i < s.crates; i++) {
    for (let t = 0; t < 30; t++) {
      const x = 1 + rng.int(cols - 2), y = 1 + rng.int(rows - 2);
      if (!taken.has(x + ',' + y)) { taken.add(x + ',' + y); crates.push({ id: i, x, y, count: 0 }); break; }
    }
  }
  const bars = [];
  const placed = new Set();   // cells of bars placed so far (their lanes must not be crossed by later bars' lanes… see below)
  const target = Math.floor(cols * rows * s.fill);
  let filled = 0;
  for (let attempt = 0; attempt < 900 && filled < target; attempt++) {
    const len = rng.chance(s.long) ? 3 : 2;
    const horiz = rng.chance(0.5);
    const x = rng.int(horiz ? cols - len + 1 : cols), y = rng.int(horiz ? rows : rows - len + 1);
    const dir = horiz ? (rng.chance(0.75) ? (rng.chance(0.5) ? 'L' : 'R') : (rng.chance(0.5) ? 'U' : 'D'))
                      : (rng.chance(0.75) ? (rng.chance(0.5) ? 'U' : 'D') : (rng.chance(0.5) ? 'L' : 'R'));
    const bar = { id: bars.length, x, y, len, horiz, dir, ice: 0, color: COLORS[rng.int(COLORS.length)] };
    const cells = cellsOf(bar);
    if (cells.some(([cx, cy]) => taken.has(cx + ',' + cy))) continue;
    // the new bar's way out must be clear of every bar already down (it'll be taken off before them)
    if (pathOf(bar, cols, rows).some(([px, py]) => placed.has(px + ',' + py))) continue;
    for (const [cx, cy] of cells) { taken.add(cx + ',' + cy); placed.add(cx + ',' + cy); }
    bars.push(bar); filled += len;
  }
  // removal order is the reverse of placement: bars[n-1] first. pos(b) = how many bars are off before b goes.
  const n = bars.length; const pos = (b) => n - 1 - b.id;
  // a crate breaks after `count` bars are off: it must be gone before the first bar whose lane crosses it
  for (const c of crates) {
    let first = Infinity;
    for (const b of bars) if (pathOf(b, cols, rows).some(([px, py]) => px === c.x && py === c.y)) first = Math.min(first, pos(b));
    c.count = first === Infinity ? 2 + rng.int(Math.max(1, n - 2)) : first;
  }
  const keptCrates = crates.filter((c) => c.count >= 1);
  // any crate that would have to break before the very first move can't be: drop it, and its lane-crossers are fine
  // ice: a frozen bar can't move until `ice` others are off — at most its place in the order
  const iceable = bars.filter((b) => pos(b) >= 2);
  for (let i = 0; i < s.ice && iceable.length; i++) {
    const b = iceable.splice(rng.int(iceable.length), 1)[0];
    b.ice = 1 + rng.int(Math.min(5, pos(b)));
  }
  // dropped crates would leave holes their lanes relied on being blocked by — harmless (more room only helps)
  keptCrates.forEach((c, i) => { c.id = i; });
  return { cols, rows, bars, crates: keptCrates, removed: 0 };
}

// a fresh board for this difficulty: a handful of candidates, the one whose start is closest to the openness aimed for
export function generateBoard(diff, seed = (Math.random() * 2 ** 31) | 0) {
  const s = settingsFor(diff);
  const rng = makeRng(seed);
  let best = null, bestScore = Infinity;
  for (let k = 0; k < 10; k++) {
    const b = buildOnce(rng, s);
    if (b.bars.length < 5) continue;
    const info = solveInfo(b);
    if (!info.solvable) continue;   // can't happen by construction; belt and braces
    const open = freeBars(b).length / b.bars.length;
    const score = Math.abs(open - s.openness) + (b.cols * b.rows * s.fill - b.bars.reduce((t, x) => t + x.len, 0)) / 40;
    if (score < bestScore) { best = b; bestScore = score; }
  }
  best.diff = diff; best.seed = seed;
  return best;
}

// after a solve: how the next one should feel. Quick and clean → a notch harder; a struggle → easier.
export function nextDifficulty(diff, { mistakes, hints, seconds, bars }) {
  const par = 4 + bars * 2.2;   // a comfortable pace, in seconds
  let d = diff;
  if (!mistakes && !hints && seconds < par) d += 0.7;
  else if (mistakes <= 2 && !hints && seconds < par * 1.6) d += 0.35;
  else if (mistakes >= 6 || hints >= 2 || seconds > par * 3) d -= 0.6;
  else if (mistakes >= 4 || hints || seconds > par * 2) d -= 0.25;
  return Math.max(0, Math.min(10, Math.round(d * 100) / 100));
}

// pay for a solve: $10 at the gentlest, up to $40 at the toughest, +$5 for a clean one (no bumps, no hints)
export function payoutFor(diff, clean) { return Math.round((10 + Math.max(0, Math.min(10, diff)) * 3) / 1) + (clean ? 5 : 0); }
