// Chip Stack (v203) — the Puzzle Parlor's block-fitting puzzle. Rules and dealing live in core/chipstack.js.
// Drag a shape from the tray onto the board; full rows and columns clear. Reach the round's target to win it (it pays);
// if none of the shapes in hand fit anywhere, the round is over (no money lost — try again). One free "New shapes"
// per round swaps the hand; winning without it adds the clean bonus. Difficulty moves by itself, and every fifth
// round is an easier breather.
import { h, clear, modal, sleep } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { earnFeat } from './titleBanner.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { SIZE, SHAPES, fits, place, dealHand, anyMove, handEmpty, fullLines, newGame, nextDifficulty, payoutFor, CLEAN_BONUS } from '../core/chipstack.js';

const BREATHER_EVERY = 5;
const LINE_WORDS = ['', 'Nice!', 'Double!', 'Triple!', 'Fantastic!', 'Incredible!', 'Unbelievable!'];

export class ChipStack {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.prog = bank.puzzle('chips');
    this.busy = false;
  }

  start() { if (!this.prog.game) this.newRound(); this.render(); if (!anyMove(this.prog.game)) this.stuck(); }

  newRound() {
    const p = this.prog;
    const breather = p.level % BREATHER_EVERY === 0;
    p.game = newGame(breather ? Math.max(0, p.diff - 3) : p.diff);
    p.breather = breather; p.shuffles = 0; p.seconds = 0;
    bank.save();
  }

  // ---------- drawing ----------
  render() {
    clear(this.root);
    const p = this.prog;
    this.screen = h('div', { class: 'puzzle-screen cs-screen' });
    this.bankEl = h('b', {}, fmt$(bank.state.bank));
    this.screen.append(h('div', { class: 'topbar' },
      h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); this.leave(); } }, '‹ Parlor'),
      h('h2', {}, `Chip Stack · Round ${p.level}`),
      h('div', { class: 'topbar-bank' }, 'Bank ', this.bankEl, ' · ', tierBadge(bank.tier)),
    ));
    this.scoreEl = h('div', { class: 'cs-score' });
    this.barFill = h('div', { class: 'cs-bar-fill' });
    this.payEl = h('div', { class: 'pz-pay' });
    this.shuffleBtn = h('button', { class: 'btn ghost pz-hint', onClick: () => this.shuffle() }, '🔄 New shapes');
    const side = h('div', { class: 'pz-side' },
      h('div', { class: 'pz-how' }, 'Drag a shape onto the board. Fill a row or column to clear it. Reach the target to win the round.'),
      h('div', { class: 'cs-progress' }, this.scoreEl, h('div', { class: 'cs-bar' }, this.barFill)),
      this.payEl, this.shuffleBtn,
    );
    this.boardEl = h('div', { class: 'cs-board' });
    this.cells = [];
    for (let i = 0; i < SIZE * SIZE; i++) { const c = h('div', { class: 'cs-cell' }); this.cells.push(c); this.boardEl.append(c); }
    this.popEl = h('div', { class: 'cs-pop' });
    this.wrap = h('div', { class: 'cs-wrap' }, h('div', { class: 'cs-frame' }, this.boardEl, this.popEl));
    this.trayEl = h('div', { class: 'cs-tray' });
    this.screen.append(h('div', { class: 'pz-body' }, side, this.wrap, this.trayEl));
    // the top bar (Parlor button, title, bank) sits at the head of the side panel so the board gets the full height
    this.screen.querySelector('.pz-side')?.prepend(this.screen.querySelector('.topbar'));
    this.root.append(this.screen);
    this.layout();
    this.paintBoard(); this.paintTray(); this.updateSide();
    this.timer = setInterval(() => { if (!document.hidden) { p.seconds++; if (p.seconds % 5 === 0) bank.save(); } }, 1000);
    this.onResize = () => { this.layout(); this.paintTray(); };
    window.addEventListener('resize', this.onResize);
  }

  layout() {
    const r = this.wrap.getBoundingClientRect();
    this.cell = Math.max(22, Math.floor(Math.min((r.width - 20) / SIZE, (r.height - 20) / SIZE, 72)));
    this.boardEl.style.setProperty('--cell', this.cell + 'px');
    this.trayEl.style.setProperty('--cell', this.cell + 'px');
  }

  paintBoard() { this.paintCells(this.prog.game.board); }

  paintTray() {
    clear(this.trayEl);
    const g = this.prog.game;
    const mini = Math.max(14, Math.round(this.cell * 0.55));
    g.tray.forEach((piece, slot) => {
      const box = h('div', { class: 'cs-slot' });
      if (piece) {
        const sh = SHAPES[piece.shape];
        const el = this.shapeEl(sh, piece.color, mini);
        el.classList.add('cs-traypiece');
        if (!this.canGoAnywhere(sh)) el.classList.add('nofit');
        el.addEventListener('pointerdown', (e) => this.startDrag(e, slot, el));
        box.append(el);
      }
      this.trayEl.append(box);
    });
  }
  canGoAnywhere(sh) { for (let y = 0; y <= SIZE - sh.h; y++) for (let x = 0; x <= SIZE - sh.w; x++) if (fits(this.prog.game.board, sh, x, y)) return true; return false; }

  shapeEl(sh, color, size) {
    const el = h('div', { class: 'cs-shape', style: { width: sh.w * size + 'px', height: sh.h * size + 'px' } });
    for (const [dx, dy] of sh.cells) el.append(h('div', { class: 'cs-cell on ' + color, style: { left: dx * size + 'px', top: dy * size + 'px', width: size + 'px', height: size + 'px' } }));
    return el;
  }

  updateSide() {
    const p = this.prog, g = p.game;
    this.scoreEl.replaceChildren(h('b', {}, g.score.toLocaleString()), ' of ', g.target.toLocaleString());
    this.barFill.style.width = Math.min(100, (g.score / g.target) * 100) + '%';
    const clean = !p.shuffles;
    this.payEl.replaceChildren(h('div', { class: 'pz-pay-label' }, p.breather ? 'An easy round · pays' : 'This round pays'), h('div', { class: 'pz-pay-amt' }, fmt$(payoutFor(g.diff, false))),
      h('div', { class: 'pz-pay-bonus' + (clean ? '' : ' lost') }, clean ? `+${fmt$(CLEAN_BONUS)} if you don't use New shapes` : 'Clean-round bonus gone'));
    this.shuffleBtn.disabled = p.shuffles >= 1 || this.busy;
    this.shuffleBtn.textContent = p.shuffles >= 1 ? '🔄 Used this round' : '🔄 New shapes';
  }

  // ---------- dragging ----------
  startDrag(e, slot, trayPiece) {
    if (this.busy) return;
    e.preventDefault();
    const piece = this.prog.game.tray[slot]; if (!piece) return;
    const sh = SHAPES[piece.shape];
    const float = this.shapeEl(sh, piece.color, this.cell);
    float.classList.add('cs-float');
    document.body.append(float);
    trayPiece.classList.add('lifted');
    audio.play('tap');
    // the shape rides above the finger so the finger doesn't hide where it's going. v214 fix (Nic: couldn't put
    // blocks on the bottom row): with the board now filling the screen's height the finger had no room below it to
    // reach the bottom row, so near the bottom the lift eases off, and anywhere over the board a shape hanging off
    // the bottom edge snaps up onto the last rows.
    const gap = this.cell * 1.2;
    let spot = null;
    const move = (ev) => {
      const br = this.boardEl.getBoundingClientRect();
      const ease = Math.max(0, Math.min(1, (br.bottom - ev.clientY) / (this.cell * 2.5)));   // 1 high up → 0 at the bottom edge
      const lift = gap * ease + (sh.h * this.cell) / 2;
      const fx = ev.clientX - (sh.w * this.cell) / 2, fy = ev.clientY - (sh.h * this.cell) / 2 - lift;
      float.style.transform = `translate(${fx}px, ${fy}px)`;
      let x = Math.round((fx - br.left) / this.cell), y = Math.round((fy - br.top) / this.cell);
      const over = ev.clientX >= br.left - this.cell && ev.clientX <= br.right + this.cell && ev.clientY >= br.top && ev.clientY <= br.bottom + this.cell * 1.5;
      if (over) { x = Math.max(0, Math.min(SIZE - sh.w, x)); y = Math.max(0, Math.min(SIZE - sh.h, y)); }
      const ok = fits(this.prog.game.board, sh, x, y);
      const key = ok ? x + ',' + y : null;
      if (key !== (spot && spot.key)) { spot = ok ? { x, y, key } : null; this.preview(sh, piece.color, spot); }
    };
    const up = async () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      float.remove(); trayPiece.classList.remove('lifted');
      this.preview(null);
      if (spot) await this.drop(slot, spot.x, spot.y);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    move(e);
  }

  // where it would land, and which lines that would clear
  preview(sh, color, spot) {
    for (const c of this.cells) c.classList.remove('ghost', 'willclear', ...Object.keys(GHOST_COLORS).map((k) => 'g-' + k));
    if (!sh || !spot) return;
    const b = this.prog.game.board.slice();
    for (const [dx, dy] of sh.cells) { const i = (spot.y + dy) * SIZE + spot.x + dx; b[i] = color; this.cells[i].classList.add('ghost', 'g-' + color); }
    const { rows, cols } = fullLines(b);
    for (const r of rows) for (let j = 0; j < SIZE; j++) this.cells[r * SIZE + j].classList.add('willclear');
    for (const c of cols) for (let j = 0; j < SIZE; j++) this.cells[j * SIZE + c].classList.add('willclear');
  }

  async drop(slot, x, y) {
    const p = this.prog, g = p.game;
    const piece = g.tray[slot]; if (!piece) return;
    const sh = SHAPES[piece.shape];
    this.busy = true;
    // the board as it looks the moment the shape lands (lines still full), before anything clears
    const landed = g.board.slice();
    for (const [dx, dy] of sh.cells) landed[(y + dy) * SIZE + x + dx] = piece.color;
    const r = place(g, slot, x, y);
    if (!r) { this.busy = false; return; }
    audio.play('chip');
    if (r.lines >= 3) earnFeat('fullHouse');   // Full House (v213)
    if (r.lines) {
      this.paintCells(landed);
      for (const i of r.cleared) this.cells[i].classList.add('clearing');
      audio.play(r.lines > 1 ? 'chips' : 'deal');
      this.pop(`${LINE_WORDS[Math.min(r.lines, LINE_WORDS.length - 1)]} +${r.pts}`, r.lines);
      await sleep(420);
      for (const i of r.cleared) this.cells[i].classList.remove('clearing');
    }
    this.paintBoard();
    if (handEmpty(g)) dealHand(g);
    this.busy = false;
    this.paintTray(); this.updateSide();
    bank.save();
    if (g.score >= g.target) return this.finish(true);
    if (!anyMove(g)) return this.stuck();
  }
  // nothing in hand fits: if New shapes hasn't been used, point at it instead of ending the round
  stuck() {
    if (this.prog.shuffles < 1) {
      this.pop('No room — try New shapes', 1);
      this.shuffleBtn.classList.add('nudge');
      return;
    }
    return this.finish(false);
  }
  paintCells(b) { b.forEach((v, i) => { this.cells[i].className = 'cs-cell' + (v ? ' on ' + v : ''); }); }

  pop(text, lines) {
    this.popEl.textContent = text;
    this.popEl.className = 'cs-pop show' + (lines > 1 ? ' big' : '');
    clearTimeout(this.popT); this.popT = setTimeout(() => { this.popEl.className = 'cs-pop'; }, 1100);
  }

  shuffle() {
    const p = this.prog;
    if (this.busy || p.shuffles >= 1) return;
    audio.play('deal');
    p.shuffles++;
    dealHand(p.game);
    bank.save();
    this.shuffleBtn.classList.remove('nudge');
    this.paintTray(); this.updateSide();
    if (!anyMove(p.game)) this.finish(false);   // even the new shapes don't fit: that's the round
  }

  // ---------- end of a round ----------
  async finish(won) {
    const p = this.prog, g = p.game;
    clearInterval(this.timer);
    if (!p.breather || !won) p.diff = nextDifficulty(p.diff, { won, score: g.score, target: g.target, shuffles: p.shuffles });
    if (won) {
      const clean = !p.shuffles;
      const base = payoutFor(g.diff, false), bonus = clean ? CLEAN_BONUS : 0;
      bank.award(base + bonus, `Chip Stack ${p.level}`);
      if (clean && g.diff >= 8) earnFeat('stackMaster');   // titles (v213)
      earnFeat('parlorSolves');
      this.bankEl.textContent = fmt$(bank.state.bank);
      audio.play('win');
      p.level++; p.won = (p.won || 0) + 1;
      p.game = null; bank.save();
      const again = await modal({
        title: 'Round won!', className: 'pz-win',
        body: (el) => el.append(h('div', { class: 'pz-win-amt' }, '+' + fmt$(base + bonus)),
          h('p', {}, `${g.score.toLocaleString()} points. ` + (clean ? `${fmt$(base)} plus a ${fmt$(CLEAN_BONUS)} bonus for not needing new shapes.` : `${fmt$(base)} into the bank.`))),
        buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Next round ›', kind: 'primary', value: true }],
      });
      if (again) { this.cleanup(); this.newRound(); this.render(); } else this.leave();
      return;
    }
    audio.play('lose');
    p.game = null; bank.save();
    const again = await modal({
      title: 'Out of room', className: 'pz-win',
      body: (el) => el.append(h('p', {}, `None of those shapes fit. You reached ${g.score.toLocaleString()} of ${g.target.toLocaleString()} — no money lost.`),
        h('p', { class: 'muted small' }, 'The next round will be a little easier.')),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Try again ›', kind: 'primary', value: true }],
    });
    if (again) { this.cleanup(); this.newRound(); this.render(); } else this.leave();
  }

  cleanup() { clearInterval(this.timer); clearTimeout(this.popT); window.removeEventListener('resize', this.onResize); }
  leave() { this.cleanup(); bank.save(); this.onLeave(); }
}

const GHOST_COLORS = { red: 1, blue: 1, green: 1, purple: 1, orange: 1, teal: 1, gold: 1, pink: 1 };
