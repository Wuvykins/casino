// Count a milestone and, if it just earned a game title, slide a small gold banner in at the top for a few seconds
// (v197). It never blocks the game and needs no tap. Every title earned (except Jackpot Joe, which the slots
// themselves give) is also worth a slot token (v209), announced the same way.
import { h } from './dom.js';
import { bank } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { titleFor } from '../content/titles.js';

export function earnFeat(key) {
  const g = titleFor(key);
  if (g?.once && (bank.state.stats.feats?.[key] || 0) >= g.per) return false;   // a one-time title already won (v218)
  const { before, after } = bank.addFeat(key);
  if (!g) return false;
  const was = Math.floor(before / g.per), now = Math.floor(after / g.per);
  if (now > was) {
    titleBanner(now > 1 ? `${g.name} ×${now}` : g.name, now > 1);
    if (key !== 'jackpots') earnToken();
    return true;
  }
  return false;
}

// a slot token: into the save at once, the banner when its turn comes
export function earnToken(n = 1) {
  const total = bank.addTokens(n);
  queueBanner('🎰', [n > 1 ? `+${n} slot tokens` : '+1 slot token', h('span', { class: 'tb-sub' }, ` · ${total} to spend on the slots`)]);
}

// banners take turns: one at a time, the next slides in after the last one has gone
let queue = Promise.resolve();
export function titleBanner(name, repeat = false) {
  queueBanner('🏆', [repeat ? 'Title: ' : 'New title: ', h('b', {}, name)]);
}
function queueBanner(icon, content) {
  queue = queue.then(() => new Promise((done) => {
    const el = h('div', { class: 'title-banner' }, h('span', { class: 'tb-cup' }, icon), h('span', {}, ...content));
    document.body.append(el);
    audio.play('win', { volume: 0.6 });
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => { el.remove(); done(); }, 450); }, 3800);
  }));
}
