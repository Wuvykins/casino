// Waterworks (v206): every generated board is solved by its own recorded answer and starts unsolved; bonus boards end
// with both basins exactly level; difficulty steering and payouts (bonus pays double).
import { generateBoard, flow, isSolved, hintCell, nextDifficulty, payoutFor } from '../js/core/waterworks.js';
const fail = (m) => { console.error('waterworks: ' + m); process.exit(1); };
const solved = (b) => ({ ...b, cells: b.cells.map((c, i) => ({ ...c, rot: b.solution[i].rot, open: b.solution[i].open })) });
let n = 0;
for (let d = 0; d <= 10; d++) for (const bonus of [false, true]) for (let i = 0; i < 15; i++) {
  const b = generateBoard(d, { bonus, seed: i * 131 + d * 7 + (bonus ? 5 : 0) }); n++;
  if (isSolved(b, flow(b))) fail(`diff ${d}${bonus ? ' bonus' : ''}: starts solved`);
  const s = solved(b), f = flow(s);
  if (!isSolved(s, f)) fail(`diff ${d}${bonus ? ' bonus' : ''} #${i}: its own answer doesn't work`);
  if (bonus && (b.basins.length !== 2 || f.basinIn[0] !== f.basinIn[1] || f.spills.length)) fail('bonus not level');
  // the hint always walks to the answer
  const h = { ...b, cells: b.cells.map((c) => ({ ...c })) };
  for (let t = 0; t < 200; t++) { const hc = hintCell(h); if (!hc) break; const c = h.cells[hc.i]; if (hc.valve) c.open = !c.open; else c.rot = (c.rot + hc.turns) % 4; }
  if (!isSolved(h, flow(h))) fail(`diff ${d}: following the hints doesn't solve it`);
}
if (!(nextDifficulty(5, { restarts: 0, hints: 0, seconds: 20, cells: 20 }) > 5) || !(nextDifficulty(5, { restarts: 2, hints: 3, seconds: 900, cells: 20 }) < 5)) fail('difficulty steering');
if (payoutFor(0, false) !== 10 || payoutFor(10, true) !== 45 || payoutFor(10, true, true) !== 90) fail('payouts');
console.log(`waterworks: ${n} boards across difficulty 0–10 (half of them balance bonuses) — each solved by its own answer and by the hints`);
