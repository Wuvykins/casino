// Key art for the Puzzle Parlor cabinets (v215; Nic: the flat CSS shapes 'make it look cheap'). Each is a small
// hand-built SVG illustration — lit, shaded and glossy — rather than a diagram of the board. No image files.
const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function svgEl(markup) {
  const wrap = document.createElement('div');
  wrap.className = 'pz-art pp-keyart';
  wrap.innerHTML = markup;
  return wrap;
}

// ---------- Vault Break: a steel vault door, its wheel, and coloured ingots sliding out past it ----------
function vault() {
  const p = 'v' + (++uid);
  const bolts = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2, x = 150 + Math.cos(a) * 96, y = 150 + Math.sin(a) * 96;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="url(#${p}bolt)" stroke="#1a1d22" stroke-width="1"/>`;
  }).join('');
  const spokes = Array.from({ length: 6 }, (_, i) => `<rect x="-3.5" y="-46" width="7" height="92" rx="3.5" fill="url(#${p}brass)" transform="rotate(${i * 30})"/>`).join('');
  const ingot = (x, y, w, c1, c2, c3, rot) => `
    <g transform="translate(${x} ${y}) rotate(${rot})">
      <rect x="2" y="6" width="${w}" height="34" rx="7" fill="#000" opacity=".45" filter="url(#${p}soft)"/>
      <rect width="${w}" height="34" rx="7" fill="url(#${p}${c1})"/>
      <rect x="3" y="3" width="${w - 6}" height="11" rx="5" fill="#fff" opacity=".28"/>
      <rect x="0.5" y="0.5" width="${w - 1}" height="33" rx="6.5" fill="none" stroke="${c3}" stroke-width="1"/>
      <path d="M${w - 14} 10 l8 7 -8 7" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
  return svgEl(`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="${NS}">
    <defs>
      <radialGradient id="${p}bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#3a3f47"/><stop offset=".6" stop-color="#1d2026"/><stop offset="1" stop-color="#0c0d10"/></radialGradient>
      <radialGradient id="${p}door" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#eef1f5"/><stop offset=".35" stop-color="#a9b0ba"/><stop offset=".75" stop-color="#5f6672"/><stop offset="1" stop-color="#2c3038"/></radialGradient>
      <radialGradient id="${p}ring" cx="50%" cy="50%" r="50%"><stop offset=".86" stop-color="#2a2e35"/><stop offset=".93" stop-color="#8a919c"/><stop offset="1" stop-color="#22252b"/></radialGradient>
      <radialGradient id="${p}bolt" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#b9c0ca"/><stop offset="1" stop-color="#3c424c"/></radialGradient>
      <linearGradient id="${p}brass" x1="0" x2="1"><stop offset="0" stop-color="#7a5418"/><stop offset=".5" stop-color="#f6dc8a"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
      <radialGradient id="${p}hub" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#e6c36a"/><stop offset="1" stop-color="#6b4a12"/></radialGradient>
      <linearGradient id="${p}ruby" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset=".5" stop-color="#d0362b"/><stop offset="1" stop-color="#7c140e"/></linearGradient>
      <linearGradient id="${p}gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#e0ad3c"/><stop offset="1" stop-color="#8a5e12"/></linearGradient>
      <linearGradient id="${p}sapph" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc4ff"/><stop offset=".5" stop-color="#2f74d0"/><stop offset="1" stop-color="#123c7a"/></linearGradient>
      <radialGradient id="${p}glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
      <filter id="${p}soft"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <rect width="400" height="300" fill="url(#${p}bg)"/>
    <g opacity=".22" stroke="#000">${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 50}" y1="0" x2="${i * 50}" y2="300"/>`).join('')}</g>
    <circle cx="300" cy="150" r="130" fill="url(#${p}glow)"/>
    <ellipse cx="160" cy="262" rx="120" ry="14" fill="#000" opacity=".5" filter="url(#${p}soft)"/>
    <g transform="translate(10 0)">
      <circle cx="150" cy="150" r="122" fill="url(#${p}ring)"/>
      <circle cx="150" cy="150" r="108" fill="url(#${p}door)"/>
      <circle cx="150" cy="150" r="108" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
      <circle cx="150" cy="150" r="80" fill="none" stroke="#3b4048" stroke-width="2" opacity=".6"/>
      ${bolts}
      <g transform="translate(150 150)" class="pp-vault-wheel">${spokes}<circle r="46" fill="none" stroke="url(#${p}brass)" stroke-width="7"/><circle r="15" fill="url(#${p}hub)" stroke="#5a3e10" stroke-width="1.5"/></g>
      <path d="M58 96 A108 108 0 0 1 120 46" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
    </g>
    ${ingot(230, 70, 120, 'ruby', '', '#ffb0a6', -4)}
    ${ingot(250, 128, 130, 'gold', '', '#fff3c0', 2)}
    ${ingot(218, 186, 110, 'sapph', '', '#b8dcff', -2)}
    <g stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"><line x1="196" y1="96" x2="218" y2="94"/><line x1="214" y1="150" x2="240" y2="150"/><line x1="186" y1="206" x2="208" y2="205"/></g>
  </svg>`);
}

// ---------- Chip Stack: stacks of casino chips on felt, one tumbling in ----------
function chips() {
  const p = 'c' + (++uid);
  const colours = { red: ['#e0473b', '#8e1d16'], gold: ['#f1c24e', '#8a5e12'], blue: ['#3d86e0', '#173f7c'], black: ['#3a3a40', '#101014'], green: ['#2fa45e', '#145a30'] };
  const chip = (cx, cy, col, rx = 46) => {
    const [c1, c2] = colours[col], ry = rx * 0.36, h = 9;
    const edge = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI + 0.2; const x = cx - Math.cos(a) * rx * 0.97;
      return `<rect x="${(x - 3).toFixed(1)}" y="${cy}" width="6" height="${h}" fill="#f6efe0" opacity="${(0.5 + 0.5 * Math.sin(a)).toFixed(2)}"/>`;
    }).join('');
    return `<g>
      <path d="M${cx - rx} ${cy} v${h} a${rx} ${ry} 0 0 0 ${rx * 2} 0 v-${h}" fill="${c2}"/>
      ${edge}
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c1}"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.72}" ry="${ry * 0.72}" fill="none" stroke="#f6efe0" stroke-width="2.5" stroke-dasharray="7 6" opacity=".9"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.5}" ry="${ry * 0.5}" fill="${c1}" stroke="${c2}" stroke-width="1.5"/>
      <ellipse cx="${cx - rx * 0.25}" cy="${cy - ry * 0.35}" rx="${rx * 0.45}" ry="${ry * 0.3}" fill="#fff" opacity=".18"/>
    </g>`;
  };
  const stack = (cx, base, list, rx) => list.map((col, i) => chip(cx, base - i * 9, col, rx)).join('');
  return svgEl(`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="${NS}">
    <defs>
      <radialGradient id="${p}felt" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#2a7a4c"/><stop offset=".6" stop-color="#145232"/><stop offset="1" stop-color="#082416"/></radialGradient>
      <filter id="${p}soft"><feGaussianBlur stdDeviation="5"/></filter>
      <radialGradient id="${p}spot" cx="50%" cy="20%" r="60%"><stop offset="0" stop-color="#fff3c8" stop-opacity=".28"/><stop offset="1" stop-color="#fff3c8" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="400" height="300" fill="url(#${p}felt)"/>
    <g fill="none" stroke="#f6dc8a" stroke-opacity=".16" stroke-width="1.5">${Array.from({ length: 5 }, (_, i) => `<line x1="${60 + i * 70}" y1="40" x2="${30 + i * 85}" y2="290"/>`).join('')}${Array.from({ length: 4 }, (_, i) => `<line x1="${40 - i * 8}" y1="${70 + i * 62}" x2="${360 + i * 8}" y2="${70 + i * 62}"/>`).join('')}</g>
    <rect width="400" height="300" fill="url(#${p}spot)"/>
    <ellipse cx="200" cy="262" rx="170" ry="20" fill="#000" opacity=".45" filter="url(#${p}soft)"/>
    ${stack(92, 250, ['black', 'red', 'red', 'gold', 'red', 'gold', 'red'], 44)}
    ${stack(300, 252, ['blue', 'blue', 'black', 'blue', 'gold', 'blue', 'blue', 'gold', 'blue'], 44)}
    ${stack(196, 262, ['gold', 'red', 'gold', 'gold', 'black', 'gold', 'gold', 'red', 'gold', 'gold', 'gold'], 50)}
    <g transform="translate(262 70) rotate(-24)">${chip(0, 0, 'green', 34)}</g>
    <g transform="translate(118 84) rotate(18)">${chip(0, 0, 'gold', 28)}</g>
  </svg>`);
}

// ---------- Waterworks: a brass pipe run with a red valve wheel, water pouring into a glass basin ----------
function water() {
  const p = 'w' + (++uid);
  return svgEl(`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="${NS}">
    <defs>
      <radialGradient id="${p}bg" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#1f3a52"/><stop offset=".6" stop-color="#10202f"/><stop offset="1" stop-color="#060b12"/></radialGradient>
      <linearGradient id="${p}pipeH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4512"/><stop offset=".25" stop-color="#f8dc8c"/><stop offset=".5" stop-color="#d09a3c"/><stop offset="1" stop-color="#5a380e"/></linearGradient>
      <linearGradient id="${p}pipeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b4512"/><stop offset=".25" stop-color="#f8dc8c"/><stop offset=".5" stop-color="#d09a3c"/><stop offset="1" stop-color="#5a380e"/></linearGradient>
      <radialGradient id="${p}wheel" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".5" stop-color="#c8372d"/><stop offset="1" stop-color="#5c0f0a"/></radialGradient>
      <linearGradient id="${p}water" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fd0ff" stop-opacity=".7"/><stop offset=".5" stop-color="#d8f2ff"/><stop offset="1" stop-color="#3aa0f0" stop-opacity=".8"/></linearGradient>
      <linearGradient id="${p}pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fdcff"/><stop offset="1" stop-color="#1c6fc4"/></linearGradient>
      <linearGradient id="${p}glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".2" stop-color="#fff" stop-opacity=".08"/><stop offset=".85" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
      <filter id="${p}soft"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <rect width="400" height="300" fill="url(#${p}bg)"/>
    <g stroke="#9fc4e0" stroke-opacity=".07" stroke-width="2">${Array.from({ length: 7 }, (_, i) => `<line x1="0" y1="${i * 48}" x2="400" y2="${i * 48}"/>`).join('')}</g>
    <ellipse cx="300" cy="272" rx="90" ry="12" fill="#000" opacity=".55" filter="url(#${p}soft)"/>
    <!-- pipe run: in from the left, down, across to the spout -->
    <g transform="translate(0 22)">
    <rect x="-10" y="58" width="150" height="34" fill="url(#${p}pipeH)"/>
    <rect x="114" y="58" width="34" height="132" fill="url(#${p}pipeV)"/>
    <rect x="114" y="160" width="140" height="34" fill="url(#${p}pipeH)"/>
    <rect x="106" y="50" width="50" height="50" rx="10" fill="url(#${p}pipeH)" stroke="#5a380e" stroke-width="1.5"/>
    <rect x="106" y="152" width="50" height="50" rx="10" fill="url(#${p}pipeH)" stroke="#5a380e" stroke-width="1.5"/>
    <rect x="236" y="152" width="22" height="50" rx="5" fill="url(#${p}pipeV)" stroke="#5a380e" stroke-width="1.5"/>
    <g fill="#5a380e" opacity=".8"><circle cx="114" cy="58" r="2.5"/><circle cx="148" cy="58" r="2.5"/><circle cx="114" cy="194" r="2.5"/><circle cx="148" cy="194" r="2.5"/></g>
    <!-- valve wheel on the top run -->
    <rect x="58" y="40" width="10" height="20" fill="url(#${p}pipeV)"/>
    <g transform="translate(63 34)" class="pp-valve">
      <circle r="24" fill="none" stroke="url(#${p}wheel)" stroke-width="7"/>
      <g stroke="#a02a20" stroke-width="5" stroke-linecap="round"><line x1="-20" y1="0" x2="20" y2="0"/><line x1="0" y1="-20" x2="0" y2="20"/><line x1="-14" y1="-14" x2="14" y2="14"/><line x1="-14" y1="14" x2="14" y2="-14"/></g>
      <circle r="7" fill="url(#${p}wheel)" stroke="#5c0f0a" stroke-width="1.5"/>
      <path d="M-18 -12 A22 22 0 0 1 -4 -22" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/>
    </g>
    </g>
    <!-- water pouring from the spout into the basin -->
    <path class="pp-pour" d="M258 192 C276 194 286 202 290 216 L296 252 L282 252 L276 220 C272 210 266 206 258 206 Z" fill="url(#${p}water)"/>
    <g fill="#bfe8ff" class="pp-drops"><circle cx="304" cy="232" r="3"/><circle cx="276" cy="238" r="2.2"/><circle cx="310" cy="246" r="2"/></g>
    <!-- glass basin -->
    <path d="M232 214 L238 262 Q300 282 362 262 L368 214" fill="url(#${p}pool)" opacity=".92"/>
    <ellipse cx="300" cy="214" rx="68" ry="12" fill="#bfe8ff" opacity=".85"/>
    <ellipse cx="289" cy="214" rx="20" ry="4" fill="#fff" opacity=".6"/>
    <path d="M226 196 L238 264 Q300 286 362 264 L374 196" fill="url(#${p}glass)" stroke="#e8f6ff" stroke-opacity=".8" stroke-width="2"/>
    <ellipse cx="300" cy="196" rx="74" ry="13" fill="none" stroke="#e8f6ff" stroke-opacity=".8" stroke-width="2"/>
  </svg>`);
}

export function parlorArt(id) { return id === 'vault' ? vault() : id === 'chips' ? chips() : water(); }
