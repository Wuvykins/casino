// Slots (v209: TOKENS). Three reels, one payline, six symbols. No cash goes in: each spin costs one slot token, and
// tokens come from winning hold'em tournaments and earning titles (bank.tokens). Nic: the jackpot hits one spin in
// ten. What a spin wins is decided first (PRIZES, by chance) and the reels are then landed on a line that shows it.
// Cash prizes scale with the credit card tier (JACKPOT_BY_TIER) so the jackpot stays worth chasing as the bank grows.
//
//   const m = new Machine({ rng });
//   const r = m.spin(tierId);   // -> { stops: [i,i,i], symbols, kind: 'jackpot'|'win'|'token'|'miss', name, cash, tokenBack }
//
// Symbols (index = position on the symbols art): 0 VH logo, 1 record, 2 amp, 3 seven, 4 lightning bolt, 5 guitar.
export const SYMBOLS = ['vh', 'record', 'amp', 'seven', 'bolt', 'guitar'];
export const SYMBOL_NAMES = { vh: 'Van Halen', record: 'Record', amp: 'Amp', seven: 'Seven', bolt: 'Bolt', guitar: 'Guitar' };

// One reel strip per reel: 24 stops each (the art and the spin animation use them; the odds come from PRIZES).
export const STRIPS = [
  [4, 1, 4, 2, 5, 1, 4, 3, 1, 4, 0, 2, 4, 1, 5, 2, 4, 3, 1, 4, 2, 0, 4, 3],
  [4, 2, 1, 4, 3, 1, 5, 4, 2, 1, 4, 0, 2, 4, 1, 3, 4, 5, 1, 2, 4, 3, 1, 0],
  [1, 4, 2, 4, 1, 3, 4, 2, 5, 1, 4, 0, 4, 1, 3, 4, 0, 2, 1, 4, 5, 3, 4, 1],
];
export const STOPS = STRIPS[0].length;

// The jackpot (three Van Halen logos) by card tier; the smaller lines pay a share of it.
export const JACKPOT_BY_TIER = { 1: 500, 2: 1500, 3: 4000, 4: 10000, 5: 25000 };
export const jackpotFor = (tierId) => JACKPOT_BY_TIER[tierId] || JACKPOT_BY_TIER[1];

// Every prize line, its chance per spin, and what it pays. `test` says which reel lines show it.
const n0 = (s) => s.filter((x) => x === 0).length;
const three = (k) => (s) => s.every((x) => x === k);
export const PRIZES = [
  { id: 'jackpot', name: 'Three Van Halen', chance: 0.10, share: 1, test: three(0), jackpot: true },
  { id: 'guitars', name: 'Three guitars',   chance: 0.02, share: 0.2, test: three(5) },
  { id: 'sevens',  name: 'Three sevens',    chance: 0.03, share: 0.1, test: three(3) },
  { id: 'amps',    name: 'Three amps',      chance: 0.04, share: 0.05, test: three(2) },
  { id: 'token',   name: 'Token back',      chance: 0.12, tokenBack: true, show: 'Three records, three bolts or two Van Halen',
    test: (s) => three(1)(s) || three(4)(s) || n0(s) === 2 },
];
export const MISS_CHANCE = 1 - PRIZES.reduce((a, p) => a + p.chance, 0);   // 0.69

// what a reel line shows
export function classify(symbols) {
  for (const p of PRIZES) if (p.test(symbols)) return p;
  return null;
}
export const cashFor = (prize, tierId) => (prize && prize.share ? Math.round(jackpotFor(tierId) * prize.share) : 0);

// every stop combination, grouped by what it shows (built once)
let GROUPS = null;
function groups() {
  if (GROUPS) return GROUPS;
  GROUPS = { miss: [] }; for (const p of PRIZES) GROUPS[p.id] = [];
  for (let a = 0; a < STOPS; a++) for (let b = 0; b < STOPS; b++) for (let c = 0; c < STOPS; c++) {
    const stops = [a, b, c], p = classify(stops.map((st, i) => STRIPS[i][st]));
    GROUPS[p ? p.id : 'miss'].push(stops);
  }
  return GROUPS;
}

export class Machine {
  constructor({ rng }) { this.rng = rng; }
  // one token's spin: pick the prize, then a reel line that shows it
  spin(tierId) {
    let u = this.rng.next(), prize = null;
    for (const p of PRIZES) { if (u < p.chance) { prize = p; break; } u -= p.chance; }
    const pool = groups()[prize ? prize.id : 'miss'];
    const stops = pool[this.rng.int(pool.length)].slice();
    return this.result(stops, tierId);
  }
  result(stops, tierId) {
    const symbols = stops.map((st, i) => STRIPS[i][st]);
    const prize = classify(symbols);
    const cash = cashFor(prize, tierId);
    return { stops, symbols, name: prize?.name || null, cash, tokenBack: !!prize?.tokenBack, kind: !prize ? 'miss' : prize.jackpot ? 'jackpot' : prize.tokenBack ? 'token' : 'win' };
  }
}
