// Slots (v209, tokens): the jackpot comes up one spin in ten, every prize's reel line really shows that prize, and the
// cash prizes grow with the card tier.
import assert from 'node:assert/strict';
import { Machine, PRIZES, MISS_CHANCE, classify, jackpotFor, STRIPS, STOPS } from '../js/core/slots.js';
import { makeRng } from '../js/core/rng.js';
let passed = 0; const test = (n, f) => { f(); passed++; console.log('  ok', n); };
console.log('slots');
test('every strip has 24 stops; the chances add up', () => {
  STRIPS.forEach((s) => assert.equal(s.length, STOPS));
  assert.ok(Math.abs(MISS_CHANCE - 0.69) < 1e-9);
});
test('about one spin in ten is the jackpot, and what lands matches what pays', () => {
  const m = new Machine({ rng: makeRng(7) }); const N = 20000; const count = {};
  for (let i = 0; i < N; i++) {
    const r = m.spin(3); count[r.kind] = (count[r.kind] || 0) + 1;
    const p = classify(r.symbols);
    assert.equal(r.kind, !p ? 'miss' : p.jackpot ? 'jackpot' : p.tokenBack ? 'token' : 'win');
    if (r.kind === 'jackpot') assert.equal(r.cash, jackpotFor(3));
    if (r.kind === 'miss' || r.kind === 'token') assert.equal(r.cash, 0);
  }
  const jack = count.jackpot / N; console.log(`     jackpot ${(jack * 100).toFixed(1)}%, token back ${(count.token / N * 100).toFixed(1)}%, cash line ${(count.win / N * 100).toFixed(1)}%, nothing ${(count.miss / N * 100).toFixed(1)}%`);
  assert.ok(jack > 0.09 && jack < 0.11);
});
test('the jackpot grows with the card', () => {
  for (let t = 2; t <= 5; t++) assert.ok(jackpotFor(t) > jackpotFor(t - 1));
  assert.equal(PRIZES[0].id, 'jackpot');
});
console.log(`\n${passed} tests passed`);
