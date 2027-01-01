import { IMAGES } from './assets.js';

const img = (key) => IMAGES[key];

function repelDots() {
  let s = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 10; x++) {
      const dx = x - 7;
      const dy = y - 2.2;
      const d = Math.sqrt(dx * dx + dy * dy);
      const push = Math.max(0, 1 - d / 4.5);
      const px = x * 27 + 22 + (dx / (d || 1)) * push * 9;
      const py = y * 25 + 18 + (dy / (d || 1)) * push * 9;
      const r = 1.5 + push * 2.2;
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="${push > 0.2 ? '#eda860' : '#d6c6b0'}" opacity="${(0.45 + push * 0.55).toFixed(2)}"/>`;
    }
  }
  return `<svg viewBox="0 0 280 215" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}

const T = {
  drag: () => `
    <div class="th th-drag">
      <img class="th-a" src="${img('p4')}" alt="" />
      <img class="th-b" src="${img('p6')}" alt="" />
      <img class="th-c" src="${img('p1')}" alt="" />
      <span class="th-pill">toss &amp; settle</span>
    </div>`,
  repel: () => `
    <div class="th th-repel">
      ${repelDots()}
      <span class="th-ring"></span>
    </div>`,
  skew: () => `
    <div class="th th-skew">
      <img class="th-a" src="${img('p2')}" alt="" />
      <img class="th-b" src="${img('p1')}" alt="" />
      <span class="th-ghost th-g1"></span>
      <span class="th-ghost th-g2"></span>
    </div>`,
  dive: () => `
    <div class="th th-dive">
      <svg viewBox="0 0 280 215" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="diveG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#56b9be"/>
            <stop offset=".38" stop-color="#1b6c88"/>
            <stop offset=".72" stop-color="#0d365d"/>
            <stop offset="1" stop-color="#06152c"/>
          </linearGradient>
        </defs>
        <rect width="280" height="215" fill="url(#diveG)"/>
        <path d="M0 64 Q70 48 140 62 T280 58 L280 215 L0 215Z" fill="#0a415d" opacity=".55"/>
        <path d="M0 118 Q55 95 118 118 T280 108 L280 215 L0 215Z" fill="#082c4c" opacity=".7"/>
        <path d="M0 166 Q85 145 160 168 T280 160 L280 215 L0 215Z" fill="#04162e" opacity=".9"/>
        <circle cx="182" cy="98" r="13" fill="#f3c46c"/>
        <circle cx="182" cy="98" r="22" fill="none" stroke="#f3c46c" stroke-opacity=".35"/>
        <circle cx="58" cy="142" r="3" fill="#cfe8e3" opacity=".7"/>
        <circle cx="92" cy="80" r="2" fill="#cfe8e3" opacity=".6"/>
        <circle cx="226" cy="52" r="2.4" fill="#cfe8e3" opacity=".55"/>
      </svg>
      <span class="th-depth">− 48 m</span>
    </div>`,
  magnify: () => `
    <div class="th th-magnify">
      <img class="th-bg" src="${img('p9')}" alt="" />
      <span class="th-lens" style="background-image:url('${img('p8')}')"></span>
      <span class="th-lens-label">2.4×</span>
    </div>`,
  bend: () => `
    <div class="th th-bend">
      <svg viewBox="0 0 280 215" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <path id="bendArc1" d="M-20 66 C60 28 220 28 300 66" />
          <path id="bendArc2" d="M-20 112 C60 76 220 76 300 112" />
          <path id="bendArc3" d="M-20 162 C60 192 220 192 300 162" />
        </defs>
        <text class="th-bend-txt"><textPath href="#bendArc1" startOffset="4%">BEND THE LINE · HOLD THE CURVE</textPath></text>
        <text class="th-bend-txt th-bend-out"><textPath href="#bendArc2" startOffset="-12%">INTERACTION LIBRARY · BEND THE LINE</textPath></text>
        <text class="th-bend-txt th-bend-dark"><textPath href="#bendArc3" startOffset="8%">SCROLL TO BOW · HOLD · RELEASE</textPath></text>
      </svg>
    </div>`,
  zoom: () => `
    <div class="th th-zoom">
      ${['p5', 'p4', 'p9', 'p8', 'p1', 'p3', 'p2', 'p6', 'p7'].map((k) => `<img src="${img(k)}" alt="" />`).join('')}
      <span class="th-zoom-ring"></span>
    </div>`,
  spin: () => `
    <div class="th th-spin">
      <span class="th-orbit"></span>
      <img class="th-a" src="${img('p2')}" alt="" />
      <img class="th-b" src="${img('p4')}" alt="" />
      <img class="th-c" src="${img('p6')}" alt="" />
    </div>`,
  throw: () => `
    <div class="th th-throw">
      <img class="th-a" src="${img('p8')}" alt="" />
      <img class="th-b" src="${img('p5')}" alt="" />
      <img class="th-c" src="${img('p3')}" alt="" />
    </div>`,
  draw: () => `
    <div class="th th-draw">
      <svg viewBox="0 0 280 215" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="204" cy="66" r="42" fill="#f0c892" opacity=".55"/>
        <path d="M32 154 C64 52 92 62 110 118 C126 168 156 170 168 106 C178 52 208 58 226 96 C238 120 232 146 206 150 C178 154 160 128 170 105" fill="none" stroke="#30241b" stroke-width="8" stroke-linecap="round" opacity=".88"/>
        <path d="M40 172 C80 190 168 194 240 168" fill="none" stroke="#d4763f" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="170" cy="105" r="5.5" fill="#fff8ed" stroke="#30241b" stroke-width="2"/>
      </svg>
    </div>`,
  strum: () => `
    <div class="th th-strum">
      <svg viewBox="0 0 280 215" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="strumG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#e8d8b7"/>
            <stop offset=".35" stop-color="#e68db5"/>
            <stop offset=".68" stop-color="#a596e8"/>
            <stop offset="1" stop-color="#9bd6b9"/>
          </linearGradient>
        </defs>
        <text x="140" y="96" text-anchor="middle" class="th-strum-txt">INTERACTION</text>
        <text x="140" y="136" text-anchor="middle" class="th-strum-txt th-strum-two">LIBRARY</text>
        <circle cx="200" cy="86" r="4.5" fill="none" stroke="#f5e8d0" stroke-width="1.4"/>
      </svg>
    </div>`,
};

export function thumbHTML(exp) {
  const fn = T[exp.id];
  return fn ? fn() : '';
}
