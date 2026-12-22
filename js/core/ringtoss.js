// Ring Toss (v205): the Puzzle Parlor's untangling puzzle — our own take on the Rotate Rings kind.
// Pieces sit on pivot clamps in a grid. Each piece reaches out in some of the four directions (its "arms"): a hook
// reaches one way, a bar two opposite ways, an elbow two neighbouring ways, a ring three ways (its gap is the fourth).
// Two neighbours are HOOKED where each reaches toward the other. Tap a piece and it turns a quarter turn clockwise —
// unless one of its arms would swing into a neighbour that's reaching back (it bumps and stays put). Turning out of a
// hook is always fine, so hooks only ever come undone, never form. A piece hooked to nothing pops off. Clear them all.
//
// Every board is generated fresh and is always solvable, by construction — played backwards: from an empty board the
// pieces arrive one at a time, unhooked, and between arrivals pieces are turned the other way, only ever in ways the
// forwards game allows (so running the recording forwards is a solution). Popping a piece only frees room, so any
// order that works keeps working. A wrong turn can box a piece in, though — hence Hint (it searches from where you
// are) and Start over.
import { makeRng } from './rng.js';

export const DIRS = ['N', 'E', 'S', 'W'];
const STEP = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
// base arms (turn 0) for each kind; a turn of k rotates every arm k quarter turns clockwise
export const KINDS = { hook: ['N'], bar: ['N', 'S'], elbow: ['N', 'E'], ring: ['N', 'E', 'S'] };
export const COLORS = ['red', 'blue', 'green', 'gold', 'purple', 'orange', 'teal', 'pink'];

export const armsOf = (p, turn = p.turn) => KINDS[p.kind].map((d) => DIRS[(DIRS.indexOf(d) + turn) % 4]);

// difficulty 0 (gentle) … 10 (tough) → board settings
export function settingsFor(diff) {
  const d = Math.max(0, Math.min(10, diff));
  return {
    cols: 3 + Math.round(d * 0.3),            // 3 … 6 pivots across
    rows: 3 + Math.round(d * 0.15),           // 3 … 5 down (4 from the middle up)
    pieces: 4 + Math.round(d * 1.1),          // 4 … 15 pieces
    ringShare: 0.15 + d * 0.06,               // rings (three arms) are the trickiest
    hookShare: Math.max(0, 0.35 - d * 0.03),  // hooks (one arm) the easiest
    turns: 30 + Math.round(d * 12),           // backwards turns while building
    drift: Math.max(0.15, 0.6 - d * 0.045),   // share of 'sideways' turns kept (no tighter, no looser) — fewer when hard
    candidates: 5 + Math.round(d * 0.8),
  };
}

const keyOf = (x, y) => x + ',' + y;
function pieceAt(board, x, y) { return board.pieces.find((p) => !p.gone && p.x === x && p.y === y); }
const neighbour = (board, p, d) => { const [dx, dy] = STEP[d]; return pieceAt(board, p.x + dx, p.y + dy); };

// who is p hooked to right now?
export function hooksOf(board, p, turn = p.turn) {
  const out = [];
  for (const d of armsOf(p, turn)) { const q = neighbour(board, p, d); if (q && armsOf(q).includes(OPP[d])) out.push(q); }
  return out;
}
export const hookCount = (board) => board.pieces.filter((p) => !p.gone).reduce((t, p) => t + hooksOf(board, p).length, 0) / 2;

// can p turn a quarter clockwise? (no arm may swing into a neighbour reaching back, unless it's already hooked there)
export function canTurn(board, p) {
  if (p.gone) return false;
  const now = armsOf(p), next = armsOf(p, (p.turn + 1) % 4);
  for (const d of next) {
    if (now.includes(d)) continue;   // an arm was already pointing that way
    const q = neighbour(board, p, d);
    if (q && armsOf(q).includes(OPP[d])) return false;
  }
  return true;
}
// the neighbour p would bump into, for the bump animation
export function blockerOf(board, p) {
  const now = armsOf(p), next = armsOf(p, (p.turn + 1) % 4);
  for (const d of next) { if (now.includes(d)) continue; const q = neighbour(board, p, d); if (q && armsOf(q).includes(OPP[d])) return q; }
  return null;
}

// turn p, then pop everything that's hooked to nothing (popping can free others — keep going). Returns the popped.
export function turn(board, p) {
  p.turn = (p.turn + 1) % 4;
  board.turns = (board.turns || 0) + 1;
  return popFree(board);
}
export function popFree(board) {
  const popped = [];
  for (let again = true; again;) {
    again = false;
    for (const q of board.pieces) if (!q.gone && !hooksOf(board, q).length) { q.gone = true; popped.push(q); again = true; }
  }
  return popped;
}
export const solved = (board) => board.pieces.every((p) => p.gone);

// search for a way to clear the board from here (for Hint, and to check boards): → list of piece ids to tap, or null
export function solve(board0, budget = 40000) {
  const ids = board0.pieces.map((p) => p.id);
  const seen = new Set();
  let nodes = 0;
  const stateKey = (b) => b.pieces.map((p) => (p.gone ? 'x' : p.turn)).join('');
  function dfs(b, path) {
    if (solved(b)) return path;
    if (++nodes > budget) return null;
    const k = stateKey(b); if (seen.has(k)) return null; seen.add(k);
    // try the taps that undo the most hooks first
    const moves = [];
    for (const p of b.pieces) {
      if (p.gone || !canTurn(b, p)) continue;
      const before = hooksOf(b, p).length, after = hooksOf(b, p, (p.turn + 1) % 4).length;
      moves.push([before - after, p.id]);
    }
    moves.sort((a, c) => c[0] - a[0]);
    for (const [, id] of moves) {
      const nb = { ...b, pieces: b.pieces.map((q) => ({ ...q })) };
      turn(nb, nb.pieces.find((q) => q.id === id));
      const r = dfs(nb, [...path, id]);
      if (r) return r;
    }
    return null;
  }
  const b = { ...board0, pieces: board0.pieces.map((q) => ({ ...q })) };
  popFree(b);
  void ids;
  return dfs(b, []);
}

function buildOnce(rng, s) {
  const { cols, rows } = s;
  // which pivots get a piece: a connected cluster grown from a random start
  const spots = [[rng.int(cols), rng.int(rows)]];
  const taken = new Set([keyOf(...spots[0])]);
  for (let t = 0; t < 400 && spots.length < Math.min(s.pieces, cols * rows); t++) {
    const [x, y] = spots[rng.int(spots.length)];
    const d = DIRS[rng.int(4)]; const nx = x + STEP[d][0], ny = y + STEP[d][1];
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || taken.has(keyOf(nx, ny))) continue;
    taken.add(keyOf(nx, ny)); spots.push([nx, ny]);
  }
  const colorsUsed = COLORS.slice();
  const pieces = spots.map(([x, y], i) => {
    const r = rng.next();
    const kind = r < s.hookShare ? 'hook' : r < s.hookShare + s.ringShare ? 'ring' : rng.chance(0.5) ? 'bar' : 'elbow';
    return { id: i, x, y, kind, turn: 0, color: colorsUsed[i % colorsUsed.length], gone: true };
  });
  const board = { cols, rows, pieces, turns: 0 };
  const tape = [];   // backwards: ['in', id] arrivals, ['tw', id] a backwards (anticlockwise) quarter turn
  // backwards turn of p: only if the forwards turn (from the new state back to the current one) is allowed
  const backTurn = (p) => {
    const cur = p.turn, prev = (p.turn + 3) % 4;
    p.turn = prev;
    if (!canTurn(board, p)) { p.turn = cur; return false; }
    tape.push(['tw', p.id]); return true;
  };
  // turn pieces backwards, keeping only turns that don't loosen the knot (and most that tighten it): the more hooks,
  // and the more rings hooked on several sides, the more the forwards game has to be thought through
  const tangle = (n) => {
    for (let k = 0; k < n; k++) {
      const live = pieces.filter((q) => !q.gone); if (!live.length) return;
      const p = live[rng.int(live.length)];
      const before = hookCount(board), save = p.turn;
      if (!backTurn(p)) continue;
      const after = hookCount(board);
      if (after < before || (after === before && !rng.chance(s.drift))) { p.turn = save; tape.pop(); }
    }
  };
  const order = pieces.slice().sort(() => rng.next() - 0.5);
  for (const p of order) {
    // arrive unhooked (that's how it would have popped)
    const turns = [0, 1, 2, 3].sort(() => rng.next() - 0.5);
    p.gone = false;
    let ok = false;
    for (const t of turns) { p.turn = t; if (!hooksOf(board, p).length) { ok = true; break; } }
    if (!ok) { p.gone = true; continue; }
    tape.push(['in', p.id]);
    tangle(Math.ceil(s.turns / Math.max(1, pieces.length)) + 2);
  }
  tangle(s.turns);
  const live = pieces.filter((q) => !q.gone);
  if (live.length < 3 || live.some((q) => !hooksOf(board, q).length)) return null;
  board.pieces = live.map((q, i) => ({ ...q, id: i, home: q.id }));
  // the recording, forwards: taps in reverse order (each backwards turn undone by a clockwise one)
  const idMap = new Map(board.pieces.map((q) => [q.home, q.id]));
  board.solution = tape.slice().reverse().filter((t) => t[0] === 'tw' && idMap.has(t[1])).map((t) => idMap.get(t[1]));
  for (const q of board.pieces) delete q.home;
  return board;
}

// a fresh board for this difficulty; of a few candidates, keep the one with the most hooks to undo (harder) — or,
// when it's easy, closest to a gentle count
export function generateBoard(diff, seed = (Math.random() * 2 ** 31) | 0, { keepSolution = false } = {}) {
  const s = settingsFor(diff);
  const rng = makeRng(seed);
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 80 && (k < s.candidates || !best); k++) {
    const b = buildOnce(rng, s);
    if (!b) continue;
    const hooks = hookCount(b), stuckAtStart = b.pieces.filter((p) => !canTurn(b, p)).length;
    const want = 3 + diff * 1.6;   // hooks to undo
    const score = -Math.abs(hooks - want) + stuckAtStart * (diff / 10) + b.pieces.length * 0.2;
    if (score > bestScore) { best = b; bestScore = score; }
  }
  // the turn allowance: a near-best solution from here, plus breathing room that shrinks as it gets harder
  const found = fewestTaps(best, { budget: 25000, weight: 3 });
  const taps = found ? found.taps : best.solution.length;
  best.par = taps;
  best.allow = taps + Math.round(taps * Math.max(0, 0.5 - Math.min(10, diff) * 0.05)) + (diff < 4 ? 2 : diff < 8 ? 1 : 0);
  best.diff = diff; best.seed = seed; best.turns = 0;
  best.start = best.pieces.map((p) => ({ ...p }));
  if (!keepSolution) delete best.solution;
  return best;
}

// play a board's own solution forwards → cleared?
export function checkSolution(board0) {
  const b = { ...board0, pieces: board0.pieces.map((q) => ({ ...q })) };
  popFree(b);
  for (const id of b.solution) {
    const p = b.pieces[id]; if (p.gone) continue;
    if (!canTurn(b, p)) return { ok: false, why: `piece ${id} can't turn` };
    turn(b, p);
  }
  return solved(b) ? { ok: true } : { ok: false, why: `${b.pieces.filter((p) => !p.gone).length} pieces left` };
}

export function nextDifficulty(diff, { restarts, hints, seconds, pieces }) {
  const par = 6 + pieces * 5;
  let d = diff;
  if (!restarts && !hints && seconds < par) d += 0.7;
  else if (!restarts && hints <= 1 && seconds < par * 1.7) d += 0.35;
  else if (restarts >= 2 || hints >= 3 || seconds > par * 3.5) d -= 0.6;
  else if (restarts || hints >= 2 || seconds > par * 2.4) d -= 0.25;
  return Math.max(0, Math.min(10, Math.round(d * 100) / 100));
}
export function payoutFor(diff, clean) { return Math.round(10 + Math.max(0, Math.min(10, diff)) * 3) + (clean ? 5 : 0); }

// the fewest taps that clear the board, found by a best-first search (weighted, so it's near-best rather than
// guaranteed best on big boards) → { taps, path } or null. Used to set each board's turn allowance.
export function fewestTaps(board0, { budget = 150000, weight = 1.6 } = {}) {
  const start = { ...board0, pieces: board0.pieces.map((q) => ({ ...q })) };
  popFree(start);
  const keyOf2 = (b) => b.pieces.map((p) => (p.gone ? 'x' : p.turn)).join('');
  const h = (b) => Math.ceil(hookCount(b) / 2);   // each tap can undo a couple of hooks at most, in practice
  // a small binary heap on f = g + w·h
  const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const best = new Map();
  push({ b: start, g: 0, f: weight * h(start), path: [] });
  let nodes = 0;
  while (heap.length && nodes++ < budget) {
    const { b, g, path } = pop();
    if (solved(b)) return { taps: g, path };
    const k = keyOf2(b);
    if (best.has(k) && best.get(k) <= g) continue;
    best.set(k, g);
    for (const p of b.pieces) {
      if (p.gone || !canTurn(b, p)) continue;
      const nb = { ...b, pieces: b.pieces.map((q) => ({ ...q })) };
      turn(nb, nb.pieces[p.id]);
      const nk = keyOf2(nb);
      if (best.has(nk) && best.get(nk) <= g + 1) continue;
      push({ b: nb, g: g + 1, f: g + 1 + weight * h(nb), path: [...path, p.id] });
    }
  }
  return null;
}
