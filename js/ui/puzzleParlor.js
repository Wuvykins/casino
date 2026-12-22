// The Puzzle Parlor (v202): a quiet room off the lobby with three puzzles. Free to play; each solve pays a little
// (the card games stay the real money): Vault Break (v202, doors v204), Chip Stack (v203), Waterworks (v206; it
// replaced v205's Ring Toss).
import { h, clear } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';

export const PUZZLES = [
  { id: 'vault', name: 'Vault Break', open: true, blurb: 'Drag each block to the door of its own colour. Mind the ice and the crates.', pays: 'Pays $10–$45 a vault' },
  { id: 'chips', name: 'Chip Stack', open: true, blurb: 'Drag the shapes onto the board. Fill rows and columns to clear them.', pays: 'Pays $10–$45 a round', unit: 'Round' },
  { id: 'water', name: 'Waterworks', open: true, blurb: 'Turn the pipes to get water to every basin. Every 6th job is a double-pay balance bonus.', pays: 'Pays $10–$45 a job', unit: 'Job' },
];

// a little drawing of each puzzle for its tile (CSS only, no art files)
function miniArt(id) {
  if (id === 'vault') return h('div', { class: 'pz-art vault-art' },
    h('i', { class: 'red h', style: { left: '8%', top: '12%', width: '52%' } }),
    h('i', { class: 'blue v', style: { left: '66%', top: '10%', height: '56%' } }),
    h('i', { class: 'gold h', style: { left: '20%', top: '46%', width: '40%' } }),
    h('i', { class: 'green v', style: { left: '8%', top: '40%', height: '50%' } }),
    h('i', { class: 'crate', style: { left: '44%', top: '70%' } }),
    h('i', { class: 'purple h ice', style: { left: '60%', top: '74%', width: '34%' } }));
  if (id === 'chips') return h('div', { class: 'pz-art chips-art' }, ...Array.from({ length: 16 }, (_, i) => h('i', { class: [0, 1, 4, 5, 6, 10, 14, 15].includes(i) ? 'on' : '' })));
  // Waterworks: a little run of brass pipe with water in it, ending in a basin
  return h('div', { class: 'pz-art water-art' }, h('i', { class: 'p1' }), h('i', { class: 'p2' }), h('i', { class: 'p3' }), h('i', { class: 'bowl' }));
}

export function renderPuzzleParlor(root, { onBack, onPlay }) {
  clear(root);
  const screen = h('div', { class: 'select-screen puzzle-parlor' });
  screen.append(h('div', { class: 'topbar' },
    h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); onBack(); } }, '‹ Lobby'),
    h('h2', {}, 'The Puzzle Parlor'),
    h('div', { class: 'topbar-bank' }, 'Bank ', h('b', {}, fmt$(bank.state.bank)), ' · ', tierBadge(bank.tier)),
  ));
  screen.append(h('div', { class: 'pp-intro' }, 'Free to play. Every puzzle you solve pays a little — the tougher it gets, the more it pays.'));
  const tiles = h('div', { class: 'pp-tiles' }, PUZZLES.map((pz) => {
    const prog = pz.open ? bank.puzzle(pz.id) : null;
    return h('button', { class: 'pp-tile' + (pz.open ? '' : ' soon'), disabled: !pz.open, onClick: () => { audio.play('tap'); onPlay(pz.id); } },
      miniArt(pz.id),
      h('div', { class: 'pp-name' }, pz.name),
      h('div', { class: 'pp-blurb' }, pz.blurb),
      h('div', { class: 'pp-foot' }, pz.open ? h('span', { class: 'pp-level' }, `${pz.unit || 'Level'} ${prog.level}` + (prog.board || prog.game ? ' · in progress' : '')) : null, h('span', { class: 'pp-pays' }, pz.pays)),
    );
  }));
  screen.append(tiles);
  root.append(screen);
}
