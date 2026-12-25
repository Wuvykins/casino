// Vault Break (v202, rebuilt v204) — drag the coloured blocks to the door of their own colour. Rules and board
// generation live in core/vault.js. A block follows the finger cell by cell and stops at anything in its way; the
// moment it reaches its door (right side, fits through) it slides out. Free to play; each solve pays a little.
// Difficulty moves by itself — up when it's going well, back down when it isn't — with an easy breather every fifth.
import { h, clear, modal, sleep } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { earnFeat } from './titleBanner.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { DIRS, generateBoard, canStep, stepTo, isJump, exitDoor, departs, solved, routeOut, cellsOf, bounds, crateCells, nextDifficulty, payoutFor, CLEAN_BONUS } from '../core/vault.js';

const ARROW = { T: '▲', B: '▼', L: '◀', R: '▶' };
const OUT = { T: [0, -1], B: [0, 1], L: [-1, 0], R: [1, 0] };
// v224 tricks, as told to the player
const TRICK_TEXT = {
  nested: ['🎁', 'Block in a block: outside colour leaves first'],
  rails: ['↔', 'Arrows: only slides that way'],
  portal: ['🌀', 'Portals link two edges'],
  trap: ['🚪', 'Some doors are too narrow'],
  bigCrate: ['📦', 'A big crate in the way'],
  packed: ['🧱', 'Packed tight'],
  par: ['🎯', ''],
};
const BREATHER_EVERY = 5;

export class VaultBreak {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.prog = bank.puzzle('vault');
    // v204: the old tap-the-bars boards don't fit the new door puzzle; and it was too easy, so start no lower than 2
    if (!this.prog.v204) { this.prog.board = null; this.prog.diff = Math.max(2, this.prog.diff || 0); this.prog.v204 = true; bank.save(); }
    this.busy = false;
  }

  start() { globalThis.__vb = this; if (!this.prog.board) this.newBoard(); this.render(); }   // __vb: browser tests read the live board

  newBoard() {
    const p = this.prog;
    const breather = p.level % BREATHER_EVERY === 0;
    p.board = generateBoard(breather ? Math.max(0, p.diff - 3) : p.diff);
    p.breather = breather; p.restarts = 0; p.hints = 0; p.seconds = 0; p.slides = 0; p.moves = 0;
    bank.save();
  }

  // ---------- drawing ----------
  render() {
    clear(this.root);
    const p = this.prog;
    this.screen = h('div', { class: 'puzzle-screen vault' });
    this.bankEl = h('b', {}, fmt$(bank.state.bank));
    this.screen.append(h('div', { class: 'topbar' },
      h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); this.leave(); } }, '‹ Parlor'),
      h('h2', {}, `Vault Break · Level ${p.level}`),
      h('div', { class: 'topbar-bank' }, 'Bank ', this.bankEl, ' · ', tierBadge(bank.tier)),
    ));
    this.payEl = h('div', { class: 'pz-pay' });
    this.noteEl = h('div', { class: 'pz-note' });
    this.hintBtn = h('button', { class: 'btn ghost pz-hint', onClick: () => this.hint() }, '💡 Hint');
    this.restartBtn = h('button', { class: 'btn ghost pz-restart', onClick: () => this.restart() }, '↺ Start over');
    const side = h('div', { class: 'pz-side' },
      h('div', { class: 'pz-how' }, 'Drag each block to the door of its own colour. It has to fit through.'),
      this.tricksEl = h('div', { class: 'vb-tricks' }),
      this.payEl, this.noteEl, h('div', { class: 'pz-btns' }, this.hintBtn, this.restartBtn),
    );
    this.boardEl = h('div', { class: 'vb-board' });
    this.frameEl = h('div', { class: 'vb-frame' }, this.boardEl);
    this.wrap = h('div', { class: 'vb-wrap' }, this.frameEl);
    this.screen.append(h('div', { class: 'pz-body' }, side, this.wrap));
    // the top bar (Parlor button, title, bank) sits at the head of the side panel so the board gets the full height
    this.screen.querySelector('.pz-side')?.prepend(this.screen.querySelector('.topbar'));
    this.root.append(this.screen);
    this.layout(); this.drawBoard(); this.updateSide();
    this.timer = setInterval(() => { if (!document.hidden) { p.seconds++; if (p.seconds % 5 === 0) bank.save(); } }, 1000);
    this.onResize = () => { this.layout(); this.drawBoard(); };
    window.addEventListener('resize', this.onResize);
  }

  layout() {
    const b = this.prog.board;
    const r = this.wrap.getBoundingClientRect();
    // a gutter of ~0.55 cells all round holds the doors
    const cell = Math.floor(Math.min((r.width - 12) / (b.cols + 1.1), (r.height - 12) / (b.rows + 1.1), 92));
    this.cell = Math.max(26, cell);
    this.gut = Math.round(this.cell * 0.55);
    this.boardEl.style.width = this.cell * b.cols + 'px';
    this.boardEl.style.height = this.cell * b.rows + 'px';
    this.frameEl.style.padding = this.gut + 'px';
    this.screen.style.setProperty('--cell', this.cell + 'px');
  }

  drawBoard() {
    const b = this.prog.board, c = this.cell;
    clear(this.boardEl);
    this.blockEls = {}; this.crateEls = {}; this.doorEls = {};
    this.boardEl.append(h('div', { class: 'vb-grid' }));
    // doors, out in the gutter, arrows pointing the way out
    for (const d of b.doors) {
      const horiz = d.side === 'T' || d.side === 'B';
      const st = horiz
        ? { left: d.start * c + 'px', width: d.len * c + 'px', height: this.gut - 4 + 'px', top: d.side === 'T' ? -this.gut + 'px' : b.rows * c + 4 + 'px' }
        : { top: d.start * c + 'px', height: d.len * c + 'px', width: this.gut - 4 + 'px', left: d.side === 'L' ? -this.gut + 'px' : b.cols * c + 4 + 'px' };
      const el = h('div', { class: `vb-door ${d.color} ${horiz ? 'h' : 'v'}`, style: st }, ...Array.from({ length: d.len }, () => h('span', {}, ARROW[d.side])));
      this.doorEls[d.id] = el; this.boardEl.append(el);
    }
    for (const k of b.crates) {
      if (k.gone) continue;
      const el = h('div', { class: 'vb-crate' + (k.big ? ' big' : ''), style: { left: k.x * c + 'px', top: k.y * c + 'px', width: (k.w || 1) * c + 'px', height: (k.h || 1) * c + 'px' } }, h('span', {}, String(k.count)));
      this.crateEls[k.id] = el; this.boardEl.append(el);
    }
    // portals (v224): a swirl in the gutter at each end of the pair
    for (const pt of b.portals || []) for (const end of [pt.a, pt.b]) {
      const horiz = end.side === 'T' || end.side === 'B';
      const st = horiz
        ? { left: end.pos * c + 'px', width: c + 'px', height: this.gut - 4 + 'px', top: end.side === 'T' ? -this.gut + 'px' : b.rows * c + 4 + 'px' }
        : { top: end.pos * c + 'px', height: c + 'px', width: this.gut - 4 + 'px', left: end.side === 'L' ? -this.gut + 'px' : b.cols * c + 4 + 'px' };
      this.boardEl.append(h('div', { class: `vb-portal ${horiz ? 'h' : 'v'}`, style: st }, h('i')));
    }
    for (const blk of b.blocks) {
      if (blk.gone) continue;
      const el = this.blockEl(blk);
      this.blockEls[blk.id] = el; this.boardEl.append(el);
    }
  }

  // one block's element: a solid piece (each cell reaches into its neighbours, rounded only on the outside); a nested
  // block shows its inner block as a core in the inner colour; a rail block carries its ↔ / ↕
  blockEl(blk) {
    const c = this.cell;
    const k = bounds({ ...blk, x: 0, y: 0 });
    const el = h('div', { class: `vb-block ${blk.color}` + (blk.ice ? ' frozen' : '') + (blk.inner ? ' nested' : ''), 'data-id': blk.id, style: { width: (k.x1 + 1) * c + 'px', height: (k.y1 + 1) * c + 'px' } });
    const has = (x, y) => blk.cells.some(([cx, cy]) => cx === x && cy === y);
    const g = 3, R = Math.round(c * 0.16), gi = Math.round(c * 0.22), Ri = Math.round(c * 0.12);
    const shape = (dx, dy, gap, rad) => {
      const up = has(dx, dy - 1), dn = has(dx, dy + 1), lf = has(dx - 1, dy), rt = has(dx + 1, dy);
      return { up, dn, lf, rt, style: { left: (lf ? 0 : gap) + 'px', right: (rt ? 0 : gap) + 'px', top: (up ? 0 : gap) + 'px', bottom: (dn ? 0 : gap) + 'px',
        borderRadius: `${!up && !lf ? rad : 0}px ${!up && !rt ? rad : 0}px ${!dn && !rt ? rad : 0}px ${!dn && !lf ? rad : 0}px`,
        borderTopWidth: up ? 0 : '2px', borderBottomWidth: dn ? 0 : '2px', borderLeftWidth: lf ? 0 : '2px', borderRightWidth: rt ? 0 : '2px' } };
    };
    const mid = blk.cells[Math.floor((blk.cells.length - 1) / 2)];
    blk.cells.forEach(([dx, dy], i) => {
      const f = shape(dx, dy, g, R);
      const face = h('div', { class: 'vb-face' + (f.up ? '' : ' top') + (f.dn ? '' : ' bottom'), style: f.style });
      const core = blk.inner ? h('div', { class: `vb-core ${blk.inner}`, style: shape(dx, dy, gi, Ri).style }) : null;
      const rail = blk.rail && dx === mid[0] && dy === mid[1] ? h('span', { class: 'vb-rail' }, blk.rail === 'h' ? '↔' : '↕') : null;
      el.append(h('div', { class: 'vb-cell', style: { left: dx * c + 'px', top: dy * c + 'px', width: c + 'px', height: c + 'px' } },
        face, core, rail, blk.ice ? h('div', { class: 'vb-ice' }, i === 0 ? h('span', {}, String(blk.ice)) : null) : null));
    });
    this.place(el, blk);
    el.addEventListener('pointerdown', (e) => this.grab(e, blk, el));
    return el;
  }
  place(el, blk) { el.style.transform = `translate(${blk.x * this.cell}px, ${blk.y * this.cell}px)`; }

  // clean = no hints, no starting over, and (on a par board) within par
  isClean() { const p = this.prog, b = p.board; return !p.restarts && !p.hints && (!b.par || (p.moves || 0) <= b.par); }

  updateSide() {
    const p = this.prog, b = p.board;
    const clean = this.isClean();
    const why = b.par ? `+${fmt$(CLEAN_BONUS)} in par (${b.par} moves), no hints` : `+${fmt$(CLEAN_BONUS)} with no hints or starting over`;
    this.payEl.replaceChildren(h('div', { class: 'pz-pay-label' }, p.breather ? 'An easy one · pays' : 'This vault pays'), h('div', { class: 'pz-pay-amt' }, fmt$(payoutFor(b.diff, false))),
      h('div', { class: 'pz-pay-bonus' + (clean ? '' : ' lost') }, clean ? why : 'Clean-solve bonus gone'));
    // what's special about this vault (v224)
    this.tricksEl.replaceChildren(...(b.tricks || []).filter((t) => t !== 'par' && TRICK_TEXT[t]).map((t) => h('div', { class: 'vb-trick' }, h('b', {}, TRICK_TEXT[t][0]), ' ', TRICK_TEXT[t][1])));
    const left = b.blocks.filter((x) => !x.gone).length;
    this.noteEl.textContent = `${left} block${left === 1 ? '' : 's'} to go` + (b.par ? ` · moves ${p.moves || 0} of par ${b.par}` : '');
  }

  // ---------- dragging ----------
  grab(e, blk, el) {
    if (this.busy || blk.gone) return;
    e.preventDefault();
    this.clearHint();
    if (blk.ice > 0) {
      audio.play('check');
      el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
      this.noteEl.textContent = `That one's frozen — get ${blk.ice} more block${blk.ice === 1 ? '' : 's'} out to thaw it.`;
      return;
    }
    const b = this.prog.board;
    let sx = e.clientX, sy = e.clientY, ox = blk.x, oy = blk.y;
    el.classList.add('held');
    let moved = 0;
    const move = (ev) => {
      if (blk.gone) return;
      const wantX = ox + Math.round((ev.clientX - sx) / this.cell), wantY = oy + Math.round((ev.clientY - sy) / this.cell);
      // step toward where the finger is, one cell at a time, the longer way first; stop at anything in the way
      for (let n = 0; n < 24; n++) {
        const ddx = wantX - blk.x, ddy = wantY - blk.y;
        if (!ddx && !ddy) break;
        const tryDirs = Math.abs(ddx) >= Math.abs(ddy)
          ? [ddx ? (ddx > 0 ? 'R' : 'L') : null, ddy ? (ddy > 0 ? 'D' : 'U') : null]
          : [ddy ? (ddy > 0 ? 'D' : 'U') : null, ddx ? (ddx > 0 ? 'R' : 'L') : null];
        const dir = tryDirs.find((d) => d && canStep(b, blk, d));
        if (!dir) break;
        const to = stepTo(b, blk, dir), jump = isJump(blk, to);
        blk.x = to[0]; blk.y = to[1]; moved++;
        if (jump) {
          // through the portal: pop out of the far swirl, and carry on from there with the finger where it is
          el.style.transition = 'none'; this.place(el, blk); void el.offsetWidth; el.style.transition = '';
          el.classList.remove('warp'); void el.offsetWidth; el.classList.add('warp'); audio.play('flip');
          sx = ev.clientX; sy = ev.clientY; ox = blk.x; oy = blk.y;
          const door = exitDoor(b, blk);
          if (door) { finish(); this.leaveBy(blk, el, door); }
          return;
        }
        this.place(el, blk);
        const door = exitDoor(b, blk);
        if (door) { finish(); this.leaveBy(blk, el, door); return; }
      }
    };
    const finish = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      el.classList.remove('held');
      this.prog.slides += moved;
      if (moved) this.prog.moves = (this.prog.moves || 0) + 1;   // one drag = one move (for par)
      if (moved) audio.play('chip');
      bank.save();
    };
    const end = () => finish();
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }

  async leaveBy(blk, el, door) {
    const b = this.prog.board;
    this.busy = true;
    this.place(el, blk); void el.offsetWidth;
    await sleep(100);   // finish the last step into the doorway, then go straight out through it
    audio.play('deal');
    const [dx, dy] = OUT[door.side];
    const far = (Math.max(b.cols, b.rows) + 3) * this.cell;
    el.classList.add('exiting');
    el.style.transform = `translate(${blk.x * this.cell + dx * far}px, ${blk.y * this.cell + dy * far}px)`;
    const de = this.doorEls[door.id]; de?.classList.remove('flash'); void de?.offsetWidth; de?.classList.add('flash');
    const what = departs(b, blk);
    if (what === 'shed') {
      // the shell slid off: the inner block is left behind, in its own colour, right where it was (v224)
      const inner = this.blockEl(blk); inner.classList.add('emerge');
      this.blockEls[blk.id] = inner; this.boardEl.append(inner);
    }
    bank.save();
    await sleep(380);
    el.remove(); if (what === 'out') delete this.blockEls[blk.id];
    // thaw and crack what the departure ticked down
    for (const o of b.blocks) {
      const oe = this.blockEls[o.id]; if (!oe || o.gone) continue;
      const ices = oe.querySelectorAll('.vb-ice');
      if (o.ice > 0) { const s = oe.querySelector('.vb-ice span'); if (s) s.textContent = String(o.ice); }
      else if (ices.length) { oe.classList.remove('frozen'); ices.forEach((i) => { i.classList.add('thaw'); setTimeout(() => i.remove(), 450); }); }
    }
    for (const k of b.crates) {
      const ke = this.crateEls[k.id]; if (!ke) continue;
      if (k.gone) { ke.classList.add('broken'); audio.play('chips'); setTimeout(() => ke.remove(), 500); delete this.crateEls[k.id]; }
      else ke.querySelector('span').textContent = String(k.count);
    }
    this.updateSide();
    this.busy = false;
    // a block that lost its shell may already be sitting at its own door
    if (!blk.gone) { const d2 = exitDoor(b, blk); if (d2) return this.leaveBy(blk, this.blockEls[blk.id], d2); }
    if (solved(b)) this.win();
  }

  // ---------- help ----------
  hint() {
    if (this.busy) return;
    audio.play('tap');
    const b = this.prog.board;
    this.clearHint();
    const ready = b.blocks.find((x) => !x.gone && routeOut(b, x));
    if (ready) {
      this.blockEls[ready.id]?.classList.add('hinted');
      const door = b.doors.find((d) => d.color === ready.color && !d.trap); this.doorEls[door?.id]?.classList.add('hinted');
      this.noteEl.textContent = 'That one has a clear way to its door.';
    } else {
      this.noteEl.textContent = 'Nothing can get straight out yet — slide a block out of someone\u2019s way first.';
      const blocker = b.blocks.find((x) => !x.gone && !x.ice && ['U', 'D', 'L', 'R'].some((d) => canStep(b, x, d)));
      if (blocker) this.blockEls[blocker.id]?.classList.add('hinted');
    }
    this.prog.hints++; bank.save();
    this.hintT = setTimeout(() => this.clearHint(), 3200);
    const pay = this.payEl.querySelector('.pz-pay-bonus'); if (pay) { pay.classList.add('lost'); pay.textContent = 'Clean-solve bonus gone'; }
  }
  clearHint() { clearTimeout(this.hintT); this.boardEl?.querySelectorAll('.hinted').forEach((e) => e.classList.remove('hinted')); }

  restart() {
    if (this.busy) return;
    const b = this.prog.board;
    if (!b.start) return;
    audio.play('deal');
    const fresh = JSON.parse(JSON.stringify(b.start));
    b.blocks = fresh.blocks; b.crates = fresh.crates; b.removed = 0;
    this.prog.restarts++; this.prog.moves = 0;
    bank.save();
    this.drawBoard(); this.updateSide();
  }

  async win() {
    const p = this.prog, b = p.board;
    clearInterval(this.timer);
    const clean = this.isClean();
    const base = payoutFor(b.diff, false), bonus = clean ? CLEAN_BONUS : 0;
    bank.award(base + bonus, `Vault Break ${p.level}`);
    if (clean && b.diff >= 8) earnFeat('safecracker');   // titles (v213)
    earnFeat('parlorSolves');
    this.bankEl.textContent = fmt$(bank.state.bank);
    audio.play('win');
    if (!p.breather) p.diff = nextDifficulty(p.diff, { restarts: p.restarts, hints: p.hints, seconds: p.seconds, blocks: b.blocks.length });
    p.level++; p.board = null; p.solved = (p.solved || 0) + 1;
    bank.save();
    this.frameEl.classList.add('opened');
    await sleep(450);
    const again = await modal({
      title: 'Vault cracked!', className: 'pz-win',
      body: (el) => el.append(h('div', { class: 'pz-win-amt' }, '+' + fmt$(base + bonus)),
        h('p', {}, clean ? `Clean solve — ${fmt$(base)} plus a ${fmt$(CLEAN_BONUS)} bonus.` : `${fmt$(base)} into the bank.`)),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Next vault ›', kind: 'primary', value: true }],
    });
    if (again) { this.cleanup(); this.newBoard(); this.render(); } else this.leave();
  }

  cleanup() { clearInterval(this.timer); clearTimeout(this.hintT); window.removeEventListener('resize', this.onResize); }
  leave() { this.cleanup(); bank.save(); this.onLeave(); }
}
