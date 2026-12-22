// Vault Break (v204, colour doors): every generated board, at every difficulty, can be cleared — checked by playing
// the board's own solution forwards (blocks leave the moment they reach their door, frozen blocks can't move)
import { generateBoard, checkSolution, exitDoor, nextDifficulty, payoutFor } from '../js/core/vault.js';
let bad = 0, n = 0, why = '';
for (let d = 0; d <= 10; d += 1) for (let i = 0; i < 25; i++) {
  const b = generateBoard(d, i * 101 + d * 13, { keepSolution: true }); n++;
  const r = checkSolution(b); if (!r.ok) { bad++; why = `diff ${d} seed ${i}: ${r.why}`; }
  if (b.blocks.some((x) => exitDoor(b, x))) { bad++; why = 'a block starts in its own doorway'; }
}
if (bad) { console.error(`vault: ${bad} of ${n} boards failed — ${why}`); process.exit(1); }
if (!(nextDifficulty(5, { restarts: 0, hints: 0, seconds: 20, blocks: 8 }) > 5)) { console.error('vault: a quick clean solve should raise difficulty'); process.exit(1); }
if (!(nextDifficulty(5, { restarts: 2, hints: 3, seconds: 600, blocks: 8 }) < 5)) { console.error('vault: a struggle should lower difficulty'); process.exit(1); }
if (payoutFor(0, false) !== 10 || payoutFor(10, true) !== 45) { console.error('vault: payouts off'); process.exit(1); }
console.log(`vault: ${n} boards across difficulty 0–10, each cleared by replaying its own solution`);
