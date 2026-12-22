// Ring Toss (v205): every generated board clears by replaying its own recorded solution; the turn allowance is
// always enough for the near-best solution found; nothing starts unhooked; hooks never form when turning.
import { generateBoard, checkSolution, fewestTaps, hooksOf, hookCount, canTurn, turn, nextDifficulty, payoutFor } from '../js/core/ringtoss.js';
const fail = (m) => { console.error('ringtoss: ' + m); process.exit(1); };
let n = 0;
for (let d = 0; d <= 10; d++) for (let i = 0; i < 12; i++) {
  const b = generateBoard(d, i * 97 + d, { keepSolution: true }); n++;
  const r = checkSolution(b); if (!r.ok) fail(`diff ${d} seed ${i}: ${r.why}`);
  if (b.pieces.some((p) => !hooksOf(b, p).length)) fail('a piece starts unhooked');
  const f = fewestTaps(b, { budget: 25000, weight: 3 }); if (!f || f.taps > b.allow) fail(`diff ${d}: allowance ${b.allow} below a found solution`);
  // turning never adds hooks
  const c = { ...b, pieces: b.pieces.map((q) => ({ ...q })) };
  for (let t = 0; t < 30; t++) { const live = c.pieces.filter((p) => !p.gone && canTurn(c, p)); if (!live.length) break; const before = hookCount(c); turn(c, live[t % live.length]); if (hookCount(c) > before) fail('a turn made a new hook'); }
}
if (!(nextDifficulty(5, { restarts: 0, hints: 0, seconds: 20, pieces: 8 }) > 5) || !(nextDifficulty(5, { restarts: 2, hints: 3, seconds: 600, pieces: 8 }) < 5)) fail('difficulty steering');
if (payoutFor(0, false) !== 10 || payoutFor(10, true) !== 45) fail('payouts');
console.log(`ringtoss: ${n} boards across difficulty 0–10 — each clears with its own solution, within its turn allowance`);
