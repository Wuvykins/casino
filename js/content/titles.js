// Titles (v195 tournaments, v197 the other games). Cosmetic only: no money, no AI change. Counting starts from the
// version each was added in. A title's count is how many times you've earned it; 0 = still locked.
//   kind 'tourney' — win that tournament (bank.stats.tourneys[tableId].wins)
//   kind 'feat'    — a milestone counted in bank.stats.feats[feat]; every `per` of them is one more ×
import { HOLDEM_TABLES } from './tables.js';

export const GAME_TITLES = [
  { id: 'natural',  name: 'The Natural',  game: 'Blackjack', feat: 'naturals', per: 21, how: 'Get 21 blackjacks' },
  { id: 'skunk',    name: 'Skunk Hunter', game: 'Cribbage',  feat: 'skunks',   per: 1,  how: 'Skunk an opponent' },
  { id: 'hothand',  name: 'Hot Hand',     game: 'Farkle',    feat: 'bigTurns', per: 1,  how: 'Bank 2,000+ points in one turn' },
  { id: 'jackpot',  name: 'Jackpot Joe',  game: 'Slots',     feat: 'jackpots', per: 1,  how: 'Hit the jackpot' },
  { id: 'pottaker', name: 'Pot Taker',    game: "Hold'em",   feat: 'bigPots',  per: 1,  how: 'Win a pot of 100 big blinds or more at a cash table' },
];

// every title, tournaments first, with its current count
export function allTitles(stats = {}) {
  const tourneys = HOLDEM_TABLES.filter((t) => t.mode === 'tourney').map((t) => ({
    id: t.id, name: t.title, game: t.name, how: `Win ${t.name}`,
    count: stats.tourneys?.[t.id]?.wins || 0, best: stats.tourneys?.[t.id]?.best || 0,
  }));
  const feats = GAME_TITLES.map((g) => {
    const n = stats.feats?.[g.feat] || 0;
    const count = Math.floor(n / g.per);
    const progress = g.per > 1 && count === 0 ? `${n} of ${g.per}` : null;
    return { id: g.id, name: g.name, game: g.game, how: g.how, count, progress };
  });
  return [...tourneys, ...feats];
}

export const titleFor = (feat) => GAME_TITLES.find((g) => g.feat === feat);
