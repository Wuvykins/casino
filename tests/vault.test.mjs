// Vault Break (v204, colour doors): every generated board, at every difficulty, can be cleared — checked by playing
// the board's own solution forwards (blocks leave the moment they reach their door, frozen blocks can't move)
import { generateBoard, checkSolution, exitDoor, nextDifficulty, payoutFor, greedyMoves, stepTo, isJump } from '../js/core/vault.js';
let bad = 0, n = 0, why = '';
for (let d = 0; d <= 10; d += 1) for (let i = 0; i < 25; i++) {
  const b = generateBoard(d, i * 101 + d * 13, { keepSolution: true }); n++;
  const r = checkSolution(b); if (!r.ok) { bad++; why = `diff ${d} seed ${i}: ${r.why}`; }
  if (b.blocks.some((x) => exitDoor(b, x))) { bad++; why = 'a block starts in its own doorway'; }
}
if (bad) { console.error(`vault: ${bad} of ${n} boards failed — ${why}`); process.exit(1); }
// v224 tricks, each forced on, at a few difficulties: still solvable; traps never usable; portals two-way; par reachable
const fail = (m) => { console.error('vault: ' + m); process.exit(1); };
const ext = (b, horiz) => Math.max(...b.cells.map((q) => q[horiz ? 0 : 1])) + 1;
const seenT = {};
for (const tr of [{ nested: 3 }, { rails: 0.4 }, { portal: true }, { trap: 2 }, { bigCrate: [2, 3] }, { packed: true }, { par: true }, { nested: 2, portal: true, rails: 0.3 }, { bigCrate: [2, 2], packed: true, trap: 1, par: true }]) {
  for (const d of [4, 7, 10]) for (let i = 0; i < 6; i++) {
    const b = generateBoard(d, 777 + i * 31 + d, { keepSolution: true, tricks: tr }); n++;
    const r = checkSolution(b); if (!r.ok) fail(`tricks ${JSON.stringify(tr)} diff ${d}: ${r.why}`);
    for (const t of b.tricks) seenT[t] = (seenT[t] || 0) + 1;
    for (const door of b.doors.filter((x) => x.trap)) for (const blk of b.blocks) {
      if (blk.color !== door.color && blk.inner !== door.color) continue;
      if (ext(blk, door.side === 'T' || door.side === 'B') <= door.len) fail('a trap door fits a block');
    }
    for (const blk of b.blocks) for (const dir of ['U', 'D', 'L', 'R']) {
      const to = stepTo(b, blk, dir); if (!to || !isJump(blk, to)) continue;
      const back = { U: 'D', D: 'U', L: 'R', R: 'L' }[dir];
      const moved = { ...blk, x: to[0], y: to[1] }; const ret = stepTo({ ...b, blocks: b.blocks.map((x) => (x === blk ? moved : x)) }, moved, back);
      if (!ret || ret[0] !== blk.x || ret[1] !== blk.y) fail('a portal is one-way');
    }
    if (b.par) { const g = greedyMoves(b); if (g == null || g > b.par) fail('par out of reach'); }
    if (b.blocks.some((x) => x.rail && !['h', 'v'].includes(x.rail))) fail('odd rail');
  }
}
for (const t of ['nested', 'rails', 'portal', 'trap', 'bigCrate', 'packed', 'par']) if (!seenT[t]) fail(`trick ${t} never came out`);
console.log('vault tricks seen:', JSON.stringify(seenT));
if (!(nextDifficulty(5, { restarts: 0, hints: 0, seconds: 20, blocks: 8 }) > 5)) { console.error('vault: a quick clean solve should raise difficulty'); process.exit(1); }
if (!(nextDifficulty(5, { restarts: 2, hints: 3, seconds: 600, blocks: 8 }) < 5)) { console.error('vault: a struggle should lower difficulty'); process.exit(1); }
if (payoutFor(0, false) !== 3 || payoutFor(10, true) !== 15) { console.error('vault: payouts off'); process.exit(1); }
console.log(`vault: ${n} boards across difficulty 0–10, each cleared by replaying its own solution`);
