// The Puzzle Parlor (v202): a quiet room off the lobby with three puzzles. Free to play; each solve pays a little
// (the card games stay the real money): Vault Break (v202, doors v204), Chip Stack (v203), Waterworks (v206; it
// replaced v205's Ring Toss). v215 (Nic: 'more casino vibe and less website game… triple-A polish'): a velvet room
// under spotlights, a gold-framed Art Deco marquee, and each puzzle as a gilded cabinet — lit name sign, a glass
// screen with its illustrated key art (parlorArt.js), an amber LED level counter, a payout chip and a glowing PLAY / RESUME button.
import { h, clear } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { parlorArt } from './parlorArt.js';

export const PUZZLES = [
  { id: 'vault', name: 'Vault Break', open: true, acc: '#d0453a', blurb: 'Slide every block out through the door of its own colour.', pays: '$3–$15' },
  { id: 'chips', name: 'Chip Stack', open: true, acc: '#e0ad3c', blurb: 'Fill rows and columns with chips to clear them.', pays: '$3–$15', unit: 'Round' },
  { id: 'water', name: 'Waterworks', open: true, acc: '#3b8de0', blurb: 'Turn the pipes and send water to every basin.', pays: '$3–$15', unit: 'Job' },
];


export function renderPuzzleParlor(root, { onBack, onPlay }) {
  clear(root);
  const screen = h('div', { class: 'select-screen puzzle-parlor' });
  screen.append(h('div', { class: 'pp-room' }, h('i', { class: 'pp-spot s1' }), h('i', { class: 'pp-spot s2' }), h('i', { class: 'pp-spot s3' })));
  screen.append(h('div', { class: 'topbar' },
    h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); onBack(); } }, '‹ Lobby'),
    h('div', { class: 'pp-marquee' },
      h('div', { class: 'pp-sub' }, h('i'), 'Free play', h('i')),
      h('h2', { class: 'pp-title' }, 'The Puzzle Parlor'),
      h('div', { class: 'pp-sub' }, h('i'), 'Every win paid to your bank', h('i'))),
    h('div', { class: 'topbar-bank' }, 'Bank ', h('b', {}, fmt$(bank.state.bank)), ' · ', tierBadge(bank.tier)),
  ));
  const tiles = h('div', { class: 'pp-tiles' }, PUZZLES.map((pz, n) => {
    const prog = pz.open ? bank.puzzle(pz.id) : null;
    const going = prog && (prog.board || prog.game);
    return h('button', { class: 'pp-tile' + (pz.open ? '' : ' soon'), style: `--acc:${pz.acc};animation-delay:${n * 0.09}s;--sweep:${0.45 + n * 0.25}s`, disabled: !pz.open, onClick: () => { audio.play('tap'); onPlay(pz.id); } },
      h('div', { class: 'pp-cab-top' }, h('div', { class: 'pp-name' }, pz.name)),
      h('div', { class: 'pp-screen' }, parlorArt(pz.id), h('i', { class: 'pp-glass' })),
      h('div', { class: 'pp-blurb' }, pz.blurb),
      h('div', { class: 'pp-foot' },
        pz.open ? h('div', { class: 'pp-level' }, h('small', {}, (pz.unit || 'Level').toUpperCase()), String(prog.level).padStart(3, '0')) : null,
        h('div', { class: 'pp-chip', title: 'Pays per solve' }, h('span', {}, pz.pays)),
        h('span', { class: 'pp-play' + (going ? ' resume' : '') }, going ? '▶ RESUME' : '▶ PLAY')),
    );
  }));
  screen.append(tiles);
  root.append(screen);
}
