// Vault Break (v202, rebuilt v204): the Puzzle Parlor's colour-door puzzle — our own take on the Shape Escape kind.
// Coloured DOORS sit on the edges of the board (the bars with arrows pointing out). Coloured BLOCKS sit inside.
// Drag a block around (it slides cell by cell and can't pass other blocks); when it reaches the door of its own
// colour, from that side, and fits through it, it slides out. Clear every block.
// Frozen blocks (ice N) can't move until N blocks have left; crates (N) block a cell until N blocks have left.
//
// Every board is generated fresh and is always solvable, by construction — played backwards:
//   start from an empty vault; one at a time, a block "comes in" through a door of its colour (the reverse of
//   leaving), and between arrivals the blocks are shuffled around with random one-cell slides. Slides are
//   reversible, so running the whole recording forwards is a solution. Taking a block out only ever frees room, so
//   any other way of doing it works too. Ice counts come from that recording, so they never make it impossible.
// Harder boards: bigger, fuller, more shuffling, narrower doors, bigger blocks, ice and crates; and of several
// candidates the one where the fewest blocks can simply be driven straight out at the start is kept.
import { makeRng } from './rng.js';

export const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
export const COLORS = ['red', 'blue', 'green', 'gold', 'purple', 'orange', 'teal', 'pink'];
const SIDE_DIR = { T: 'U', B: 'D', L: 'L', R: 'R' };

// block shapes as [dx, dy] cells
const SHAPES = {
  dot: [[0, 0]], two: [[0, 0], [1, 0]], twoV: [[0, 0], [0, 1]], three: [[0, 0], [1, 0], [2, 0]], threeV: [[0, 0], [0, 1], [0, 2]],
  sq: [[0, 0], [1, 0], [0, 1], [1, 1]], el1: [[0, 0], [0, 1], [1, 1]], el2: [[0, 0], [1, 0], [0, 1]], el3: [[1, 0], [0, 1], [1, 1]], el4: [[0, 0], [1, 0], [1, 1]],
};
const EASY_SHAPES = ['dot', 'two', 'twoV', 'two', 'twoV'];
const HARD_SHAPES = ['two', 'twoV', 'three', 'threeV', 'sq', 'el1', 'el2', 'el3', 'el4', 'dot'];

// difficulty 0 (gentle) … 10 (tough) → board settings
export function settingsFor(diff) {
  const d = Math.max(0, Math.min(10, diff));
  return {
    cols: 5 + Math.round(d * 0.3),           // 5 … 8 across
    rows: 5 + Math.round(d * 0.2),           // 5 … 7 down
    blocks: 4 + Math.round(d * 1.0),         // 4 … 14 blocks
    colors: Math.min(8, 3 + Math.round(d * 0.4)),
    hardShapes: d / 10,                      // share of bigger / L-shaped blocks
    doorSlack: d < 4 ? 1 : 0,                // easy doors are a cell wider than they need to be
    shuffle: 25 + Math.round(d * 22),        // random slides between arrivals
    ice: d < 3 ? 0 : Math.min(3, Math.floor((d - 1) / 2.5)),
    crates: d < 5 ? 0 : d < 8 ? 1 : 2,
    candidates: 6 + Math.round(d),
  };
}

export const cellsOf = (b) => b.cells.map(([dx, dy]) => [b.x + dx, b.y + dy]);
export const bounds = (b) => { const c = cellsOf(b); return { x0: Math.min(...c.map((p) => p[0])), x1: Math.max(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), y1: Math.max(...c.map((p) => p[1])) }; };

export function occupancy(board, except = -1) {
  const g = new Set();
  for (const b of board.blocks) if (!b.gone && b.id !== except) for (const [x, y] of cellsOf(b)) g.add(x + ',' + y);
  for (const c of board.crates) if (!c.gone) g.add(c.x + ',' + c.y);
  return g;
}

// can this block slide one cell this way?
export function canStep(board, b, dir, occ = occupancy(board, b.id)) {
  if (b.gone || b.ice > 0) return false;
  const [dx, dy] = DIRS[dir];
  for (const [x, y] of cellsOf(b)) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= board.cols || ny >= board.rows || occ.has(nx + ',' + ny)) return false;
  }
  return true;
}

// is the block right at a door of its colour, fitting through it, with nothing in the way out? → that door, or null
export function exitDoor(board, b, occ = occupancy(board, b.id)) {
  if (b.gone || b.ice > 0) return null;
  const k = bounds(b);
  for (const d of board.doors) {
    if (d.color !== b.color) continue;
    const along = d.side === 'T' || d.side === 'B' ? [k.x0, k.x1] : [k.y0, k.y1];
    if (along[0] < d.start || along[1] > d.start + d.len - 1) continue;
    if (d.side === 'T' && k.y0 !== 0) continue;
    if (d.side === 'B' && k.y1 !== board.rows - 1) continue;
    if (d.side === 'L' && k.x0 !== 0) continue;
    if (d.side === 'R' && k.x1 !== board.cols - 1) continue;
    // every cell's way out to the edge must be clear (matters for L-shapes)
    const [dx, dy] = DIRS[SIDE_DIR[d.side]];
    const own = new Set(cellsOf(b).map((p) => p[0] + ',' + p[1]));
    let clearOut = true;
    for (const [x, y] of cellsOf(b)) {
      let nx = x + dx, ny = y + dy;
      while (nx >= 0 && ny >= 0 && nx < board.cols && ny < board.rows) { const key = nx + ',' + ny; if (!own.has(key) && occ.has(key)) { clearOut = false; break; } nx += dx; ny += dy; }
      if (!clearOut) break;
    }
    if (clearOut) return d;
  }
  return null;
}

// take a block out and tick every counter down
export function removeBlock(board, b) {
  b.gone = true; board.removed++;
  for (const o of board.blocks) if (!o.gone && o.ice > 0) o.ice--;
  for (const c of board.crates) if (!c.gone && --c.count <= 0) c.gone = true;
}
export const solved = (board) => board.blocks.every((b) => b.gone);

// can this block, moving only itself, reach a door from here? → the path of steps, or null (used for hints)
export function routeOut(board, b) {
  if (b.gone || b.ice > 0) return null;
  const occ = occupancy(board, b.id);
  const start = [b.x, b.y];
  const seen = new Set([start.join(',')]);
  const q = [[b.x, b.y, []]];
  const probe = { ...b };
  while (q.length) {
    const [x, y, path] = q.shift();
    probe.x = x; probe.y = y;
    if (exitDoor(board, probe, occ)) return path;
    for (const dir of ['U', 'D', 'L', 'R']) {
      if (!canStep(board, probe, dir, occ)) continue;
      const [dx, dy] = DIRS[dir]; const key = (x + dx) + ',' + (y + dy);
      if (seen.has(key)) continue;
      seen.add(key); q.push([x + dx, y + dy, [...path, dir]]);
    }
  }
  return null;
}

function buildOnce(rng, s) {
  const { cols, rows } = s;
  // the blocks to be: shapes and colours
  const colors = COLORS.slice(0, s.colors);
  const specs = [];
  for (let i = 0; i < s.blocks; i++) {
    const pool = rng.chance(s.hardShapes) ? HARD_SHAPES : EASY_SHAPES;
    specs.push({ shape: pool[rng.int(pool.length)], color: colors[i % colors.length] });
  }
  // a door per colour, on a random side, as wide as its widest block needs (+ slack when easy)
  const doors = []; const usedSides = { T: [], B: [], L: [], R: [] };
  for (const color of colors) {
    const mine = specs.filter((p) => p.color === color);
    if (!mine.length) continue;
    for (let t = 0; t < 40; t++) {
      const side = ['T', 'B', 'L', 'R'][rng.int(4)];
      const span = side === 'T' || side === 'B' ? cols : rows;
      const need = Math.max(...mine.map((p) => { const c = SHAPES[p.shape]; return side === 'T' || side === 'B' ? Math.max(...c.map((q) => q[0])) + 1 : Math.max(...c.map((q) => q[1])) + 1; }));
      const len = Math.min(span - 1, need + s.doorSlack);
      const start = rng.int(span - len + 1);
      if (usedSides[side].some(([a, b]) => start <= b && start + len - 1 >= a)) continue;
      usedSides[side].push([start, start + len - 1]);
      doors.push({ id: doors.length, side, start, len, color });
      break;
    }
  }
  const board = { cols, rows, doors, blocks: [], crates: [], removed: 0 };
  // crates sit still the whole time (when they break, that only frees room)
  for (let i = 0; i < s.crates; i++) {
    const x = 1 + rng.int(cols - 2), y = 1 + rng.int(rows - 2);
    if (!board.crates.some((c) => c.x === x && c.y === y)) board.crates.push({ id: board.crates.length, x, y, count: 0 });
  }
  const tape = [];   // what happened, backwards: ['in', id] arrivals and ['mv', id, dir] slides
  const shuffleSome = (n) => {
    for (let k = 0; k < n; k++) {
      const live = board.blocks.filter((b) => !b.gone); if (!live.length) return;
      const b = live[rng.int(live.length)]; const dir = ['U', 'D', 'L', 'R'][rng.int(4)];
      if (canStep(board, b, dir)) { const [dx, dy] = DIRS[dir]; b.x += dx; b.y += dy; tape.push(['mv', b.id, dir]); }
    }
  };
  for (const spec of specs) {
    const cells = SHAPES[spec.shape];
    const myDoors = doors.filter((d) => d.color === spec.color);
    let placed = false;
    for (let t = 0; t < 60 && !placed; t++) {
      const d = myDoors[rng.int(myDoors.length)]; if (!d) break;
      const w = Math.max(...cells.map((q) => q[0])) + 1, hgt = Math.max(...cells.map((q) => q[1])) + 1;
      let x, y;
      if (d.side === 'T' || d.side === 'B') { x = d.start + rng.int(Math.max(1, d.len - w + 1)); y = d.side === 'T' ? 0 : rows - hgt; }
      else { y = d.start + rng.int(Math.max(1, d.len - hgt + 1)); x = d.side === 'L' ? 0 : cols - w; }
      const b = { id: board.blocks.length, color: spec.color, shape: spec.shape, cells, x, y, ice: 0 };
      const occ = occupancy(board);
      if (cellsOf(b).some(([cx, cy]) => cx < 0 || cy < 0 || cx >= cols || cy >= rows || occ.has(cx + ',' + cy))) { shuffleSome(8); continue; }
      if (!exitDoor({ ...board, blocks: [...board.blocks, b] }, b)) { shuffleSome(8); continue; }
      board.blocks.push(b); tape.push(['in', b.id]); placed = true;
    }
    shuffleSome(s.shuffle);
  }
  shuffleSome(s.shuffle);
  // nobody may start sitting in its own doorway (it would just leave): nudge those away
  for (let t = 0; t < 30; t++) {
    const sitting = board.blocks.filter((b) => exitDoor(board, b));
    if (!sitting.length) break;
    shuffleSome(20);
  }
  if (board.blocks.some((b) => exitDoor(board, b))) return null;
  // play the tape forwards (slides reversed, arrivals = departures) to see how many blocks are out before each block
  // first has to move — a frozen block's thaw count may not exceed that
  const outBefore = {}; let out = 0;
  for (let i = tape.length - 1; i >= 0; i--) {
    const [kind, id] = tape[i];
    if (!(id in outBefore)) outBefore[id] = out;
    if (kind === 'in') out++;
  }
  const iceable = board.blocks.filter((b) => outBefore[b.id] >= 1);
  for (let i = 0; i < s.ice && iceable.length; i++) {
    const b = iceable.splice(rng.int(iceable.length), 1)[0];
    b.ice = 1 + rng.int(Math.min(4, outBefore[b.id]));
  }
  for (const c of board.crates) c.count = 2 + rng.int(Math.max(1, board.blocks.length - 2));
  board.blocks.forEach((b) => { b.cells = SHAPES[b.shape]; });
  board.par = tape.filter((t) => t[0] === 'mv').length;
  // the tape run forwards is a known solution: slides reversed, arrivals become departures
  const back = { U: 'D', D: 'U', L: 'R', R: 'L' };
  board.solution = tape.slice().reverse().map((t) => (t[0] === 'mv' ? ['mv', t[1], back[t[2]]] : ['out', t[1]]));
  return board;
}

// how many blocks could simply be driven out right now, each on its own (fewer = harder to see)
export const directOuts = (board) => board.blocks.filter((b) => !b.gone && routeOut(board, b)).length;

export function generateBoard(diff, seed = (Math.random() * 2 ** 31) | 0, { keepSolution = false } = {}) {
  const s = settingsFor(diff);
  const rng = makeRng(seed);
  let best = null, bestScore = Infinity;
  for (let k = 0; k < s.candidates * 3 && k < 60; k++) {
    const b = buildOnce(rng, s);
    if (!b || b.blocks.length < Math.min(4, s.blocks)) continue;
    // easy boards want a few blocks that can go straight out; hard ones want as few as possible
    const want = Math.max(1, Math.round(b.blocks.length * (0.55 - diff * 0.045)));
    const score = Math.abs(directOuts(b) - want) - b.blocks.length * 0.1;
    if (score < bestScore) { best = b; bestScore = score; }
    if (k >= s.candidates && best) break;
  }
  best.diff = diff; best.seed = seed;
  best.start = JSON.parse(JSON.stringify({ blocks: best.blocks, crates: best.crates }));   // for Start over
  if (!keepSolution) delete best.solution;   // kept only for checking (checkSolution below); not saved with the game
  return best;
}

// after a solve: how the next one should feel. Quick and clean → harder; a struggle → easier.
export function nextDifficulty(diff, { restarts, hints, seconds, blocks }) {
  const par = 8 + blocks * 7;   // a comfortable pace, in seconds
  let d = diff;
  if (!restarts && !hints && seconds < par) d += 0.7;
  else if (!restarts && hints <= 1 && seconds < par * 1.7) d += 0.35;
  else if (restarts >= 2 || hints >= 3 || seconds > par * 3.5) d -= 0.6;
  else if (restarts || hints >= 2 || seconds > par * 2.4) d -= 0.25;
  return Math.max(0, Math.min(10, Math.round(d * 100) / 100));
}

// pay for a solve: $10 at the gentlest, up to $40 at the toughest, +$5 for a clean one (no hints, no starting over)
// v210 (Nic: the casino should be where the money is): $3 + $1 a difficulty step, +$2 for a clean solve — $3–$15.
export const CLEAN_BONUS = 2;
export function payoutFor(diff, clean) { return Math.round(3 + Math.max(0, Math.min(10, diff))) + (clean ? CLEAN_BONUS : 0); }

// play a board's own solution forwards (blocks leave the moment they reach their door, as in the game) → solved?
export function checkSolution(board0) {
  const b = JSON.parse(JSON.stringify(board0));
  const byId = (id) => b.blocks.find((x) => x.id === id);
  for (const [kind, id, dir] of b.solution) {
    const blk = byId(id); if (blk.gone) continue;
    if (kind === 'mv') {
      if (!canStep(b, blk, dir)) return { ok: false, why: `block ${id} can't slide ${dir}` + (blk.ice ? ' (frozen)' : '') };
      const [dx, dy] = DIRS[dir]; blk.x += dx; blk.y += dy;
      if (exitDoor(b, blk)) removeBlock(b, blk);
    } else {
      if (!exitDoor(b, blk)) return { ok: false, why: `block ${id} not at its door` };
      removeBlock(b, blk);
    }
  }
  return solved(b) ? { ok: true } : { ok: false, why: 'blocks left over' };
}
