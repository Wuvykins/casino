// Lobby (casino floor), bank statement, Ken, settings.
import { h, clear, modal, toast, sleep, append } from './dom.js';
import { creditCardEl, portraitEl } from './components.js';
import { bank, fmt$ } from '../core/bank.js';
import { assets } from '../core/assets.js';
import { audio, music } from '../core/audio.js';
import { TIERS, nextTier } from '../content/tiers.js';
import { cheapestBuyIn } from '../content/tables.js';
import { allTitles } from '../content/titles.js';
import { BANKER } from '../content/characters.js';
import { pickLine } from '../content/lines.js';
import { LOBBY_HOTSPOTS, SHOW_HOTSPOT_GUIDES } from '../content/lobby.js';
import { VERSION } from '../version.js';
import { START_BANK } from '../content/tiers.js';

// Lifetime winnings (v201): everything you have — the bank plus chips still at a saved table — minus every dollar Ken
// has handed you (the first $1,000 and each bailout). Worked out fresh each time, so it counts everything: tournament
// prizes and entry fees included, which the old hand-by-hand tally (stats.lifetimeNet) never saw.
const lifetimeNet = (s) => s.bank + (s.atTable?.stack || 0) - START_BANK * (1 + (s.bailouts || 0));

const GAMES = [
  { id: 'holdem', name: "Texas Hold'em", sub: 'Limit & No-Limit', open: true, icon: '♠' },
  { id: 'blackjack', name: 'Blackjack', sub: '6 decks · 3 to 2', open: true, icon: '21' },
  { id: 'slots', name: 'Slots', sub: 'Van Halen · Hot for Jackpot · plays on tokens', open: true, icon: '7' },
  { id: 'farkle', name: 'Farkle', sub: 'First to 5,000', open: true, icon: '⚄' },
  { id: 'cribbage', name: 'Cribbage', sub: 'First to 121', open: true, icon: '15' },
  { id: 'puzzles', name: 'Puzzle Parlor', sub: 'Free puzzles that pay a little', open: true, icon: '🧩', free: true },
];

export function renderLobby(root, { onEnter }) {
  clear(root);
  const s = bank.state;
  const tier = bank.tier;
  const floor = h('div', { class: 'lobby' });
  const hasFloorArt = assets.bg(floor, 'lobby.floor');
  const broke = s.bank < cheapestBuyIn();
  // a tap that skipped the intro (or a quick double tap) can land on the floor as it appears — the Puzzle Parlor plaque
  // sits right in the middle — so that doorway ignores taps for a moment after the lobby shows (v202)
  const shownAt = Date.now();

  const header = h('div', { class: 'lobby-header' },
    h('div', { class: 'lobby-title' }, h('h1', {}, 'The Casino'), h('div', { class: 'welcome' }, `Welcome back, ${s.playerName || 'friend'}.`)),
    h('button', { class: 'bankcard', onClick: () => { audio.play('tap'); showBank(root, { onEnter }); } },
      creditCardEl(tier, s.playerName, { size: 'sm' }),
      h('div', { class: 'bank-balance' }, h('div', { class: 'label' }, 'Bank'), h('div', { class: 'amount' }, fmt$(s.bank)), h('div', { class: 'tokens' }, `🎰 ${s.tokens || 0} slot token${s.tokens === 1 ? '' : 's'}`)),
    ),
  );

  if (hasFloorArt) {
    // Your painted floor: the game areas are tappable regions laid over the picture.
    floor.classList.add('art');
    if (SHOW_HOTSPOT_GUIDES) floor.classList.add('guides');
    const spots = h('div', { class: 'hotspots' });
    for (const [id, r] of Object.entries(LOBBY_HOTSPOTS)) {
      const g = GAMES.find((x) => x.id === id);
      const isCashier = id === 'cashier';
      const open = isCashier || g?.open;
      spots.append(h('button', {
        class: 'hotspot' + (open ? '' : ' closed') + (broke && g?.open && !g.free ? ' broke' : '') + (id === 'puzzles' ? ' parlor' : ''), 'data-game': id, title: isCashier ? 'Cashier' : g.name,
        style: { left: r.x + '%', top: r.y + '%', width: r.w + '%', height: r.h + '%' },
        disabled: !open,
        onClick: () => { if (id === 'puzzles' && Date.now() - shownAt < 700) return; audio.play('tap'); if (isCashier) showBank(root, { onEnter }); else onEnter(id); },
      }, id === 'puzzles'   // not in the painting: a spiral stair going down through the compass rose (v211), with a sign
        ? parlorStairs()
        : isCashier || !open || (broke && !g?.free)   // open games speak for themselves (the signs are in the painting); labels only where they add something
        ? h('span', { class: 'hs-label' }, isCashier ? (broke ? 'Cashier · ask Ken' : 'Cashier') : broke && g.open ? `${g.name} · need money` : `${g.name} · soon`)
        : null));
    }
    const footer = h('div', { class: 'lobby-footer' },
      broke ? h('button', { class: 'btn primary ken-btn', onClick: () => askKen(root, { onEnter }) }, 'Ask Ken for money') : null,
      radioWidget(root, { onEnter }),
      settingsButton(() => showSettings(root, { onEnter })),
    );
    floor.append(header, spots, footer);
    root.append(floor);
    return;
  }

  const doors = h('div', { class: 'doors' }, GAMES.map((g) => {
    const door = h('button', { class: 'door' + (g.open ? '' : ' closed') + (broke && g.open && !g.free ? ' broke' : ''), disabled: !g.open, onClick: () => { audio.play('tap'); onEnter(g.id); } },
      h('div', { class: 'door-icon' }, g.icon),
      h('div', { class: 'door-name' }, g.name),
      h('div', { class: 'door-sub' }, broke && g.open && !g.free ? 'You need money to play' : g.sub),
    );
    assets.bg(door, 'lobby.door.' + g.id);
    return door;
  }));

  const footer = h('div', { class: 'lobby-footer' },
    broke ? h('button', { class: 'btn primary ken-btn', onClick: () => askKen(root, { onEnter }) }, 'Ask Ken for money') : null,
    h('button', { class: 'btn ghost', onClick: () => { audio.play('tap'); showBank(root, { onEnter }); } }, 'Bank statement'),
    radioWidget(root, { onEnter }),
    settingsButton(() => showSettings(root, { onEnter })),
  );
  floor.append(header, doors, footer);
  root.append(floor);
}

// small gold icons for the lobby bars (paths on a 24-grid; the gear is Material's, Apache-2.0)
const ICONS = {
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  play: 'M7 4l13 8-13 8z',
  skip: 'M4 5l9 7-9 7zM12 5l7 7-7 7zM19 5h2v14h-2z',
  list: 'M3 6h3v3H3zM8 6.5h13v2H8zM3 10.5h3v3H3zM8 11h13v2H8zM3 15h3v3H3zM8 15.5h13v2H8z',
  gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  notes: 'M9 3v10.55A4 4 0 1 0 11 17V7h8v6.55A4 4 0 1 0 21 17V3z',
  exit: 'M4 3h9a1 1 0 0 1 1 1v3h-2V5H5v14h7v-2h2v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm12.3 5.3 1.4-1.4L22.4 12l-4.7 5.1-1.4-1.4L18.6 13H9v-2h9.6z',
};
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  // the notes' visible shape sits at x 3–23 of the grid: shift the viewBox so the SHAPE is centred, not its box
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', name === 'notes' ? '1 0 24 24' : '0 0 24 24');
  svg.setAttribute('class', 'ico ico-' + name); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path'); path.setAttribute('d', ICONS[name]); svg.append(path);
  return svg;
}

// The big green-and-gold Settings button (lobby); the tables use the round .gear-btn in the same style.
export function settingsButton(onClick) {
  return h('button', { class: 'btn settings-btn', onClick: () => { audio.play('tap'); onClick(); } }, icon('gear'), 'Settings');
}

// Casino Radio: what's playing, pause, skip, the Setlist. Sits in the lobby footer; refreshes itself while on screen.
export function radioWidget(root, ctx) {
  const titleText = h('span', { class: 'radio-title-text' }, ''), title = h('div', { class: 'radio-title' }, titleText), artist = h('div', { class: 'radio-artist' }, '');
  const pause = h('button', { class: 'radio-btn', title: 'Pause / play', onClick: () => { audio.play('tap'); if (!music.toggle()) toast('Music is off — turn it on under Casino Radio'); setTimeout(refresh, 350); } }, icon('pause'));
  const skip = h('button', { class: 'radio-btn', title: 'Next song', onClick: () => { audio.play('tap'); if (!music.skip()) toast('Music is off'); setTimeout(refresh, 400); } }, icon('skip'));
  const setlist = h('button', { class: 'radio-btn wide', onClick: () => { audio.play('tap'); showSetlist().then(refresh); } }, icon('list'), h('span', {}, 'Songs'));
  const head = h('button', { class: 'radio-head', onClick: () => { audio.play('tap'); showRadio(root, ctx).then(refresh); } }, icon('notes'), h('span', { class: 'label' }, 'Casino Radio'), h('span', { class: 'chev' }, '⌄'));
  const el = h('div', { class: 'radio' }, h('div', { class: 'radio-left' }, head, h('div', { class: 'radio-now' }, title, artist)), h('div', { class: 'radio-controls' }, pause, skip, setlist));
  let mounted = false;
  const refresh = () => {
    if (el.isConnected) mounted = true; else if (mounted) { clearInterval(timer); return; }   // stop polling once the lobby is torn down (not before it's on screen)
    const songs = music.songs, cur = songs.find((x) => x.playing);
    const off = !audio.musicEnabled;
    let t = '', a = '';
    if (off) { t = 'Music is off'; a = 'tap Casino Radio to turn it on'; }
    else if (cur) { t = cur.title; a = cur.artist || ''; if (music.paused) a = a ? a + ' · paused' : 'paused'; }
    else if (!songs.length) { t = 'No songs'; a = 'assets/music is empty'; }
    else if (!songs.some((x) => x.on)) { t = 'Quiet on the floor'; a = 'every song is off in the Music Library'; }
    // between songs: the title area simply sits empty (Nic's mockup); the bar keeps its width and the buttons stay put
    if (titleText.textContent !== t) {
      titleText.textContent = t; title.classList.remove('scroll'); titleText.style.removeProperty('--shift');
      requestAnimationFrame(() => {                                   // a long title slowly scrolls back and forth inside its area
        const over = titleText.scrollWidth - title.clientWidth;
        if (over > 4) { titleText.style.setProperty('--shift', -(over + 8) + 'px'); titleText.style.setProperty('--secs', Math.max(8, over / 18 + 6) + 's'); title.classList.add('scroll'); }
      });
    }
    artist.textContent = a;
    const want = music.playing ? 'pause' : 'play'; if (!pause.querySelector('.ico-' + want)) { clear(pause); pause.append(icon(want)); }
    el.classList.toggle('off', off);
  };
  const timer = setInterval(refresh, 800);
  refresh();
  return el;
}

// Casino Radio is a page of the Settings panel (same box, no stacking): Back returns to Settings, Done closes.
export const showRadio = (root, ctx, opts = {}) => showSettings(root, ctx, { ...opts, page: 'radio' });

// The little ♫ button that sits beside a table's gear and opens Casino Radio straight away.
export function noteButton(root) {
  return h('button', { class: 'note-btn', title: 'Casino Radio', onClick: () => { audio.play('tap'); showRadio(root, {}, { atTable: true }); } }, icon('notes'));
}

export function showBank(root, ctx) {
  const s = bank.state;
  const tier = bank.tier;
  const next = nextTier(tier);
  const broke = s.bank < cheapestBuyIn();
  const progress = next ? Math.min(1, s.bank / next.min) : 1;
  const st = s.stats;
  modal({
    title: 'Bank statement', className: 'wide', dismissable: true,
    body: (el, close) => {
      el.append(
        h('div', { class: 'bank-top' },
          creditCardEl(tier, s.playerName, { size: 'md' }),
          h('div', { class: 'bank-info' },
            h('div', { class: 'big' }, fmt$(s.bank)),
            h('div', { class: 'muted' }, `${tier.name} card`),
            next
              ? h('div', { class: 'progress' }, h('div', { class: 'bar' }, h('div', { class: 'fill', style: { width: (progress * 100).toFixed(1) + '%' } })), h('div', { class: 'muted small' }, `${fmt$(next.min - s.bank)} more in the bank for a ${next.name} card`))
              : h('div', { class: 'muted small' }, 'Top tier. Nothing left to prove.'),
            broke ? h('button', { class: 'btn primary', onClick: () => { close(); askKen(root, ctx); } }, 'Ask Ken for money') : null,
          ),
        ),
        h('div', { class: 'tiers-row' }, TIERS.map((t) => h('div', { class: 'tier-pill' + (t.id === tier.id ? ' current' : '') + (t.id < tier.id ? ' done' : '') }, h('b', {}, t.name), h('span', {}, fmt$(t.min) + '+')))),
        h('div', { class: 'stats-grid' },
          stat('Hands played', st.handsPlayed), stat('Hands won', st.handsWon),
          stat('Biggest pot', fmt$(st.biggestPot)), stat('Lifetime', fmt$(lifetimeNet(s))),
          stat('Best hand', st.bestHand || '—'), stat('Bailouts from Ken', s.bailouts),
        ),
        // titles (v195 tournaments, v197 every game): only the ones you've earned show, in gold with their count; the
        // rest wait behind one small 'N more to earn ›' pill that opens them in place
        h('h3', {}, 'Titles'),
        (() => {
          const all = allTitles(st);
          const won = all.filter((t) => t.count > 0), locked = all.filter((t) => !t.count);
          const row = h('div', { class: 'titles-row' });
          for (const t of won) row.append(h('div', { class: 'title-pill won' }, h('b', {}, '🏆 ' + t.name + (t.count > 1 ? ` ×${t.count}` : '')), h('span', {}, t.game)));
          if (locked.length) {
            const more = h('button', { class: 'title-pill more', onClick: () => {
              audio.play('tap'); more.remove();
              for (const t of locked) row.append(h('div', { class: 'title-pill' }, h('b', {}, '🔒 ' + t.name),
                h('span', {}, t.best ? `Best: ${t.best === 2 ? '2nd' : t.best === 3 ? '3rd' : t.best + 'th'} in ${t.game}` : t.progress ? `${t.how} · ${t.progress}` : t.how)));
            } }, h('b', {}, `${locked.length} more to earn ›`));
            row.append(more);
          }
          return row;
        })(),
        h('h3', {}, 'Recent transactions'),
        h('div', { class: 'txlist' }, s.transactions.length ? s.transactions.slice(0, 4).map((tx) => h('div', { class: 'tx ' + tx.type },
          h('span', { class: 'tx-type' }, tx.type === 'buyin' ? 'Buy-in' : tx.type === 'cashout' ? 'Cash out' : tx.type === 'win' ? 'Puzzle' : 'Bailout'),
          h('span', { class: 'tx-table' }, tx.table || ''),
          h('span', { class: 'tx-amt ' + (tx.amount < 0 ? 'neg' : 'pos') }, (tx.amount > 0 ? '+' : '') + fmt$(tx.amount)),
          h('span', { class: 'tx-after' }, fmt$(tx.bankAfter)),
        )) : h('div', { class: 'muted' }, 'Nothing yet. Go play.')),
      );
    },
    buttons: [{ label: 'Close', kind: 'ghost' }],
  }).then(() => renderLobby(root, ctx));
}
const stat = (k, v) => h('div', { class: 'stat' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, String(v)));

// "Please sir, can I have some more?"
export async function askKen(root, ctx) {
  const s = bank.state;
  const name = s.playerName || 'kid';
  await modal({
    className: 'ken', dismissable: false,
    body: (el, close) => {
      const kenFace = portraitEl({ id: 'ken', name: 'Ken', color: BANKER.color }, { size: 'lg' });
      const face = s.bailouts > 0 && assets.has('lobby.ken.mad') ? 'lobby.ken.mad' : 'lobby.ken';
      if (assets.bg(kenFace, face)) { kenFace.classList.remove('placeholder'); clear(kenFace); }
      const bubble = h('div', { class: 'ken-bubble' }, '…');
      const youLine = h('div', { class: 'you-line' }, '');
      let thanks = null;   // set while Ken is talking: the same button then just closes the scene
      const btn = h('button', { class: 'btn primary', onClick: async () => {
        if (thanks) { audio.play('tap'); thanks(); return; }
        btn.disabled = true;
        audio.play('tap');
        await sleep(700);
        const { amount, change } = bank.bailout();
        const trigger = s.bailouts > 1 ? 'bailoutAgain' : 'bailout';
        const line = pickLine(BANKER, trigger, { player: name, amount: fmt$(amount) });
        bubble.textContent = line?.text || `Ken gave you ${fmt$(amount)}, go have fun.`;
        youLine.textContent = `+${fmt$(amount)} from Ken`;
        const talking = audio.voice(BANKER, line?.file);
        if (!talking) audio.play('bailout');
        // let him finish his rant (or tap "Thanks, Ken" to move on)
        btn.textContent = 'Thanks, Ken'; btn.disabled = false;
        await Promise.race([talking ? audio.voiceDone().then(() => sleep(600)) : sleep(1800), new Promise((r) => { thanks = r; })]);
        close(change);
      } }, 'Ask Ken for money');
      el.append(h('div', { class: 'ken-scene' }, kenFace, h('div', { class: 'ken-right' }, h('div', { class: 'ken-name' }, 'Ken'), bubble, youLine, btn)));
    },
  }).then(async (change) => {
    if (change && !change.up) { audio.play('tierdown'); toast(`Your card is back to ${change.to.name}.`); }
    renderLobby(root, ctx);
  });
}

// opts.atTable: opened from a game — no name/save changes mid-hand, and don't rebuild the lobby on close.
// opts.page: 'settings' (default) or 'radio' — Casino Radio lives inside the same panel; 'Back' returns to Settings.
export function showSettings(root, ctx, opts = {}) {
  const s = bank.state;
  const atTable = !!opts.atTable;
  let page = opts.page || 'settings';
  let fromSettings = page === 'settings';   // Back only makes sense when the radio was reached through Settings
  let timer = null;
  return modal({
    dismissable: true, className: 'settings-modal',
    body: (el, close) => {
      const buttons = (...bs) => h('div', { class: 'modal-buttons' }, bs);
      const renderSettings = () => {
        const nameIn = h('input', { type: 'text', value: s.playerName, maxlength: 18, placeholder: 'Your name' });
        const check = (key, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.settings[key] ? true : null, onChange: (e) => bank.setSetting(key, e.target.checked) }), label);
        const speed = h('select', { onChange: (e) => bank.setSetting('aiSpeed', +e.target.value) }, [[0.5, 'Slow'], [1, 'Normal'], [1.6, 'Fast'], [3, 'Very fast']].map(([v, l]) => h('option', { value: v, selected: s.settings.aiSpeed === v ? true : null }, l)));
        append(el, [
          h('h2', {}, 'Settings'),
          atTable ? null : h('div', { class: 'field' }, h('label', {}, 'Your name'), nameIn),
          h('div', { class: 'vol-row' }, check('sound', 'Sound effects'), h('input', { type: 'range', 'aria-label': 'Effects volume', min: 0, max: 1, step: 0.05, value: audio.sfxVolume, onInput: (e) => bank.setSetting('sfxVolume', +e.target.value), onChange: () => audio.play('chips') })),
          h('div', { class: 'vol-row' }, check('voices', 'Voice lines'), h('input', { type: 'range', 'aria-label': 'Voices volume', min: 0, max: 1, step: 0.05, value: audio.voiceVolume, onInput: (e) => bank.setSetting('voiceVolume', +e.target.value) })),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.settings.roomSound !== false ? true : null, onChange: (e) => { bank.setSetting('roomSound', e.target.checked); music.refresh(); } }), 'Lobby room sound'),
          h('div', { class: 'field' }, h('label', {}, 'Opponent speed'), speed),
          h('button', { class: 'btn ghost small radio-link', onClick: () => { audio.play('tap'); page = 'radio'; fromSettings = true; render(); } }, icon('notes'), h('span', {}, 'Casino Radio'), h('span', { class: 'chev' }, '›')),
          // v196: Copy save / Paste save removed (Nic) — only Reset everything is left, tucked away so it isn't tapped by accident
          atTable ? null : h('details', {}, h('summary', {}, 'Start over'),
            h('div', { class: 'row' },
              h('button', { class: 'btn danger', onClick: async () => {
                const ok = await modal({ title: 'Start over?', body: 'This wipes your bank, card and stats.', buttons: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Wipe it', kind: 'danger', value: true }] });
                if (ok) { bank.reset(); bank.setName(nameIn.value); close(); }
              } }, 'Reset everything'),
            )),
          h('div', { class: 'modal-buttons split' },
            h('button', { class: 'btn exit-btn', onClick: async () => {
              audio.play('tap');
              const ok = await modal({ title: 'Exit the casino?', body: atTable ? (bank.state.tourney ? 'Your tournament is saved. It picks up right where you left off next time.' : 'Your chips go back to the bank. Everything is saved.') : 'Everything is saved.', buttons: [{ label: 'Stay', kind: 'ghost', value: false }, { label: 'Exit Game', kind: 'primary', value: true }] });
              if (ok) { close(); document.dispatchEvent(new Event('casino:exit')); }
            } }, icon('exit'), h('span', {}, 'Exit Game')),
            h('button', { class: 'btn primary', onClick: () => close() }, 'Done')),
          h('div', { class: 'build-tag' }, VERSION, ' · ', updateBtn),   // which build this phone has (temporary, until the game is finished)
        ]);
        nameIn.addEventListener('change', () => bank.setName(nameIn.value));
      };
      // "Check for updates": asks the web for the newest build and, if this one is older, downloads it and restarts
      const updateBtn = h('button', { class: 'linkish update-check', onClick: async () => {
        audio.play('tap');
        updateBtn.disabled = true; updateBtn.textContent = 'Checking…';
        let latest = null;
        try { const t = await (await fetch('js/version.js?fresh=' + Date.now(), { cache: 'no-store' })).text(); latest = (t.match(/'(v\d+)'/) || [])[1] || null; } catch (_) {}
        if (!latest) { updateBtn.textContent = 'No internet — try again on Wi-Fi'; updateBtn.disabled = false; return; }
        if (latest === VERSION) { updateBtn.textContent = 'Up to date ✓'; updateBtn.disabled = false; return; }
        updateBtn.textContent = `Getting ${latest}…`;
        window.__reloadOnUpdate = true;   // app.js restarts into the new build the moment it's ready
        const sw = navigator.serviceWorker;
        let reg = null;
        try { reg = await sw?.getRegistration(); if (reg) await reg.update(); } catch (_) {}
        if (!reg) { location.reload(); return; }
        const fail = (msg) => { window.__reloadOnUpdate = false; updateBtn.textContent = msg; updateBtn.disabled = false; };
        const watch = (w) => w.addEventListener('statechange', () => {
          if (w.state === 'redundant') fail('Update didn’t finish — tap to try again');
          if (w.state === 'activated') location.reload();
        });
        if (reg.waiting) { watch(reg.waiting); reg.waiting.postMessage('skip-waiting'); }       // downloaded already, just waiting its turn
        else if (reg.installing) watch(reg.installing);                                           // downloading now: app.js shows progress
        else { location.reload(); return; }   // nothing new to download: the update is already in, only this screen is old
        sw.addEventListener('message', (e) => { if (e.data?.type === 'sw-failed') fail('Update didn’t finish — tap to try again'); });
        setTimeout(() => { if (window.__reloadOnUpdate) fail('Still downloading — close the game and reopen it'); }, 90000);
      } }, 'Check for updates');
      const renderRadio = () => {
        const title = h('div', { class: 'np-title' }), artist = h('div', { class: 'np-artist' });
        const label = h('div', { class: 'np-label' }, 'Now playing');
        const now = h('div', { class: 'now-playing-box' }, label, title, artist);
        const pauseBtn = h('button', { class: 'btn ghost small pause-btn', onClick: () => { audio.play('tap'); if (music.toggle()) setTimeout(refresh, 400); else toast('Music is off'); } }, 'Pause');
        const refresh = () => {
          const cur = music.songs.find((x) => x.playing);
          if (!audio.musicEnabled) { title.textContent = 'Music is off'; artist.textContent = ''; }
          else if (cur) { title.textContent = cur.title; artist.textContent = cur.artist || ''; }
          else { title.textContent = music.songs.some((x) => x.on) ? 'Between songs' : 'Every song is off'; artist.textContent = ''; }
          label.textContent = cur && music.paused ? 'Paused' : 'Now playing';
          pauseBtn.textContent = music.playing ? 'Pause' : 'Play';
        };
        refresh(); timer = setInterval(refresh, 800);
        append(el, [
          h('h2', {}, 'Casino Radio'),
          now,
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.settings.music !== false ? true : null, onChange: (e) => { bank.setSetting('music', e.target.checked); music.refresh(); setTimeout(refresh, 300); } }), 'Music'),
          h('div', { class: 'field slider' }, h('label', {}, 'Volume', h('span', { class: 'muted small' }, ' — standard is the mark; past it is a boost')), h('input', { type: 'range', min: 0, max: 1.5, step: 0.05, list: 'music-vol-marks', value: audio.musicVolume, onInput: (e) => { bank.setSetting('musicVolume', +e.target.value); music.refresh(); } }), h('datalist', { id: 'music-vol-marks' }, h('option', { value: 0.7, label: 'Standard' }))),
          h('div', { class: 'row' },
            pauseBtn,
            h('button', { class: 'btn ghost small', onClick: () => { audio.play('tap'); if (music.skip()) { toast('Next song'); setTimeout(refresh, 500); } else toast('Music is off'); } }, 'Skip song ⏭'),
            h('button', { class: 'btn ghost small', onClick: () => { audio.play('tap'); showSetlist().then(refresh); } }, 'Music Library ♪'),
          ),
          offlineRow(),
          buttons(fromSettings ? h('button', { class: 'btn ghost', onClick: () => { audio.play('tap'); page = 'settings'; render(); } }, '‹ Back') : null, h('button', { class: 'btn primary', onClick: () => close() }, 'Done')),
        ]);
      };
      // Songs saved on this device play with no internet. They save as they play; this saves the rest in one go.
      const offlineRow = () => {
        const status = h('span', { class: 'offline-status' });
        const btn = h('button', { class: 'btn ghost small offline-btn' }, 'Save all songs');
        const show = () => {
          const n = music.savedCount, total = music.songCount;
          const all = total > 0 && n >= total;
          status.textContent = all ? `All ${total} songs saved on this device` : `${n} of ${total} songs saved for offline`;
          status.classList.toggle('done', all);
          btn.hidden = all;
        };
        btn.addEventListener('click', async () => {
          audio.play('tap');
          if (navigator.onLine === false) { toast('Connect to the internet to save songs'); return; }
          btn.disabled = true; btn.textContent = 'Saving…';
          const r = await music.saveAll((n, total) => { status.textContent = `Saving… ${n} of ${total}`; });
          btn.disabled = false; btn.textContent = 'Save all songs';
          show();
          toast(r.failed ? `Saved ${r.saved} of ${r.total}. Try again on Wi-Fi for the rest.` : 'All songs saved. Music works with no internet now.', 3000);
        });
        show();
        return h('div', { class: 'offline-row' }, icon('notes'), status, btn);
      };
      const render = () => { clearInterval(timer); timer = null; clear(el); if (page === 'radio') renderRadio(); else renderSettings(); };
      render();
    },
  }).then(() => { clearInterval(timer); if (!atTable && root) renderLobby(root, ctx); });
}

// The Music Library: every song in assets/music, with a switch to keep it in or out of the shuffle and a play-now button.
export function showSetlist() {
  return modal({
    dismissable: true, className: 'library-modal',
    body: (el, close) => {
      const list = h('div', { class: 'setlist' });
      const render = () => {
        const songs = music.songs;
        clear(list);
        if (!songs.length) list.append(h('div', { class: 'muted small', style: { padding: '12px' } }, 'No songs found in assets/music.'));
        for (const song of songs) {
          list.append(h('div', { class: 'setlist-row' + (song.playing ? ' playing' : '') + (song.on ? '' : ' off') },
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: song.on ? true : null, onChange: (e) => { music.setSongOn(song.file, e.target.checked); setTimeout(render, 350); } }),
              h('span', { class: 'setlist-text' },
                h('span', { class: 'setlist-title' }, song.title, song.playing ? h('span', { class: 'now-playing' }, h('span', { class: 'note' }, '♪'), 'Now playing') : null),
                song.artist ? h('span', { class: 'setlist-artist' }, song.artist) : null)),
            h('button', { class: 'setlist-play' + (song.playing ? ' on' : ''), title: 'Play this now', onClick: () => { audio.play('tap'); if (music.playSong(song.url)) { toast(song.title); setTimeout(render, 350); } else toast('Music is off'); } }, song.playing ? '♪' : '▶'),
          ));
        }
      };
      render();
      el.append(
        h('button', { class: 'library-close', 'aria-label': 'Close', onClick: () => { audio.play('tap'); close(); } }, '✕'),
        h('div', { class: 'library-head' }, h('div', { class: 'eyebrow' }, 'Casino Radio'), h('h1', {}, 'Music Library'), h('p', {}, 'Checked songs play in shuffle.', h('br'), 'Press ▶ to play any song now.'), h('div', { class: 'rule' }, '✤')),
        list,
        h('div', { class: 'library-foot' }, h('span', { class: 'muted small' }, 'Changes save automatically.'), h('button', { class: 'btn primary', onClick: () => close() }, 'Done')),
      );
    },
  });
}

export async function askName() {
  // First launch: a full-screen welcome over the casino floor. Ken (photo + his recorded line) on the left; on the right
  // a clear "What's your name?" with your player card filling in as you type, and one big button.
  return new Promise((resolve) => {
    const line = pickLine(BANKER, 'welcome', {});
    const kenFace = portraitEl({ id: 'ken', name: 'Ken', color: BANKER.color }, { size: 'lg' });
    if (assets.bg(kenFace, 'lobby.ken')) { kenFace.classList.remove('placeholder'); clear(kenFace); }
    const card = h('div', { class: 'wn-card' });
    const drawCard = (name) => { clear(card); card.append(creditCardEl(TIERS[0], name || 'Your name', { size: 'md' })); card.classList.toggle('empty', !name); };
    drawCard('');
    const input = h('input', { type: 'text', class: 'wn-input', maxlength: 14, placeholder: 'Type your name', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'go', 'aria-label': 'Your name' });
    const btn = h('button', { class: 'btn primary wn-go', disabled: true, onClick: () => go() }, 'Get my card  ›');
    const hint = h('div', { class: 'wn-hint' }, 'A first name or nickname is perfect. You can change it later in Settings.');
    const tidy = (v) => v.replace(/\s+/g, ' ').trim();
    input.addEventListener('input', () => { const v = tidy(input.value); drawCard(v); btn.disabled = !v; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const scene = h('div', { class: 'welcome-name' },
      h('div', { class: 'wn-shade' }),
      h('div', { class: 'wn-panel' },
        h('div', { class: 'wn-ken' }, kenFace, h('div', { class: 'wn-ken-name' }, 'Ken · the bank'),
          h('div', { class: 'wn-bubble' }, line?.text || "Welcome! I'll set you up with $1,000 to play with.")),
        h('div', { class: 'wn-form' },
          h('div', { class: 'wn-eyebrow' }, 'Welcome to the casino'),
          h('h1', { class: 'wn-title' }, "What's your name?"),
          h('div', { class: 'wn-sub' }, 'Ken prints it on your player card.'),
          card, input, btn, hint),
      ),
    );
    assets.bg(scene, 'lobby.floor');
    document.body.append(scene);
    requestAnimationFrame(() => scene.classList.add('open'));
    setTimeout(() => input.focus(), 350);
    function go() {
      const name = tidy(input.value);
      if (!name) { input.focus(); input.classList.remove('nudge'); void input.offsetWidth; input.classList.add('nudge'); return; }
      audio.play('tap');
      bank.setName(name);
      scene.classList.add('closing');
      setTimeout(() => { scene.remove(); resolve(name); }, 320);
    }
    // sound only works after a tap: say it now if the player already tapped (skipping the intro), otherwise on their first tap
    if (line?.file) {
      const say = () => audio.voice(BANKER, line.file);
      if (audio.unlocked) setTimeout(say, 450);
      else { const once = () => { document.removeEventListener('pointerdown', once, true); document.removeEventListener('keydown', once, true); setTimeout(say, 60); }; document.addEventListener('pointerdown', once, true); document.addEventListener('keydown', once, true); }
    }
  });
}

// The Puzzle Parlor's way in (v211; Nic: 'make it look like it's below the floor'): a round stairwell cut into the
// floor, drawn in CSS 3D so it lies flat at the painting's angle — a brass rim, a railing on posts, spiral steps
// winding down into a warm glow — and a sign on a stand in front, in the same
// black and gold as the plaques painted over the other games (v217).
function parlorStairs() {
  const posts = Array.from({ length: 18 }, (_, i) => h('span', { class: 'pw-post', style: `--a:${i * 20}deg` }));
  return h('span', { class: 'parlor-stairs' },
    h('span', { class: 'pw-scene' },
      h('span', { class: 'pw-floor' },
        h('span', { class: 'pw-hole' }, h('span', { class: 'pw-steps' }), h('span', { class: 'pw-glow' })),
        h('span', { class: 'pw-rim' }),
        ...posts,
        h('span', { class: 'pw-rail' })),
      h('span', { class: 'pw-sign' }, h('span', { class: 'pw-sign-plate' }, h('span', {}, h('span', { class: 'pw-emoji' }, '🧩'), ' Puzzle Parlor'), h('small', {}, '▼ DOWNSTAIRS')), h('span', { class: 'pw-sign-pole' }))));
}
