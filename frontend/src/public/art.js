/**
 * Illustrated interiors, ported from the design reference and re-tuned to the light-teak palette.
 * The site shows these until the admin uploads a real photo for a slide, service, project, post or reel.
 */
export const P = {
  sage: '#8b9a7c', sageD: '#5F7461', oak: '#C49A6C', teak: '#A8734A', teakL: '#D9BC98', teakD: '#7E5232',
  cream: '#efe6d6', white: '#f8f4ec', grey: '#c9c0b2', char: '#3b3631', walnut: '#6b4a33', blush: '#d8c3b1', navy: '#3d4a5c',
}

let gid = 0

function grain(x, y, w, h, c) {
  let s = ''
  for (let i = 0; i < 6; i++) {
    const yy = y + (h * (i + 0.5)) / 6 + Math.sin(i * 1.7) * 3
    s += `<path d="M${x} ${yy} Q ${x + w / 2} ${yy + (i % 2 ? 4 : -4)} ${x + w} ${yy}" stroke="${c}" stroke-opacity=".16" fill="none"/>`
  }
  return s
}

function kitchen(o = {}) {
  const id = ++gid
  const up = o.upper || P.teakL, lo = o.lower || P.teak, top = o.top || '#f1ebe1', wall = o.wall || '#efe5d6'
  const night = o.tone === 'night', lay = o.layout || 'L'
  let s = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="w${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wall}"/><stop offset="1" stop-color="${night ? '#8a7e6e' : '#dccfbb'}"/></linearGradient>
<linearGradient id="f${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3bfa4"/><stop offset="1" stop-color="#ad9272"/></linearGradient>
<linearGradient id="l${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6e2" stop-opacity="${night ? 0.15 : 0.75}"/><stop offset="1" stop-color="#fff6e2" stop-opacity="0"/></linearGradient>
<linearGradient id="u${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up}"/><stop offset="1" stop-color="${up}" stop-opacity=".84"/></linearGradient>
<radialGradient id="p${id}" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffd79a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd79a" stop-opacity="0"/></radialGradient></defs>
<rect width="1600" height="1000" fill="url(#w${id})"/>
<rect y="760" width="1600" height="240" fill="url(#f${id})"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${i * 220 - 100}" y1="1000" x2="${i * 200 + 40}" y2="760" stroke="#000" stroke-opacity=".06"/>`).join('')}
<rect x="1130" y="150" width="330" height="330" rx="4" fill="${night ? '#2b3a46' : '#e2efe2'}"/><rect x="1130" y="150" width="330" height="330" rx="4" fill="none" stroke="#fff" stroke-width="14"/><line x1="1295" y1="150" x2="1295" y2="480" stroke="#fff" stroke-width="10"/>
${night ? '' : '<ellipse cx="1220" cy="430" rx="90" ry="60" fill="#a3c09a"/><ellipse cx="1380" cy="440" rx="80" ry="70" fill="#8db08a"/>'}
<polygon points="1130,150 1460,150 1100,1000 500,1000" fill="url(#l${id})" opacity=".6"/>`
  const ux = 120, uw = 960
  if (lay === 'U') s += `<rect x="0" y="120" width="100" height="670" fill="${lo}"/>${grain(0, 120, 100, 670, '#000')}<rect x="0" y="120" width="100" height="670" fill="#000" opacity=".1"/>`
  for (let i = 0; i < 5; i++) {
    const x = ux + i * 192
    s += `<rect x="${x}" y="120" width="186" height="260" rx="5" fill="url(#u${id})"/><rect x="${x + 10}" y="130" width="166" height="240" rx="3" fill="none" stroke="#000" stroke-opacity=".08"/><rect x="${x + 150}" y="320" width="20" height="4" rx="2" fill="#2b2b2b" opacity=".6"/>`
  }
  s += `<rect x="${ux}" y="380" width="${uw}" height="190" fill="${night ? '#d9d0c2' : '#f4eee4'}"/>`
  for (let r = 0; r < 4; r++) for (let c = 0; c < 20; c++) s += `<rect x="${ux + c * 48 + (r % 2 ? 24 : 0)}" y="${384 + r * 47}" width="46" height="45" fill="none" stroke="#000" stroke-opacity=".05"/>`
  s += `<path d="M560 380 L620 300 L740 300 L800 380Z" fill="#d1c9bc"/><rect x="560" y="378" width="240" height="10" fill="#bbb2a5"/>`
  s += `<rect x="${ux - 20}" y="570" width="${uw + 40}" height="26" rx="3" fill="${top}"/><rect x="${ux - 20}" y="592" width="${uw + 40}" height="5" fill="#000" opacity=".12"/>`
  for (let i = 0; i < 6; i++) {
    const w = uw / 6, x = ux + i * w
    s += `<rect x="${x + 3}" y="600" width="${w - 6}" height="190" rx="4" fill="${lo}"/>${grain(x + 3, 600, w - 6, 190, '#000')}<rect x="${x + w / 2 - 30}" y="618" width="60" height="4" rx="2" fill="#222" opacity=".55"/>`
  }
  s += `<rect x="${ux}" y="790" width="${uw}" height="14" fill="#000" opacity=".15"/>`
  s += `<rect x="600" y="562" width="160" height="10" rx="2" fill="#1e1e1e"/><ellipse cx="640" cy="560" rx="22" ry="5" fill="#333"/><ellipse cx="720" cy="560" rx="22" ry="5" fill="#333"/>
<rect x="300" y="563" width="150" height="9" rx="4" fill="#9a9a9a"/><path d="M372 563 v-60 q0-20 22-20 h10" stroke="#888" stroke-width="7" fill="none"/>
<rect x="880" y="520" width="34" height="50" rx="6" fill="${P.oak}"/><circle cx="960" cy="545" r="22" fill="#6d9070"/><rect x="952" y="545" width="16" height="25" fill="#c9b79e"/>`
  if (lay !== 'Straight') {
    const ix = lay === 'Parallel' ? 60 : 230, iw = lay === 'Parallel' ? 1120 : 760
    s += `<rect x="${ix - 20}" y="760" width="${iw + 40}" height="22" rx="3" fill="${top}"/><rect x="${ix}" y="780" width="${iw}" height="200" rx="4" fill="${lo}"/>${grain(ix, 780, iw, 200, '#000')}<rect x="${ix}" y="780" width="${iw}" height="200" fill="#000" opacity=".08"/>
<rect x="400" y="728" width="60" height="34" rx="6" fill="#fff" opacity=".9"/><circle cx="700" cy="740" r="24" fill="#e8a54b"/><circle cx="740" cy="746" r="18" fill="#c5d58a"/>`
  }
  const py = lay === 'Straight' ? 90 : 560
  ;[420, 640, 860].forEach((x) => {
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${py}" stroke="#222" stroke-width="2"/><path d="M${x - 38} ${py} q38 -50 76 0z" fill="${P.char}"/><ellipse cx="${x}" cy="${py + 30}" rx="140" ry="90" fill="url(#p${id})" opacity="${night ? 1 : 0.35}"/>`
  })
  if (night) s += `<rect width="1600" height="1000" fill="#140c08" opacity=".22"/>`
  return s + '</svg>'
}

function wardrobe(o = {}) {
  const id = ++gid
  const a = o.a || P.teak, b = o.b || P.cream, open = o.open !== false
  let s = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bw${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0e7da"/><stop offset="1" stop-color="#ddd0bd"/></linearGradient><linearGradient id="lt${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4dc" stop-opacity=".7"/><stop offset="1" stop-color="#fff4dc" stop-opacity="0"/></linearGradient></defs>
<rect width="1600" height="1000" fill="url(#bw${id})"/><rect y="820" width="1600" height="180" fill="#c4ae90"/>
<rect x="200" y="60" width="1000" height="90" rx="4" fill="${b}"/>${[0, 1, 2, 3].map((i) => `<line x1="${200 + i * 250}" y1="60" x2="${200 + i * 250}" y2="150" stroke="#000" stroke-opacity=".08"/>`).join('')}
<rect x="200" y="160" width="1000" height="660" fill="#e9dfd0"/>`
  const ps = [[200, a], [450, b], [700, a], [950, b]]
  ps.forEach(([x, c], i) => {
    if (open && i === 2) {
      s += `<rect x="${x}" y="160" width="250" height="660" fill="#f7f1e7"/>${[260, 420, 560].map((y) => `<rect x="${x + 10}" y="${y}" width="230" height="8" fill="${a}"/>`).join('')}
<line x1="${x + 20}" y1="200" x2="${x + 230}" y2="200" stroke="#888" stroke-width="5"/>${[40, 80, 120, 160, 200].map((d, k) => `<path d="M${x + d} 200 l-18 50 h36z" fill="${['#c8b8a2', '#7c8c7e', '#d9c9b4', '#556a5b', '#b7967a'][k]}"/>`).join('')}
${[0, 1, 2].map((k) => `<rect x="${x + 30 + k * 65}" y="390" width="55" height="30" rx="3" fill="${['#9fb3a3', '#cdb79a', '#e4d9c6'][k]}"/>`).join('')}<rect x="${x + 15}" y="600" width="220" height="70" rx="3" fill="${a}"/><rect x="${x + 15}" y="680" width="220" height="70" rx="3" fill="${a}"/>`
    } else {
      s += `<rect x="${x + 3}" y="163" width="244" height="654" rx="3" fill="${c}"/>${c === a ? grain(x + 3, 163, 244, 654, '#000') : ''}<rect x="${x + (i % 2 ? 14 : 226)}" y="420" width="6" height="140" rx="3" fill="#2b2b2b" opacity=".55"/>`
    }
  })
  s += `<rect x="200" y="816" width="1000" height="10" fill="#000" opacity=".15"/><polygon points="1600,0 1600,500 900,1000 600,1000" fill="url(#lt${id})"/>
<rect x="1290" y="560" width="210" height="260" rx="8" fill="${P.teakD}"/><rect x="1300" y="520" width="190" height="50" rx="10" fill="#f1eadf"/><circle cx="1395" cy="430" r="80" fill="#7d9a80"/><rect x="1388" y="450" width="14" height="80" fill="#6d5a45"/></svg>`
  return s
}

function windowArt(o = {}) {
  const id = ++gid
  const fr = o.frame || '#fbfaf7', glass = o.glass || '#cfe3d6'
  return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0ef"/><stop offset="1" stop-color="#f5efe0"/></linearGradient><linearGradient id="lg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<rect width="1600" height="1000" fill="#eee5d7"/><rect y="840" width="1600" height="160" fill="#cbb497"/>
<rect x="330" y="120" width="940" height="720" fill="url(#sk${id})"/>
<path d="M330 640 q120-90 240-30 q140-120 280-20 q160-110 420 30 v220 H330z" fill="#86ad86"/><path d="M330 720 q200-60 400 0 q260-70 540 10 v110 H330z" fill="#6d9670"/>
<circle cx="1120" cy="250" r="50" fill="#fff6d6" opacity=".9"/>
<rect x="330" y="120" width="940" height="720" fill="${glass}" opacity=".18"/><rect x="330" y="120" width="940" height="720" fill="url(#lg${id})"/>
<rect x="330" y="120" width="940" height="720" fill="none" stroke="${fr}" stroke-width="34"/><line x1="800" y1="120" x2="800" y2="840" stroke="${fr}" stroke-width="26"/><line x1="330" y1="330" x2="1270" y2="330" stroke="${fr}" stroke-width="20"/>
<rect x="760" y="520" width="12" height="70" rx="5" fill="#9a9a9a"/><rect x="828" y="520" width="12" height="70" rx="5" fill="#9a9a9a"/>
<path d="M260 90 q40 380 0 760 h80 q-30-380 0-760z" fill="#eadcc7"/><path d="M1260 90 q40 380 0 760 h80 q-30-380 0-760z" fill="#eadcc7"/><rect x="220" y="80" width="1160" height="12" rx="6" fill="${P.teakD}"/>
<rect x="1400" y="700" width="120" height="140" rx="8" fill="${P.teak}"/><path d="M1460 700 q-80-120-20-240 q40 80 20 240 q60-150 90-160 q-10 120-90 160" fill="#5f8a63"/>
<polygon points="330,840 1270,840 1500,1000 100,1000" fill="#fff8e6" opacity=".25"/></svg>`
}

function home(o = {}) {
  const id = ++gid
  const acc = o.acc || P.sageD
  return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="hw${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2eadd"/><stop offset="1" stop-color="#e0d3c0"/></linearGradient></defs>
<rect width="1600" height="1000" fill="url(#hw${id})"/><rect y="780" width="1600" height="220" fill="#c0a888"/><rect x="0" y="0" width="620" height="780" fill="#e7dccb"/>
<rect x="80" y="160" width="460" height="300" rx="6" fill="#222"/><rect x="92" y="172" width="436" height="276" rx="3" fill="#33403a"/><path d="M92 448 l140-120 100 80 80-60 116 100z" fill="#4c6352" opacity=".7"/>
<rect x="60" y="560" width="500" height="120" rx="6" fill="${P.teak}"/>${grain(60, 560, 500, 120, '#000')}<rect x="60" y="680" width="500" height="10" fill="#000" opacity=".12"/>
<rect x="60" y="80" width="500" height="50" rx="4" fill="${P.teak}"/>
<rect x="760" y="560" width="560" height="160" rx="30" fill="${acc}"/><rect x="740" y="520" width="600" height="90" rx="40" fill="${acc}"/><rect x="760" y="610" width="270" height="70" rx="18" fill="#fff" opacity=".1"/><rect x="1040" y="610" width="270" height="70" rx="18" fill="#fff" opacity=".1"/>
<rect x="800" y="490" width="110" height="80" rx="18" fill="#eadbc2"/><rect x="1180" y="490" width="110" height="80" rx="18" fill="#d6b48e"/>
<ellipse cx="1040" cy="850" rx="300" ry="50" fill="#dccbb0"/><rect x="900" y="780" width="280" height="22" rx="10" fill="${P.walnut}"/><circle cx="1000" cy="770" r="14" fill="#e8a54b"/>
<rect x="1400" y="140" width="140" height="640" fill="#f5efe6"/><rect x="1410" y="150" width="120" height="620" fill="#cfe3d6" opacity=".5"/>
<line x1="1040" y1="0" x2="1040" y2="300" stroke="#333" stroke-width="2"/><circle cx="1040" cy="320" r="46" fill="#f3e5c8"/><ellipse cx="1040" cy="380" rx="220" ry="140" fill="#ffe3ad" opacity=".25"/>
<path d="M660 780 q-50-160 0-300 q50 140 0 300z" fill="#6c9470"/><rect x="630" y="700" width="60" height="80" rx="6" fill="${P.teak}"/></svg>`
}

function material() {
  const sw = [[P.teak, 80, 140], [P.teakL, 420, 90], [P.cream, 680, 220], [P.walnut, 160, 520], [P.sageD, 520, 470], [P.blush, 300, 860], [P.teakD, 660, 780]]
  return `<svg viewBox="0 0 1000 1250" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><rect width="1000" height="1250" fill="#ddd2c3"/>
${sw.map(([c, x, y], i) => `<g transform="rotate(${((i % 3) - 1) * 8} ${x + 150} ${y + 150})"><rect x="${x + 10}" y="${y + 14}" width="300" height="300" rx="10" fill="#000" opacity=".12"/><rect x="${x}" y="${y}" width="300" height="300" rx="10" fill="${c}"/>${i % 2 ? grain(x, y, 300, 300, '#000') : ''}<rect x="${x}" y="${y}" width="300" height="22" rx="10" fill="#fff" opacity=".25"/></g>`).join('')}</svg>`
}

function before() {
  return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><rect width="1600" height="1000" fill="#a99c86"/><rect y="760" width="1600" height="240" fill="#7d705d"/>
${[0, 1, 2, 3].map((i) => `<rect x="${140 + i * 240}" y="130" width="230" height="250" fill="#7a5a3c"/><rect x="${150 + i * 240}" y="140" width="210" height="230" fill="none" stroke="#5e432b" stroke-width="4"/><path d="M${180 + i * 240} 200 l60 40" stroke="#4a3522" stroke-width="3"/>`).join('')}
<rect x="120" y="380" width="980" height="190" fill="#c2b59c"/><rect x="100" y="570" width="1020" height="24" fill="#8f8a80"/>
${[0, 1, 2, 3, 4].map((i) => `<rect x="${120 + i * 196}" y="596" width="190" height="190" fill="#6e5038"/><rect x="${150 + i * 196}" y="640" width="20" height="40" fill="#3d2a1a" opacity=".5"/>`).join('')}
<path d="M140 790 q30-40 60 0" stroke="#3d2a1a" stroke-width="6" fill="none" opacity=".5"/><rect x="1180" y="160" width="260" height="260" fill="#8fa0a0" opacity=".5"/>
<rect x="300" y="520" width="80" height="50" fill="#a33" opacity=".6"/><rect x="640" y="510" width="60" height="60" fill="#556" opacity=".6"/><rect width="1600" height="1000" fill="#2b2014" opacity=".18"/></svg>`
}

export const ART = { kitchen, wardrobe, windowArt, home, material, before }

export function renderArt(name, options) {
  const fn = ART[name] || ART.kitchen
  return fn(options || {})
}

/** Maps an option title ("L-shaped: ...") to a kitchen layout key. */
export function layoutKey(title = '') {
  const t = title.toLowerCase()
  if (t.startsWith('u')) return 'U'
  if (t.startsWith('parallel')) return 'Parallel'
  if (t.startsWith('straight')) return 'Straight'
  return 'L'
}
