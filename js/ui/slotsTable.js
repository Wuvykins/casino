// The Van Halen slot machine (v209: plays on TOKENS — one per spin, won from tournaments and titles; prizes go
// straight to the bank; the jackpot is one spin in ten and grows with the card tier). Nic's painted cabinet (assets/img/slots/background.jpg) is drawn on a canvas at its
// own 1774x887 size and stretched to the screen like the other scenes; the reels, handle, lights and LED readouts
// are drawn over it every frame (after his RockSlotAnimator). Real buttons sit invisibly over the painted ones.
//
// A spin: the handle pulls (0.45–0.94 s), the reels spin up from 0.85 s to a steady 12 rows/s and keep rolling.
// The button is STOP: each press brakes the next rolling reel at the next pass of the line the machine picked (v209:
// the prize is decided when the handle is pulled, so a hand stop can't miss or steal it). A reel left alone brakes
// on its own around 2.8 / 3.6 / 4.4 s.
// The result comes 0.2 s after the last reel lands; the payout counts up over 1.15 s.
// Sounds: the Hot for Teacher drum roll and a reel whir run under the spin and are cut when the last reel lands; a
// win (payout of at least the bet) gets the "I'm hot for teacher" chorus, a few dollars back gets a coin chime,
// nothing at all is silent, the jackpot gets Jump. Any clip still playing is cut when the next spin starts.
import { h, clear, modal, toast } from './dom.js';
import { creditCardEl, askLeave, resultBanner } from './components.js';
import { Machine, PRIZES, STOPS, STRIPS, jackpotFor, cashFor } from '../core/slots.js';
import { makeRng } from '../core/rng.js';
import { bank, fmt$ } from '../core/bank.js';
import { assets } from '../core/assets.js';
import { audio, music } from '../core/audio.js';
import { showRadio } from './lobby.js';
import { earnFeat } from './titleBanner.js';
import { tierBadge } from './components.js';

const W = 1774, H = 887;
// where each symbol is on the symbols picture: [sx, sy, sw, sh]  (index = SYMBOLS order)
const TILES = [[431, 235, 263, 133], [751, 235, 276, 133], [1082, 235, 272, 133], [431, 514, 263, 121], [751, 514, 276, 121], [431, 368, 263, 138]];
const REEL_X = [423, 750, 1081], REEL_W = [274, 277, 274], REEL_Y = 230, REEL_H = 408, ROW = 136;
const REEL_START = 0.85, REEL_STAGGER = 0.08, RESULT_GAP = 0.2;
const V = 12, ACCEL = 0.35, BRAKE_ROWS = 2.5, BRAKE_T = 2 * BRAKE_ROWS / V;   // rows per second, spin-up time, braking distance/time
const AUTO_STOP = [2.8, 3.6, 4.4];
const STOP_GRACE = 1.6, STOP_GRACE_STEP = 0.8;

export class SlotsTable {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.rng = makeRng();
    this.machine = new Machine({ rng: this.rng });
    this.stopped = false; this.leaving = false; this.spinning = false;
    this.pos = [3, 7, 11];            // where each reel is resting (strip index at the payline)
    this.spin = null;                  // current spin: { t0, stops, from, dist, result }
    this.shownWin = 0; this.lastWin = 0; this.title = 'PULL TO ROCK';
    this.spins = 0;
    this.build();
  }

  build() {
    clear(this.root);
    this.el = h('div', { class: 'table-screen slots' });
    this.canvas = h('canvas', { width: W, height: H, class: 'slots-canvas' });
    this.ctx = this.canvas.getContext('2d');
    const hit = (cls, box, onClick, label) => h('button', { class: 'slot-hit ' + cls, 'aria-label': label, style: { left: box[0] + '%', top: box[1] + '%', width: (box[2] - box[0]) + '%', height: (box[3] - box[1]) + '%' }, onClick });
    this.hits = {
      paytable: hit('paytable', [13, 84.5, 20.3, 96.5], () => { audio.play('tap'); this.showPaytable(); }, 'Paytable'),
      sound: hit('sound', [21, 84.5, 28, 96.5], () => { audio.play('tap'); showRadio(this.root, {}, { atTable: true }); }, 'Casino Radio'),
      spin: hit('spin', [76.5, 80.5, 89.5, 98.5], () => this.stopNext(), 'Stop'),
      handle: hit('handle', [85.5, 36, 94, 79], () => this.pull(), 'Pull the handle'),
    };
    this.leaveBtn = h('button', { class: 'btn ghost small leave-btn', onClick: () => this.requestLeave() }, '‹ Lobby');
    this.el.append(this.canvas, ...Object.values(this.hits), this.leaveBtn);
    this.root.append(this.el);
  }

  async run() {
    this.bg = await loadImg(assets.fileUrl('img/slots/background.jpg'));
    this.sym = await loadImg(assets.fileUrl('img/slots/symbols.jpg'));
    if (!this.bg || !this.sym) { toast('The slot machine art is missing.'); return this.leave(); }
    const loop = (now) => { if (this.stopped) return; this.draw(now / 1000); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  // ---------- controls ----------
  get tokens() { return bank.state.tokens || 0; }

  pull() {
    if (this.spinning || this.stopped) return;
    if (!bank.useToken()) { this.noTokensModal(); return; }
    this.spinning = true;
    // what this token wins is decided now; the reels land on a line that shows it (a hand STOP lands on it too)
    const auto = this.machine.spin(bank.tier.id);
    const rigged = true;
    const from = this.pos.slice();
    const reels = from.map((f, i) => {
      const r = { from: f, startAt: REEL_START + i * REEL_STAGGER, target: auto.stops[i], brake: null, stop: null, manual: false };
      this.planAuto(r, AUTO_STOP[i] - 1);
      return r;
    });
    this.spin = { t0: performance.now() / 1000, reels, result: null, settled: false, landed: false, settling: false, rigged };
    this.spin.endAt = Math.max(...reels.map((r) => r.end)); this.spin.resultAt = this.spin.endAt + RESULT_GAP;
    this.shownWin = 0; this.title = 'GOOD LUCK'; this.pending = auto;
    // sounds: the drum roll plus the reel whir, both cut when the last reel lands (see draw())
    this.stopClips();
    this.spinClip = audio.play('slotspin', { volume: 0.75 });
    this.cueClip = audio.play('slotreels', { volume: 0.45, loop: true });
  }

  // Plan a reel's automatic stop: the first moment at or after `lower` when its target is exactly BRAKE_ROWS ahead
  // (the reel comes round every STOPS / V seconds, so that is within 2 s of `lower`).
  planAuto(r, lower) {
    const cruise0 = r.startAt + ACCEL, p0 = r.from - V * ACCEL / 2;                  // pos when cruising begins
    const want = r.target + BRAKE_ROWS; lower = Math.max(cruise0, lower);
    let best = Infinity;
    for (let k = 2; k > -120; k--) { const tp = cruise0 + (p0 - (want + k * STOPS)) / V; if (tp >= lower && tp < best) best = tp; }
    r.autoAt = best; r.end = best + BRAKE_T;
  }

  // Reel kinematics. Positions are strip indices at the payline; the reels roll downward so pos falls. A reel spins
  // up over ACCEL seconds to V rows/s, cruises, then brakes: from the moment the brake goes on it travels BRAKE_ROWS
  // (2–3 rows, ease-out) and lands on a whole row. STOP brakes a reel wherever it happens to be — so where it lands
  // is the player's timing, not the machine's pick; a reel left alone brakes at its planned autoAt onto the target.
  reelPos(i, t) {
    const r = this.spin.reels[i];
    if (r.brake) { const b = r.brake; if (t >= b.tp + b.D) return r.stop; const u = (t - b.tp) / b.D; return b.p0 - b.d2 * (1 - (1 - u) * (1 - u)); }
    const tau = t - r.startAt;
    if (tau <= 0) return r.from;
    if (tau < ACCEL) return r.from - V * tau * tau / (2 * ACCEL);
    return r.from - V * ACCEL / 2 - V * (tau - ACCEL);
  }
  cruising(i, t) { const r = this.spin.reels[i]; return !r.brake && t >= r.startAt + ACCEL; }
  // put the brake on reel i at spin-time tp, landing `rows` (2–3) further on, on a whole row
  brake(i, tp, rows) {
    const s = this.spin, r = s.reels[i];
    const p0 = this.reelPos(i, tp);
    const stop = Math.floor(p0 - rows + 1e-6);                        // the whole row 2–3 rows on
    const d2 = p0 - stop, D = 2 * d2 / V;                              // ease-out from V to rest covers d2 in 2·d2/V
    r.brake = { tp, p0, d2, D }; r.stop = ((stop % STOPS) + STOPS) % STOPS; r.end = tp + D;
    s.endAt = Math.max(...s.reels.map((x) => x.end)); s.resultAt = s.endAt + RESULT_GAP;
  }

  // STOP: brake the next reel that is still rolling, right where it is.
  stopNext() {
    const s = this.spin; if (!s || s.settled || this.stopped) return;
    const t = performance.now() / 1000 - s.t0;
    const i = s.reels.findIndex((_, k) => this.cruising(k, t));
    if (i < 0) return;                                                 // nothing rolling yet
    audio.play('slotstop', { volume: 0.9 });
    s.reels[i].manual = true;
    if (s.rigged) { this.planAuto(s.reels[i], t); }                    // the hand stop brakes at the next pass of the picked symbol, so the prize still lands
    else this.brake(i, t, BRAKE_ROWS);
    // the player is stopping them by hand: give the reels still rolling more time before they stop on their own
    let n = 0;
    for (const r of s.reels) if (!r.brake) { this.planAuto(r, Math.max(r.autoAt, t + STOP_GRACE + n * STOP_GRACE_STEP)); n++; }
    s.endAt = Math.max(...s.reels.map((x) => x.end)); s.resultAt = s.endAt + RESULT_GAP;
  }

  async settle() {
    if (this.stopped || !this.spin) return;
    const stops = this.spin.reels.map((x) => x.stop);
    const r = this.machine.result(stops, bank.tier.id);
    this.spin.result = r;
    this.pos = stops.slice();
    this.spin.settled = true;
    this.lastWin = r.cash; this.spins++;
    // the prize goes straight to the bank (or the token back into the tray)
    let change = null;
    if (r.cash) change = bank.award(r.cash, r.kind === 'jackpot' ? 'Slots jackpot' : 'Slots · ' + r.name);
    if (r.tokenBack) bank.addTokens(1);
    if (r.kind === 'jackpot') earnFeat('jackpots');   // Jackpot Joe (v197)
    stopClip(this.spinClip); stopClip(this.cueClip);
    if (r.kind === 'jackpot') {
      music.duck(true);
      this.jackClip = audio.play('slotjackpot', { volume: 0.9 });
      await wait(6900);                                          // the synth intro runs ~7 s; the banner lands with "Ah, might as well jump"
      await resultBanner(this.el, { type: 'win', amount: r.cash, caption: '★   JACKPOT   ★', title: 'Might as well jump!', hold: 3600 });
    } else if (r.cash) {
      this.winClip = audio.play('slotteacher', { volume: 0.85 });     // "got it bad… I'm hot for teacher"
      await wait(1300); await resultBanner(this.el, { type: 'win', amount: r.cash, caption: r.name.toUpperCase(), title: 'Winner' });
    } else {
      if (r.tokenBack) audio.play('slotsmall', { volume: 0.8 });     // the token back: the coin chime; nothing at all: silence (Nic's call)
      await wait(1400);
    }
    if (change) await this.tierModal(change);
    this.spinning = false;
    this.spin = null;
    this.title = 'PULL TO ROCK';
    if (this.leaving) return this.leave();
    if (!this.tokens) this.noTokensModal();
  }

  stopClips() { for (const k of ['spinClip', 'cueClip', 'winClip', 'jackClip']) { stopClip(this[k]); this[k] = null; } }

  // ---------- drawing ----------
  draw(nowSec) {
    const c = this.ctx, s = this.spin;
    const t = s ? nowSec - s.t0 : 0;
    const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
    c.save();
    c.drawImage(this.bg, 0, 0, W, H);
    // reels
    for (let i = 0; i < 3; i++) {
      const strip = STRIPS[i];
      let pos = this.pos[i], bounce = 0;
      if (s && !s.settled) {
        const reel = s.reels[i];
        if (!reel.brake && t >= reel.autoAt) this.brake(i, reel.autoAt, BRAKE_ROWS);   // left alone: the machine's stop
        const end = reel.end;
        pos = this.reelPos(i, t);
        if (t > end && t < end + 0.18) bounce = Math.sin((t - end) / 0.18 * Math.PI) * 4;
      }
      const x = REEL_X[i], w = REEL_W[i];
      c.save(); c.beginPath(); c.roundRect(x, REEL_Y, w, REEL_H, 10); c.clip();
      c.fillStyle = '#eee0be'; c.fillRect(x, REEL_Y, w, REEL_H);
      const base = Math.floor(pos), frac = pos - base;
      for (let j = -2; j <= 3; j++) {
        const idx = ((base + j) % STOPS + STOPS) % STOPS;
        const tile = TILES[strip[idx]];
        const y = REEL_Y + ROW * (1 + j - frac) + bounce;
        c.drawImage(this.sym, ...tile, x, y, w, ROW + 0.7);
      }
      const shade = c.createLinearGradient(0, REEL_Y, 0, REEL_Y + REEL_H);
      shade.addColorStop(0, '#0009'); shade.addColorStop(.23, '#0000'); shade.addColorStop(.7, '#0000'); shade.addColorStop(1, '#0009');
      c.fillStyle = shade; c.fillRect(x, REEL_Y, w, REEL_H);
      c.restore();
      c.shadowColor = '#db8d16'; c.shadowBlur = 4; c.strokeStyle = '#f2c76b'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x - 4, 433); c.lineTo(x + w + 1, 433); c.stroke(); c.shadowBlur = 0;
    }
    // handle: pulls, holds, springs back
    let pull = 0;
    if (s) { if (t >= .45 && t < .78) pull = smooth((t - .45) / .33); else if (t >= .78 && t < .94) pull = 1; else if (t >= .94 && t < 1.8) { const u = t - .94; pull = Math.exp(-u * 7) * Math.cos(u * 12); } }
    const bx = 1587 + pull * 28, by = 378 + pull * 205;
    c.lineCap = 'round'; c.strokeStyle = '#2d1708'; c.lineWidth = 25; c.beginPath(); c.moveTo(1546, 663); c.lineTo(bx, by + 30); c.stroke();
    const shaft = c.createLinearGradient(1535, 0, 1570, 0); shaft.addColorStop(0, '#855013'); shaft.addColorStop(.4, '#ffe799'); shaft.addColorStop(.6, '#bf872c'); shaft.addColorStop(1, '#fff0a3');
    c.strokeStyle = shaft; c.lineWidth = 16; c.stroke();
    c.save(); c.beginPath(); c.arc(bx, by, 51, 0, Math.PI * 2); c.clip(); c.drawImage(this.sym, 1532, 326, 110, 108, bx - 53, by - 53, 106, 106); c.restore();
    // the last reel is in: cut the drum roll; a beat later, the result
    if (s && !s.landed && t >= s.endAt) { s.landed = true; stopClip(this.spinClip); stopClip(this.cueClip); }
    if (s && !s.settling && t >= s.resultAt) { s.settling = true; this.settle(); }
    // readouts
    const RESULT_AT = s ? s.resultAt : 0;
    const settled = s && t >= RESULT_AT, r = s?.result;
    const won = settled && r.cash > 0, jack = settled && r.kind === 'jackpot';
    if (settled) this.shownWin = Math.round(r.cash * smooth((t - RESULT_AT) / 1.15));
    const led = (text, x, y, size) => { c.font = 'bold ' + size + 'px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffcf4a'; c.shadowColor = '#e98b00'; c.shadowBlur = 9; c.fillText(text, x, y); c.shadowBlur = 0; };
    const jackTxt = '$' + jackpotFor(bank.tier.id).toLocaleString('en-US');
    const title = !s ? (this.tokens ? `JACKPOT ${jackTxt} · PULL TO ROCK` : 'NO TOKENS LEFT') : !settled ? 'GOOD LUCK' : r.kind === 'miss' ? 'READY FOR THE NEXT SPIN' : r.kind === 'token' ? 'TOKEN BACK' : jack ? 'JACKPOT  $' + this.shownWin.toLocaleString('en-US') : (r.name.toUpperCase() + '  $' + this.shownWin.toLocaleString('en-US'));
    led(title, 889, 696, title.length > 22 ? 26 : 36);
    // the left readout is the token tray; the middle one the last win; the bet window says what a spin costs
    const tk = this.tokens;
    led(tk + (tk === 1 ? ' TOKEN' : ' TOKENS'), 651, 813, String(tk).length > 2 ? 30 : 34);
    led('$' + (s ? this.shownWin : this.lastWin).toLocaleString('en-US'), 887, 813, 38);
    c.fillStyle = '#0d0905'; c.beginPath(); c.roundRect(1098, 782, 116, 48, 8); c.fill();   // the painted "$5" lives here
    c.beginPath(); c.roundRect(1012, 772, 80, 70, 10); c.roundRect(1216, 772, 80, 70, 10); c.fill();   // and the painted − / +: a token spin has no bet to change
    led('1 TOKEN', 1156, 806, 22);
    // lights
    const tt = nowSec;
    const cycle = won ? (.5 + .5 * Math.sin((t - RESULT_AT) * Math.PI * 2 / 1.1)) : (.15 + .1 * Math.sin(tt * 2));
    for (const [x, y] of [[382, 162], [1394, 163], [491, 696], [1283, 696]]) { c.save(); c.globalAlpha = cycle * (won ? .7 : .22); const g = c.createRadialGradient(x, y, 1, x, y, won ? 48 : 22); g.addColorStop(0, '#ffde7499'); g.addColorStop(.45, '#ff392e66'); g.addColorStop(1, '#ff220000'); c.fillStyle = g; c.fillRect(x - 50, y - 50, 100, 100); c.restore(); }
    if (jack) {
      for (const x of [309, 1467]) { c.save(); c.globalAlpha = .45 + .3 * Math.sin((t - RESULT_AT) * 4 + (x === 309 ? 0 : Math.PI)); const g = c.createRadialGradient(x, 82, 0, x, 82, 85); g.addColorStop(0, '#ffbf5999'); g.addColorStop(1, '#ff240000'); c.fillStyle = g; c.fillRect(x - 85, -3, 170, 170); c.restore(); }
      c.strokeStyle = '#fbd36b'; c.lineWidth = 2 + cycle * 2; c.shadowColor = '#ffbb34'; c.shadowBlur = 18 * cycle; c.strokeRect(411, 369, 958, 133); c.shadowBlur = 0;
      for (let k = 0; k < 30; k++) { let u = ((t - RESULT_AT) * .6 - k * .025) % 1.6; if (u < 0 || u > 1.4) continue; const x = 887 + Math.sin(k * 2.39) * (100 + u * 480), y = 470 - u * 190 + u * u * 130; c.globalAlpha = Math.max(0, 1 - u / 1.4) * .75; c.fillStyle = '#f9d47d'; c.fillRect(x, y, 3 + (k % 3), 3 + (k % 3)); }
      c.globalAlpha = 1;
    }
    if (won) { c.strokeStyle = '#f3d489'; c.lineWidth = 3; c.shadowColor = '#e8ae32'; c.shadowBlur = 10 * cycle; c.beginPath(); c.roundRect(656, 670, 466, 46, 8); c.stroke(); c.shadowBlur = 0; }
    {                                                               // the painted SPIN reads STOP; lit while a reel can still be braked
      const g = c.createRadialGradient(1465, 771, 4, 1465, 771, 72); g.addColorStop(0, '#fdeec3'); g.addColorStop(1, '#fcdb95');
      c.fillStyle = g; c.beginPath(); c.ellipse(1466, 771, 76, 27, 0, 0, Math.PI * 2); c.fill();
      const live = s && !settled && s.reels.some((_, i) => this.cruising(i, t));
      c.font = 'bold 40px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = live ? '#c4161c' : '#8a6d45'; if (live) { c.shadowColor = '#ff6a5a'; c.shadowBlur = 6; } c.fillText('STOP', 1465, 773); c.shadowBlur = 0;
    }
    if (pull > .05) { c.save(); c.globalAlpha = pull * .22; c.fillStyle = '#4b150a'; c.beginPath(); c.ellipse(1464, 774, 87, 56, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.restore();
  }

  // ---------- paytable / tokens / leave ----------
  showPaytable() {
    const tier = bank.tier;
    modal({
      title: 'Hot for Jackpot · paytable', dismissable: true,
      body: (el) => {
        el.append(h('p', { class: 'muted small' }, 'Each pull costs 1 token. Cash goes straight to your bank, and it grows with your card.'));
        el.append(h('div', { class: 'paytable' }, PRIZES.map((p) => h('div', { class: 'pt-row' + (p.jackpot ? ' jack' : '') },
          h('span', {}, (p.show || p.name) + (p.jackpot ? ' — JACKPOT' : '')), h('b', {}, p.tokenBack ? '1 token back' : fmt$(cashFor(p, tier.id)))))));
        el.append(h('p', { class: 'muted small' }, 'The jackpot comes up about one pull in ten. Win tokens by winning a hold\'em tournament or earning a title.'),
          h('p', { class: 'muted small' }, 'Prizes at your card: ', tierBadge(tier)));
      },
      buttons: [{ label: 'Rock on', kind: 'primary' }],
    });
  }

  noTokensModal() {
    return modal({
      title: 'Out of tokens', dismissable: true,
      body: (el) => el.append(h('p', {}, 'Each pull takes a token. Earn more by:'),
        h('ul', { class: 'token-ways' }, h('li', {}, 'Winning a hold\'em tournament — 1 token'), h('li', {}, 'Earning a title in any game (blackjacks, skunks, big Farkle turns, big pots…) — 1 token each'))),
      buttons: [{ label: 'Back to the lobby', kind: 'ghost', value: 'leave' }, { label: 'Stay', kind: 'primary', value: 'stay' }],
    }).then((c) => { if (c === 'leave') this.leave(); });
  }

  async tierModal(change) {
    audio.play(change.up ? 'tierup' : 'tierdown');
    await modal({
      className: 'tier-change ' + (change.up ? 'up' : 'down'), dismissable: true,
      body: (el) => { el.append(creditCardEl(change.to, bank.state.playerName, { size: 'md' }), h('h2', {}, change.up ? 'Card upgraded!' : 'Card downgraded'), h('p', {}, change.up ? `Your bank hit ${fmt$(change.to.min)}. Welcome to ${change.to.name} — and a bigger jackpot.` : `You're back to ${change.to.name}.`)); },
      buttons: [{ label: change.up ? 'Nice' : 'Fine', kind: 'primary' }],
    });
  }

  async requestLeave() {
    audio.play('tap');
    if (!this.spinning) return this.leave();
    const choice = await askLeave({ text: 'The reels are still spinning.', afterLabel: 'After this spin', nowLabel: 'Leave now', nowNote: 'Leaving now still pays whatever this spin wins.' });
    if (choice === 'now') { this.payPending(); this.spin = null; this.spinning = false; this.leave(); return; }
    this.leaving = choice === 'after';
  }

  // leaving mid-spin: the token is spent and the prize was already decided, so pay it rather than lose it
  payPending() {
    const r = this.spin && !this.spin.settled ? this.pending : null;
    if (!r) return;
    if (r.cash) bank.award(r.cash, r.kind === 'jackpot' ? 'Slots jackpot' : 'Slots · ' + r.name);
    if (r.tokenBack) bank.addTokens(1);
    if (r.kind === 'jackpot') earnFeat('jackpots');
  }

  async leave() {
    if (this.stopped) return;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.stopClips();
    this.onLeave();
  }
}

function loadImg(url) { return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function stopClip(a) { try { a?.pause(); } catch { /* ignore */ } }
