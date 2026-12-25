// Waterworks (v206) — the Puzzle Parlor's pipe puzzle (replaced Ring Toss). Rules and board building live in
// core/waterworks.js. Tap a pipe to turn it a quarter (v222), or hold it and drag your finger round it: it turns with your finger, either way, and snaps to
// the nearest quarter when you let go. Tap a valve's red wheel to open or close it. Water flows live from the tap; fill
// every basin (with no spilling, from difficulty 2). Every 6th board is a Balance bonus: two basins on opposite sides
// must end up exactly level — pays double. From difficulty 7 (v208) a boiler heats the water: the flame basin wants
// hot water only, the snowflake basins none; from 9 hot water cools after so many pipes (the number on the boiler).
// Free to play; each solve pays a little. Difficulty moves by itself.
import { h, clear, modal, sleep } from './dom.js';
import { bank, fmt$ } from '../core/bank.js';
import { earnFeat } from './titleBanner.js';
import { audio } from '../core/audio.js';
import { tierBadge } from './components.js';
import { BASE, sidesOf, sameRot, flow, isSolved, basinsRight, generateBoard, hintCell, nextDifficulty, payoutFor, CLEAN_BONUS } from '../core/waterworks.js';

const BREATHER_EVERY = 5, BONUS_EVERY = 6;
const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const END = { N: [0, -0.5], E: [0.5, 0], S: [0, 0.5], W: [-0.5, 0] };
const ANG = { N: -90, E: 0, S: 90, W: 180 };
const pathFor = (kind) => BASE[kind].map((d) => `M0 0 L${END[d][0]} ${END[d][1]}`).join(' ');
const fracText = (a) => { for (const [v, t] of [[1, 'full'], [1 / 2, '½'], [1 / 3, '⅓'], [2 / 3, '⅔'], [1 / 4, '¼'], [3 / 4, '¾'], [1 / 6, '⅙'], [1 / 8, '⅛']]) if (Math.abs(a - v) < 1e-6) return t; return Math.round(a * 100) + '%'; };

export class Waterworks {
  constructor(root, { onLeave }) {
    this.root = root; this.onLeave = onLeave;
    this.prog = bank.puzzle('water');
    this.busy = false;
  }

  start() { globalThis.__ww = this; if (!this.prog.board) this.newBoard(); this.render(); }   // __ww: browser tests read the live board

  newBoard() {
    const p = this.prog;
    const bonus = p.level % BONUS_EVERY === 0;
    const breather = !bonus && p.level % BREATHER_EVERY === 0;
    p.board = generateBoard(breather ? Math.max(0, p.diff - 3) : p.diff, { bonus });
    p.breather = breather; p.restarts = 0; p.hints = 0; p.seconds = 0;
    bank.save();
  }

  // ---------- drawing ----------
  render() {
    clear(this.root);
    const p = this.prog, b = p.board;
    this.screen = h('div', { class: 'puzzle-screen water' + (b.bonus ? ' bonus' : '') });
    this.bankEl = h('b', {}, fmt$(bank.state.bank));
    this.screen.append(h('div', { class: 'topbar' },
      h('button', { class: 'btn ghost leave-btn', onClick: () => { audio.play('tap'); this.leave(); } }, '‹ Parlor'),
      h('h2', {}, b.bonus ? `Waterworks · Balance bonus` : `Waterworks · Job ${p.level}`),
      h('div', { class: 'topbar-bank' }, 'Bank ', this.bankEl, ' · ', tierBadge(bank.tier)),
    ));
    this.payEl = h('div', { class: 'pz-pay' });
    this.noteEl = h('div', { class: 'pz-note' });
    this.hintBtn = h('button', { class: 'btn ghost pz-hint', onClick: () => this.hint() }, '💡 Hint');
    this.restartBtn = h('button', { class: 'btn ghost pz-restart', onClick: () => this.restart() }, '↺ Start over');
    const how = b.bonus
      ? 'BONUS: get the two basins exactly level — split the water once, evenly, and spill nothing.'
      : b.heat
        ? 'HOT JOB: run water through the boiler to the 🔥 basin, and keep hot water out of the ❄ basins' + (b.coolAfter ? ` — it cools after ${b.coolAfter} pipes past the boiler.` : '.') + ' No spilling.'
        : 'Tap a pipe to turn it, or turn it with your finger. Tap a red wheel to open or close a valve — not every valve needs it. Fill every basin' + (b.noSpill ? ' — no spilling.' : '.');
    const side = h('div', { class: 'pz-side' }, h('div', { class: 'pz-how' + (b.bonus ? ' bonus' : b.heat ? ' heat' : '') }, how), this.payEl, this.noteEl, h('div', { class: 'pz-btns row' }, this.hintBtn, this.restartBtn));
    this.svg = sv('svg', { class: 'ww-svg' });
    this.frameEl = h('div', { class: 'ww-frame' }, this.svg);
    this.wrap = h('div', { class: 'ww-wrap' }, this.frameEl);
    this.screen.append(h('div', { class: 'pz-body' }, side, this.wrap));
    // the top bar (Parlor button, title, bank) sits at the head of the side panel so the board gets the full height
    this.screen.querySelector('.pz-side')?.prepend(this.screen.querySelector('.topbar'));
    this.root.append(this.screen);
    this.layout(); this.draw(); this.updateSide();
    this.timer = setInterval(() => { if (!document.hidden) { p.seconds++; if (p.seconds % 5 === 0) bank.save(); } }, 1000);
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  layout() {
    const b = this.prog.board;
    const r = this.wrap.getBoundingClientRect();
    // the board itself, plus a strip only on the sides that have the tap or a basin sticking out
    const ends = [b.source, ...b.basins];
    const out = (side) => (ends.some((o) => o.side === side) ? 1.18 : 0.76);   // 0.76: room for the round pipe ends that poke past the edge
    const x0 = -out('W'), y0 = -out('N'), x1 = b.cols - 1 + out('E'), y1 = b.rows - 1 + out('S');
    const w = x1 - x0, hh = y1 - y0;
    this.cellPx = Math.max(24, Math.floor(Math.min((r.width - 12) / w, (r.height - 12) / hh, 130)));
    this.svg.setAttribute('viewBox', `${x0} ${y0} ${w} ${hh}`);
    this.svg.style.width = this.cellPx * w + 'px'; this.svg.style.height = this.cellPx * hh + 'px';
  }

  draw() {
    const b = this.prog.board;
    const f = flow(b);
    this.lastFlow = f;
    this.svg.replaceChildren();
    this.cellEls = [];
    // the board: cream tiles
    this.svg.append(sv('rect', { x: -0.56, y: -0.56, width: b.cols + 0.12, height: b.rows + 0.12, rx: 0.12, class: 'ww-bed' }));
    for (const c of b.cells) this.svg.append(sv('rect', { x: c.x - 0.47, y: c.y - 0.47, width: 0.94, height: 0.94, rx: 0.1, class: 'ww-tile' + (c.fixed && c.kind !== 'valve' && c.kind !== 'boiler' ? ' rust' : '') }));
    // the tap
    this.svg.append(this.outletArt(b.source, 'tap', 1, f));
    // the basins, each with its water level
    this.right = basinsRight(b, f);
    b.basins.forEach((bs, i) => this.svg.append(this.outletArt(bs, 'basin', f.basinIn[i], f, i)));
    // the pipes
    b.cells.forEach((c, i) => {
      const g = sv('g', { transform: `translate(${c.x} ${c.y})`, class: 'ww-cell' + (c.fixed ? ' fixed' : '') + (c.kind === 'valve' ? ' valve' : '') });
      if (c.kind === 'empty') { g.append(sv('circle', { r: 0.16, class: 'ww-rivet' })); this.svg.append(g); this.cellEls.push({ g }); return; }
      const spin = sv('g', { transform: `rotate(${c.rot * 90})` });
      const d = pathFor(c.kind);
      spin.append(sv('path', { d, class: 'ww-pipe-out' }), sv('path', { d, class: 'ww-pipe' + (c.fixed && c.kind !== 'valve' && c.kind !== 'boiler' ? ' rust' : '') }), sv('path', { d, class: 'ww-channel' }));
      const wet = f.wet.has(c.x + ',' + c.y), hot = f.hot.has(c.x + ',' + c.y);
      if (wet) spin.append(sv('path', { d: c.kind === 'valve' && !c.open ? this.valveWetPath(c, f) : d, class: 'ww-water' + (hot ? ' hot' : '') }));
      spin.append(sv('circle', { r: 0.13, class: 'ww-joint' + (wet ? (hot ? ' wet hot' : ' wet') : '') }));
      g.append(spin);
      if (c.kind === 'boiler') {
        // an iron firebox with a flame; it glows when water runs through; the cooling reach is painted on it
        const box = sv('g', { class: 'ww-boiler' + (wet ? ' lit' : '') });
        // the firebox is long across the pipe and short along it, so both pipe ends stay plain to see
        box.append(sv('rect', c.rot % 2 ? { x: -0.19, y: -0.31, width: 0.38, height: 0.62, rx: 0.09, class: 'body' } : { x: -0.31, y: -0.19, width: 0.62, height: 0.38, rx: 0.09, class: 'body' }),
          sv('path', { d: 'M0 -0.14 C0.1 -0.03 0.11 0.05 0.07 0.1 C0.04 0.13 -0.04 0.13 -0.07 0.1 C-0.11 0.04 -0.06 -0.03 -0.03 -0.02 C-0.04 -0.07 -0.02 -0.11 0 -0.14 Z', class: 'flame' }));
        if (b.coolAfter) { const [rx, ry] = c.rot % 2 ? [0.2, 0.33] : [0.33, 0.2]; const t = sv('text', { x: rx, y: ry + 0.05, class: 'reach' }); t.textContent = b.coolAfter; box.append(sv('circle', { cx: rx, cy: ry, r: 0.12, class: 'reach-bg' }), t); }
        g.append(box);
      }
      if (c.kind === 'valve') {
        const wheel = sv('g', { class: 'ww-wheel' + (c.open ? ' open' : ' shut'), transform: `rotate(${c.open ? 0 : 45})` });
        wheel.append(sv('circle', { r: 0.22 }), sv('path', { d: 'M-0.22 0 L0.22 0 M0 -0.22 L0 0.22', class: 'spokes' }), sv('circle', { r: 0.06, class: 'hub' }));
        g.append(wheel);
        if (!c.open) g.append(sv('path', { d: c.rot % 2 ? 'M0 -0.3 L0 0.3' : 'M-0.3 0 L0.3 0', class: 'ww-gate', transform: 'translate(0 0)' }));
      }
      if (c.fixed && c.kind !== 'valve' && c.kind !== 'boiler') g.append(sv('circle', { cx: -0.33, cy: -0.33, r: 0.04, class: 'ww-rivet' }), sv('circle', { cx: 0.33, cy: 0.33, r: 0.04, class: 'ww-rivet' }));
      g.append(sv('rect', { x: -0.5, y: -0.5, width: 1, height: 1, fill: 'transparent', class: 'ww-hit' }));
      g.addEventListener('pointerdown', (e) => this.grab(e, c, i, spin));
      this.cellEls.push({ g, spin });
      this.svg.append(g);
    });
    // spills: water pouring out of open ends
    for (const s of f.spills) {
      const [ex, ey] = END[s.side];
      const sg = sv('g', { transform: `translate(${s.x + ex} ${s.y + ey}) rotate(${ANG[s.side]})`, class: 'ww-spill' });
      for (let k = 0; k < 3; k++) sg.append(sv('circle', { cx: 0.08 + k * 0.09, cy: (k - 1) * 0.07, r: 0.05 - k * 0.008, style: `animation-delay:${k * 0.15}s` }));
      this.svg.append(sg);
    }
  }
  // a shut valve: water only up to the wheel, on the side it comes from
  valveWetPath(c, f) {
    const from = f.entry.get(c.x + ',' + c.y);
    const base = ['N', 'E', 'S', 'W'][(['N', 'E', 'S', 'W'].indexOf(from) - c.rot + 4) % 4];   // the side in the piece's own (unturned) frame
    return `M0 0 L${END[base][0]} ${END[base][1]}`;
  }

  outletArt(o, type, amount, f, bi) {
    const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[o.side];
    const g = sv('g', { transform: `translate(${o.x + dx * 0.84} ${o.y + dy * 0.84}) rotate(${ANG[o.side] + 90}) scale(0.85)`, class: 'ww-' + type });
    // a stub of pipe from the board edge to the fixture
    g.append(sv('path', { d: 'M0 0.45 L0 0.05', class: 'ww-pipe-out' }), sv('path', { d: 'M0 0.45 L0 0.05', class: 'ww-pipe' }));
    if (type === 'tap') {
      g.append(sv('rect', { x: -0.3, y: -0.32, width: 0.6, height: 0.38, rx: 0.08, class: 'ww-tank' }));
      g.append(sv('path', { d: 'M0 -0.24 C0.1 -0.1 0.1 -0.02 0 -0.02 C-0.1 -0.02 -0.1 -0.1 0 -0.24 Z', class: 'ww-drop' }));
    } else {
      const level = Math.max(0, Math.min(1, amount * (this.prog.board.bonus ? 1 : this.prog.board.basins.length)));
      const need = o.need;   // 'hot' | 'cold' | undefined
      g.append(sv('path', { d: 'M-0.34 -0.3 L-0.3 0.06 Q0 0.14 0.3 0.06 L0.34 -0.3 Z', class: 'ww-basin-bowl' + (need ? ' need-' + need : '') }));
      if (amount > 0) {
        const top = 0.06 - level * 0.34;
        g.append(sv('path', { d: `M-0.3 ${top} L0.3 ${top} L0.3 0.06 Q0 0.13 -0.3 0.06 Z`, class: 'ww-basin-water' + (f.basinHot[bi] ? ' hot' : '') }));
      }
      if (need) {
        // a flame or a snowflake on the bowl, upright
        const ic = sv('g', { class: 'ww-need ' + need, transform: `rotate(${-(ANG[o.side] + 90)} 0 -0.12) translate(0 -0.12)` });
        if (need === 'hot') ic.append(sv('path', { d: 'M0 -0.15 C0.11 -0.03 0.12 0.05 0.07 0.1 C0.04 0.14 -0.04 0.14 -0.07 0.1 C-0.12 0.04 -0.06 -0.04 -0.03 -0.02 C-0.04 -0.07 -0.02 -0.11 0 -0.15 Z' }));
        else ic.append(sv('path', { d: 'M0 -0.14 L0 0.14 M-0.12 -0.07 L0.12 0.07 M-0.12 0.07 L0.12 -0.07 M-0.04 -0.11 L0 -0.07 L0.04 -0.11 M-0.04 0.11 L0 0.07 L0.04 0.11' }));
        g.append(ic);
      }
      if (this.prog.board.bonus) {
        // the reading sits under the basin, upright, whichever side the basin is on
        const t = sv('text', { x: 0, y: 0, class: 'ww-gauge' + (amount > 0 ? '' : ' empty'), transform: `rotate(${-(ANG[o.side] + 90)} 0 -0.12) translate(0 0.3)` });
        t.textContent = amount > 0 ? fracText(amount) : 'empty';
        g.append(t);
      } else if (amount > 0) {
        const ok = this.right?.[bi] ?? true;
        g.append(sv('path', { d: ok ? 'M-0.1 -0.44 L-0.03 -0.37 L0.11 -0.52' : 'M-0.08 -0.52 L0.08 -0.36 M0.08 -0.52 L-0.08 -0.36', class: 'ww-tick' + (ok ? '' : ' wrong'), transform: `rotate(${-(ANG[o.side] + 90)} 0 -0.44)` }));
      }
    }
    return g;
  }

  updateSide() {
    const p = this.prog, b = p.board, f = this.lastFlow || flow(b);
    const clean = !p.restarts && !p.hints;
    this.payEl.replaceChildren(h('div', { class: 'pz-pay-label' }, b.bonus ? 'Bonus · pays double' : p.breather ? 'An easy one · pays' : 'This job pays'), h('div', { class: 'pz-pay-amt' }, fmt$(payoutFor(b.diff, false, b.bonus))),
      h('div', { class: 'pz-pay-bonus' + (clean ? '' : ' lost') }, clean ? `+${fmt$(CLEAN_BONUS * (b.bonus ? 2 : 1))} with no hints or starting over` : 'Clean-solve bonus gone'));
    const filled = f.basinIn.filter((a) => a > 0).length;
    let note = b.bonus
      ? (filled < 2 ? 'Get water to both basins.' : Math.abs(f.basinIn[0] - f.basinIn[1]) > 1e-9 ? `Not level yet: ${fracText(f.basinIn[0])} and ${fracText(f.basinIn[1])}.` : 'Level!')
      : b.heat ? this.heatNote(b, f)
      : `${filled} of ${b.basins.length} basin${b.basins.length === 1 ? '' : 's'} filling`;
    if (f.spills.length && (b.noSpill || b.bonus)) note += ` · ${f.spills.length} spill${f.spills.length === 1 ? '' : 's'} — stop them`;
    this.noteEl.textContent = note;
  }

  heatNote(b, f) {
    const right = basinsRight(b, f);
    const n = right.filter(Boolean).length;
    let why = '';
    b.basins.forEach((bs, i) => {
      if (why || right[i] || !(f.basinIn[i] > 0)) return;
      if (bs.need === 'cold') why = 'Hot water is getting into a ❄ basin.';
      else if (f.basinHot[i]) why = 'The 🔥 basin is getting some cold water too.';
      else why = b.coolAfter ? `The 🔥 basin's water is cold — the boiler's heat only lasts ${b.coolAfter} pipes.` : 'The 🔥 basin needs water that\'s been through the boiler.';
    });
    return `${n} of ${b.basins.length} basins right` + (why ? ' · ' + why : '');
  }

  // ---------- turning ----------
  grab(e, c, i, spin) {
    if (this.busy) return;
    e.preventDefault();
    this.clearHint();
    // the centre of the cell's own square (the pipe's round ends poke past it, so the whole cell's box isn't centred)
    const r = this.cellEls[i].g.querySelector('.ww-hit').getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
    const x0 = e.clientX, y0 = e.clientY;
    let delta = 0, last = a0, moved = 0;
    const turnable = !c.fixed && c.kind !== 'cross' && c.kind !== 'valve';
    // a fast finger can travel a long way between frames: read every point the browser bundled into the event
    const move = (ev) => { const pts = ev.getCoalescedEvents?.() || []; for (const p of pts.length ? pts : [ev]) step(p); };
    const step = (ev) => {
      moved = Math.max(moved, Math.hypot(ev.clientX - x0, ev.clientY - y0));
      if (!turnable) return;
      // close to the centre the angle jumps about: ignore those tiny circles
      if (Math.hypot(ev.clientX - cx, ev.clientY - cy) < r.width * 0.12) return;
      const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let da = a - last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      last = a; delta += (da * 180) / Math.PI;
      spin.setAttribute('transform', `rotate(${c.rot * 90 + delta})`);
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (c.kind === 'valve') { if (moved < 14) this.toggleValve(c); return; }
      if (!turnable) { audio.play('check'); this.wiggle(i); this.noteEl.textContent = c.kind === 'cross' ? 'A cross goes every way — no need to turn it.' : c.kind === 'boiler' ? 'The boiler is bolted down — bring the water to it.' : 'That pipe is rusted solid — work around it.'; return; }
      let k = Math.round(delta / 90);
      // v222 (Nic: 'allow the pieces to rotate by just tapping them as well'): a tap turns it a quarter clockwise
      if (!k && moved < 14) k = 1;
      if (!k) { spin.setAttribute('transform', `rotate(${c.rot * 90})`); return; }
      c.rot = (((c.rot + k) % 4) + 4) % 4;
      this.prog.board.moves++;
      // Master Plumber (v213) counts moves that don't land a piece where the answer has it
      const ans = this.prog.board.solution?.[i];
      if (ans && !sameRot(c, c.rot, ans.rot)) this.prog.board.wrong = (this.prog.board.wrong || 0) + 1;
      audio.play('chip');
      this.after();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  toggleValve(c) {
    c.open = !c.open;
    this.prog.board.moves++;
    const ans = this.prog.board.solution?.[this.prog.board.cells.indexOf(c)];
    // a valve set away from the answer is a wrong move — and so is any tap on a red herring (v222)
    if (ans && (ans.open === undefined || !!ans.open !== c.open)) this.prog.board.wrong = (this.prog.board.wrong || 0) + 1;
    audio.play(c.open ? 'deal' : 'check');
    this.after();
  }

  wiggle(i) { const g = this.cellEls[i]?.g; g?.classList.remove('ww-wiggle'); void g?.getBoundingClientRect(); g?.classList.add('ww-wiggle'); }

  after() {
    bank.save();
    this.draw(); this.updateSide();
    if (isSolved(this.prog.board, this.lastFlow)) this.win();
  }

  // ---------- help ----------
  hint() {
    if (this.busy) return;
    audio.play('tap');
    const b = this.prog.board;
    this.clearHint();
    const hc = hintCell(b);
    if (hc) {
      this.cellEls[hc.i]?.g.classList.add('ww-hinted');
      this.noteEl.textContent = hc.valve ? (b.cells[hc.i].open ? 'Close that valve.' : 'Open that valve.') : hc.turns === 2 ? 'Turn that pipe half way round.' : hc.turns === 1 ? 'Turn that pipe a quarter clockwise.' : 'Turn that pipe a quarter anticlockwise.';
    }
    this.prog.hints++; bank.save();
    const pay = this.payEl.querySelector('.pz-pay-bonus'); if (pay) { pay.classList.add('lost'); pay.textContent = 'Clean-solve bonus gone'; }
    this.hintT = setTimeout(() => this.clearHint(), 3500);
  }
  clearHint() { clearTimeout(this.hintT); this.svg?.querySelectorAll('.ww-hinted').forEach((e) => e.classList.remove('ww-hinted')); }

  restart() {
    if (this.busy) return;
    const b = this.prog.board;
    audio.play('deal');
    b.cells = b.start.map((c) => ({ ...c }));
    b.moves = 0;
    this.prog.restarts++;
    bank.save();
    this.draw(); this.updateSide();
  }

  async win() {
    const p = this.prog, b = p.board;
    this.busy = true;
    clearInterval(this.timer);
    const clean = !p.restarts && !p.hints;
    const base = payoutFor(b.diff, false, b.bonus), total = payoutFor(b.diff, clean, b.bonus);
    bank.award(total, b.bonus ? 'Waterworks bonus' : `Waterworks ${p.level}`);
    // titles (v213)
    if (clean && b.diff >= 8 && !b.wrong) earnFeat('plumber');
    if (clean && b.bonus) earnFeat('levelHeaded');
    earnFeat('parlorSolves');
    this.bankEl.textContent = fmt$(bank.state.bank);
    audio.play('win');
    if (!p.breather && !b.bonus) p.diff = nextDifficulty(p.diff, { restarts: p.restarts, hints: p.hints, seconds: p.seconds, cells: b.cells.length });
    p.level++; p.board = null; p.solved = (p.solved || 0) + 1;
    bank.save();
    this.frameEl.classList.add('done');
    await sleep(700);
    const again = await modal({
      title: b.bonus ? 'Perfectly level!' : 'Job done!', className: 'pz-win',
      body: (el) => el.append(h('div', { class: 'pz-win-amt' }, '+' + fmt$(total)),
        h('p', {}, (b.bonus ? 'Bonus round — double pay. ' : '') + (clean ? `${fmt$(base)} plus a ${fmt$(total - base)} clean-solve bonus.` : `${fmt$(base)} into the bank.`))),
      buttons: [{ label: 'Back to the Parlor', kind: 'ghost', value: false }, { label: 'Next job ›', kind: 'primary', value: true }],
    });
    this.busy = false;
    if (again) { this.cleanup(); this.newBoard(); this.render(); } else this.leave();
  }

  cleanup() { clearInterval(this.timer); clearTimeout(this.hintT); window.removeEventListener('resize', this.onResize); }
  leave() { this.cleanup(); bank.save(); this.onLeave(); }
}
