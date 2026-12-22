// Vault Break: every generated board, at every difficulty, can be cleared (v202)
import { generateBoard, solveInfo, nextDifficulty, payoutFor } from '../js/core/vault.js';
let bad = 0, n = 0;
for (let d = 0; d <= 10; d += 0.5) for (let i = 0; i < 40; i++) { const b = generateBoard(d, i * 101 + Math.round(d * 10)); n++; if (!solveInfo(b).solvable || b.bars.length < 5) bad++; }
if (bad) { console.error(`vault: ${bad} of ${n} boards unsolvable`); process.exit(1); }
if (!(nextDifficulty(5, { mistakes: 0, hints: 0, seconds: 10, bars: 12 }) > 5)) { console.error('vault: a quick clean solve should raise difficulty'); process.exit(1); }
if (!(nextDifficulty(5, { mistakes: 8, hints: 2, seconds: 300, bars: 12 }) < 5)) { console.error('vault: a struggle should lower difficulty'); process.exit(1); }
if (payoutFor(0, false) !== 10 || payoutFor(10, true) !== 45) { console.error('vault: payouts off'); process.exit(1); }
console.log(`vault: ${n} boards across difficulty 0–10, all solvable; difficulty and pay behave`);
