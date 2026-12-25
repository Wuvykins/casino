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
//
// TRICKS (v224; Nic: make it harder, inspired by a Shape Escape screenshot — 'used sporadically', plus 'a side
// portal they have to use to get a block to the other side'). From mid difficulty each board draws a few at random
// (tricksFor), never all at once:
//   nested  — a block inside a block. The outer SHELL leaves by its colour's door; the inner block stays where it was
//             and then needs its own door. Generated backwards: the block comes in as the inner colour, then is
//             walked to an outer-colour door and 'gains' its shell there.
//   rails   — some blocks only slide one way (↔ or ↕), the way they came in.
//   portal  — a pair of openings on opposite edges: a block one cell thick slides into one and comes out of the other.
//   trap    — extra doors that look right but are too narrow for any block of that colour.
//   bigCrate— a 2×2 or 2×3 crate in the middle with a high count.
//   packed  — a third more blocks, so there's far less free room.
//   par     — a target number of moves (drags) for the clean bonus; worked out by actually solving the board (greedy
//             solver below), so it's always reachable.
// Shedding a shell counts as a block leaving (ice and crates tick down).
import { makeRng } from './rng.js';

export const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
export const COLORS = ['red', 'blue', 'green', 'gold', 'purple', 'orange', 'teal', 'pink'];
const SIDE_DIR = { T: 'U', B: 'D', L: 'L', R: 'R' };
const OPP_SIDE = { T: 'B', B: 'T', L: 'R', R: 'L' };

// block shapes as [dx, dy] cells
const SHAPES = {
  dot: [[0, 0]], two: [[0, 0], [1, 0]], twoV: [[0, 0], [0, 1]], three: [[0, 0], [1, 0], [2, 0]], threeV: [[0, 0], [0, 1], [0, 2]],
  sq: [[0, 0], [1, 0], [0, 1], [1, 1]], el1: [[0, 0], [0, 1], [1, 1]], el2: [[0, 0], [1, 0], [0, 1]], el3: [[1, 0], [0, 1], [1, 1]], el4: [[0, 0], [1, 0], [1, 1]],
};
const EASY_SHAPES = ['dot', 'two', 'twoV', 'two', 'twoV'];
const HARD_SHAPES = ['two', 'twoV', 'three', 'threeV', 'sq', 'el1', 'el2', 'el3', 'el4', 'dot'];
const extent = (cells, horiz) => Math.max(...cells.map((q) => q[horiz ? 0 : 1])) + 1;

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

// which tricks this board gets (v224): each has its own chance from a difficulty up; at most 2 below difficulty 7,
// 3 from there — so boards differ from one to the next
export function tricksFor(diff, rng) {
  const d = Math.max(0, Math.min(10, diff));
  const all = [];
  if (d >= 2 && rng.chance(0.45)) all.push(['rails', 0.25 + rng.next() * 0.2]);
  if (d >= 3 && rng.chance(0.5)) all.push(['nested', 1 + rng.int(d >= 7 ? 3 : 2)]);
  if (d >= 3 && rng.chance(0.35)) all.push(['par', true]);
  if (d >= 4 && rng.chance(0.4)) all.push(['portal', true]);
  if (d >= 4 && rng.chance(0.4)) all.push(['trap', 1 + (d >= 7 ? rng.int(2) : 0)]);
  if (d >= 5 && rng.chance(0.4)) all.push(['bigCrate', d >= 8 && rng.chance(0.5) ? [2, 3] : [2, 2]]);
  if (d >= 6 && rng.chance(0.35)) all.push(['packed', true]);
  const max = d >= 7 ? 3 : 2;
  while (all.length > max) all.splice(rng.int(all.length), 1);
  return Object.fromEntries(all);
}

export const cellsOf = (b) => b.cells.map(([dx, dy]) => [b.x + dx, b.y + dy]);
export const bounds = (b) => { const c = cellsOf(b); return { x0: Math.min(...c.map((p) => p[0])), x1: Math.max(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), y1: Math.max(...c.map((p) => p[1])) }; };
export const crateCells = (c) => { const out = []; for (let i = 0; i < (c.w || 1); i++) for (let j = 0; j < (c.h || 1); j++) out.push([c.x + i, c.y + j]); return out; };

export function occupancy(board, except = -1) {
  const g = new Set();
  for (const b of board.blocks) if (!b.gone && b.id !== except) for (const [x, y] of cellsOf(b)) g.add(x + ',' + y);
  for (const c of board.crates) if (!c.gone) for (const [x, y] of crateCells(c)) g.add(x + ',' + y);
  return g;
}

// where a block would sit after one slide this way → [x, y], or null if it can't. A rail block only slides along its
// rail; a block one cell thick at a portal slides through it and comes out of the paired opening on the far side.
export function stepTo(board, b, dir, occ = occupancy(board, b.id)) {
  if (b.gone || b.ice > 0) return null;
  if (b.rail === 'h' && (dir === 'U' || dir === 'D')) return null;
  if (b.rail === 'v' && (dir === 'L' || dir === 'R')) return null;
  const fits = (nx, ny) => b.cells.every(([dx, dy]) => { const x = nx + dx, y = ny + dy; return x >= 0 && y >= 0 && x < board.cols && y < board.rows && !occ.has(x + ',' + y); });
  const [dx, dy] = DIRS[dir];
  if (fits(b.x + dx, b.y + dy)) return [b.x + dx, b.y + dy];
  const j = portalJump(board, b, dir);
  return j && fits(j[0], j[1]) ? j : null;
}
export const canStep = (board, b, dir, occ) => !!stepTo(board, b, dir, occ);

function portalJump(board, b, dir) {
  if (!board.portals?.length) return null;
  const k = bounds(b), side = { U: 'T', D: 'B', L: 'L', R: 'R' }[dir];
  const horiz = side === 'L' || side === 'R';
  if (horiz ? k.y0 !== k.y1 : k.x0 !== k.x1) return null;                       // one cell thick across the opening
  const atEdge = side === 'L' ? k.x0 === 0 : side === 'R' ? k.x1 === board.cols - 1 : side === 'T' ? k.y0 === 0 : k.y1 === board.rows - 1;
  if (!atEdge) return null;
  for (const p of board.portals) for (const [here, there] of [[p.a, p.b], [p.b, p.a]]) {
    if (here.side !== side || here.pos !== (horiz ? k.y0 : k.x0)) continue;
    if (horiz) return [b.x + (there.side === 'R' ? board.cols - 1 - k.x1 : -k.x0), b.y + (there.pos - k.y0)];
    return [b.x + (there.pos - k.x0), b.y + (there.side === 'B' ? board.rows - 1 - k.y1 : -k.y0)];
  }
  return null;
}
export const isJump = (b, to) => Math.abs(to[0] - b.x) + Math.abs(to[1] - b.y) > 1;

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

// something left the vault: tick every counter down
function tick(board) {
  board.removed++;
  for (const o of board.blocks) if (!o.gone && o.ice > 0) o.ice--;
  for (const c of board.crates) if (!c.gone && --c.count <= 0) c.gone = true;
}
// take a block out
export function removeBlock(board, b) { b.gone = true; tick(board); }
// a block at its door goes: a shell slides off (the inner block stays put, in its own colour), anything else leaves
export function departs(board, b) {
  if (b.inner) { b.color = b.inner; b.inner = null; tick(board); return 'shed'; }
  removeBlock(board, b); return 'out';
}
export const solved = (board) => board.blocks.every((b) => b.gone);

// every spot this block can reach in one drag without passing a door that would take it (→ [[x, y, path]])
function reachable(board, b) {
  const occ = occupancy(board, b.id), probe = { ...b };
  const seen = new Set([b.x + ',' + b.y]); const q = [[b.x, b.y, []]]; const out = [];
  while (q.length) {
    const [x, y, path] = q.shift();
    probe.x = x; probe.y = y;
    if (path.length && exitDoor(board, probe, occ)) continue;   // the drag would end here with the block leaving
    if (path.length) out.push([x, y, path]);
    for (const dir of ['U', 'D', 'L', 'R']) {
      const to = stepTo(board, probe, dir, occ); if (!to) continue;
      const key = to[0] + ',' + to[1]; if (seen.has(key)) continue;
      seen.add(key); q.push([to[0], to[1], [...path, dir]]);
    }
  }
  return out;
}

// can this block, moving only itself, reach a door from here? → the path of steps, or null (used for hints)
export function routeOut(board, b) {
  if (b.gone || b.ice > 0) return null;
  const occ = occupancy(board, b.id);
  const seen = new Set([b.x + ',' + b.y]);
  const q = [[b.x, b.y, []]];
  const probe = { ...b };
  while (q.length) {
    const [x, y, path] = q.shift();
    probe.x = x; probe.y = y;
    if (exitDoor(board, probe, occ)) return path;
    for (const dir of ['U', 'D', 'L', 'R']) {
      const to = stepTo(board, probe, dir, occ); if (!to) continue;
      const key = to[0] + ',' + to[1];
      if (seen.has(key)) continue;
      seen.add(key); q.push([to[0], to[1], [...path, dir]]);
    }
  }
  return null;
}

// a simple player: drive out anything that can go; otherwise make the one move that lets something go next.
// → how many drags it took, or null if it got stuck. Used for par (so par is always reachable).
export function greedyMoves(board0, limit = 80) {
  const b = JSON.parse(JSON.stringify(board0));
  let moves = 0;
  const leaveFrom = (blk) => { while (!blk.gone && exitDoor(b, blk)) departs(b, blk); };
  while (!solved(b) && moves < limit) {
    const live = b.blocks.filter((x) => !x.gone);
    const go = live.find((x) => routeOut(b, x));
    if (go) { const path = routeOut(b, go); for (const dir of path) { const to = stepTo(b, go, dir); go.x = to[0]; go.y = to[1]; } leaveFrom(go); moves++; continue; }
    let done = false;
    for (const x of live) {
      if (x.ice > 0) continue;
      const ox = x.x, oy = x.y;
      for (const [nx, ny] of reachable(b, x)) {
        x.x = nx; x.y = ny;
        if (b.blocks.some((y) => !y.gone && routeOut(b, y))) { moves++; done = true; break; }
      }
      if (done) break;
      x.x = ox; x.y = oy;
    }
    if (!done) return null;
  }
  return solved(b) ? moves : null;
}

function buildOnce(rng, s, tr) {
  const { cols, rows } = s;
  const nBlocks = tr.packed ? Math.round(s.blocks * 1.35) + 1 : s.blocks;
  // the blocks to be: shapes and colours (a nested block also gets the colour of its shell)
  const colors = COLORS.slice(0, s.colors);
  const specs = [];
  for (let i = 0; i < nBlocks; i++) {
    const pool = rng.chance(s.hardShapes) ? HARD_SHAPES : EASY_SHAPES;
    specs.push({ shape: pool[rng.int(pool.length)], color: colors[i % colors.length] });
  }
  if (tr.nested) for (let i = 0, cand = specs.slice(); i < tr.nested && cand.length; i++) {
    const sp = cand.splice(rng.int(cand.length), 1)[0];
    const others = colors.filter((c) => c !== sp.color); sp.shell = others[rng.int(others.length)];
  }
  const wears = (p, color) => p.color === color || p.shell === color;
  // a door per colour, on a random side, as wide as its widest block (or shell) needs (+ slack when easy)
  const doors = []; const usedSides = { T: [], B: [], L: [], R: [] };
  const free = (side, start, len) => !usedSides[side].some(([a, b]) => start <= b + 1 && start + len - 1 >= a - 1);
  for (const color of colors) {
    const mine = specs.filter((p) => wears(p, color));
    if (!mine.length) continue;
    for (let t = 0; t < 40; t++) {
      const side = ['T', 'B', 'L', 'R'][rng.int(4)];
      const horiz = side === 'T' || side === 'B';
      const span = horiz ? cols : rows;
      const need = Math.max(...mine.map((p) => extent(SHAPES[p.shape], horiz)));
      const len = Math.min(span - 1, need + s.doorSlack);
      const start = rng.int(span - len + 1);
      if (usedSides[side].some(([a, b]) => start <= b && start + len - 1 >= a)) continue;
      usedSides[side].push([start, start + len - 1]);
      doors.push({ id: doors.length, side, start, len, color });
      break;
    }
  }
  // trap doors: a second door for a colour, too narrow for every block of that colour
  for (let i = 0; i < (tr.trap || 0); i++) {
    for (let t = 0; t < 30; t++) {
      const color = colors[rng.int(colors.length)], side = ['T', 'B', 'L', 'R'][rng.int(4)];
      const horiz = side === 'T' || side === 'B';
      const mine = specs.filter((p) => wears(p, color)); if (!mine.length) continue;
      const len = Math.min(...mine.map((p) => extent(SHAPES[p.shape], horiz))) - 1;
      if (len < 1) continue;
      const span = horiz ? cols : rows, start = rng.int(span - len + 1);
      if (!free(side, start, len)) continue;
      usedSides[side].push([start, start + len - 1]);
      doors.push({ id: doors.length, side, start, len, color, trap: true });
      break;
    }
  }
  const board = { cols, rows, doors, blocks: [], crates: [], portals: [], removed: 0 };
  // a portal: two openings on opposite edges, clear of the doors
  if (tr.portal) {
    for (let t = 0; t < 30 && !board.portals.length; t++) {
      const sa = ['L', 'T'][rng.int(2)], sb = OPP_SIDE[sa];
      const span = sa === 'L' ? rows : cols;
      const pa = rng.int(span), pb = rng.int(span);
      if (!free(sa, pa, 1) || !free(sb, pb, 1)) continue;
      usedSides[sa].push([pa, pa]); usedSides[sb].push([pb, pb]);
      board.portals.push({ id: 0, a: { side: sa, pos: pa }, b: { side: sb, pos: pb } });
    }
  }
  // crates sit still the whole time (when they break, that only frees room); a big one sits in the middle
  if (tr.bigCrate) {
    const [w0, h0] = tr.bigCrate; const [w, hh] = rng.chance(0.5) ? [w0, h0] : [h0, w0];
    if (cols - w >= 3 && rows - hh >= 3) board.crates.push({ id: 0, x: 1 + rng.int(cols - w - 1), y: 1 + rng.int(rows - hh - 1), w, h: hh, count: 0, big: true });
  }
  for (let i = 0; i < s.crates; i++) {
    const x = 1 + rng.int(cols - 2), y = 1 + rng.int(rows - 2);
    if (!occupancy(board).has(x + ',' + y)) board.crates.push({ id: board.crates.length, x, y, count: 0 });
  }
  const tape = [];   // what happened, backwards: ['in', id] arrivals, ['mv', id, dir] slides, ['shell', id] shells
  let jumps = 0;
  const slide = (b, dir) => { const to = stepTo(board, b, dir); if (!to) return false; if (isJump(b, to)) jumps++; b.x = to[0]; b.y = to[1]; tape.push(['mv', b.id, dir]); return true; };
  const shuffleSome = (n) => {
    for (let k = 0; k < n; k++) {
      const live = board.blocks.filter((b) => !b.gone); if (!live.length) return;
      slide(live[rng.int(live.length)], ['U', 'D', 'L', 'R'][rng.int(4)]);
    }
  };
  for (const spec of specs) {
    const cells = SHAPES[spec.shape];
    const myDoors = doors.filter((d) => d.color === spec.color && !d.trap);
    let placed = null;
    for (let t = 0; t < 60 && !placed; t++) {
      const d = myDoors[rng.int(myDoors.length)]; if (!d) break;
      const w = extent(cells, true), hgt = extent(cells, false);
      let x, y;
      if (d.side === 'T' || d.side === 'B') { x = d.start + rng.int(Math.max(1, d.len - w + 1)); y = d.side === 'T' ? 0 : rows - hgt; }
      else { y = d.start + rng.int(Math.max(1, d.len - hgt + 1)); x = d.side === 'L' ? 0 : cols - w; }
      const b = { id: board.blocks.length, color: spec.color, shape: spec.shape, cells, x, y, ice: 0 };
      // a rail block runs the way it came in
      if (tr.rails && rng.chance(tr.rails)) b.rail = d.side === 'T' || d.side === 'B' ? 'v' : 'h';
      const occ = occupancy(board);
      if (cellsOf(b).some(([cx, cy]) => cx < 0 || cy < 0 || cx >= cols || cy >= rows || occ.has(cx + ',' + cy))) { shuffleSome(8); continue; }
      if (!exitDoor({ ...board, blocks: [...board.blocks, b] }, b)) { shuffleSome(8); continue; }
      board.blocks.push(b); tape.push(['in', b.id]); placed = b;
    }
    shuffleSome(Math.round(s.shuffle / 3));
    // a nested block: walk it to a door of its shell's colour and give it the shell there (backwards, that's where
    // the shell slides off)
    if (placed && spec.shell) {
      const probe = { ...placed, color: spec.shell };
      const path = routeOut({ ...board, blocks: board.blocks.map((x) => (x === placed ? probe : x)) }, probe);
      if (path) { for (const dir of path) slide(placed, dir); placed.inner = placed.color; placed.color = spec.shell; tape.push(['shell', placed.id]); }
    }
    shuffleSome(s.shuffle - Math.round(s.shuffle / 3));
  }
  shuffleSome(s.shuffle);
  // nobody may start sitting in its own doorway (it would just leave): nudge those away
  for (let t = 0; t < 30; t++) {
    const sitting = board.blocks.filter((b) => exitDoor(board, b));
    if (!sitting.length) break;
    shuffleSome(20);
  }
  if (board.blocks.some((b) => exitDoor(board, b))) return null;
  // play the tape forwards (slides reversed, arrivals = departures, shells = shells sliding off) to see how many
  // things are out before each block first has to move — a frozen block's thaw count may not exceed that
  const outBefore = {}; let out = 0;
  for (let i = tape.length - 1; i >= 0; i--) {
    const [kind, id] = tape[i];
    if (!(id in outBefore)) outBefore[id] = out;
    if (kind === 'in' || kind === 'shell') out++;
  }
  const iceable = board.blocks.filter((b) => outBefore[b.id] >= 1);
  for (let i = 0; i < s.ice && iceable.length; i++) {
    const b = iceable.splice(rng.int(iceable.length), 1)[0];
    b.ice = 1 + rng.int(Math.min(4, outBefore[b.id]));
  }
  const exits = board.blocks.length + board.blocks.filter((b) => b.inner).length;
  for (const c of board.crates) c.count = c.big ? Math.max(4, Math.round(exits * (0.55 + rng.next() * 0.25))) : 2 + rng.int(Math.max(1, board.blocks.length - 2));
  board.blocks.forEach((b) => { b.cells = SHAPES[b.shape]; });
  // the tape run forwards is a known solution: slides reversed, arrivals become departures
  const back = { U: 'D', D: 'U', L: 'R', R: 'L' };
  board.solution = tape.slice().reverse().map((t) => (t[0] === 'mv' ? ['mv', t[1], back[t[2]]] : t[0] === 'shell' ? ['shed', t[1]] : ['out', t[1]]));
  board.jumps = jumps;
  return board;
}

// how many blocks could simply be driven out right now, each on its own (fewer = harder to see)
export const directOuts = (board) => board.blocks.filter((b) => !b.gone && routeOut(board, b)).length;

export function generateBoard(diff, seed = (Math.random() * 2 ** 31) | 0, { keepSolution = false, tricks } = {}) {
  const s = settingsFor(diff);
  const rng = makeRng(seed);
  const tr = { ...(tricks || tricksFor(diff, rng)) };
  let best = null, bestScore = Infinity;
  // too much at once can leave no board that works: drop the crowding tricks first, then any, until one comes out
  for (let round = 0; !best && round < 8; round++) {
    if (round) { const k = ['packed', 'bigCrate', 'nested', 'rails', 'portal', 'trap'].find((t) => t in tr) || Object.keys(tr)[0]; if (!k) break; delete tr[k]; }
  for (let k = 0; k < s.candidates * 3 && k < 60; k++) {
    const b = buildOnce(rng, s, tr);
    if (!b || b.blocks.length < Math.min(4, s.blocks)) continue;
    // easy boards want a few blocks that can go straight out; hard ones want as few as possible
    const want = Math.max(1, Math.round(b.blocks.length * (0.55 - diff * 0.045)));
    let score = Math.abs(directOuts(b) - want) - b.blocks.length * 0.1;
    if (tr.portal) score += b.jumps ? -2 : 3;                         // a portal the answer actually goes through
    if (tr.nested) score -= 1.5 * b.blocks.filter((x) => x.inner).length;
    if (score < bestScore) { best = b; bestScore = score; }
    if (k >= s.candidates && best) break;
  }
  }
  best.diff = diff; best.seed = seed;
  best.tricks = Object.keys(tr).filter((t) => (t === 'nested' ? best.blocks.some((x) => x.inner) : t === 'portal' ? best.portals.length : t === 'trap' ? best.doors.some((d) => d.trap) : t === 'bigCrate' ? best.crates.some((c) => c.big) : true));
  if (tr.par) { const g = greedyMoves(best); if (g != null) best.par = g + 1; else best.tricks = best.tricks.filter((t) => t !== 'par'); }
  if (!best.par) delete best.par;
  delete best.jumps;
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
      const to = stepTo(b, blk, dir);
      if (!to) return { ok: false, why: `block ${id} can't slide ${dir}` + (blk.ice ? ' (frozen)' : '') };
      blk.x = to[0]; blk.y = to[1];
      while (!blk.gone && exitDoor(b, blk)) departs(b, blk);
    } else if (kind === 'shed') {
      if (!blk.inner) continue;   // its shell already slid off earlier on the way
      if (!exitDoor(b, blk)) return { ok: false, why: `block ${id}'s shell not at its door` };
      departs(b, blk);
      while (!blk.gone && exitDoor(b, blk)) departs(b, blk);
    } else {
      if (!exitDoor(b, blk)) return { ok: false, why: `block ${id} not at its door` };
      while (!blk.gone && exitDoor(b, blk)) departs(b, blk);
    }
  }
  return solved(b) ? { ok: true } : { ok: false, why: 'blocks left over' };
}
