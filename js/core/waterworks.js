// Waterworks (v206): the Puzzle Parlor's pipe puzzle — replaces Ring Toss. Water comes in from a tap on the edge of
// the board; turn the pipes so it reaches every basin. Pipes: straight, elbow, tee, cross. Water splits evenly at
// every branch. Extras, by difficulty: no spilling (every drop must reach a basin), valves (tap to open / close —
// some main pipes start shut, some side pipes leak until you close them; since v222 many valves need nothing, and
// some are red herrings on pipes the water never uses), rusted pipes that can't be turned.
// BONUS round (every 6th board): two basins on opposite sides must end up exactly level — one clean split, both
// halves delivered, nothing spilt. Pays double.
// HEAT (v208, from difficulty 7): a fixed BOILER on the board heats whatever runs through it. One basin (red, flame)
// must get only hot water; the others (blue, snowflake) must get no hot water at all. From difficulty 9 hot water
// COOLS: it stays hot for only so many pipes past the boiler (shown on the boiler), so the hot run has to be short.
//
// Every board is built from a working layout (random winding paths from the tap to each basin), then scrambled, so
// it's always solvable; board.solution keeps the working turns (and valve settings) for Hint.
import { makeRng } from './rng.js';

export const SIDES = ['N', 'E', 'S', 'W'];
const STEP = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const BASE = { straight: ['N', 'S'], elbow: ['N', 'E'], tee: ['N', 'E', 'S'], cross: ['N', 'E', 'S', 'W'], valve: ['N', 'S'], boiler: ['N', 'S'] };
const rotSide = (d, r) => SIDES[(SIDES.indexOf(d) + r) % 4];
export const sidesOf = (c, rot = c.rot) => (c.kind === 'empty' ? [] : BASE[c.kind].map((d) => rotSide(d, rot)));
// rotations that look/behave the same (a straight turned twice is the same straight)
export const sameRot = (c, a, b) => { const A = sidesOf(c, a).sort().join(), B = sidesOf(c, b).sort().join(); return A === B; };

export function settingsFor(diff) {
  const d = Math.max(0, Math.min(10, diff));
  return {
    cols: 4 + Math.round(d * 0.3),      // 4 … 7
    rows: 3 + Math.round(d * 0.2),      // 3 … 5
    basins: d < 2 ? 1 : d < 6 ? 2 : 3,
    noSpill: d >= 2,
    valves: d < 3 ? 0 : d < 7 ? 1 : 2,  // main-line valves; each starts shut (open it) only some of the time (v222)
    shutChance: 0.3,                    //   …the rest are already open and need nothing
    leaks: d < 4 ? 0 : d < 8 ? 1 : 2,   // side pipes that may leak until their valve is closed
    leakChance: 0.3,
    herrings: d < 3 ? 0 : d < 6 ? 1 : 2,   // red-herring valves on pipes the answer never uses (v222)
    rusted: Math.max(0.08, 0.3 - d * 0.022),
    decoyTee: 0.1 + d * 0.03,
    heat: d >= 7,                       // a boiler; one hot basin, the rest must stay cold
    cooling: d >= 9 ? (d >= 10 ? 1 : 2) : null,   // hot water's reach past the boiler: the answer's run + this slack
  };
}

const key = (x, y) => x + ',' + y;
const inside = (b, x, y) => x >= 0 && y >= 0 && x < b.cols && y < b.rows;
export const cellAt = (b, x, y) => (inside(b, x, y) ? b.cells[y * b.cols + x] : null);

// an outlet (tap or basin) sits outside the board, against one edge cell, on that cell's `side`
function edgeSpots(cols, rows) {
  const out = [];
  for (let x = 0; x < cols; x++) { out.push({ x, y: 0, side: 'N' }); out.push({ x, y: rows - 1, side: 'S' }); }
  for (let y = 0; y < rows; y++) { out.push({ x: 0, y, side: 'W' }); out.push({ x: cols - 1, y, side: 'E' }); }
  return out;
}

// ---------- water ----------
// follow the water from the tap: which cells are wet, how much reaches each basin, where it spills
export function flow(b) {
  const wet = new Map();          // cell key → amount through it
  const entry = new Map();        // cell key → the side the water came in by
  const basinIn = b.basins.map(() => 0);
  const basinHot = b.basins.map(() => false), basinCold = b.basins.map(() => false);
  const hot = new Set();          // cell keys with hot water in them
  const spills = [];              // { x, y, side, amount } open ends water pours out of
  const src = b.source;
  const start = cellAt(b, src.x, src.y);
  if (!start || !sidesOf(start).includes(src.side)) return { wet, entry, hot, basinIn, basinHot, basinCold, spills, blocked: true };
  // heat: -1 = cold; otherwise how many more pipes it stays hot for (the boiler sets it; each pipe after uses one)
  const queue = [{ x: src.x, y: src.y, from: src.side, amt: 1, heat: -1 }];
  const seen = new Set();
  while (queue.length) {
    const item = queue.shift();
    const { x, y, from, amt } = item;
    let heat = item.heat;
    const k = key(x, y);
    if (seen.has(k)) { wet.set(k, (wet.get(k) || 0) + amt); continue; }   // water meeting itself in a loop: it just joins
    seen.add(k);
    wet.set(k, amt); entry.set(k, from);
    const c = cellAt(b, x, y);
    if (c.kind === 'boiler') heat = b.coolAfter ?? Infinity;
    else if (heat >= 0) heat -= 1;
    if (heat < 0) heat = -1; else hot.add(k);
    if (c.kind === 'valve' && !c.open) continue;   // a shut valve holds the water back
    const outs = sidesOf(c).filter((d) => d !== from);
    if (!outs.length) continue;
    const share = amt / outs.length;
    for (const d of outs) {
      const bi = b.basins.findIndex((p) => p.x === x && p.y === y && p.side === d);
      if (bi >= 0) { basinIn[bi] += share; if (heat >= 0) basinHot[bi] = true; else basinCold[bi] = true; continue; }
      const [dx, dy] = STEP[d]; const nx = x + dx, ny = y + dy;
      const n = cellAt(b, nx, ny);
      if (n && sidesOf(n).includes(OPP[d])) queue.push({ x: nx, y: ny, from: OPP[d], amt: share, heat });
      else spills.push({ x, y, side: d, amount: share });
    }
  }
  return { wet, entry, hot, basinIn, basinHot, basinCold, spills };
}

export function isSolved(b, f = flow(b)) {
  if (f.blocked) return false;
  if (f.basinIn.some((a) => a <= 1e-9)) return false;
  if ((b.noSpill || b.bonus) && f.spills.length) return false;
  if (b.bonus && Math.abs(f.basinIn[0] - f.basinIn[1]) > 1e-9) return false;
  if (!basinsRight(b, f).every(Boolean)) return false;
  return true;
}
// per basin: has it got the water it wants? (filled; and on heat boards the right temperature)
export function basinsRight(b, f = flow(b)) {
  return b.basins.map((bs, i) => f.basinIn[i] > 1e-9 && (bs.need === 'hot' ? f.basinHot[i] && !f.basinCold[i] : bs.need === 'cold' ? !f.basinHot[i] : true));
}

// ---------- building ----------
// a winding path between two cells: shortest route on randomly weighted cells, avoiding `blocked`
function windingPath(rng, cols, rows, from, isTarget, blocked) {
  const cost = new Map(); const prev = new Map();
  const w = new Map(); const wt = (k) => { if (!w.has(k)) w.set(k, 1 + rng.next() * 4); return w.get(k); };
  const open = [[0, from.x, from.y]]; cost.set(key(from.x, from.y), 0);
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    const k = key(x, y);
    if (c > cost.get(k)) continue;
    if (isTarget(x, y) && !(x === from.x && y === from.y)) {
      const path = [[x, y]]; let p = k;
      while (prev.has(p)) { p = prev.get(p); path.push(p.split(',').map(Number)); }
      return path.reverse();
    }
    for (const d of SIDES) {
      const nx = x + STEP[d][0], ny = y + STEP[d][1], nk = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (blocked.has(nk) && !isTarget(nx, ny)) continue;
      const nc = c + wt(nk);
      if (!cost.has(nk) || nc < cost.get(nk)) { cost.set(nk, nc); prev.set(nk, k); open.push([nc, nx, ny]); }
    }
  }
  return null;
}
const dirBetween = (a, b) => (b[0] > a[0] ? 'E' : b[0] < a[0] ? 'W' : b[1] > a[1] ? 'S' : 'N');

// which kind and turn give exactly these open sides?
function pieceFor(sides) {
  const set = sides.slice().sort().join();
  for (const kind of ['straight', 'elbow', 'tee', 'cross']) for (let r = 0; r < 4; r++) if (BASE[kind].map((d) => rotSide(d, r)).sort().join() === set) return { kind, rot: r };
  return null;
}

function buildOnce(rng, s, bonus) {
  const cols = bonus ? Math.max(5, s.cols) : s.cols, rows = bonus ? Math.max(4, s.rows) : s.rows;
  const spots = edgeSpots(cols, rows);
  const pick = (f) => { const c = spots.filter(f); return c.length ? c[rng.int(c.length)] : null; };
  let source, basins;
  if (bonus) {
    // tap in the middle of the top or bottom; the two basins on the left and right edges, level with each other
    const top = rng.chance(0.5);
    source = { x: Math.floor(cols / 2) - (cols % 2 ? 0 : rng.int(2)), y: top ? 0 : rows - 1, side: top ? 'N' : 'S' };
    const by = top ? 1 + rng.int(rows - 1) : rng.int(rows - 1);
    basins = [{ x: 0, y: by, side: 'W' }, { x: cols - 1, y: by, side: 'E' }];
  } else {
    source = pick(() => true);
    basins = [];
    for (let i = 0; i < s.basins; i++) {
      const bspot = pick((p) => !(p.x === source.x && p.y === source.y) && Math.abs(p.x - source.x) + Math.abs(p.y - source.y) >= 2
        && !basins.some((q) => q.x === p.x && q.y === p.y));
      if (bspot) basins.push(bspot);
    }
  }
  const sides = new Map();   // cell key → set of open sides in the working layout
  let boilerAt = null, heatRun = null;
  const addSide = (x, y, d) => { const k = key(x, y); if (!sides.has(k)) sides.set(k, new Set()); sides.get(k).add(d); };
  const link = (path) => { for (let i = 0; i + 1 < path.length; i++) { const d = dirBetween(path[i], path[i + 1]); addSide(path[i][0], path[i][1], d); addSide(path[i + 1][0], path[i + 1][1], OPP[d]); } };
  addSide(source.x, source.y, source.side);
  if (bonus) {
    // tap → a single split → two separate branches, one to each basin, nothing else touching them
    const used = new Set([key(source.x, source.y)]);
    const splitCands = [];
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) splitCands.push([x, y]);
    const [sx, sy] = splitCands[rng.int(splitCands.length)];
    const p0 = source.x === sx && source.y === sy ? [[sx, sy]] : windingPath(rng, cols, rows, source, (x, y) => x === sx && y === sy, new Set());
    if (!p0) return null;
    p0.forEach(([x, y]) => used.add(key(x, y)));
    const branches = [];
    for (const bs of basins) {
      const blocked = new Set([...used].filter((k) => k !== key(sx, sy)));
      for (const br of branches) br.forEach(([x, y]) => blocked.add(key(x, y)));
      const p = windingPath(rng, cols, rows, { x: sx, y: sy }, (x, y) => x === bs.x && y === bs.y, blocked);
      if (!p || p.length < 2) return null;
      branches.push(p);
    }
    link(p0); branches.forEach(link);
    for (const bs of basins) addSide(bs.x, bs.y, bs.side);
    if ((sides.get(key(sx, sy)) || new Set()).size !== 3) return null;   // a clean T split
  } else if (s.heat && basins.length >= 2) {
    // the cold basins hang off the tap as usual; then a branch off that tree runs into the boiler, straight through
    // it, and on to the hot basin without touching anything else
    const [hotB, ...coldBs] = basins;
    hotB.need = 'hot'; coldBs.forEach((q) => (q.need = 'cold'));
    const tree = new Set([key(source.x, source.y)]);
    for (const bs of coldBs) {
      if (tree.has(key(bs.x, bs.y))) { addSide(bs.x, bs.y, bs.side); continue; }
      const p = windingPath(rng, cols, rows, bs, (x, y) => tree.has(key(x, y)), new Set());
      if (!p) return null;
      link(p); p.forEach(([x, y]) => tree.add(key(x, y)));
      addSide(bs.x, bs.y, bs.side);
    }
    if (tree.has(key(hotB.x, hotB.y))) return null;
    const free = [];
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) if (!tree.has(key(x, y)) && !(x === hotB.x && y === hotB.y)) free.push([x, y]);
    if (!free.length) return null;
    const [bx, by] = free[rng.int(free.length)];
    const axis = rng.chance(0.5) ? ['N', 'S'] : ['E', 'W'];
    const inD = rng.chance(0.5) ? axis[0] : axis[1], outD = OPP[inD];
    const E = [bx + STEP[inD][0], by + STEP[inD][1]], X = [bx + STEP[outD][0], by + STEP[outD][1]];
    if (tree.has(key(...X)) || (X[0] === hotB.x && X[1] === hotB.y && false)) return null;
    // tree → E (water arrives at the boiler's in side)
    const p1 = tree.has(key(...E)) ? [E] : windingPath(rng, cols, rows, { x: E[0], y: E[1] }, (x, y) => tree.has(key(x, y)), new Set([key(bx, by), key(...X)]));
    if (!p1) return null;
    const used = new Set([...tree, ...p1.map(([x, y]) => key(x, y)), key(bx, by)]);
    if (used.has(key(...X))) return null;
    // X → the hot basin, through cells nothing else uses
    const p2 = X[0] === hotB.x && X[1] === hotB.y ? [X] : windingPath(rng, cols, rows, { x: X[0], y: X[1] }, (x, y) => x === hotB.x && y === hotB.y, used);
    if (!p2 || p2.some(([x, y]) => used.has(key(x, y)))) return null;
    if (p2.length < 2 && s.cooling == null) return null;   // a little run of hot pipe at least
    link(p1); link([E, [bx, by]]); link([[bx, by], X]); link(p2);
    addSide(hotB.x, hotB.y, hotB.side);
    if (s.cooling != null) heatRun = p2.length + s.cooling;
    boilerAt = key(bx, by);
  } else {
    const tree = new Set([key(source.x, source.y)]);
    for (const bs of basins) {
      if (tree.has(key(bs.x, bs.y))) { addSide(bs.x, bs.y, bs.side); continue; }
      const p = windingPath(rng, cols, rows, bs, (x, y) => tree.has(key(x, y)), new Set());
      if (!p) return null;
      link(p); p.forEach(([x, y]) => tree.add(key(x, y)));
      addSide(bs.x, bs.y, bs.side);
    }
  }
  // turn the layout into pieces
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = key(x, y);
    if (sides.has(k)) {
      // a tap or basin counts as a side, but the piece itself only needs the four directions
      const pc = pieceFor([...sides.get(k)]);
      if (!pc) return null;
      if (k === boilerAt) { if (pc.kind !== 'straight') return null; cells.push({ x, y, kind: 'boiler', rot: pc.rot, fixed: true, main: true }); continue; }
      cells.push({ x, y, ...pc, main: true });
    } else {
      // decoys: plain pieces that aren't part of the answer (any way they face is fine when solved)
      const kind = rng.chance(s.decoyTee) ? 'tee' : rng.chance(0.5) ? 'elbow' : 'straight';
      cells.push({ x, y, kind, rot: rng.int(4), main: false });
    }
  }
  const b = { cols, rows, cells, source, basins, noSpill: bonus || s.noSpill, bonus };
  if (boilerAt) { b.heat = true; if (heatRun != null) b.coolAfter = heatRun; }
  // the answer's turns: main pipes as laid; decoys must not open into the water (with no-spill on, a decoy that
  // faces a wet pipe that faces it back would take water and spill) — turn each to a way that faces no main pipe
  for (const c of cells) if (!c.main) {
    const opts = [0, 1, 2, 3].filter((r) => sidesOf(c, r).every((d) => { const n = cellAt(b, c.x + STEP[d][0], c.y + STEP[d][1]); return !n || !n.main || !sidesOf(n).includes(OPP[d]); }));
    if (opts.length) c.rot = opts[rng.int(opts.length)];
    else { c.kind = 'empty'; c.rot = 0; }
  }
  // valves: some main straights become valves that start SHUT (open them); leaks: a side branch off a main pipe
  // through a fixed valve that starts OPEN and dead-ends (close it). Not in the bonus round.
  if (!bonus) {
    const straights = cells.filter((c) => c.main && c.kind === 'straight');
    // v222 (Nic: 'lets not always need check valves, and use them as red herrings'): a main-line valve starts shut
    // only some of the time — otherwise it's already open and touching it is a wasted move
    for (let i = 0; i < s.valves && straights.length; i++) { const c = straights.splice(rng.int(straights.length), 1)[0]; c.kind = 'valve'; c.open = true; c.startShut = rng.chance(s.shutChance); }
    for (let i = 0; i < s.leaks; i++) {
      if (!rng.chance(s.leakChance)) continue;
      // a main elbow or straight next to a free cell: give it a third side toward that cell, and put a valve there
      const cand = [];
      for (const c of cells) {
        if (!c.main || !(c.kind === 'straight' || c.kind === 'elbow')) continue;
        for (const d of SIDES) {
          if (sidesOf(c).includes(d)) continue;
          const n = cellAt(b, c.x + STEP[d][0], c.y + STEP[d][1]);
          if (n && !n.main && !b.basins.some((p) => p.x === n.x && p.y === n.y) && !(b.source.x === n.x && b.source.y === n.y)) cand.push([c, d, n]);
        }
      }
      if (!cand.length) break;
      const [c, d, n] = cand[rng.int(cand.length)];
      const pc = pieceFor([...sidesOf(c), d]); Object.assign(c, pc);
      n.kind = 'valve'; n.rot = d === 'N' || d === 'S' ? 0 : 1; n.main = true; n.leak = true; n.open = false; n.startOpen = true; n.fixed = true;
      // the far side of the leak valve must not feed anything (it spills there when open)
      const far = cellAt(b, n.x + STEP[d][0], n.y + STEP[d][1]);
      if (far && !far.main && sidesOf(far).includes(OPP[d])) { far.kind = 'empty'; }
    }
    // red herrings: a few straight decoys (already turned so they face no main pipe) become fixed valves, open or
    // shut at random. Water never reaches them in the answer, so their setting doesn't matter
    const plain = cells.filter((c) => !c.main && c.kind === 'straight');
    for (let i = 0; i < s.herrings && plain.length; i++) { const c = plain.splice(rng.int(plain.length), 1)[0]; c.kind = 'valve'; c.fixed = true; c.herring = true; c.open = rng.chance(0.5); }
  }
  // check the answer really works
  if (!isSolved(b)) return null;
  // rusted pipes (fixed, already right) — never the leak valves' neighbours' only way, keep a few
  for (const c of cells) if (!c.fixed && c.kind !== 'empty' && c.kind !== 'cross' && rng.chance(s.rusted)) c.fixed = true;
  // (a red-herring valve has no 'right' setting: open stays undefined)
  b.solution = cells.map((c) => ({ rot: c.rot, open: c.kind === 'valve' && !c.herring ? !!c.open : undefined }));
  // scramble: every turnable pipe to a random different-looking turn; valves to their wrong setting
  for (const c of cells) {
    if (c.kind === 'valve') { if (c.startShut) c.open = false; if (c.startOpen) c.open = true; delete c.startShut; delete c.startOpen; continue; }
    if (c.fixed || c.kind === 'empty' || c.kind === 'cross') continue;
    const opts = [0, 1, 2, 3].filter((r) => !sameRot(c, r, c.rot));
    if (c.main || rng.chance(0.8)) c.rot = opts[rng.int(opts.length)];
  }
  if (isSolved(b)) return null;
  for (const c of cells) delete c.main;
  return b;
}

export function generateBoard(diff, { bonus = false, seed = (Math.random() * 2 ** 31) | 0 } = {}) {
  const s = settingsFor(diff);
  const rng = makeRng(seed);
  for (let k = 0; k < 200; k++) {
    const b = buildOnce(rng, s, bonus);
    if (b) { b.diff = diff; b.seed = seed; b.moves = 0; b.start = b.cells.map((c) => ({ ...c })); return b; }
  }
  throw new Error('waterworks: could not build a board');
}

// a cell that isn't set the way the answer has it (turn, or valve) — for Hint
export function hintCell(b) {
  for (let i = 0; i < b.cells.length; i++) {
    const c = b.cells[i], s = b.solution[i];
    if (c.kind === 'valve') { if (s.open !== undefined && !!c.open !== !!s.open) return { i, valve: true }; continue; }
    if (c.fixed || c.kind === 'empty') continue;
    if (!sameRot(c, c.rot, s.rot)) return { i, turns: (s.rot - c.rot + 4) % 4 };
  }
  return null;
}

export function nextDifficulty(diff, { restarts, hints, seconds, cells }) {
  const par = 10 + cells * 2.5;
  let d = diff;
  if (!restarts && !hints && seconds < par) d += 0.7;
  else if (!restarts && hints <= 1 && seconds < par * 1.7) d += 0.35;
  else if (restarts >= 2 || hints >= 3 || seconds > par * 3.5) d -= 0.6;
  else if (restarts || hints >= 2 || seconds > par * 2.4) d -= 0.25;
  return Math.max(0, Math.min(10, Math.round(d * 100) / 100));
}
// v210 (Nic: the casino should be where the money is): $3 + $1 a difficulty step, +$2 for a clean solve — $3–$15 (Balance bonus doubles it).
export const CLEAN_BONUS = 2;
export function payoutFor(diff, clean, bonus) { return (Math.round(3 + Math.max(0, Math.min(10, diff))) + (clean ? CLEAN_BONUS : 0)) * (bonus ? 2 : 1); }
