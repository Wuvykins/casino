// The player's bank account, credit card tier, stats and settings. One save, in localStorage.
import { START_BANK, tierFor, tierById } from '../content/tiers.js';
import { GAME_TITLES } from '../content/titles.js';

const KEY = 'casino.save.v1';

const defaults = () => ({
  version: 1,
  playerName: '',
  bank: START_BANK,
  tierId: 1,
  bailouts: 0,
  createdAt: Date.now(),
  transactions: [],   // { t, type: 'buyin'|'cashout'|'bailout', amount, table, bankAfter }
  stats: { handsPlayed: 0, handsWon: 0, showdownsWon: 0, biggestPot: 0, lifetimeNet: 0, bestHand: '', bestHandScore: 0, tierHistory: [], tourneys: {}, feats: {} },   // tourneys: { tableId: { wins, best } } (v195); feats: milestone counts for the game titles (v197)
  settings: { sound: true, voices: true, autoDeal: true, aiSpeed: 1, showTips: true },
  atTable: null,      // { tableId, stack, opponents:[ids] } snapshot so a reload doesn't lose chips; with `game` + `state` it can be resumed (v167)
  tourney: null,      // a hold'em tournament in progress, saved before every hand so it can be resumed (see HoldemTable.saveTourney)
  tokens: null,       // slot machine tokens (v209): one per tournament win and per title earned; null = not set up yet
});
export const STARTER_TOKENS = 3;
// a save from before tokens (v209): 3 to start, plus one for every tournament already won and every title already
// earned (not Jackpot Joe — the slots themselves don't make tokens)
function backdatedTokens(stats = {}) {
  let n = STARTER_TOKENS;
  for (const r of Object.values(stats.tourneys || {})) n += r.wins || 0;
  for (const g of GAME_TITLES) if (g.feat !== 'jackpots') n += Math.floor((stats.feats?.[g.feat] || 0) / g.per);
  return n;
}

export const bank = {
  state: null,
  listeners: new Set(),

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      this.state = raw ? { ...defaults(), ...JSON.parse(raw) } : defaults();
      this.state.settings = { ...defaults().settings, ...(this.state.settings || {}) };
      this.state.stats = { ...defaults().stats, ...(this.state.stats || {}) };
    } catch { this.state = defaults(); }
    if (typeof this.state.tokens !== 'number') this.state.tokens = backdatedTokens(this.state.stats);
    // If the app closed while sitting at a table, the chips go back to the bank — unless the table saved enough to
    // pick the game back up (atTable.game), in which case the launch screen offers to continue (app.offerResume).
    if (this.state.atTable?.game && this.state.atTable.stack > 0) { this.save(); return this.state; }
    if (this.state.atTable && this.state.atTable.stack > 0) {
      this.state.bank += this.state.atTable.stack;
      this.log('cashout', this.state.atTable.stack, this.state.atTable.tableId + ' (restored)');
      this.reevaluateTier();
    }
    this.state.atTable = null;
    this.save();
    return this.state;
  },
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch { /* private mode etc. */ }
    for (const fn of this.listeners) fn(this.state);
  },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  reset() { this.state = defaults(); this.state.tokens = STARTER_TOKENS; this.save(); },
  exportJSON() { return JSON.stringify(this.state, null, 2); },
  importJSON(text) { const s = JSON.parse(text); if (typeof s.bank !== 'number') throw new Error('not a save file'); this.state = { ...defaults(), ...s }; this.save(); },

  get tier() { return tierById(this.state.tierId); },
  get isBroke() { return this.state.bank <= 0; },

  log(type, amount, table) {
    this.state.transactions.unshift({ t: Date.now(), type, amount, table, bankAfter: this.state.bank });
    if (this.state.transactions.length > 60) this.state.transactions.length = 60;
  },

  // Sitting down: money leaves the bank. Tier is NOT re-evaluated here — only when you cash out.
  buyIn(amount, tableId) {
    if (amount > this.state.bank) throw new Error('not enough in the bank');
    this.state.bank -= amount;
    this.log('buyin', -amount, tableId);
    this.save();
  },
  // Leaving (or reload recovery): chips return to the bank and the card is re-evaluated, up or down.
  cashOut(amount, tableId) {
    this.state.bank += amount;
    if (amount) this.log('cashout', amount, tableId);   // a tournament bust cashes out nothing: no statement line
    const change = this.reevaluateTier();
    this.state.atTable = null;
    this.save();
    return change;
  },
  // money won outside a table (the Puzzle Parlor, v202): straight into the bank, one statement line
  award(amount, label) {
    if (!amount) return null;
    this.state.bank += amount;
    this.log('win', amount, label);
    const change = this.reevaluateTier();
    this.save();
    return change;
  },
  // slot tokens (v209)
  addTokens(n) { this.state.tokens = Math.max(0, (this.state.tokens || 0) + n); this.save(); return this.state.tokens; },
  useToken() { if (!(this.state.tokens > 0)) return false; this.state.tokens--; this.save(); return true; },
  // Puzzle Parlor progress per puzzle: { level, diff, board, … } (v202)
  puzzle(id) { const p = this.state.puzzles || (this.state.puzzles = {}); return p[id] || (p[id] = { level: 1, diff: 1 }); },
  reevaluateTier() {
    const old = this.tier;
    const now = tierFor(this.state.bank);
    if (now.id !== old.id) {
      this.state.tierId = now.id;
      this.state.stats.tierHistory.push({ t: Date.now(), from: old.id, to: now.id });
      return { from: old, to: now, up: now.id > old.id };
    }
    return null;
  },
  // Ken's mercy.
  bailout() {
    this.state.bank += START_BANK;
    this.state.bailouts++;
    this.log('bailout', START_BANK, 'Ken');
    const change = this.reevaluateTier();
    this.save();
    return { amount: START_BANK, change };
  },

  setAtTable(snapshot) { this.state.atTable = snapshot; this.save(); },
  // a resumable table the player chose not to go back to: its chips return to the bank now
  settleAtTable() {
    const a = this.state.atTable; if (!a) return null;
    this.state.atTable = null;
    if (!(a.stack > 0)) { this.save(); return null; }
    return this.cashOut(a.stack, a.tableId + ' (left)');
  },
  setTourney(snapshot) { this.state.tourney = snapshot; this.save(); },
  setName(name) { this.state.playerName = name.trim().slice(0, 18); this.save(); },
  setSetting(k, v) { this.state.settings[k] = v; this.save(); },

  // a finished tournament: wins count toward its title; best is your best finish there (1 = won)
  recordTourney(tableId, place) {
    const all = this.state.stats.tourneys || (this.state.stats.tourneys = {});
    const r = all[tableId] || (all[tableId] = { wins: 0, best: 0 });
    if (place === 1) r.wins++;
    if (!r.best || place < r.best) r.best = place;
    this.save();
    return r;
  },
  // one more of a milestone (a blackjack, a skunk…): returns { before, after } so the caller can tell if a title was just earned
  addFeat(key) {
    const f = this.state.stats.feats || (this.state.stats.feats = {});
    const before = f[key] || 0; f[key] = before + 1; this.save();
    return { before, after: before + 1 };
  },
  tourneyRecord(tableId) { return this.state.stats.tourneys?.[tableId] || null; },

  recordHand({ won, showdown, pot, net, handName, handScore }) {
    const s = this.state.stats;
    s.handsPlayed++;
    if (won) s.handsWon++;
    if (won && showdown) s.showdownsWon++;
    if (won && pot > s.biggestPot) s.biggestPot = pot;
    s.lifetimeNet += net;
    if (handScore && handScore > (s.bestHandScore || 0)) { s.bestHandScore = handScore; s.bestHand = handName; }
    this.save();
  },
};

export const fmt$ = (n) => {
  const neg = n < 0; n = Math.abs(Math.round(n));
  return (neg ? '-$' : '$') + n.toLocaleString('en-US');
};
