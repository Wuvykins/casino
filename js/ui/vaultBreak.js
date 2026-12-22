// Vault Break (v202) — the Puzzle Parlor's slide-out puzzle. Rules and board generation live in core/vault.js.
// Tap a bar: it slides off the way its arrow points if the lane is clear; if not, it bumps whatever's in the way and
// comes back (a "bump" — no penalty but the clean-solve bonus). Frozen bars thaw as others leave; crates break.
// Free to play; each solve pays a little. Difficulty moves by itself, up when it's going well and back down when it
// isn't, with an easier "breather" every fifth puzzle.
import { h, clear, modal, sleep } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { DIRS, generateBoard, canLeave, removeBar, solved, freeBars, nextDifficulty, payoutFor } from '../core/vault.js';

const ARROW = { U: '▲', D: '▼', L: '◀', R: '▶' };
const BREATHER_EVERY = 5;

export class VaultBreak {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.prog = bank.puzzle('vault');
    this.busy = false;
  }

  start() {
    const p = this.prog;
    if (!p.board) this.newBoard();
    this.render();
  }

  newBoard() {
    const p = this.prog;
    const breather = p.level % BREATHER_EVERY === 0;
    const d = breather ? Math.max(0, p.diff - 3) : p.diff;
    p.board = generateBoard(d);
    p.breather = breather; p.mistakes = 0; p.hints = 0; p.seconds = 0;
    bank.save();
  }

  // ---------- drawing ----------
  render() {
    clear(this.root);
    const p = this.prog, b = p.board;
    this.screen = h('div', { class: 'puzzle-screen vault' });
    this.levelEl = h('h2', {}, `Vault Break · Level ${p.level}`);
    this.bankEl = h('b', {}, fmt$(bank.state.bank));
    const top = h('div', { class: 'topbar' },
      h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); this.leave(); } }, '‹ Parlor'),
      this.levelEl,
      h('div', { class: 'topbar-bank' }, 'Bank ', this.bankEl, ' · ', tierBadge(bank.tier)),
    );
    this.payEl = h('div', { class: 'pz-pay' });
    this.noteEl = h('div', { class: 'pz-note' });
    this.hintBtn = h('button', { class: 'btn ghost pz-hint', onClick: () => this.hint() }, '💡 Hint');
    const side = h('div', { class: 'pz-side' },
      h('div', { class: 'pz-how' }, 'Tap a bar to slide it out the way its arrow points. Clear the vault.'),
      this.payEl, this.noteEl, this.hintBtn,
    );
    this.boardEl = h('div', { class: 'vb-board' });
    this.wrap = h('div', { class: 'vb-wrap' }, this.boardEl);
    this.screen.append(top, h('div', { class: 'pz-body' }, side, this.wrap));
    this.root.append(this.screen);
    this.drawBoard();
    this.updateSide();
    this.timer = setInterval(() => { if (!document.hidden && !this.busy) { p.seconds++; if (p.seconds % 5 === 0) bank.save(); } }, 1000);
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  layout() {
    const b = this.prog.board;
    const r = this.wrap.getBoundingClientRect();
    const cell = Math.floor(Math.min((r.width - 16) / b.cols, (r.height - 16) / b.rows, 96));
    this.cell = Math.max(24, cell);
    this.boardEl.style.width = this.cell * b.cols + 'px';
    this.boardEl.style.height = this.cell * b.rows + 'px';
    this.boardEl.style.setProperty('--cell', this.cell + 'px');
    for (const bar of b.bars) { const el = this.barEls[bar.id]; if (el) this.place(el, bar); }
    for (const c of b.crates) { const el = this.crateEls[c.id]; if (el) this.place(el, { x: c.x, y: c.y, len: 1, horiz: true }); }
  }
  place(el, bar) {
    const c = this.cell;
    el.style.left = bar.x * c + 'px'; el.style.top = bar.y * c + 'px';
    el.style.width = (bar.horiz ? bar.len : 1) * c + 'px'; el.style.height = (bar.horiz ? 1 : bar.len) * c + 'px';
  }

  drawBoard() {
    const b = this.prog.board;
    clear(this.boardEl);
    this.barEls = {}; this.crateEls = {};
    // the empty grid, as felt with faint cell marks
    this.boardEl.append(h('div', { class: 'vb-grid', style: { backgroundSize: 'var(--cell) var(--cell)' } }));
    for (const c of b.crates) {
      if (c.gone) continue;
      const el = h('div', { class: 'vb-crate' }, h('span', {}, String(c.count)));
      this.crateEls[c.id] = el; this.boardEl.append(el);
    }
    for (const bar of b.bars) {
      if (bar.gone) continue;
      const arrows = h('div', { class: 'vb-arrows' }, ...Array.from({ length: bar.len }, () => h('span', {}, ARROW[bar.dir])));
      const el = h('button', { class: `vb-bar ${bar.color} ${bar.horiz ? 'h' : 'v'}` + (bar.ice ? ' frozen' : ''), 'aria-label': 'bar', 'data-id': bar.id, onClick: () => this.tapBar(bar) },
        arrows, bar.ice ? h('div', { class: 'vb-ice' }, h('span', {}, String(bar.ice))) : null);
      this.barEls[bar.id] = el; this.boardEl.append(el);
    }
    requestAnimationFrame(() => this.layout());
    this.layout();
  }

  updateCounters() {
    const b = this.prog.board;
    for (const bar of b.bars) {
      const el = this.barEls[bar.id]; if (!el || bar.gone) continue;
      const ice = el.querySelector('.vb-ice');
      if (bar.ice > 0 && ice) ice.querySelector('span').textContent = String(bar.ice);
      else if (ice) { ice.classList.add('thaw'); el.classList.remove('frozen'); setTimeout(() => ice.remove(), 450); }
    }
    for (const c of b.crates) {
      const el = this.crateEls[c.id]; if (!el) continue;
      if (c.gone) { el.classList.add('broken'); setTimeout(() => el.remove(), 500); delete this.crateEls[c.id]; }
      else el.querySelector('span').textContent = String(c.count);
    }
  }

  updateSide() {
    const p = this.prog, b = p.board;
    const clean = !p.mistakes && !p.hints;
    this.payEl.replaceChildren(h('div', { class: 'pz-pay-label' }, 'This vault pays'), h('div', { class: 'pz-pay-amt' }, fmt$(payoutFor(b.diff, false))),
      h('div', { class: 'pz-pay-bonus' + (clean ? '' : ' lost') }, clean ? `+${fmt$(5)} for a clean solve` : 'Clean-solve bonus gone'));
    const left = b.bars.filter((x) => !x.gone).length;
    this.noteEl.textContent = (p.breather ? 'An easy one. ' : '') + `${left} bar${left === 1 ? '' : 's'} left` + (p.mistakes ? ` · ${p.mistakes} bump${p.mistakes === 1 ? '' : 's'}` : '');
  }

  // ---------- play ----------
  async tapBar(bar) {
    if (this.busy || bar.gone) return;
    const p = this.prog, b = p.board;
    const el = this.barEls[bar.id];
    this.clearHint();
    const r = canLeave(b, bar);
    const [dx, dy] = DIRS[bar.dir];
    if (r.ok) {
      this.busy = true;
      audio.play('deal');
      const far = (Math.max(b.cols, b.rows) + bar.len + 1) * this.cell;
      el.classList.add('leaving');
      el.style.transform = `translate(${dx * far}px, ${dy * far}px)`;
      removeBar(b, bar);
      bank.save();
      await sleep(180);
      this.updateCounters();
      this.updateSide();
      if (b.crates.some((c) => c.gone && this.crateEls[c.id])) audio.play('chips');
      await sleep(220);
      el.remove(); delete this.barEls[bar.id];
      this.busy = false;
      if (solved(b)) this.win();
      return;
    }
    if (r.frozen) {
      audio.play('check');
      el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
      this.noteEl.textContent = `That one's frozen — clear ${bar.ice} more to thaw it.`;
      return;
    }
    // blocked: it slides up to whatever's in the way, knocks, and comes back
    this.busy = true;
    p.mistakes++;
    const go = r.steps * this.cell + this.cell * 0.18;
    el.classList.add('bump');
    el.style.transform = `translate(${dx * go}px, ${dy * go}px)`;
    await sleep(140 + r.steps * 40);
    audio.play('check');
    const blocker = typeof r.by === 'string' ? this.crateEls[+r.by.split(':')[1]] : this.barEls[r.by];
    blocker?.classList.remove('knocked'); void blocker?.offsetWidth; blocker?.classList.add('knocked');
    el.style.transform = '';
    await sleep(200);
    el.classList.remove('bump');
    this.busy = false;
    bank.save();
    this.updateSide();
  }

  hint() {
    if (this.busy) return;
    audio.play('tap');
    const free = freeBars(this.prog.board);
    if (!free.length) return;
    this.clearHint();
    const el = this.barEls[free[0].id];
    el?.classList.add('hinted');
    this.prog.hints++; bank.save(); this.updateSide();
    this.hintT = setTimeout(() => this.clearHint(), 2600);
  }
  clearHint() { clearTimeout(this.hintT); this.boardEl?.querySelectorAll('.hinted').forEach((e) => e.classList.remove('hinted')); }

  async win() {
    const p = this.prog, b = p.board;
    clearInterval(this.timer);
    const clean = !p.mistakes && !p.hints;
    const base = payoutFor(b.diff, false), bonus = clean ? 5 : 0;
    bank.award(base + bonus, `Vault Break ${p.level}`);
    this.bankEl.textContent = fmt$(bank.state.bank);
    audio.play('win');
    // next one's difficulty: a breather doesn't move it (it was easy on purpose)
    if (!p.breather) p.diff = nextDifficulty(p.diff, { mistakes: p.mistakes, hints: p.hints, seconds: p.seconds, bars: b.bars.length });
    p.level++; p.board = null; p.solved = (p.solved || 0) + 1;
    bank.save();
    this.boardEl.classList.add('opened');
    await sleep(500);
    const again = await modal({
      title: 'Vault cracked!', className: 'pz-win',
      body: (el) => el.append(
        h('div', { class: 'pz-win-amt' }, '+' + fmt$(base + bonus)),
        h('p', {}, clean ? `Clean solve — ${fmt$(base)} plus a ${fmt$(5)} bonus.` : `${fmt$(base)} into the bank.`),
      ),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Next vault ›', kind: 'primary', value: true }],
    });
    if (again) { this.cleanup(); this.newBoard(); this.render(); }
    else this.leave();
  }

  cleanup() { clearInterval(this.timer); clearTimeout(this.hintT); window.removeEventListener('resize', this.onResize); }
  leave() { this.cleanup(); bank.save(); this.onLeave(); }
}
