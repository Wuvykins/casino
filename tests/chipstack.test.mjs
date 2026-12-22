// Chip Stack: rules, scoring, and that difficulty steers the win rate (v203)
import { newGame, place, dealHand, anyMove, handEmpty, SHAPES, spotsFor, fullLines, SIZE, settingsFor, nextDifficulty, payoutFor } from '../js/core/chipstack.js';
import { makeRng } from '../js/core/rng.js';
const fail = (m) => { console.error('chipstack: ' + m); process.exit(1); };
// a full row clears and scores
const g = { diff: 0, target: 999, board: new Array(64).fill(null), tray: [{ shape: 'four', color: 'red' }, { shape: 'four', color: 'blue' }, null], score: 0, streak: 0 };
place(g, 0, 0, 0); const r = place(g, 1, 4, 0);
if (!r || r.lines !== 1 || g.board.some(Boolean) || g.score !== 8 + 80) fail('row clear/score wrong: ' + JSON.stringify({ r, score: g.score }));
// boards never start with a full line; scatter grows with difficulty
for (let d = 0; d <= 10; d++) { const b = newGame(d, d * 7).board; const { rows, cols } = fullLines(b); if (rows.length || cols.length) fail('started with a full line'); if (b.filter(Boolean).length !== settingsFor(d).scatter) fail('scatter count'); }
// a sensible player wins most easy rounds and fewer hard ones
const idx = (x, y) => y * SIZE + x, rng = makeRng(3);
function play(d, seed) { const g = newGame(d, seed); for (let t = 0; t < 500; t++) { if (g.score >= g.target) return true; if (handEmpty(g)) dealHand(g, rng); if (!anyMove(g)) return false; let best = null; g.tray.forEach((p, k) => { if (!p) return; const sh = SHAPES[p.shape]; for (const [x, y] of spotsFor(g.board, sh)) { const b = g.board.slice(); for (const [dx, dy] of sh.cells) b[idx(x + dx, y + dy)] = 1; const { rows, cols } = fullLines(b); const v = (rows.length + cols.length) * 30 - b.filter(Boolean).length * 0.3 - y * 0.01; if (!best || v > best.v) best = { k, x, y, v }; } }); place(g, best.k, best.x, best.y); } return false; }
let easy = 0, hard = 0; for (let i = 0; i < 80; i++) { if (play(0, i)) easy++; if (play(10, i + 500)) hard++; }
if (easy < 60 || hard >= easy) fail(`win rates off: easy ${easy}/80, hard ${hard}/80`);
if (!(nextDifficulty(5, { won: true, score: 1000, target: 1000, shuffles: 0 }) > 5) || !(nextDifficulty(5, { won: false, score: 100, target: 1000, shuffles: 1 }) < 5)) fail('difficulty steering');
if (payoutFor(0, false) !== 10 || payoutFor(10, true) !== 45) fail('payouts');
console.log(`chipstack: rules ok; a simple player wins ${easy}/80 easy rounds and ${hard}/80 of the hardest`);
