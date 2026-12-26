// App entry: boots the save, probes art, routes between screens.
import { h, $, clear, modal, toast } from './ui/dom.js';
import { bank } from './core/bank.js';
import { assets } from './core/assets.js';
import { audio, music } from './core/audio.js';
import { renderLobby, askName } from './ui/lobby.js';
import { renderHoldemSelect, savedTourneyNote } from './ui/holdemSelect.js';
import { tableById } from './content/tables.js';
import { HoldemTable } from './ui/holdemTable.js';
import { renderBlackjackSelect } from './ui/blackjackSelect.js';
import { BlackjackTable } from './ui/blackjackTable.js';
import { renderCribbageSelect } from './ui/cribbageSelect.js';
import { CribbageTable } from './ui/cribbageTable.js';
import { renderFarkleSelect } from './ui/farkleSelect.js';
import { FarkleTable } from './ui/farkleTable.js';
import { SlotsTable } from './ui/slotsTable.js';
import { renderPuzzleParlor } from './ui/puzzleParlor.js';
import { VaultBreak } from './ui/vaultBreak.js';
import { ChipStack } from './ui/chipStack.js';
import { Waterworks } from './ui/waterworks.js';

const root = $('#app');
let current = null;

function goLobby() {
  current = null;
  music.play('lobby');
  music.duck(false);
  renderLobby(root, { onEnter: (gameId) => { if (gameId === 'holdem') goHoldemSelect(); else if (gameId === 'blackjack') goBlackjackSelect(); else if (gameId === 'cribbage') goCribbageSelect(); else if (gameId === 'farkle') goFarkleSelect(); else if (gameId === 'slots') goSlotsSelect(); else if (gameId === 'puzzles') goPuzzleParlor(); } });
}
// the Puzzle Parlor (v202): free puzzles that pay a little
function goPuzzleParlor() {
  current = null;
  music.duck(true);
  renderPuzzleParlor(root, {
    onBack: goLobby,
    onPlay: (id) => {
      if (id === 'vault') { current = new VaultBreak(root, { onLeave: goPuzzleParlor }); current.start(); }
      if (id === 'chips') { current = new ChipStack(root, { onLeave: goPuzzleParlor }); current.start(); }
      if (id === 'water') { current = new Waterworks(root, { onLeave: goPuzzleParlor }); current.start(); }
    },
  });
}
function goHoldemSelect() {
  music.duck(true); // keeps playing, much quieter, all the way through the game
  renderHoldemSelect(root, {
    onBack: goLobby,
    onSit: (table, buyIn, opponents) => {
      current = new HoldemTable(root, table, buyIn, opponents, { onLeave: goLobby });
      current.run().catch((err) => { console.error(err); goLobby(); });
    },
    onResume: resumeTourney,
  });
}

// Pick a saved tournament back up (bank.state.tourney, written before every hand).
function resumeTourney(snap) {
  const table = snap && tableById(snap.tableId);
  if (!table) { bank.setTourney(null); return goLobby(); }
  music.duck(true);
  const opponents = snap.seats.slice(1).map((s) => s.id);
  current = new HoldemTable(root, table, 0, opponents, { onLeave: goLobby, resume: snap });
  current.run().catch((err) => { console.error(err); goLobby(); });
}

// On launch: a tournament was left mid-way (closed, phone put away, or Save & leave) — offer to jump straight back in.
// A cash table / cribbage / farkle / blackjack game that was open when the app closed (bank.state.atTable with .game):
// offer to sit straight back down; 'Cash out' returns the chips to the bank as before.
const TABLE_CLASSES = { holdem: HoldemTable, blackjack: BlackjackTable, cribbage: CribbageTable, farkle: FarkleTable };
const GAME_NAMES = { holdem: "Texas Hold'em", blackjack: 'Blackjack', cribbage: 'Cribbage', farkle: 'Farkle' };
function resumeTable(snap) {
  const table = tableById(snap.tableId), Cls = TABLE_CLASSES[snap.game];
  if (!table || !Cls) { bank.settleAtTable(); return goLobby(); }
  music.duck(true);
  current = new Cls(root, table, snap.stack, snap.opponents || [], { onLeave: goLobby, resume: snap });
  current.run().catch((err) => { console.error(err); goLobby(); });
}
async function offerTableResume() {
  const snap = bank.state.atTable;
  const table = snap?.game && tableById(snap.tableId);
  if (!table) return false;
  const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const g = snap.state?.game;
  const score = snap.game === 'cribbage' && g ? ` · ${g.scores.you} to ${g.scores[snap.opponents[0]]}` : '';
  const go = await modal({
    title: 'Pick up where you left off?', className: 'resume-offer', dismissable: false,
    body: (el) => el.append(
      h('p', { class: 'resume-name' }, table.name),
      h('p', { class: 'muted' }, `${GAME_NAMES[snap.game]} · ${fmt(snap.stack)} on the table${score}.`),
      h('p', { class: 'muted small' }, 'Cash out puts the chips back in your bank.'),
    ),
    buttons: [{ label: 'Cash out', kind: 'ghost', value: false }, { label: 'Continue', kind: 'primary', value: true }],
  });
  if (go) { resumeTable(snap); return true; }
  const change = bank.settleAtTable();
  goLobby();
  toast(`${fmt(snap.stack)} back in your bank.`);
  if (change) toast(change.up ? `Card upgraded to ${change.to.name}!` : `Card is now ${change.to.name}.`, 3000);
  return false;
}

async function offerResume() {
  if (await offerTableResume()) return;   // back at the table: the tournament offer can wait until next launch
  const snap = bank.state.tourney;
  const table = snap && tableById(snap.tableId);
  if (!table) return;
  const go = await modal({
    title: 'Your tournament is waiting', className: 'resume-offer', dismissable: true,
    body: (el) => el.append(
      h('p', { class: 'resume-name' }, table.name),
      h('p', { class: 'muted' }, savedTourneyNote(snap) + '.'),
    ),
    buttons: [{ label: 'Later', kind: 'ghost', value: false }, { label: 'Continue', kind: 'primary', value: true }],
  });
  if (go) resumeTourney(snap);
}

function goBlackjackSelect() {
  music.duck(true);
  renderBlackjackSelect(root, {
    onBack: goLobby,
    onSit: (table, buyIn, companions) => {
      current = new BlackjackTable(root, table, buyIn, companions, { onLeave: goLobby });
      current.run().catch((err) => { console.error(err); goLobby(); });
    },
  });
}

function goCribbageSelect() {
  music.duck(true);
  renderCribbageSelect(root, {
    onBack: goLobby,
    onSit: (table, buyIn, opponents) => {
      current = new CribbageTable(root, table, buyIn, opponents, { onLeave: goLobby });
      current.run().catch((err) => { console.error(err); goLobby(); });
    },
  });
}

function goFarkleSelect() {
  music.duck(true);
  renderFarkleSelect(root, {
    onBack: goLobby,
    onSit: (table, buyIn, opponents) => {
      current = new FarkleTable(root, table, buyIn, opponents, { onLeave: goLobby });
      current.run().catch((err) => { console.error(err); goLobby(); });
    },
  });
}

// Startup: the intro video starts by itself, with sound, wherever the browser allows that. Phones refuse to play
// sound until the person has tapped once, so there the app shows "Tap to enter" on the intro's first frame and
// that tap starts Nic's intro video — with sound — while the save, art and sounds load
// (about a second). The logo forms at normal speed; once loading is done the rest runs faster (~8 s instead of 12).
// A tap after 2.5 s skips the rest.
const INTRO_LOGO_AT = 5.2;   // seconds into the video when the logo has formed
const INTRO_FAST = 2.2;      // once loading is done, the rest of the video (the progress bar) runs this much faster
function playIntro(splash) {
  const video = splash?.querySelector('video');
  if (!video) return { done: Promise.resolve(), loaded() {} };
  let loadedFlag = false, started = false, finished = false;
  const hurry = () => { if (loadedFlag && video.currentTime >= INTRO_LOGO_AT) video.playbackRate = INTRO_FAST; };
  video.addEventListener('timeupdate', hurry);
  const done = new Promise((resolve) => {
    const finish = () => { if (!finished) { finished = true; resolve(); } };
    video.addEventListener('ended', finish);
    video.addEventListener('error', finish);
    const start = () => {
      if (started) return;
      started = true; splash.classList.add('started');
      video.muted = false;
      if (video.paused) video.play().catch(finish);     // can't play here? go straight in
      setTimeout(() => splash.classList.add('can-skip'), 2500);
      setTimeout(finish, 15000);                        // never hold the door longer than this
      setTimeout(() => { if (video.readyState === 0) finish(); }, 4000); // nothing decoded after 4 s? the file isn't playable here
    };
    splash.addEventListener('pointerdown', () => { if (!started) start(); else if (splash.classList.contains('can-skip')) finish(); });
    splash.classList.add('ready');
    // Try to just go, with sound. Browsers that allow it (desktop, most of the time) never see the gate; the ones
    // that insist on a tap first (iPhone, iPad) refuse here, and then we ask for the tap.
    video.muted = false;
    video.play().then(() => { if (!started) start(); }).catch(() => { if (!started) splash.classList.add('gate'); });
  });
  return { done, loaded() { loadedFlag = true; hurry(); } };
}

// Slots (v209): no table to pick and nothing to buy in — straight to the machine, which runs on tokens
function goSlotsSelect() {
  music.duck(true);
  current = new SlotsTable(root, { onLeave: goLobby });
  current.run().catch((err) => { console.error(err); goLobby(); });
}

async function boot() {
  const splash = $('#splash');
  const intro = playIntro(splash);
  bank.load();
  await assets.init();
  await audio.init();
  await music.init();
  intro.loaded();          // the real loading is done; let the video's bar hurry to the end
  await intro.done;
  if (splash) { splash.classList.add('out'); setTimeout(() => splash.remove(), 600); }
  if (!bank.state.playerName) await askName();
  goLobby();
  offerResume();
}

// Landscape only. Show a rotate prompt in portrait.
function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  document.body.classList.toggle('portrait', portrait);
}
window.addEventListener('resize', checkOrientation);
checkOrientation();

// Leaving the page mid-session: chips are snapshotted after every hand, and restored to the bank on next load.
// Tables that save their own resume points (atTable.game) are left alone: their last save is the safe place to come back to.
const snapshot = () => { if (current && !current.stopped && !bank.state.atTable?.game) bank.setAtTable({ tableId: current.table.id, stack: current.tourney ? 0 : current.human.stack, opponents: [] }); };   // tournament chips aren't money
window.addEventListener('pagehide', snapshot);

// "Exit Game" (Settings): chips are snapshotted, the sound stops, and the window closes where the platform allows
// it (Android home-screen apps usually do). iPhone/iPad refuse to let a web app close itself, so there the game
// shows a closed-casino screen: everything is saved and the person swipes home; a tap on "Come back in" reopens.
const exitGame = () => {
  snapshot();
  try { current?.stopClips?.(); } catch { /* ignore */ }
  try { music.stop(200); } catch { /* ignore */ }
  const closedScreen = () => {
    if (document.getElementById('exit-screen')) return;
    const scr = h('div', { id: 'exit-screen' },
      h('div', { class: 'exit-card' },
        h('div', { class: 'exit-eyebrow' }, 'The Casino'),
        h('h1', {}, 'Closed for the night'),
        h('p', {}, `Your bank is safe at ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(bank.state.bank + (bank.state.atTable?.stack || 0))}. You can swipe home now.`),
        h('button', { class: 'btn primary', onClick: () => location.reload() }, 'Come back in')));
    document.body.append(scr);
    requestAnimationFrame(() => scr.classList.add('show'));
  };
  try { window.close(); } catch { /* ignore */ }
  setTimeout(() => { if (!document.hidden) closedScreen(); }, 350);   // still here? the platform wouldn't close us
};
document.addEventListener('casino:exit', exitGame);
// The menu-style buttons (.btn: Back, Done, Min/Half/Max, Shuffle, modal buttons, Leave table) and the player tiles click
// when pressed (Nic: Back had no sound). Table actions — fold/check/call/raise, bet chips, dice, cards, the slot machine —
// make their own sounds and are left alone; audio.play also drops a tap that lands on top of another effect.
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button');
  if (!b || b.disabled || b.closest('.actionbar, .slot-hit, .fk-dice, .cb-hand')) return;
  if (b.matches('.btn:not(.act), .cast-tile')) audio.play('tap');
});

// Phone locked or app put away: after a while away the game goes back to the title on its own rather than
// resuming a hand from an hour ago (a quick switch to a message and back is left alone).
const AWAY_LIMIT = 60_000;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); snapshot(); }
  else if (hiddenAt && Date.now() - hiddenAt > AWAY_LIMIT && !document.getElementById('splash') && !document.getElementById('exit-screen')) { snapshot(); location.reload(); }
  else hiddenAt = 0;
});

boot();

// Installed as an app: cache everything so it opens offline. Skipped when embedded (e.g. the Claude test link) or on plain http.
if ('serviceWorker' in navigator && window.self === window.top && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
  // A new build took over (the phone launched an old cached copy while the new one installed): reload once while we
  // are still on the intro so the new version shows on THIS launch instead of the next one; mid-game, just say so.
  let hadController = !!navigator.serviceWorker.controller;
  // While an update downloads, a small pill shows how far along it is, so it's clear to leave the app open.
  let pill = null;
  navigator.serviceWorker.addEventListener('message', (e) => {
    const m = e.data || {};
    if (m.type === 'sw-progress' && hadController && m.done < m.total) {
      if (!pill) { pill = document.createElement('div'); pill.className = 'update-pill'; document.body.append(pill); }
      pill.textContent = `Downloading update… ${Math.round((100 * m.done) / m.total)}% — keep the game open`;
    }
    if (m.type === 'sw-failed' && pill) { pill.textContent = 'Update didn’t finish — it tries again next time'; setTimeout(() => { pill?.remove(); pill = null; }, 4000); }
    if (m.type === 'sw-ready' && pill) { pill.textContent = 'Update ready'; setTimeout(() => { pill?.remove(); pill = null; }, 2500); }
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }          // first install, nothing to swap
    if (window.__reloadOnUpdate) { location.reload(); return; }     // asked for from Settings → Check for updates
    const splash = document.getElementById('splash');
    if (splash && !splash.classList.contains('out')) location.reload();
    else import('./ui/dom.js').then(({ toast }) => toast('Casino updated — the new version loads next time you open it.', 4000));
  });
}
