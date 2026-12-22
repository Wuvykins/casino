// Ring Toss (v205) — the Puzzle Parlor's untangling puzzle. Rules and board generation live in core/ringtoss.js.
// Tap a piece: it turns a quarter clockwise on its clamp (or bumps, if an arm would swing into a neighbour reaching
// back — that costs nothing). Anything hooked to nothing pops off. Clear the board within the turns allowed.
// Out of turns: no money lost, try the same board again. Free to play; each clear pays a little. Difficulty moves by
// itself, and every fifth board is an easy breather.
import { h, clear, modal, sleep } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { generateBoard, canTurn, blockerOf, turn, solved, fewestTaps, nextDifficulty, payoutFor } from '../core/ringtoss.js';

const BREATHER_EVERY = 5;
const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const SHADES = {
  red: ['#7d1a12', '#d9473a', '#ff9f94'], blue: ['#123d80', '#3d7fdc', '#a9cbff'], green: ['#145a2c', '#34ad5e', '#a8f0bf'],
  gold: ['#7a5c14', '#dcb64c', '#fff0bf'], purple: ['#3f1d70', '#8653d2', '#d6bcff'], orange: ['#7a3e06', '#e48b2c', '#ffd7a8'],
  teal: ['#0d4f4b', '#2fb4ad', '#aef3ee'], pink: ['#6e1840', '#de5b98', '#ffc0dc'],
};
const L = 0.62;   // how far an arm reaches, in cells (neighbours are 1 apart, so hooked arms overlap)

// a piece drawn at turn 0, centred on 0,0, in cell units
function pieceArt(p) {
  const [dark, mid, light] = SHADES[p.color];
  const g = sv('g');
  let d;
  if (p.kind === 'hook') d = `M0 0 L0 ${-L}`;
  else if (p.kind === 'bar') d = `M0 ${L} L0 ${-L}`;
  else if (p.kind === 'elbow') d = `M0 ${-L} Q0 0 ${L} 0`;
  else { const a0 = (220 * Math.PI) / 180, a1 = (140 * Math.PI) / 180; d = `M${(Math.cos(a0) * L).toFixed(3)} ${(Math.sin(a0) * L).toFixed(3)} A${L} ${L} 0 1 1 ${(Math.cos(a1) * L).toFixed(3)} ${(Math.sin(a1) * L).toFixed(3)}`; }
  g.append(sv('path', { d, fill: 'none', stroke: dark, 'stroke-width': 0.22, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  g.append(sv('path', { d, fill: 'none', stroke: mid, 'stroke-width': 0.15, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  g.append(sv('path', { d, fill: 'none', stroke: light, 'stroke-width': 0.04, 'stroke-linecap': 'round', opacity: 0.8, transform: 'translate(-0.025 -0.025)' }));
  if (p.kind === 'hook') g.append(sv('circle', { cx: 0, cy: -L, r: 0.1, fill: mid, stroke: dark, 'stroke-width': 0.035 }));
  // the clamp: a little silver block on the pivot
  g.append(sv('rect', { x: -0.13, y: -0.1, width: 0.26, height: 0.2, rx: 0.05, fill: '#c9ced4', stroke: '#6d737a', 'stroke-width': 0.03 }));
  g.append(sv('rect', { x: -0.1, y: -0.07, width: 0.2, height: 0.05, rx: 0.02, fill: '#f4f6f8', opacity: 0.8 }));
  return g;
}

export class RingToss {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.prog = bank.puzzle('rings');
    this.busy = false;
  }

  start() { if (!this.prog.board) this.newBoard(); this.render(); }

  newBoard() {
    const p = this.prog;
    const breather = p.level % BREATHER_EVERY === 0;
    p.board = generateBoard(breather ? Math.max(0, p.diff - 3) : p.diff);
    p.breather = breather; p.restarts = 0; p.hints = 0; p.seconds = 0;
    bank.save();
  }

  // ---------- drawing ----------
  render() {
    clear(this.root);
    const p = this.prog;
    this.screen = h('div', { class: 'puzzle-screen rings' });
    this.bankEl = h('b', {}, fmt$(bank.state.bank));
    this.screen.append(h('div', { class: 'topbar' },
      h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); this.leave(); } }, '‹ Parlor'),
      h('h2', {}, `Ring Toss · Board ${p.level}`),
      h('div', { class: 'topbar-bank' }, 'Bank ', this.bankEl, ' · ', tierBadge(bank.tier)),
    ));
    this.turnsEl = h('div', { class: 'rt-turns' });
    this.payEl = h('div', { class: 'pz-pay' });
    this.noteEl = h('div', { class: 'pz-note' });
    this.hintBtn = h('button', { class: 'btn ghost pz-hint', onClick: () => this.hint() }, '💡 Hint');
    this.restartBtn = h('button', { class: 'btn ghost pz-restart', onClick: () => this.restart() }, '↺ Start over');
    const side = h('div', { class: 'pz-side' },
      h('div', { class: 'pz-how' }, 'Tap a piece to turn it. Unhooked pieces pop off. Clear them all before your turns run out.'),
      this.turnsEl, this.payEl, this.noteEl, h('div', { class: 'pz-btns row' }, this.hintBtn, this.restartBtn),
    );
    this.svg = sv('svg', { class: 'rt-svg' });
    this.frameEl = h('div', { class: 'rt-frame' }, this.svg);
    this.wrap = h('div', { class: 'rt-wrap' }, this.frameEl);
    this.screen.append(h('div', { class: 'pz-body' }, side, this.wrap));
    this.root.append(this.screen);
    this.layout(); this.draw(); this.updateSide();
    this.timer = setInterval(() => { if (!document.hidden) { p.seconds++; if (p.seconds % 5 === 0) bank.save(); } }, 1000);
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  layout() {
    const b = this.prog.board;
    const r = this.wrap.getBoundingClientRect();
    // frame just the pieces (the grid the generator used is often bigger than the cluster it grew)
    const xs = b.start.map((q) => q.x), ys = b.start.map((q) => q.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
    const w = x1 - x0 + 1.7, hh = y1 - y0 + 1.7;
    const cell = Math.floor(Math.min((r.width - 16) / w, (r.height - 16) / hh, 120));
    this.span = { x0, y0, x1, y1 };
    this.svg.setAttribute('viewBox', `${x0 - 0.85} ${y0 - 0.85} ${w} ${hh}`);
    this.svg.style.width = cell * w + 'px'; this.svg.style.height = cell * hh + 'px';
  }

  draw() {
    const b = this.prog.board;
    this.svg.replaceChildren();
    this.groups = {};
    // faint pivot marks for the whole grid
    const k = this.span || { x0: 0, y0: 0, x1: b.cols - 1, y1: b.rows - 1 };
    for (let y = k.y0; y <= k.y1; y++) for (let x = k.x0; x <= k.x1; x++) this.svg.append(sv('circle', { cx: x, cy: y, r: 0.05, fill: 'rgba(90,60,20,.18)' }));
    for (const p of b.pieces) {
      if (p.gone) continue;
      const outer = sv('g', { transform: `translate(${p.x} ${p.y})`, class: 'rt-piece', 'data-id': p.id });
      const spin = sv('g', { transform: `rotate(${p.turn * 90})` });
      spin.append(pieceArt(p));
      // a generous invisible tap target
      outer.append(spin, sv('circle', { cx: 0, cy: 0, r: 0.46, fill: 'transparent', class: 'rt-hit' }));
      outer.addEventListener('click', () => this.tap(p));
      this.groups[p.id] = { outer, spin, deg: p.turn * 90 };
      this.svg.append(outer);
    }
  }

  turnsLeft() { const b = this.prog.board; return b.allow - (b.turns || 0); }

  updateSide() {
    const p = this.prog, b = p.board;
    const left = this.turnsLeft();
    this.turnsEl.replaceChildren(h('div', { class: 'pz-pay-label' }, 'Turns left'), h('div', { class: 'rt-turns-n' + (left <= 2 ? ' low' : '') }, String(left)));
    const clean = !p.restarts && !p.hints;
    this.payEl.replaceChildren(h('div', { class: 'pz-pay-label' }, p.breather ? 'An easy one · pays' : 'This board pays'), h('div', { class: 'pz-pay-amt' }, fmt$(payoutFor(b.diff, false))),
      h('div', { class: 'pz-pay-bonus' + (clean ? '' : ' lost') }, clean ? `+${fmt$(5)} with no hints or starting over` : 'Clean-solve bonus gone'));
    const n = b.pieces.filter((x) => !x.gone).length;
    this.noteEl.textContent = `${n} piece${n === 1 ? '' : 's'} to clear`;
  }

  // smooth turn of a piece's art, from its current angle by `by` degrees (and optionally back)
  spinArt(id, by, back = false, ms = 230) {
    const gr = this.groups[id]; if (!gr) return Promise.resolve();
    const from = gr.deg, to = gr.deg + by;
    return new Promise((done) => {
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms);
        const e = back ? Math.sin(k * Math.PI) : 1 - Math.pow(1 - k, 3);
        gr.spin.setAttribute('transform', `rotate(${from + (to - from) * e})`);
        if (k < 1) requestAnimationFrame(step); else { if (!back) gr.deg = to; else gr.spin.setAttribute('transform', `rotate(${from})`); done(); }
      };
      requestAnimationFrame(step);
    });
  }

  // ---------- play ----------
  async tap(p) {
    if (this.busy || p.gone) return;
    const b = this.prog.board;
    this.clearHint();
    if (this.turnsLeft() <= 0) return;
    if (!canTurn(b, p)) {
      // bumps into a neighbour reaching back: a little nudge, and the one in the way flashes
      audio.play('check');
      const q = blockerOf(b, p);
      if (q) { const qo = this.groups[q.id]?.outer; qo?.classList.remove('rt-knock'); void qo?.getBoundingClientRect(); qo?.classList.add('rt-knock'); }
      this.noteEl.textContent = 'It bumps into a piece that\u2019s in the way. Turn that one first.';
      await this.spinArt(p.id, 18, true, 260);
      return;
    }
    this.busy = true;
    audio.play('chip');
    await this.spinArt(p.id, 90);
    const popped = turn(b, p);
    bank.save();
    this.updateSide();
    if (popped.length) {
      audio.play(popped.length > 1 ? 'chips' : 'deal');
      await Promise.all(popped.map((q) => this.popArt(q)));
    }
    this.busy = false;
    if (solved(b)) return this.win();
    if (this.turnsLeft() <= 0) return this.outOfTurns();
  }

  popArt(q) {
    const gr = this.groups[q.id]; if (!gr) return Promise.resolve();
    return new Promise((done) => {
      const t0 = performance.now(), ms = 420;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms);
        gr.outer.setAttribute('transform', `translate(${q.x} ${q.y - k * 0.6}) scale(${1 + k * 0.35})`);
        gr.outer.setAttribute('opacity', String(1 - k));
        if (k < 1) requestAnimationFrame(step); else { gr.outer.remove(); delete this.groups[q.id]; done(); }
      };
      requestAnimationFrame(step);
    });
  }

  hint() {
    if (this.busy) return;
    audio.play('tap');
    const b = this.prog.board;
    this.clearHint();
    const found = fewestTaps(b, { budget: 25000, weight: 3 });
    if (!found || !found.path.length) this.noteEl.textContent = 'That one\u2019s boxed in now — tap Start over.';
    else if (found.taps > this.turnsLeft()) { this.noteEl.textContent = 'Not enough turns left to clear it — tap Start over.'; }
    else {
      this.groups[found.path[0]]?.outer.classList.add('rt-hinted');
      this.noteEl.textContent = 'Try turning that one.';
    }
    this.prog.hints++; bank.save();
    const pay = this.payEl.querySelector('.pz-pay-bonus'); if (pay) { pay.classList.add('lost'); pay.textContent = 'Clean-solve bonus gone'; }
    this.hintT = setTimeout(() => this.clearHint(), 3200);
  }
  clearHint() { clearTimeout(this.hintT); this.svg?.querySelectorAll('.rt-hinted').forEach((e) => e.classList.remove('rt-hinted')); }

  restart(quiet) {
    if (this.busy) return;
    const b = this.prog.board;
    if (!quiet) audio.play('deal');
    b.pieces = b.start.map((q) => ({ ...q }));
    b.turns = 0;
    this.prog.restarts++;
    bank.save();
    this.draw(); this.updateSide();
  }

  async outOfTurns() {
    clearInterval(this.timer);
    audio.play('lose');
    const again = await modal({
      title: 'Out of turns', className: 'pz-win',
      body: (el) => el.append(h('p', {}, 'No money lost. Same board, fresh turns — it can be done in fewer than you think.')),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Try again ›', kind: 'primary', value: true }],
    });
    if (again) { this.cleanup(); this.restart(true); this.render(); }
    else { this.restart(true); this.leave(); }
  }

  async win() {
    const p = this.prog, b = p.board;
    clearInterval(this.timer);
    const clean = !p.restarts && !p.hints;
    const base = payoutFor(b.diff, false), bonus = clean ? 5 : 0;
    bank.award(base + bonus, `Ring Toss ${p.level}`);
    this.bankEl.textContent = fmt$(bank.state.bank);
    audio.play('win');
    if (!p.breather) p.diff = nextDifficulty(p.diff, { restarts: p.restarts, hints: p.hints, seconds: p.seconds, pieces: b.start.length });
    p.level++; p.board = null; p.solved = (p.solved || 0) + 1;
    bank.save();
    const again = await modal({
      title: 'All clear!', className: 'pz-win',
      body: (el) => el.append(h('div', { class: 'pz-win-amt' }, '+' + fmt$(base + bonus)),
        h('p', {}, clean ? `Clean solve — ${fmt$(base)} plus a ${fmt$(5)} bonus.` : `${fmt$(base)} into the bank.`)),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Next board ›', kind: 'primary', value: true }],
    });
    if (again) { this.cleanup(); this.newBoard(); this.render(); } else this.leave();
  }

  cleanup() { clearInterval(this.timer); clearTimeout(this.hintT); window.removeEventListener('resize', this.onResize); }
  leave() { this.cleanup(); bank.save(); this.onLeave(); }
}
