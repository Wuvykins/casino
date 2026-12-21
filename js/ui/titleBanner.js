// Count a milestone and, if it just earned a game title, slide a small gold banner in at the top for a few seconds
// (v197). It never blocks the game and needs no tap.
import { h } from './dom.js';
import { bank } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { titleFor } from '../content/titles.js';

export function earnFeat(key) {
  const g = titleFor(key);
  const { before, after } = bank.addFeat(key);
  if (!g) return false;
  const was = Math.floor(before / g.per), now = Math.floor(after / g.per);
  if (now > was) { titleBanner(now > 1 ? `${g.name} ×${now}` : g.name, now > 1); return true; }
  return false;
}

// banners take turns: one at a time, the next slides in after the last one has gone
let queue = Promise.resolve();
export function titleBanner(name, repeat = false) {
  queue = queue.then(() => new Promise((done) => {
    const el = h('div', { class: 'title-banner' }, h('span', { class: 'tb-cup' }, '🏆'), h('span', {}, repeat ? 'Title: ' : 'New title: ', h('b', {}, name)));
    document.body.append(el);
    audio.play('win', { volume: 0.6 });
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => { el.remove(); done(); }, 450); }, 3800);
  }));
}
