// − amount + : the replacement for the money sliders (v194, Nic: 'get rid of the slider for how much money to bring to
// the table … do arrows instead'). Tap to move one step; hold to keep going, faster the longer you hold. The step is a
// round number sized to the range (about a dozen taps from the minimum to the maximum) and always a whole multiple of
// the table's own unit, so $40–$200 at $1/$2 moves $10 a tap, not $2. The ends are always reachable even when they
// aren't on the step grid (a $137 bank is a $137 maximum).
import { h } from './dom.js';
import { audio } from '../core/audio.js';

export function niceStep(range, unit = 1) {
  const target = Math.max(unit, range / 12);
  for (let p = 1; p <= 1e9; p *= 10) {
    for (const m of [1, 2, 2.5, 5]) {
      const s = m * p;
      if (s >= target && s % unit === 0) return s;
    }
  }
  return Math.ceil(target / unit) * unit;
}

export function amountStepper({ min, max, value, unit = 1, step, fmt = (v) => String(v), onChange = () => {}, className = '' }) {
  step = step || niceStep(max - min, unit);
  let v = Math.min(max, Math.max(min, value));
  const amt = h('div', { class: 'big stepper-amt' });
  const down = h('button', { type: 'button', class: 'step-btn', 'aria-label': 'Less' }, '−');
  const up = h('button', { type: 'button', class: 'step-btn', 'aria-label': 'More' }, '+');
  const el = h('div', { class: 'amount-stepper ' + className }, down, amt, up);
  const set = (x, quiet) => {
    v = Math.min(max, Math.max(min, x));
    amt.textContent = fmt(v);
    down.disabled = v <= min; up.disabled = v >= max;
    if (!quiet) onChange(v);
  };
  const hold = (btn, dir) => {
    let t = null, n = 0;
    const stop = () => { clearTimeout(t); t = null; };
    const tick = (first) => {
      const s = step * (n >= 16 ? 5 : n >= 8 ? 2 : 1);
      set(dir > 0 ? Math.floor(v / s) * s + s : Math.ceil(v / s) * s - s);
      n++;
      if (first) audio.play('tap');
      if ((dir > 0 && v >= max) || (dir < 0 && v <= min)) return stop();
      t = setTimeout(() => tick(false), first ? 420 : Math.max(70, 150 - n * 5));
    };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (btn.disabled) return; n = 0; stop(); tick(true); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold(down, -1); hold(up, 1);
  set(v, true);
  return { el, set: (x) => set(x), get value() { return v; } };
}
