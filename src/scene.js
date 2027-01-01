import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { EXPERIMENTS } from './data.js';

const FONT = "'Manrope Variable', Manrope, Arial, sans-serif";
const SHELF_L = -3.32;
const SHELF_R = 6.25;
const SHELF_TOP = 2.5;
const UPPER_FLOOR = -1.08;
const LOWER_FLOOR = -3.75;
const BACK_Z = -0.3;
const FRONT_Z = 0.74;
const SPOT_INTENSITY = 238;
const DESK_TOP = -3.91;
const DESK_CX = 1.2;
const DESK_LIGHT_I = 22;
const DESK_LIGHT_BASE = 4;

const ABOUT_COPY = {
  kicker: 'About the library',
  title: 'Interaction Library',
  lead: 'Whenever I had a spare moment, I built small samples of interactions I wanted to try, the way you jot ideas in a notebook. None of them were meant to ship; they just collected dust on a server. So I gathered eleven of them and gave them a shelf: an interaction library.',
  secondary:
    'Each book holds a working sketch. Pull one out to read the notes on the left page, then play with the live sample on the right. Nothing saves, nothing asks for an account, and nothing leaves this room.',
  meta: ['Eleven experiments', 'Built with Three.js, GSAP and a little patience'],
  copy: 'Copyright © 2026 Interaction Library. All rights reserved.',
  hint: 'Click anywhere, or press Esc, to put this note back.',
};

const CONTACT_COPY = {
  kicker: 'Contact · Postcard No. 04',
  title: 'Send a note.',
  lead: 'Found a bug, or want to share an interaction that belongs on the shelf? Write a short note and say hello.',
  email: 'hello@interactionlibrary.studio',
  note: 'Replies are slow, but they do arrive.',
  address: ['Interaction Library', 'The Quiet Nook, Shelf 01', 'Lamp-Lit Room · Night'],
  hint: 'Click anywhere, or press Esc, to put it back.',
};

function rng(seed = 1) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function canvasTexture(canvas, { srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */

function makeWallTexture() {
  const [c, ctx] = makeCanvas(1024, 1024);
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#58463a');
  g.addColorStop(0.36, '#4f3e34');
  g.addColorStop(0.72, '#382c25');
  g.addColorStop(1, '#251d19');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  const glow = ctx.createRadialGradient(610, 300, 10, 610, 300, 520);
  glow.addColorStop(0, 'rgba(205, 160, 116, 0.42)');
  glow.addColorStop(0.4, 'rgba(170, 126, 92, 0.18)');
  glow.addColorStop(1, 'rgba(40, 28, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 1024);

  const cool = ctx.createRadialGradient(130, 330, 20, 130, 330, 480);
  cool.addColorStop(0, 'rgba(64, 92, 142, 0.2)');
  cool.addColorStop(1, 'rgba(30, 40, 60, 0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, 1024, 1024);

  // faint plaster mottling
  const r = rng(7);
  for (let i = 0; i < 1600; i++) {
    const x = r() * 1024;
    const y = r() * 1024;
    const rad = 2 + r() * 22;
    ctx.fillStyle = r() > 0.5 ? `rgba(255,230,200,${0.008 + r() * 0.014})` : `rgba(20,12,8,${0.01 + r() * 0.02})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // ceiling shadow band at the very top
  const top = ctx.createLinearGradient(0, 0, 0, 150);
  top.addColorStop(0, 'rgba(12, 9, 8, 0.55)');
  top.addColorStop(1, 'rgba(12, 9, 8, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 1024, 150);

  // thin picture rail / cornice line near the ceiling
  ctx.fillStyle = 'rgba(18, 13, 11, 0.32)';
  ctx.fillRect(0, 164, 1024, 5);
  ctx.fillStyle = 'rgba(225, 188, 152, 0.1)';
  ctx.fillRect(0, 169, 1024, 3);
  return canvasTexture(c);
}

function makeWoodTexture(base, seed = 1, vertical = false) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  const r = rng(seed);
  for (let i = 0; i < 190; i++) {
    const y = r() * 512;
    const amp = 2 + r() * 8;
    const phase = r() * Math.PI * 2;
    ctx.beginPath();
    for (let x = -10; x <= 522; x += 12) {
      const yy = y + Math.sin(x * 0.018 + phase) * amp + Math.sin(x * 0.06 + phase * 2) * 1.5;
      if (x < 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    const dark = r() > 0.32;
    ctx.strokeStyle = dark ? `rgba(22, 11, 6, ${0.035 + r() * 0.085})` : `rgba(255, 214, 168, ${0.02 + r() * 0.055})`;
    ctx.lineWidth = 0.5 + r() * 2.1;
    ctx.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const x = r() * 512;
    const y = r() * 512;
    for (let j = 0; j < 5; j++) {
      ctx.strokeStyle = `rgba(18, 9, 5, ${0.045 - j * 0.006})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y, 18 + j * 9, 5 + j * 3.5, 0.08, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const sheen = ctx.createLinearGradient(0, 0, 0, 512);
  sheen.addColorStop(0, 'rgba(255, 226, 190, 0.05)');
  sheen.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (vertical) {
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI / 2;
  }
  return t;
}

function makeSpineTexture(exp, { small = false, dark = false } = {}) {
  const W = small ? 160 : 256;
  const H = small ? 1000 : 1500;
  const [c, ctx] = makeCanvas(W, H);
  const ink = dark ? '#c7b79b' : exp.ink;

  const g = ctx.createLinearGradient(0, 0, W, 0);
  if (dark) {
    g.addColorStop(0, shade(exp.color, -58));
    g.addColorStop(0.18, shade(exp.color, -40));
    g.addColorStop(0.5, shade(exp.color, -28));
    g.addColorStop(0.82, shade(exp.color, -44));
    g.addColorStop(1, shade(exp.color, -64));
  } else {
    g.addColorStop(0, shade(exp.color, -16));
    g.addColorStop(0.12, shade(exp.color, 5));
    g.addColorStop(0.44, shade(exp.color, 12));
    g.addColorStop(0.8, shade(exp.color, 2));
    g.addColorStop(1, shade(exp.color, -24));
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // paper grain
  const seed = [...exp.title].reduce((a, ch) => a + ch.charCodeAt(0) * 7, 3);
  const r = rng(seed);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.035})` : `rgba(0,0,0,${r() * 0.04})`;
    ctx.fillRect(r() * W, r() * H, 1.4, 1.4 + r() * 5);
  }
  // pressed lines
  ctx.fillStyle = dark ? 'rgba(230,210,180,0.13)' : 'rgba(40,25,10,0.12)';
  ctx.fillRect(W * 0.085, H * 0.045, W * 0.022, H * 0.91);
  ctx.fillStyle = dark ? 'rgba(10,8,6,0.25)' : 'rgba(255,255,255,0.15)';
  ctx.fillRect(W * 0.128, H * 0.045, 1.5, H * 0.91);

  const pad = W * 0.15;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'top';
  if (!small) {
    if (exp.num) {
      ctx.font = `700 ${W * 0.185}px ${FONT}`;
      ctx.fillText(exp.num, W * 0.2, H * 0.032);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(W * 0.2, H * 0.086, W * 0.26, 2.2);
      ctx.globalAlpha = 1;
    }

    const titleSize = W * 0.365;
    ctx.save();
    ctx.translate(W * 0.2 + titleSize * 0.82, exp.num ? H * 0.124 : H * 0.078);
    ctx.rotate(Math.PI / 2);
    ctx.font = `800 ${titleSize}px ${FONT}`;
    ctx.letterSpacing = '-2px';
    ctx.fillText(exp.title, 0, 0);
    const titleWidth = ctx.measureText(exp.title).width;
    ctx.font = `600 ${W * 0.105}px ${FONT}`;
    ctx.globalAlpha = 0.78;
    ctx.fillText(exp.subtitle, titleWidth + W * 0.16, titleSize * 0.36);
    ctx.restore();
  } else {
    // small decorative books on the lower shelf
    ctx.save();
    ctx.translate(W * 0.26, H * 0.12);
    ctx.rotate(Math.PI / 2);
    ctx.font = `700 ${W * 0.23}px ${FONT}`;
    ctx.letterSpacing = '4px';
    ctx.fillText(exp.title, 0, 0);
    ctx.restore();
    ctx.fillRect(W * 0.52, H * 0.12, W * 0.2, 2);
    ctx.fillRect(W * 0.52, H * 0.86, W * 0.2, 2);
  }
  // base highlight and bottom band
  ctx.fillStyle = dark ? 'rgba(255,230,190,0.12)' : 'rgba(255,255,255,0.2)';
  ctx.fillRect(W * 0.135, 0, 2, H);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.fillRect(0, H - H * 0.018, W, H * 0.018);
  // rounded spine top shading
  const rg = ctx.createLinearGradient(0, 0, 0, H * 0.05);
  rg.addColorStop(0, 'rgba(255,255,255,0.13)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H * 0.05);
  return canvasTexture(c);
}

function shade(hex, percent) {
  const n = parseInt(hex.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.max(0, Math.min(255, (n >> 16) + amt));
  const G = Math.max(0, Math.min(255, ((n >> 8) & 0x00ff) + amt));
  const B = Math.max(0, Math.min(255, (n & 0x0000ff) + amt));
  return `#${(0x1000000 + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

function getJavaHour() {
  try {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    return Number(h) % 24;
  } catch {
    return new Date().getHours();
  }
}

function getJavaTimeMode(hour = getJavaHour()) {
  if (hour >= 5 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

const TIME_MODES = {
  pagi: {
    bg: '#1c1814',
    fog: '#231c16',
    windowColor: 0x9ec8f0,
    windowIntensity: 18,
    hemiSky: 0x9ec5eb,
    hemiGround: 0x3b2a1e,
    hemiIntensity: 0.72,
    ambientIntensity: 0.22,
    skyStops: ['#3d74b8', '#7eb4e2', '#cfe5f5', '#f5e4c8'],
    showStars: false,
    sunColor: '#fff4d2',
    sunY: 440,
  },
  siang: {
    bg: '#1f1b17',
    fog: '#28211b',
    windowColor: 0xd4eaff,
    windowIntensity: 24,
    hemiSky: 0xcbe3fa,
    hemiGround: 0x453224,
    hemiIntensity: 0.92,
    ambientIntensity: 0.3,
    skyStops: ['#2c6cb8', '#5fa2e3', '#9fd0f5', '#dceeff'],
    showStars: false,
    sunColor: '#ffffff',
    sunY: 220,
  },
  sore: {
    bg: '#1c1410',
    fog: '#241812',
    windowColor: 0xff9b54,
    windowIntensity: 17,
    hemiSky: 0xd6855c,
    hemiGround: 0x2d1b13,
    hemiIntensity: 0.58,
    ambientIntensity: 0.16,
    skyStops: ['#271c3d', '#7b3e57', '#d97848', '#f5b873'],
    showStars: false,
    sunColor: '#ffd18a',
    sunY: 860,
  },
  malam: {
    bg: '#140f0c',
    fog: '#1a120e',
    windowColor: 0x6280bd,
    windowIntensity: 12,
    hemiSky: 0x6d7ca8,
    hemiGround: 0x22140d,
    hemiIntensity: 0.4,
    ambientIntensity: 0.1,
    skyStops: ['#050913', '#0a1429', '#111f3c', '#0b1220'],
    showStars: true,
    sunColor: '#ffffff',
    sunY: 252,
  },
};

function makeWindowTexture(mode = 'malam') {
  const cfg = TIME_MODES[mode] || TIME_MODES.malam;
  const [c, ctx] = makeCanvas(700, 1400);
  const g = ctx.createLinearGradient(0, 0, 0, 1400);
  g.addColorStop(0, cfg.skyStops[0]);
  g.addColorStop(0.4, cfg.skyStops[1]);
  g.addColorStop(0.72, cfg.skyStops[2]);
  g.addColorStop(1, cfg.skyStops[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 700, 1400);

  const r = rng(42);
  if (cfg.showStars) {
    for (let i = 0; i < 200; i++) {
      const x = r() * 700;
      const y = r() * 1000;
      const size = r() > 0.9 ? 2.2 : 1.1 + r();
      ctx.fillStyle = `rgba(220, 232, 255, ${0.25 + r() * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // sun / moon with halo
  const mx = 432;
  const my = cfg.sunY;
  const halo = ctx.createRadialGradient(mx, my, 20, mx, my, 210);
  halo.addColorStop(0, cfg.showStars ? 'rgba(210, 226, 255, 0.46)' : 'rgba(255, 232, 185, 0.55)');
  halo.addColorStop(0.35, cfg.showStars ? 'rgba(150, 180, 240, 0.16)' : 'rgba(255, 200, 130, 0.22)');
  halo.addColorStop(1, 'rgba(80, 110, 190, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 220, my - 220, 440, 440);
  const orb = ctx.createRadialGradient(mx - 12, my - 14, 2, mx, my, 30);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.7, cfg.sunColor);
  orb.addColorStop(1, cfg.showStars ? '#c2d1f0' : cfg.sunColor);
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(mx, my, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 180, 220, 0.35)';
  ctx.beginPath();
  ctx.arc(mx + 7, my - 5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx - 7, my + 8, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // distant hills
  ctx.fillStyle = '#070c16';
  ctx.beginPath();
  ctx.moveTo(0, 1130);
  ctx.quadraticCurveTo(120, 1040, 270, 1110);
  ctx.quadraticCurveTo(410, 1170, 540, 1080);
  ctx.quadraticCurveTo(640, 1020, 700, 1070);
  ctx.lineTo(700, 1400);
  ctx.lineTo(0, 1400);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#050810';
  ctx.beginPath();
  ctx.moveTo(0, 1230);
  ctx.quadraticCurveTo(160, 1150, 330, 1230);
  ctx.quadraticCurveTo(520, 1310, 700, 1210);
  ctx.lineTo(700, 1400);
  ctx.lineTo(0, 1400);
  ctx.closePath();
  ctx.fill();

  // town lights
  for (let i = 0; i < 76; i++) {
    const x = 20 + r() * 660;
    const y = 1100 + r() * 270;
    const rad = 1.6 + r() * 3.4;
    const col = r() > 0.35 ? '255, 195, 110' : '255, 232, 190';
    const lg = ctx.createRadialGradient(x, y, 0, x, y, rad * 4);
    lg.addColorStop(0, `rgba(${col}, ${0.9 - (y - 1100) / 500})`);
    lg.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(x, y, rad * 4, 0, Math.PI * 2);
    ctx.fill();
    if (r() > 0.5) {
      ctx.fillStyle = `rgba(${col}, 0.45)`;
      ctx.fillRect(x - 1, y - 8, 1.2, 18 + r() * 18);
    }
  }
  // glass reflection streak
  const streak = ctx.createLinearGradient(0, 0, 700, 800);
  streak.addColorStop(0, 'rgba(170, 200, 255, 0.06)');
  streak.addColorStop(0.5, 'rgba(170, 200, 255, 0)');
  streak.addColorStop(1, 'rgba(170, 200, 255, 0.04)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 0, 700, 1400);
  return canvasTexture(c);
}

function makeClockTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const bg = ctx.createRadialGradient(220, 200, 30, 256, 256, 255);
  bg.addColorStop(0, '#f0e7d6');
  bg.addColorStop(0.8, '#e2d7c3');
  bg.addColorStop(1, '#c9bca6');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(256, 256);
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    ctx.save();
    ctx.rotate((i * Math.PI) / 30);
    ctx.fillStyle = major ? '#2c2620' : 'rgba(52,44,35,0.55)';
    ctx.fillRect(-(major ? 2.4 : 1), -236, major ? 4.8 : 2, major ? 19 : 9);
    ctx.restore();
  }
  ctx.fillStyle = '#2c2620';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 34px ${FONT}`;
  [['12', 0, -172], ['3', 176, 0], ['6', 0, 176], ['9', -176, 0]].forEach(([txt, x, y]) => ctx.fillText(txt, x, y));
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = 'rgba(55,45,35,0.6)';
  ctx.fillText('INTERACTION LIBRARY', 0, 78);
  return canvasTexture(c);
}

function makePosterTexture() {
  const [c, ctx] = makeCanvas(512, 680);
  ctx.fillStyle = '#efe7da';
  ctx.fillRect(0, 0, 512, 680);
  // fine paper speckle
  const r = rng(19);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(60,45,30,${r() * 0.035})`;
    ctx.fillRect(r() * 512, r() * 680, 1.5, 1.5);
  }
  const ax = 42;
  const ay = 42;
  const aw = 428;
  const ah = 512;
  ctx.save();
  roundedRect(ctx, ax, ay, aw, ah, 2);
  ctx.clip();
  const bg = ctx.createLinearGradient(0, ay, 0, ay + ah);
  bg.addColorStop(0, '#0c1c40');
  bg.addColorStop(0.55, '#16346b');
  bg.addColorStop(1, '#0b1836');
  ctx.fillStyle = bg;
  ctx.fillRect(ax, ay, aw, ah);

  // golden half sun behind the window
  ctx.fillStyle = '#e8b547';
  ctx.beginPath();
  ctx.arc(256, 404, 156, Math.PI, 0);
  ctx.lineTo(412, 520);
  ctx.lineTo(100, 520);
  ctx.closePath();
  ctx.fill();

  // arched window
  ctx.fillStyle = '#e9dfc8';
  ctx.beginPath();
  ctx.moveTo(162, 500);
  ctx.lineTo(162, 278);
  ctx.arc(256, 278, 94, Math.PI, 0);
  ctx.lineTo(350, 500);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#10244e';
  ctx.beginPath();
  ctx.moveTo(176, 488);
  ctx.lineTo(176, 280);
  ctx.arc(256, 280, 80, Math.PI, 0);
  ctx.lineTo(336, 488);
  ctx.closePath();
  ctx.fill();
  // moon inside the arch
  ctx.fillStyle = '#f6e6b6';
  ctx.beginPath();
  ctx.arc(286, 276, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 36, 78, 0.9)';
  ctx.beginPath();
  ctx.arc(299, 266, 24, 0, Math.PI * 2);
  ctx.fill();
  // tiny stars
  [
    [210, 250, 2],
    [240, 330, 1.6],
    [190, 315, 1.5],
    [310, 330, 1.8],
  ].forEach(([x, y, s]) => {
    ctx.fillStyle = '#f4e8c7';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  });
  // muntins
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(252, 200, 8, 292);
  ctx.fillRect(176, 348, 160, 8);

  // daybed / cushion below
  ctx.fillStyle = '#efe4cf';
  roundedRect(ctx, 60, 502, 392, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#d5733f';
  roundedRect(ctx, 94, 480, 108, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#17305d';
  roundedRect(ctx, 222, 490, 86, 42, 9);
  ctx.fill();
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(60, 566, 392, 10);
  // window sill
  ctx.fillStyle = '#f3ebdc';
  roundedRect(ctx, 146, 492, 220, 18, 4);
  ctx.fill();
  ctx.restore();

  // caption
  ctx.fillStyle = '#292725';
  ctx.font = `800 34px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Window Seat', 42, 618);
  ctx.fillStyle = 'rgba(45, 42, 38, 0.62)';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('A quiet place to look out', 42, 645);
  ctx.textAlign = 'right';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText('No. 04', 470, 618);
  return canvasTexture(c);
}

function makeStackLabel(bg, fg, title, sub) {
  const [c, ctx] = makeCanvas(768, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(0, 0, 768, 8);
  ctx.fillRect(0, 118, 768, 10);
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.font = `700 44px ${FONT}`;
  ctx.letterSpacing = '1px';
  ctx.fillText(title, 34, 68);
  ctx.textAlign = 'right';
  ctx.font = `600 22px ${FONT}`;
  ctx.globalAlpha = 0.72;
  ctx.fillText(sub, 734, 70);
  return canvasTexture(c);
}

function makeGlowTexture(inner = 'rgba(255, 219, 166, 1)', mid = 'rgba(255, 172, 92, 0.42)', outer = 'rgba(255, 150, 70, 0)') {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(c);
}

function makeShadowTexture(opacity = 0.5) {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, `rgba(6, 4, 3, ${opacity})`);
  g.addColorStop(0.55, `rgba(6, 4, 3, ${opacity * 0.55})`);
  g.addColorStop(1, 'rgba(6, 4, 3, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(c);
}

/* ------------------------------------------------------------------ */
/* The About note on the desk                                         */
/* ------------------------------------------------------------------ */

function wrapCopy(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCopy(ctx, lines, x, y, lineHeight) {
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

function fitFont(ctx, text, weight, maxWidth, start, min = 40) {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

function makeAboutTexture(variant = 'wide') {
  const tall = variant === 'tall';
  const W = tall ? 1200 : 2048;
  const H = tall ? 1583 : 1312;
  const [c, ctx] = makeCanvas(W, H);
  const ink = '#2b241d';
  const accent = '#b0562d';
  const soft = 'rgba(43, 36, 29, 0.56)';

  // warm paper stock
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f6efe1');
  bg.addColorStop(0.55, '#f1e9da');
  bg.addColorStop(1, '#e9dfcc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // paper grain
  const r = rng(tall ? 31 : 29);
  const grains = tall ? 2400 : 4200;
  for (let i = 0; i < grains; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(105, 78, 48, ${0.015 + r() * 0.05})` : `rgba(255, 252, 244, ${0.03 + r() * 0.08})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 1.6, 1 + r() * 3);
  }
  // soft shade toward the paper edges
  const edge = ctx.createRadialGradient(W * 0.5, H * 0.44, Math.min(W, H) * 0.22, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  edge.addColorStop(0, 'rgba(110, 76, 40, 0)');
  edge.addColorStop(1, 'rgba(104, 70, 36, 0.16)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  if (!tall) {
    const M = 112;
    // letterhead
    ctx.font = `700 28px ${FONT}`;
    ctx.letterSpacing = '6px';
    ctx.fillStyle = accent;
    ctx.fillText(ABOUT_COPY.kicker.toUpperCase(), M, 140);
    ctx.textAlign = 'right';
    ctx.fillStyle = soft;
    ctx.font = `700 25px ${FONT}`;
    ctx.letterSpacing = '4px';
    ctx.fillText('THE LIBRARY NOTES  ·  NO. 00', W - M, 140);
    ctx.textAlign = 'left';

    // title
    ctx.letterSpacing = '-3.5px';
    ctx.fillStyle = '#211b15';
    const titleSize = fitFont(ctx, ABOUT_COPY.title, 800, W - M * 2, 132);
    ctx.font = `800 ${titleSize}px ${FONT}`;
    ctx.fillText(ABOUT_COPY.title, M - 5, 282);

    // rules
    ctx.fillStyle = 'rgba(43, 33, 24, 0.26)';
    ctx.fillRect(M, 332, W - M * 2, 2);
    ctx.fillStyle = accent;
    ctx.fillRect(M, 330, 132, 5);

    // two columns
    const col1X = M;
    const col1W = 828;
    const col2X = 1076;
    const col2W = W - M - col2X;
    const top = 408;

    ctx.letterSpacing = '5px';
    ctx.fillStyle = accent;
    ctx.font = `700 25px ${FONT}`;
    ctx.fillText('THE IDEA', col1X, top);
    ctx.fillText('HOW IT WORKS', col2X, top);

    ctx.letterSpacing = '0.2px';
    ctx.fillStyle = ink;
    ctx.font = `500 40px ${FONT}`;
    const col1End = drawCopy(ctx, wrapCopy(ctx, ABOUT_COPY.lead, col1W), col1X, top + 72, 61);
    const col2End = drawCopy(ctx, wrapCopy(ctx, ABOUT_COPY.secondary, col2W), col2X, top + 72, 60);

    // meta list
    ctx.font = `700 31px ${FONT}`;
    let my = col2End + 32;
    ctx.fillStyle = 'rgba(43, 33, 24, 0.2)';
    ctx.fillRect(col2X, my, col2W, 2);
    my += 52;
    ABOUT_COPY.meta.forEach((item) => {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(col2X + 9, my - 11, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.fillText(item, col2X + 36, my);
      my += 54;
    });

    // footer
    ctx.fillStyle = 'rgba(43, 33, 24, 0.22)';
    ctx.fillRect(M, H - 134, W - M * 2, 2);
    ctx.letterSpacing = '0.2px';
    ctx.font = `600 25px ${FONT}`;
    ctx.fillStyle = soft;
    ctx.fillText(ABOUT_COPY.copy, M, H - 80);
    ctx.textAlign = 'right';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = accent;
    ctx.fillText(ABOUT_COPY.hint, W - M, H - 80);
    ctx.textAlign = 'left';
    if (col1End > H - 160 || my > H - 130) console.warn('About sheet copy overflows (wide)', { col1End, my });
  } else {
    const M = 84;
    const CW = W - M * 2;
    ctx.font = `700 27px ${FONT}`;
    ctx.letterSpacing = '5px';
    ctx.fillStyle = accent;
    ctx.fillText(ABOUT_COPY.kicker.toUpperCase(), M, 122);

    ctx.letterSpacing = '-2.5px';
    ctx.fillStyle = '#211b15';
    const titleSize = fitFont(ctx, ABOUT_COPY.title, 800, CW + 4, 128);
    ctx.font = `800 ${titleSize}px ${FONT}`;
    ctx.fillText(ABOUT_COPY.title, M - 3, 250);

    ctx.fillStyle = 'rgba(43, 33, 24, 0.26)';
    ctx.fillRect(M, 294, CW, 2);
    ctx.fillStyle = accent;
    ctx.fillRect(M, 292, 104, 5);

    ctx.letterSpacing = '0.1px';
    ctx.fillStyle = ink;
    ctx.font = `500 45px ${FONT}`;
    let y = drawCopy(ctx, wrapCopy(ctx, ABOUT_COPY.lead, CW), M, 372, 63);
    y += 22;
    ctx.font = `500 43px ${FONT}`;
    ctx.fillStyle = 'rgba(43, 36, 29, 0.86)';
    y = drawCopy(ctx, wrapCopy(ctx, ABOUT_COPY.secondary, CW), M, y + 22, 60);
    y += 14;
    ctx.fillStyle = 'rgba(43, 33, 24, 0.2)';
    ctx.fillRect(M, y, CW, 2);
    y += 50;
    ctx.font = `700 30px ${FONT}`;
    ABOUT_COPY.meta.forEach((item) => {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(M + 8, y - 10, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.fillText(item, M + 32, y);
      y += 48;
    });

    // footer
    const fy = H - 150;
    ctx.fillStyle = 'rgba(43, 33, 24, 0.22)';
    ctx.fillRect(M, fy, CW, 2);
    ctx.letterSpacing = '0.2px';
    ctx.font = `600 24px ${FONT}`;
    ctx.fillStyle = soft;
    ctx.fillText(ABOUT_COPY.copy, M, fy + 52);
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = accent;
    ctx.fillText(ABOUT_COPY.hint, M, fy + 96);
    if (y > fy - 8) console.warn('About sheet copy overflows (tall)', { y, fy });
  }
  const tex = canvasTexture(c);
  tex.anisotropy = 16;
  return tex;
}

/* ------------------------------------------------------------------ */
/* The Contact postcard (back of the Window Seat card in the nook)    */
/* ------------------------------------------------------------------ */

function makePostcardBackTexture() {
  const W = 1280;
  const H = 1700;
  const [c, ctx] = makeCanvas(W, H);
  const ink = '#2b241d';
  const accent = '#b0562d';
  const soft = 'rgba(43, 36, 29, 0.52)';

  // warm cream cotton postcard stock
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f6efe0');
  bg.addColorStop(0.55, '#f0e6d4');
  bg.addColorStop(1, '#e6d9c3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // fine paper grain
  const r = rng(61);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(105, 76, 44, ${0.015 + r() * 0.045})` : `rgba(255, 252, 244, ${0.03 + r() * 0.07})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 1.8, 1 + r() * 2.8);
  }

  // gentle vignette near edges
  const edge = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.25, W * 0.5, H * 0.5, H * 0.65);
  edge.addColorStop(0, 'rgba(110, 76, 40, 0)');
  edge.addColorStop(1, 'rgba(104, 70, 36, 0.14)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  // inner hairline border
  ctx.strokeStyle = 'rgba(62, 46, 32, 0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // header kicker + vintage postage stamp
  const M = 104;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 24px ${FONT}`;
  ctx.letterSpacing = '5px';
  ctx.fillStyle = accent;
  ctx.fillText(CONTACT_COPY.kicker.toUpperCase(), M, 134);

  // stamp in top-right corner
  const sx = W - M - 168;
  const sy = 96;
  const sw = 168;
  const sh = 204;
  ctx.save();
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = 'rgba(43, 36, 29, 0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.strokeRect(sx + 6, sy + 6, sw - 12, sh - 12);
  ctx.setLineDash([]);
  ctx.fillStyle = '#183467';
  ctx.fillRect(sx + 20, sy + 20, sw - 40, sh - 40);
  // golden moon & arc inside stamp
  ctx.fillStyle = '#e8b547';
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + 88, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#183467';
  ctx.beginPath();
  ctx.arc(sx + sw / 2 + 11, sy + 80, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3ebdc';
  ctx.font = `700 18px ${FONT}`;
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  ctx.fillText('NIGHT MAIL', sx + sw / 2, sy + sh - 34);
  ctx.restore();

  // postmark cancellation circle overlapping stamp edge
  ctx.save();
  ctx.translate(sx - 18, sy + 124);
  ctx.rotate(-0.18);
  ctx.strokeStyle = 'rgba(54, 42, 32, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(64, i * 14);
    ctx.quadraticCurveTo(100, i * 14 - 8, 134, i * 14);
    ctx.stroke();
  }
  ctx.restore();

  // title
  ctx.textAlign = 'left';
  ctx.letterSpacing = '-3px';
  ctx.fillStyle = '#211b15';
  ctx.font = `800 108px ${FONT}`;
  ctx.fillText(CONTACT_COPY.title, M - 4, 412);

  // accent rule
  ctx.fillStyle = 'rgba(43, 33, 24, 0.24)';
  ctx.fillRect(M, 456, W - M * 2, 2);
  ctx.fillStyle = accent;
  ctx.fillRect(M, 454, 128, 6);

  // message body
  ctx.letterSpacing = '0px';
  ctx.font = `500 44px ${FONT}`;
  ctx.fillStyle = ink;
  let y = drawCopy(ctx, wrapCopy(ctx, CONTACT_COPY.lead, W - M * 2), M, 548, 68);

  // email highlight block
  y += 58;
  ctx.fillStyle = 'rgba(176, 86, 45, 0.08)';
  roundedRect(ctx, M, y, W - M * 2, 122, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 86, 45, 0.35)';
  ctx.lineWidth = 2.5;
  roundedRect(ctx, M, y, W - M * 2, 122, 12);
  ctx.stroke();

  ctx.font = `700 42px ${FONT}`;
  ctx.fillStyle = accent;
  ctx.fillText(`${CONTACT_COPY.email}  →`, M + 38, y + 76);

  // address lines (classic postcard feel)
  y += 226;
  ctx.font = `700 22px ${FONT}`;
  ctx.letterSpacing = '4px';
  ctx.fillStyle = soft;
  ctx.fillText('DELIVERED TO', M, y);
  y += 34;
  ctx.letterSpacing = '0px';
  CONTACT_COPY.address.forEach((line) => {
    ctx.font = `600 32px ${FONT}`;
    ctx.fillStyle = 'rgba(43, 36, 29, 0.78)';
    ctx.fillText(line, M, y + 40);
    ctx.fillStyle = 'rgba(43, 33, 24, 0.16)';
    ctx.fillRect(M, y + 58, W - M * 2, 2);
    y += 88;
  });

  // footer
  const fy = H - 154;
  ctx.fillStyle = 'rgba(43, 33, 24, 0.22)';
  ctx.fillRect(M, fy, W - M * 2, 2);
  ctx.font = `500 26px ${FONT}`;
  ctx.fillStyle = soft;
  ctx.fillText(CONTACT_COPY.note, M, fy + 58);
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = accent;
  ctx.fillText(CONTACT_COPY.hint, M, fy + 102);

  const tex = canvasTexture(c);
  tex.anisotropy = 16;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export function createRoom(canvas, { onSelect, onHover, onPointerMove } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let currentTimeMode = getJavaTimeMode();
  const timeCfg = TIME_MODES[currentTimeMode];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(timeCfg.bg);
  scene.fog = new THREE.FogExp2(timeCfg.fog, 0.012);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  const clock = new THREE.Clock();

  const world = new THREE.Group();
  scene.add(world);

  /* ---------------- wall + window ---------------- */
  const wallMat = new THREE.MeshBasicMaterial({ map: makeWallTexture() });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), wallMat);
  wall.position.set(0, 3.4, -0.72);
  world.add(wall);

  const windowGroup = new THREE.Group();
  windowGroup.position.set(-4.75, 0.35, 0.0);
  world.add(windowGroup);

  const windowW = 2.5;
  const windowH = 5.75;
  const glassMat = new THREE.MeshBasicMaterial({ map: makeWindowTexture(currentTimeMode) });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(windowW, windowH), glassMat);
  glass.position.z = -0.34;
  windowGroup.add(glass);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.66, metalness: 0.08 });
  const frameEdgeL = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.55, metalness: 0.1 });
  const addFrameBox = (w, h, d, x, y, z, mat = frameMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    windowGroup.add(m);
    return m;
  };
  // outer frame
  addFrameBox(0.14, windowH + 0.28, 0.2, -windowW / 2 - 0.06, 0, -0.23);
  addFrameBox(0.14, windowH + 0.28, 0.2, windowW / 2 + 0.06, 0, -0.23);
  addFrameBox(windowW + 0.34, 0.15, 0.2, 0, windowH / 2 + 0.06, -0.23);
  addFrameBox(windowW + 0.34, 0.18, 0.24, 0, -windowH / 2 - 0.08, -0.22);
  // inner muntins: 2 columns x 3 rows
  addFrameBox(0.085, windowH, 0.1, 0, 0, -0.25, frameEdgeL);
  [-windowH / 6, windowH / 6].forEach((y) => addFrameBox(windowW, 0.085, 0.1, 0, y, -0.25, frameEdgeL));
  // bevel highlight trim
  addFrameBox(0.035, windowH + 0.36, 0.06, -windowW / 2 - 0.16, 0, -0.13, new THREE.MeshStandardMaterial({ color: '#3a393a', roughness: 0.45 }));
  addFrameBox(0.035, windowH + 0.36, 0.06, windowW / 2 + 0.16, 0, -0.13, new THREE.MeshStandardMaterial({ color: '#3a393a', roughness: 0.45 }));
  // sill
  addFrameBox(windowW + 0.48, 0.11, 0.38, 0, -windowH / 2 - 0.17, -0.08, frameEdgeL);
  addFrameBox(windowW + 0.3, 0.07, 0.3, 0, -windowH / 2 - 0.25, -0.13, frameMat);
  // wall trim strips flanking the window
  addFrameBox(0.12, windowH + 1.3, 0.13, -windowW / 2 - 0.36, 0.15, -0.3, new THREE.MeshStandardMaterial({ color: '#292725', roughness: 0.6 }));
  addFrameBox(0.12, windowH + 1.3, 0.13, windowW / 2 + 0.36, 0.15, -0.3, new THREE.MeshStandardMaterial({ color: '#292725', roughness: 0.6 }));

  // window light wash spilling into the room (adjusts to Java time of day)
  const moonLight = new THREE.PointLight(timeCfg.windowColor, timeCfg.windowIntensity, 8, 2);
  moonLight.position.set(-4.1, 1.2, 1.6);
  world.add(moonLight);

  /* ---------------- bookcase ---------------- */
  const bookcase = new THREE.Group();
  world.add(bookcase);

  const woodDarkMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#3c2418', 3), color: '#c7b09f', roughness: 0.62, metalness: 0.03 });
  const woodMidMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#563320', 5), color: '#dcc3ae', roughness: 0.55, metalness: 0.04 });
  const woodLightMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#6d432a', 8), color: '#ecd4bd', roughness: 0.5, metalness: 0.05 });
  const woodVertMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#4a2b1c', 11, true), color: '#d1b8a4', roughness: 0.6, metalness: 0.03 });
  const woodBackMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#2d1c14', 13), color: '#b49f90', roughness: 0.8, metalness: 0.0 });

  const addWood = (w, h, d, x, y, z, mat = woodDarkMat, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    bookcase.add(m);
    return m;
  };

  const caseW = SHELF_R - SHELF_L;
  const caseCenter = (SHELF_L + SHELF_R) / 2;
  const totalH = SHELF_TOP - LOWER_FLOOR;

  // back panel
  addWood(caseW, totalH + 0.2, 0.1, caseCenter, (SHELF_TOP + LOWER_FLOOR) / 2, BACK_Z - 0.04, woodBackMat, false);
  // sides
  addWood(0.18, totalH + 0.34, 1.06, SHELF_L - 0.09, (SHELF_TOP + LOWER_FLOOR) / 2 + 0.04, 0.2, woodVertMat);
  addWood(0.18, totalH + 0.34, 1.06, SHELF_R + 0.09, (SHELF_TOP + LOWER_FLOOR) / 2 + 0.04, 0.2, woodVertMat);
  // top board
  addWood(caseW + 0.1, 0.16, 1.08, caseCenter, SHELF_TOP - 0.08, 0.22, woodMidMat);
  // top cornice, in three stepped layers
  addWood(caseW + 0.24, 0.1, 1.14, caseCenter, SHELF_TOP + 0.07, 0.22, woodLightMat);
  addWood(caseW + 0.44, 0.09, 1.25, caseCenter, SHELF_TOP + 0.16, 0.22, woodMidMat);
  addWood(caseW + 0.66, 0.085, 1.36, caseCenter, SHELF_TOP + 0.245, 0.22, woodLightMat);
  addWood(caseW + 0.56, 0.045, 1.3, caseCenter, SHELF_TOP + 0.3, 0.22, woodMidMat);
  // a slim highlight lip under the top board
  addWood(caseW, 0.028, 1.1, caseCenter, SHELF_TOP - 0.175, 0.22, woodDarkMat);

  // upper shelf board
  addWood(caseW + 0.04, 0.16, 1.04, caseCenter, UPPER_FLOOR - 0.08, 0.2, woodMidMat);
  addWood(caseW + 0.04, 0.035, 1.08, caseCenter, UPPER_FLOOR - 0.17, 0.21, woodDarkMat);
  // nook divider
  addWood(0.17, SHELF_TOP - 0.18 - (UPPER_FLOOR - 0.02), 0.98, 2.84, (SHELF_TOP - 0.18 + UPPER_FLOOR - 0.02) / 2, 0.18, woodVertMat);
  addWood(0.035, SHELF_TOP - 0.18 - (UPPER_FLOOR - 0.02), 0.06, 2.925, (SHELF_TOP - 0.18 + UPPER_FLOOR - 0.02) / 2, 0.68, woodLightMat);

  // lower divider
  addWood(0.15, UPPER_FLOOR - 0.18 - LOWER_FLOOR, 0.84, 0.96, (UPPER_FLOOR - 0.18 + LOWER_FLOOR) / 2, 0.08, woodVertMat);
  // base plinth (mostly out of frame, grounds the unit)
  addWood(caseW + 0.3, 0.2, 1.14, caseCenter, LOWER_FLOOR - 0.06, 0.2, woodDarkMat);

  // warm face strips to catch the lamp light on the nook divider and inner side
  addWood(0.02, 0.055, 1.02, SHELF_L + 0.01, UPPER_FLOOR + 0.01, 0.23, woodLightMat);

  /* ---------------- lights ---------------- */
  const hemi = new THREE.HemisphereLight(timeCfg.hemiSky, timeCfg.hemiGround, timeCfg.hemiIntensity);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffdfc2, timeCfg.ambientIntensity);
  scene.add(ambient);

  const spot = new THREE.SpotLight(0xffc489, SPOT_INTENSITY, 18, 0.92, 0.96, 1.55);
  spot.position.set(1.1, 3.66, 1.75);
  spot.target.position.set(0.5, -1.05, 0.25);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.camera.near = 0.6;
  spot.shadow.camera.far = 14;
  spot.shadow.bias = -0.0005;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 3.5;
  scene.add(spot, spot.target);

  const warmFill = new THREE.PointLight(0xffb06a, 12, 7.5, 2);
  warmFill.position.set(1.15, 3.32, 1.2);
  scene.add(warmFill);

  const nookLight = new THREE.PointLight(0xffbd7a, 16, 4.6, 2);
  nookLight.position.set(4.0, 0.2, 1.45);
  scene.add(nookLight);

  /* ---------------- lamp + glow ---------------- */
  const lampGroup = new THREE.Group();
  lampGroup.position.set(1.1, 0, 0.62);
  world.add(lampGroup);

  const cordMat = new THREE.MeshStandardMaterial({ color: '#1a1512', roughness: 0.75 });
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 5.0, 8), cordMat);
  cord.position.set(0, 6.82, 0.02);
  lampGroup.add(cord);

  const shadeMat = new THREE.MeshStandardMaterial({
    color: '#161412',
    roughness: 0.4,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const shadeGeo = new THREE.ConeGeometry(0.48, 0.36, 56, 1, true);
  const shade = new THREE.Mesh(shadeGeo, shadeMat);
  shade.position.set(0, 3.98, 0);
  shade.rotation.x = Math.PI;
  lampGroup.add(shade);

  const rimMat = new THREE.MeshStandardMaterial({ color: '#39312a', roughness: 0.35, metalness: 0.5 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.018, 10, 56), rimMat);
  rim.position.set(0, 3.8, 0);
  rim.rotation.x = Math.PI / 2;
  lampGroup.add(rim);

  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), bulbMat);
  bulb.position.set(0, 3.805, 0);
  bulb.rotation.x = -Math.PI / 2;
  lampGroup.add(bulb);

  const innerGlowMat = new THREE.MeshBasicMaterial({ color: '#ffdb9c', toneMapped: false, transparent: true, opacity: 0.55 });
  const innerGlow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), innerGlowMat);
  innerGlow.position.set(0, 3.799, 0);
  innerGlow.rotation.x = -Math.PI / 2;
  lampGroup.add(innerGlow);

  // lamp cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 16), shadeMat);
  cap.position.set(0, 4.24, 0);
  lampGroup.add(cap);

  // pull cord and ceramic bead that hang below the shade
  const pullMat = new THREE.MeshStandardMaterial({ color: '#2a221d', roughness: 0.7 });
  const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.82, 6), pullMat);
  pull.position.set(0, 3.39, 0.04);
  lampGroup.add(pull);
  const beadMat = new THREE.MeshStandardMaterial({ color: '#e3d5bf', roughness: 0.45, emissive: '#5a4026', emissiveIntensity: 0.25 });
  const bead = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15, 20), beadMat);
  bead.position.set(0, 2.88, 0.04);
  bead.rotation.x = Math.PI;
  lampGroup.add(bead);

  // generous invisible hit area covering the pull bead, cord, and shade
  const lampHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const lampHitBead = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 10), lampHitMat);
  lampHitBead.position.set(0, 3.2, 0.04);
  lampHitBead.userData.isLamp = true;
  lampGroup.add(lampHitBead);
  const lampHitShade = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.55, 12), lampHitMat);
  lampHitShade.position.set(0, 3.98, 0);
  lampHitShade.userData.isLamp = true;
  lampGroup.add(lampHitShade);
  const lampPickables = [lampHitBead, lampHitShade];

  let lampOn = true;
  let lampBusy = false;

  function toggleLamp() {
    if (lampBusy) return;
    lampBusy = true;
    lampOn = !lampOn;
    const on = lampOn;

    // tactile pull-cord tug animation
    gsap.killTweensOf(pull.position);
    gsap.killTweensOf(bead.position);
    gsap
      .timeline()
      .to(pull.position, { y: 3.24, duration: 0.14, ease: 'power2.in' }, 0)
      .to(bead.position, { y: 2.73, duration: 0.14, ease: 'power2.in' }, 0)
      .to(pull.position, { y: 3.39, duration: 0.42, ease: 'back.out(2.4)' }, 0.14)
      .to(bead.position, { y: 2.88, duration: 0.42, ease: 'back.out(2.4)' }, 0.14);

    // smooth light & glow transition
    const d = on ? 0.45 : 0.28;
    const ease = on ? 'power2.out' : 'power2.in';
    gsap.to(spot, { intensity: on ? SPOT_INTENSITY : 0, duration: d, ease, overwrite: 'auto' });
    gsap.to(warmFill, { intensity: on ? 12 : 0, duration: d, ease, overwrite: 'auto' });
    gsap.to(nookLight, { intensity: on ? 16 : 0.8, duration: d, ease, overwrite: 'auto' });
    gsap.to(moonLight, { intensity: on ? 12 : 18, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(glowMat, { opacity: on ? 0.64 : 0, duration: d, ease, overwrite: 'auto' });
    gsap.to(glowMatSmall, { opacity: on ? 0.46 : 0, duration: d, ease, overwrite: 'auto' });
    gsap.to(innerGlowMat, { opacity: on ? 0.55 : 0, duration: d, ease, overwrite: 'auto' });
    gsap.to(beadMat, { emissiveIntensity: on ? 0.25 : 0.02, duration: d, ease, overwrite: 'auto' });
    if (!on) {
      gsap.to(bulbMat.color, { r: 0.17, g: 0.16, b: 0.15, duration: d, ease, overwrite: 'auto' });
    } else {
      gsap.to(bulbMat.color, { r: 1, g: 0.93, b: 0.8, duration: d, ease, overwrite: 'auto' });
    }
    window.setTimeout(() => {
      lampBusy = false;
    }, 320);
  }

  const glowTex = makeGlowTexture();
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthTest: false, transparent: true, opacity: 0.64 });
  const lampGlow = new THREE.Sprite(glowMat);
  lampGlow.position.set(1.1, 3.7, 1.0);
  lampGlow.scale.set(2.35, 2.35, 1);
  lampGlow.renderOrder = 15;
  world.add(lampGlow);

  const glowMatSmall = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthTest: false, transparent: true, opacity: 0.46 });
  const lampCore = new THREE.Sprite(glowMatSmall);
  lampCore.position.set(1.1, 3.77, 1.1);
  lampCore.scale.set(0.95, 0.95, 1);
  lampCore.renderOrder = 16;
  world.add(lampCore);

  /* ---------------- dust motes ---------------- */
  const moteCount = 150;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = [];
  const mr = rng(77);
  for (let i = 0; i < moteCount; i++) {
    const x = -1.4 + mr() * 5.6;
    const y = -1.0 + mr() * 4.3;
    const z = 0.15 + mr() * 1.5;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = z;
    moteSeeds.push({ x, y, z, phase: mr() * Math.PI * 2, speed: 0.05 + mr() * 0.1, drift: 0.1 + mr() * 0.22 });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffd39c,
    size: 0.022,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 12;
  world.add(motes);

  /* ---------------- mobile ---------------- */
  const mobile = new THREE.Group();
  mobile.position.set(-2.25, 6.35, 0.2);
  world.add(mobile);
  const brassMat = new THREE.MeshStandardMaterial({ color: '#8e6b3c', roughness: 0.4, metalness: 0.65 });
  const addRod = (x1, y1, x2, y2, z = 0) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, len, 6), brassMat);
    rod.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
    rod.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    mobile.add(rod);
  };
  const addHangDisc = (x, rodTopY, wire, radius, color, z = 0.04) => {
    addRod(x, rodTopY, x, rodTopY - wire, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.018, 48), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08 }));
    disc.rotation.x = Math.PI / 2;
    disc.position.set(x, rodTopY - wire - radius, z);
    disc.castShadow = true;
    mobile.add(disc);
    return disc;
  };
  addRod(-0.45, 0, -0.45, -2.82);
  addRod(-0.45, -2.82, 0.82, -2.82);
  addHangDisc(-0.45, -2.82, 0.2, 0.145, '#df6335');
  addRod(0.16, -2.82, 0.16, -3.1);
  addRod(0.16, -3.1, 0.82, -3.1);
  addHangDisc(0.16, -3.1, 0.12, 0.092, '#e9dbc4');
  addHangDisc(0.82, -3.1, 0.16, 0.064, '#3c4652');

  gsap.to(mobile.rotation, { z: 0.016, duration: 5.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.fromTo(mobile.rotation, { z: -0.008 }, { z: 0.012, duration: 5.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.2 });

  /* ---------------- clock ---------------- */
  const clockGroup = new THREE.Group();
  clockGroup.position.set(3.8, 3.15, 0.36);
  world.add(clockGroup);

  const clockBack = new THREE.Mesh(new THREE.CircleGeometry(0.265, 48), new THREE.MeshStandardMaterial({ color: '#2b2119', roughness: 0.6, metalness: 0.3 }));
  clockBack.position.z = -0.015;
  clockGroup.add(clockBack);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.25, 64), new THREE.MeshBasicMaterial({ map: makeClockTexture() }));
  clockFace.position.z = 0.006;
  clockGroup.add(clockFace);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.022, 12, 64), new THREE.MeshStandardMaterial({ color: '#8c6f48', roughness: 0.36, metalness: 0.72 }));
  clockRim.position.z = 0.012;
  clockGroup.add(clockRim);
  const clockGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.246, 48),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, clearcoat: 1 }),
  );
  clockGlass.position.z = 0.03;
  clockGroup.add(clockGlass);

  const handMat = new THREE.MeshBasicMaterial({ color: '#211c17' });
  const makeHand = (len, width, mat, z) => {
    const geo = new THREE.BoxGeometry(width, len, 0.004);
    geo.translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    clockGroup.add(m);
    return m;
  };
  const now = new Date();
  const hourHand = makeHand(0.112, 0.016, handMat, 0.02);
  const minuteHand = makeHand(0.168, 0.011, handMat, 0.023);
  const secondHand = makeHand(0.186, 0.0035, new THREE.MeshBasicMaterial({ color: '#c15931' }), 0.026);
  const capMesh = new THREE.Mesh(new THREE.CircleGeometry(0.017, 20), handMat);
  capMesh.position.z = 0.03;
  clockGroup.add(capMesh);
  const hours0 = now.getHours() % 12;
  const mins0 = now.getMinutes();
  const secs0 = now.getSeconds();
  hourHand.rotation.z = -((hours0 + mins0 / 60) * Math.PI) / 6;
  minuteHand.rotation.z = -((mins0 + secs0 / 60) * Math.PI) / 30;

  /* ---------------- vase ---------------- */
  const vasePoints = [];
  [
    [0.0, 0.0],
    [0.1, 0.0],
    [0.14, 0.03],
    [0.165, 0.14],
    [0.155, 0.27],
    [0.115, 0.39],
    [0.062, 0.47],
    [0.055, 0.52],
    [0.075, 0.6],
    [0.082, 0.62],
  ].forEach(([x, y]) => vasePoints.push(new THREE.Vector2(x, y)));
  const vase = new THREE.Mesh(
    new THREE.LatheGeometry(vasePoints, 40),
    new THREE.MeshPhysicalMaterial({ color: '#2e4a43', roughness: 0.28, metalness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  );
  vase.position.set(2.74, SHELF_TOP + 0.335, 0.5);
  vase.castShadow = true;
  vase.receiveShadow = true;
  world.add(vase);
  // two dry stems for a little height
  const stemMat = new THREE.MeshStandardMaterial({ color: '#3d2f23', roughness: 0.8 });
  [
    [-0.16, 0.06, 0.38],
    [0.1, 0.05, 0.46],
    [0.02, 0.1, 0.52],
  ].forEach(([dx, dz, len]) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, len, 5), stemMat);
    stem.position.set(2.74 + dx, SHELF_TOP + 0.9 + len / 2, 0.5 + dz);
    stem.rotation.z = dx * 0.8;
    world.add(stem);
  });

  /* ---------------- books on the lower shelf ---------------- */
  const lowerDeco = [
    ['Overhear', '#342b24'],
    ['Tactility', '#262420'],
    ['Drag & Drop', '#3d2c22'],
    ['Masks', '#4a3223'],
    ['Blur', '#41231e'],
    ['Scroll', '#2e251b'],
  ];
  const lowerDeco2 = [
    ['Depth', '#25322a'],
    ['Paper', '#3e2e26'],
    ['Springs', '#33271d'],
    ['Colour', '#2b2b32'],
    ['Shape', '#3e3022'],
    ['Type', '#4a2d22'],
    ['Friction', '#2c2621'],
  ];
  const lowerRandom = rng(123);
  const lowerBooks = [];
  const lowerPickables = [];
  const placeLowerRow = (list, xStart, xEnd, z = 0.26) => {
    let x = xStart;
    let i = 0;
    while (x < xEnd - 0.16) {
      const item = list[i % list.length];
      const t = 0.19 + lowerRandom() * 0.14;
      if (x + t > xEnd) break;
      const h = 1.25 + lowerRandom() * 0.55;
      const exp = { num: `L${i}`, title: item[0].toUpperCase(), subtitle: '', color: item[1], ink: '#cfbda0' };
      const group = new THREE.Group();
      group.position.set(x + t / 2, LOWER_FLOOR + h / 2, z);
      group.userData = {
        title: item[0],
        baseZ: z,
        baseY: LOWER_FLOOR + h / 2,
        pulled: false,
      };
      const baseMat = new THREE.MeshStandardMaterial({ color: item[1], roughness: 0.72, metalness: 0.02 });
      const body = new THREE.Mesh(new RoundedBoxGeometry(t, h, 0.56, 3, 0.022), baseMat);
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData.lowerBook = group;
      group.add(body);
      const spineTex = makeSpineTexture(exp, { small: true, dark: true });
      const spine = new THREE.Mesh(new THREE.PlaneGeometry(t * 0.9, h * 0.98), new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.74, metalness: 0.02 }));
      spine.position.set(0, 0, 0.283);
      spine.userData.lowerBook = group;
      group.add(spine);
      bookcase.add(group);
      lowerBooks.push(group);
      lowerPickables.push(body, spine);
      x += t + 0.03 + lowerRandom() * 0.025;
      i++;
    }
  };
  placeLowerRow(lowerDeco, SHELF_L + 0.22, 0.82);
  placeLowerRow(lowerDeco2, 1.12, 4.62);

  // lower right, a few decorative objects / more books lying flat
  const lowerStack = [
    { w: 0.95, h: 0.14, color: '#3f2d23', label: 'THE QUIET WEB', sub: 'ESSAYS' },
    { w: 0.88, h: 0.12, color: '#2e2c2a', label: 'SLOW INTERFACES', sub: 'NOTES' },
    { w: 0.8, h: 0.11, color: '#6a3827', label: 'A BOOK OF GESTURES', sub: 'VOL. II' },
  ];
  let stackY = LOWER_FLOOR;
  lowerStack.forEach((b, i) => {
    const side = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.68 });
    const front = new THREE.MeshStandardMaterial({ map: makeStackLabel(b.color, '#d9c8ae', b.label, b.sub), roughness: 0.68 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, 0.62), [side, side, side, side, front, side]);
    mesh.position.set(5.2, stackY + b.h / 2, 0.16 + i * 0.01);
    mesh.rotation.y = -0.12 + i * 0.07;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);
    stackY += b.h;
  });

  /* ---------------- number books ---------------- */
  const books = [];
  const pickables = [];
  const bookGap = 0.045;
  let cursorX = -2.2;

  // two dark books before 2028 (openable bonus notes)
  const preBooks = [
    { num: '01', title: '2026', subtitle: 'Field Notes', color: '#3b342d', ink: '#c2b29b', height: 2.1, thickness: 0.29, x: -2.93, bookIndex: EXPERIMENTS.length },
    { num: '02', title: '2027', subtitle: 'Small Studies', color: '#292623', ink: '#b9a88f', height: 2.32, thickness: 0.3, x: -2.59, bookIndex: EXPERIMENTS.length + 1 },
  ];
  preBooks.forEach((b) => {
    const base = { x: b.x, y: UPPER_FLOOR + b.height / 2, z: 0.35, rotX: 0, rotY: 0, rotZ: 0 };
    const group = new THREE.Group();
    group.position.set(base.x, base.y, base.z);
    group.userData = { index: b.bookIndex, base };
    const baseMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.64, metalness: 0.03 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(b.thickness, b.height, 0.6, 3, 0.022), baseMat);
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.bookIndex = b.bookIndex;
    group.add(body);
    const spineTex = makeSpineTexture(b, { dark: true });
    const spine = new THREE.Mesh(new THREE.PlaneGeometry(b.thickness * 0.92, b.height * 0.985), new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.66, metalness: 0.02 }));
    spine.position.set(0, 0, 0.302);
    spine.userData.bookIndex = b.bookIndex;
    group.add(spine);
    bookcase.add(group);
    books[b.bookIndex] = group;
    pickables.push(body, spine);
  });

  EXPERIMENTS.forEach((exp, index) => {
    const thickness = exp.thickness;
    const height = exp.height;
    const cx = cursorX + thickness / 2;
    const cy = UPPER_FLOOR + height / 2;
    const base = { x: cx, y: cy, z: 0.35, rotX: 0, rotY: 0, rotZ: 0 };

    const group = new THREE.Group();
    group.position.set(base.x, base.y, base.z);
    group.userData = { index, base };

    const baseMat = new THREE.MeshStandardMaterial({ color: exp.color, roughness: 0.58, metalness: 0.02 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(thickness, height, 0.6, 4, 0.026), baseMat);
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.bookIndex = index;
    group.add(body);

    const spineTex = makeSpineTexture(exp);
    const spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.6, metalness: 0.015 });
    const spine = new THREE.Mesh(new THREE.PlaneGeometry(thickness * 0.93, height * 0.988), spineMat);
    spine.position.z = 0.603;
    spine.userData.bookIndex = index;
    group.add(spine);

    // top page block: a narrow cream strip visible at the top edge
    const pageTop = new THREE.Mesh(
      new THREE.BoxGeometry(thickness * 0.78, 0.012, 0.52),
      new THREE.MeshStandardMaterial({ color: '#d8c9b0', roughness: 0.9 }),
    );
    pageTop.position.set(0, height / 2 + 0.002, -0.02);
    group.add(pageTop);
    // bottom page block
    const pageBottom = pageTop.clone();
    pageBottom.position.y = -height / 2 - 0.002;
    group.add(pageBottom);

    bookcase.add(group);
    books[index] = group;
    pickables.push(body, spine);

    // faint contact shadow under each book
    cursorX += thickness + bookGap;
  });

  // contact shadow plane under the row
  const rowShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.7, 0.5),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(0.5), transparent: true, opacity: 0.55, depthWrite: false }),
  );
  rowShadow.rotation.x = -Math.PI / 2;
  rowShadow.position.set(cursorX / 2 - 0.22, UPPER_FLOOR + 0.006, 0.42);
  bookcase.add(rowShadow);

  // the leaning "2039" book after 2038 (openable bonus note)
  {
    const lightIdx = EXPERIMENTS.length + 2;
    const exp = { num: '14', title: '2039', subtitle: 'Collected Notes', color: '#2f3149', ink: '#cbb9a4', height: 2.13, thickness: 0.27 };
    const base = { x: 2.09, y: UPPER_FLOOR + 0.025, z: 0.34, rotX: 0, rotY: -0.04, rotZ: -0.31 };
    const g = new THREE.Group();
    g.position.set(base.x, base.y, base.z);
    g.rotation.set(base.rotX, base.rotY, base.rotZ);
    g.userData = { index: lightIdx, base };
    const baseMat = new THREE.MeshStandardMaterial({ color: exp.color, roughness: 0.56, metalness: 0.04 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(exp.thickness, exp.height, 0.6, 4, 0.022), baseMat);
    body.position.y = exp.height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.bookIndex = lightIdx;
    g.add(body);
    const spine = new THREE.Mesh(
      new THREE.PlaneGeometry(exp.thickness * 0.93, exp.height * 0.985),
      new THREE.MeshStandardMaterial({ map: makeSpineTexture(exp, { dark: true }), roughness: 0.6, metalness: 0.03 }),
    );
    spine.position.set(0, exp.height / 2, 0.603);
    spine.userData.bookIndex = lightIdx;
    g.add(spine);
    bookcase.add(g);
    books[lightIdx] = g;
    pickables.push(body, spine);
  }

  /* ---------------- right nook props ---------------- */
  // leaning art card (two-sided: artwork on front, Contact postcard on back)
  const cardBase = {
    x: 3.66,
    y: UPPER_FLOOR + 0.42,
    z: 0.3,
    rotX: -0.035,
    rotY: -0.22,
    rotZ: 0.012,
  };
  const cardGroup = new THREE.Group();
  cardGroup.position.set(cardBase.x, cardBase.y, cardBase.z);
  cardGroup.rotation.set(cardBase.rotX, cardBase.rotY, cardBase.rotZ);
  world.add(cardGroup);
  const cardSide = new THREE.MeshStandardMaterial({ color: '#e8dfd0', roughness: 0.8 });
  const cardFace = new THREE.MeshStandardMaterial({ map: makePosterTexture(), roughness: 0.74 });
  const postcardBackTex = makePostcardBackTexture();
  const cardBack = new THREE.MeshStandardMaterial({
    map: postcardBackTex,
    emissive: '#fff4e4',
    emissiveMap: postcardBackTex,
    emissiveIntensity: 0.28,
    roughness: 0.84,
    metalness: 0,
  });
  const cardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.85, 0.028),
    [cardSide, cardSide, cardSide, cardSide, cardFace, cardBack],
  );
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  cardGroup.add(cardMesh);

  // white sphere
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 40, 28),
    new THREE.MeshStandardMaterial({ color: '#e8dfd1', roughness: 0.6, metalness: 0.02 }),
  );
  sphere.position.set(4.2, UPPER_FLOOR + 0.137, 0.48);
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  world.add(sphere);

  // shadow under the sphere
  const ballShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.34),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(0.62), transparent: true, opacity: 0.7, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.set(4.18, UPPER_FLOOR + 0.008, 0.46);
  world.add(ballShadow);

  // stack of horizontal books in the nook
  const nookStack = [
    { w: 0.86, h: 0.105, d: 0.68, color: '#332b26', label: 'THE RED BOOK', sub: 'STORIES' },
    { w: 0.84, h: 0.1, d: 0.66, color: '#5d2a25', label: 'LARGE ROOMS', sub: 'A NOVEL' },
    { w: 0.78, h: 0.115, d: 0.64, color: '#8d5c44', label: 'TYPE IN MOTION', sub: 'INTERACTION LIBRARY' },
  ];
  let ny = UPPER_FLOOR;
  nookStack.forEach((b, i) => {
    const side = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.62, metalness: 0.03 });
    const front = new THREE.MeshStandardMaterial({ map: makeStackLabel(b.color, i === 2 ? '#f0e4d2' : '#d6c6b1', b.label, b.sub), roughness: 0.62 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), [side, side, side, side, front, side]);
    mesh.position.set(4.77 + (i === 1 ? 0.03 : 0), ny + b.h / 2, 0.36 + (i === 2 ? 0.02 : 0));
    mesh.rotation.y = 0.1 - i * 0.055;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);
    ny += b.h;
  });

  // dark book-ends / small horizontal pile far right
  const extraBookMat = new THREE.MeshStandardMaterial({ color: '#3c2e24', roughness: 0.7 });
  const extraBook = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.62), extraBookMat);
  extraBook.position.set(5.72, UPPER_FLOOR + 0.06, 0.22);
  extraBook.castShadow = true;
  extraBook.receiveShadow = true;
  world.add(extraBook);

  /* ---------------- desk below the bookcase ---------------- */
  const deskGroup = new THREE.Group();
  world.add(deskGroup);

  const deskTex = makeWoodTexture('#6b4327', 23);
  deskTex.repeat.set(2.6, 1.3);
  const deskMat = new THREE.MeshStandardMaterial({ map: deskTex, color: '#d8b596', roughness: 0.5, metalness: 0.04 });
  const deskTopMesh = new THREE.Mesh(new RoundedBoxGeometry(17, 0.26, 5.3, 4, 0.05), deskMat);
  deskTopMesh.position.set(DESK_CX, DESK_TOP - 0.13, 1.72);
  deskTopMesh.receiveShadow = true;
  deskGroup.add(deskTopMesh);

  const deskEdgeTex = makeWoodTexture('#4b2c19', 27);
  deskEdgeTex.repeat.set(3, 0.4);
  const deskEdgeMat = new THREE.MeshStandardMaterial({ map: deskEdgeTex, color: '#c9a586', roughness: 0.6, metalness: 0.03 });
  const deskApron = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.46, 0.16), deskEdgeMat);
  deskApron.position.set(DESK_CX, DESK_TOP - 0.26 - 0.23, 4.26);
  deskGroup.add(deskApron);
  // slim brass line inlaid along the desk front edge
  const deskInlay = new THREE.Mesh(
    new THREE.BoxGeometry(16.4, 0.012, 0.02),
    new THREE.MeshStandardMaterial({ color: '#b98a4e', roughness: 0.35, metalness: 0.7 }),
  );
  deskInlay.position.set(DESK_CX, DESK_TOP - 0.235, 4.372);
  deskGroup.add(deskInlay);

  // dark green blotter under the note
  const blotter = new THREE.Mesh(
    new RoundedBoxGeometry(5.3, 0.03, 3.4, 3, 0.012),
    new THREE.MeshStandardMaterial({ color: '#243830', roughness: 0.95, metalness: 0 }),
  );
  blotter.position.set(DESK_CX, DESK_TOP + 0.016, 2.5);
  blotter.receiveShadow = true;
  deskGroup.add(blotter);

  // the About note: printed paper lying on the desk
  const aboutWide = makeAboutTexture('wide');
  const aboutTall = makeAboutTexture('tall');
  const aboutShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(0.62), transparent: true, opacity: 0.62, depthWrite: false }),
  );
  aboutShadow.renderOrder = 1;
  deskGroup.add(aboutShadow);

  const aboutMat = new THREE.MeshStandardMaterial({
    map: aboutWide,
    emissive: '#ffffff',
    emissiveMap: aboutWide,
    emissiveIntensity: 0.36,
    roughness: 0.86,
    metalness: 0,
  });
  const aboutPaper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), aboutMat);
  deskGroup.add(aboutPaper);

  // pencil beside the blotter
  const pencil = new THREE.Group();
  const addPencilPart = (geo, mat, z, rotX = Math.PI / 2) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = rotX;
    m.position.z = z;
    m.castShadow = true;
    pencil.add(m);
  };
  addPencilPart(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), new THREE.MeshStandardMaterial({ color: '#2f4a3c', roughness: 0.5, metalness: 0.1 }), 0);
  addPencilPart(new THREE.ConeGeometry(0.035, 0.1, 6), new THREE.MeshStandardMaterial({ color: '#d8b184', roughness: 0.8 }), 0.41);
  addPencilPart(new THREE.ConeGeometry(0.012, 0.04, 6), new THREE.MeshStandardMaterial({ color: '#2a2624', roughness: 0.5, metalness: 0.3 }), 0.478);
  addPencilPart(new THREE.CylinderGeometry(0.037, 0.037, 0.06, 12), new THREE.MeshStandardMaterial({ color: '#b1894e', roughness: 0.35, metalness: 0.75 }), -0.39);
  addPencilPart(new THREE.CylinderGeometry(0.033, 0.033, 0.07, 12), new THREE.MeshStandardMaterial({ color: '#c9765a', roughness: 0.85 }), -0.455);
  deskGroup.add(pencil);

  // warm lamp pool that lifts the note when the desk comes into view
  const deskLight = new THREE.PointLight(0xffc389, DESK_LIGHT_BASE, 11, 2);
  deskLight.position.set(DESK_CX + 0.9, -1.9, 3.5);
  world.add(deskLight);

  /* ---------------- interaction ---------------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let enabled = false;
  let busy = false;
  let activeIndex = -1;
  let hovered = -1;
  let activeTimeline = null;
  let pressPoint = null;

  function ndcFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pick(e) {
    ndcFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    for (const hit of hits) {
      const idx = hit.object.userData.bookIndex;
      if (idx === undefined) continue;
      const g = books[idx];
      if (!g.visible || g.scale.x < 0.9) continue;
      return idx;
    }
    return -1;
  }

  function pickLamp(e) {
    ndcFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(lampPickables, false).length > 0;
  }

  let hoveredLower = null;
  function pickLowerBook(e) {
    ndcFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(lowerPickables, false);
    return hits.length > 0 ? hits[0].object.userData.lowerBook : null;
  }

  function clearLowerHover() {
    if (!hoveredLower) return;
    const g = hoveredLower;
    hoveredLower = null;
    const u = g.userData;
    gsap.to(g.position, {
      z: u.pulled ? u.baseZ + 0.24 : u.baseZ,
      y: u.pulled ? u.baseY + 0.035 : u.baseY,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  function toggleLowerBook(g) {
    const u = g.userData;
    u.pulled = !u.pulled;
    gsap.to(g.position, {
      z: u.pulled ? u.baseZ + 0.24 : u.baseZ,
      y: u.pulled ? u.baseY + 0.035 : u.baseY,
      duration: 0.42,
      ease: u.pulled ? 'back.out(1.8)' : 'power3.inOut',
      overwrite: 'auto',
    });
    gsap.to(g.rotation, {
      x: u.pulled ? 0.045 : 0,
      duration: 0.42,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  function clearHover() {
    if (hovered === -1) return;
    const g = books[hovered];
    if (g && g !== books[activeIndex]) {
      gsap.to(g.position, { z: g.userData.base.z, y: g.userData.base.y, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    }
    hovered = -1;
    if (onHover) onHover(-1, 0, 0);
    canvas.style.cursor = enabled ? 'default' : 'auto';
  }

  function handlePointerMove(e) {
    if (onPointerMove) onPointerMove(e);
    if (e.pointerType === 'touch') return;
    if (!enabled || busy || activeIndex !== -1) {
      if (hovered !== -1) clearHover();
      return;
    }
    const idx = pick(e);
    if (idx !== hovered) {
      if (hovered !== -1) {
        const prev = books[hovered];
        if (prev) gsap.to(prev.position, { z: prev.userData.base.z, y: prev.userData.base.y, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
      }
      hovered = idx;
      if (idx !== -1) {
        const g = books[idx];
        gsap.to(g.position, { z: g.userData.base.z + 0.085, y: g.userData.base.y + 0.02, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
        canvas.style.cursor = 'pointer';
      } else {
        const lower = pickLowerBook(e);
        if (lower !== hoveredLower) {
          if (hoveredLower) clearLowerHover();
          hoveredLower = lower;
          if (lower && !lower.userData.pulled) {
            gsap.to(lower.position, { z: lower.userData.baseZ + 0.09, y: lower.userData.baseY + 0.015, duration: 0.28, ease: 'power2.out', overwrite: 'auto' });
          }
        }
        canvas.style.cursor = lower || pickLamp(e) ? 'pointer' : 'default';
      }
      if (onHover) onHover(idx, e.clientX, e.clientY);
    } else if (idx !== -1 && onHover) {
      onHover(idx, e.clientX, e.clientY);
    } else if (idx === -1) {
      const lower = pickLowerBook(e);
      if (lower !== hoveredLower) {
        if (hoveredLower) clearLowerHover();
        hoveredLower = lower;
        if (lower && !lower.userData.pulled) {
          gsap.to(lower.position, { z: lower.userData.baseZ + 0.09, y: lower.userData.baseY + 0.015, duration: 0.28, ease: 'power2.out', overwrite: 'auto' });
        }
      }
      canvas.style.cursor = lower || pickLamp(e) ? 'pointer' : 'default';
    }
  }

  function handlePointerDown(e) {
    pressPoint = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  }

  function handlePointerUp(e) {
    if (!pressPoint || pressPoint.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - pressPoint.x, e.clientY - pressPoint.y);
    const dt = performance.now() - pressPoint.t;
    pressPoint = null;
    if (moved > 9 || dt > 800) return;
    if (!enabled || busy || activeIndex !== -1) return;
    if (pickLamp(e)) {
      toggleLamp();
      return;
    }
    const lower = pickLowerBook(e);
    if (lower) {
      toggleLowerBook(lower);
      return;
    }
    const idx = pick(e);
    if (idx !== -1 && onSelect) onSelect(idx);
  }

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointerleave', () => {
    if (hovered !== -1) clearHover();
  });

  function setTargetZoom(next) {
    targetZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
  }

  function handleWheel(e) {
    if (!enabled || deskState !== 'off' || activeIndex !== -1) return;
    e.preventDefault();
    const step = e.deltaY * (e.ctrlKey ? 0.008 : 0.0012);
    setTargetZoom(targetZoom + step);
  }
  canvas.addEventListener('wheel', handleWheel, { passive: false });

  function handleTouchPointerDown(e) {
    if (e.pointerType !== 'touch') return;
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2) {
      const [a, b] = [...activeTouches.values()];
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  function handleTouchPointerMove(e) {
    if (e.pointerType !== 'touch' || !activeTouches.has(e.pointerId)) return;
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2 && enabled && deskState === 'off' && activeIndex === -1) {
      const [a, b] = [...activeTouches.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinchDist > 0) {
        setTargetZoom(targetZoom * (lastPinchDist / Math.max(1, dist)));
      }
      lastPinchDist = dist;
    }
  }
  function handleTouchPointerUp(e) {
    activeTouches.delete(e.pointerId);
    if (activeTouches.size < 2) lastPinchDist = 0;
  }
  canvas.addEventListener('pointerdown', handleTouchPointerDown);
  canvas.addEventListener('pointermove', handleTouchPointerMove);
  canvas.addEventListener('pointerup', handleTouchPointerUp);
  canvas.addEventListener('pointercancel', handleTouchPointerUp);

  function handleZoomKey(e) {
    if (!enabled || deskState !== 'off' || activeIndex !== -1) return;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setTargetZoom(targetZoom - 0.12);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setTargetZoom(targetZoom + 0.12);
    } else if (e.key === '0') {
      e.preventDefault();
      setTargetZoom(1);
    }
  }
  window.addEventListener('keydown', handleZoomKey);

  function openBook(index, onOpen) {
    if (busy || activeIndex !== -1) return;
    const g = books[index];
    if (!g) return;
    if (hovered !== -1) clearHover();
    activeIndex = index;
    busy = true;
    const b = g.userData.base;
    gsap.killTweensOf(g.position);
    gsap.killTweensOf(g.rotation);
    gsap.killTweensOf(g.scale);
    activeTimeline = gsap
      .timeline({
        onComplete: () => {
          busy = false;
          activeTimeline = null;
        },
      })
      .to(g.position, { x: b.x + (0.08 - b.x) * 0.1, y: b.y + 0.14, z: b.z + 0.85, duration: 0.44, ease: 'power3.out' }, 0)
      .to(g.rotation, { x: 0.07, y: -0.42, z: 0.015, duration: 0.44, ease: 'power3.out' }, 0)
      .to(g.scale, { x: 1.04, y: 1.04, z: 1.04, duration: 0.44, ease: 'power2.out' }, 0)
      .add(() => {
        if (onOpen) onOpen(index);
      }, 0.3)
      .to(g.position, { z: b.z + 2.15, y: b.y + 0.24, duration: 0.38, ease: 'power2.in' }, 0.46)
      .to(g.scale, { x: 0.68, y: 0.68, z: 0.68, duration: 0.38, ease: 'power2.in' }, 0.46)
      .add(() => {
        g.visible = false;
      }, 0.845);
  }

  function closeBook(onClosed) {
    const g = books[activeIndex];
    if (!g) {
      if (onClosed) onClosed();
      return;
    }
    if (activeTimeline) {
      activeTimeline.kill();
      activeTimeline = null;
    }
    busy = true;
    const b = g.userData.base;
    g.visible = true;
    activeTimeline = gsap
      .timeline({
        onComplete: () => {
          activeIndex = -1;
          busy = false;
          activeTimeline = null;
          if (onClosed) onClosed();
        },
      })
      .to(g.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'power3.out' }, 0)
      .to(g.rotation, { x: b.rotX, y: b.rotY, z: b.rotZ, duration: 0.5, ease: 'power3.out' }, 0)
      .to(g.position, { x: b.x, y: b.y + 0.08, z: b.z + 0.62, duration: 0.3, ease: 'power2.out' }, 0)
      .to(g.position, { x: b.x, y: b.y, z: b.z, duration: 0.38, ease: 'power3.inOut' }, 0.3);
  }

  function setEnabled(v) {
    enabled = v;
    if (!v) {
      pressPoint = null;
      if (hovered !== -1) clearHover();
      canvas.style.cursor = 'auto';
    } else if (!busy && activeIndex === -1) {
      canvas.style.cursor = 'default';
    }
  }

  function enter() {
    books.forEach((g) => {
      g.position.z = g.userData.base.z - 0.26;
    });
    gsap.to(books.map((g) => g.position), {
      z: (i) => books[i].userData.base.z,
      duration: 1.15,
      stagger: 0.045,
      ease: 'power3.out',
    });
    gsap.fromTo(spot, { intensity: 0 }, { intensity: SPOT_INTENSITY, duration: 2.0, ease: 'power2.out' });
    gsap.fromTo(warmFill, { intensity: 0 }, { intensity: 12, duration: 2.2, ease: 'power2.out' });
    gsap.fromTo(glowMat, { opacity: 0 }, { opacity: 0.64, duration: 1.8, ease: 'power2.out' });
    gsap.fromTo(glowMatSmall, { opacity: 0 }, { opacity: 0.46, duration: 1.6, ease: 'power2.out' });
  }

  /* ---------------- camera / resize ---------------- */
  const OVERVIEW_FOV = 32;
  const deskLayout = { tall: false, w: 3.9, d: 2.5, x: DESK_CX, z: 2.45, rotY: -0.022, y: DESK_TOP + 0.041 };
  const lookTarget = new THREE.Vector3();
  const _pv = new THREE.Vector3();
  let deskState = 'off'; // off | opening | on | closing
  let deskMode = 'about'; // about | contact
  let deskTimeline = null;
  let zoomFactor = 1;
  let targetZoom = 1;
  const ZOOM_MIN = 0.55;
  const ZOOM_MAX = 1.35;
  const activeTouches = new Map();
  let lastPinchDist = 0;

  function overviewPose(zoom = zoomFactor) {
    const aspect = camera.aspect;
    const a = Math.max(aspect, 0.4);
    const t = Math.min(1, Math.max(0, (a - 0.46) / (1.78 - 0.46)));
    const viewWidth = 4.9 + (11.4 - 4.9) * t;
    const vfov = (OVERVIEW_FOV * Math.PI) / 180;
    const dist = Math.max(11.2, viewWidth / (2 * Math.tan(vfov / 2) * a)) * zoom;
    const centerY = 0.86 - 0.41 * t; // tall screens look a little higher to show the lamp
    const centerX = 0.05 + 0.34 * t; // wide screens include the nook props on the right
    return {
      pos: new THREE.Vector3(centerX, centerY + 0.29, dist),
      target: new THREE.Vector3(centerX, centerY - 0.12, 0),
    };
  }

  function applyDeskLayout(aspect) {
    const tall = aspect < 0.82;
    const L = deskLayout;
    L.tall = tall;
    L.w = tall ? 2.5 : 3.9;
    L.d = tall ? 3.15 : 2.5;
    L.x = DESK_CX;
    L.z = tall ? 2.57 : 2.45;
    L.rotY = tall ? 0.016 : -0.022;
    L.y = DESK_TOP + 0.041;

    const tex = tall ? aboutTall : aboutWide;
    if (aboutMat.map !== tex) {
      aboutMat.map = tex;
      aboutMat.emissiveMap = tex;
      aboutMat.needsUpdate = true;
    }
    aboutPaper.scale.set(L.w, L.d, 1);
    aboutPaper.rotation.order = 'YXZ';
    aboutPaper.rotation.set(-Math.PI / 2, L.rotY, 0);
    aboutPaper.position.set(L.x, L.y, L.z);

    aboutShadow.scale.set(L.w + 0.62, L.d + 0.62, 1);
    aboutShadow.rotation.order = 'YXZ';
    aboutShadow.rotation.set(-Math.PI / 2, L.rotY, 0);
    aboutShadow.position.set(L.x + 0.02, L.y - 0.007, L.z - 0.02);

    blotter.scale.set(tall ? 0.64 : 1, 1, tall ? 1.03 : 1);
    blotter.position.set(L.x, DESK_TOP + 0.016, tall ? 2.56 : 2.5);

    pencil.position.set(L.x + (tall ? 1.36 : 2.28), DESK_TOP + 0.084, tall ? 2.05 : 2.3);
    pencil.rotation.y = tall ? 0.42 : -0.34;
  }

  function postcardPose() {
    // Camera glides smoothly toward the right nook where the card sits.
    const target = new THREE.Vector3(cardBase.x - 0.06, cardBase.y + 0.16, 1.8);
    const aspect = camera.aspect;
    const dist = aspect < 0.8 ? 4.4 : 3.25;
    const pos = new THREE.Vector3(target.x, target.y + 0.04, target.z + dist);
    const cardScale = aspect < 0.8 ? 1.35 : 1.48;
    const cardTarget = {
      x: target.x,
      y: target.y,
      z: target.z,
      scale: cardScale,
    };
    return { pos, target, cardTarget };
  }

  // Camera pose that frames the note on the desk, fitted to any viewport.
  function deskPose() {
    const L = deskLayout;
    const el = ((L.tall ? 56 : 52) * Math.PI) / 180;
    const target = new THREE.Vector3(L.x, L.y, L.z - L.d * 0.34);
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
    const euler = new THREE.Euler(-Math.PI / 2, L.rotY, 0, 'YXZ');
    const centre = new THREE.Vector3(L.x, L.y, L.z);
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([sx, sy]) => new THREE.Vector3((sx * L.w) / 2, (sy * L.d) / 2, 0).applyEuler(euler).add(centre));
    const xLim = L.tall ? 0.94 : 0.86;
    const yTop = L.tall ? 0.46 : 0.5;
    const yBot = 0.86;
    let dist = 7;
    for (let i = 0; i < 16; i++) {
      camera.position.copy(target).addScaledVector(dir, dist);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
      let ratio = 0;
      for (const p of corners) {
        _pv.copy(p).project(camera);
        ratio = Math.max(ratio, Math.abs(_pv.x) / xLim, _pv.y / yTop, -_pv.y / yBot);
      }
      if (Math.abs(ratio - 1) < 0.002) break;
      dist = Math.max(3.2, Math.min(32, dist * ratio));
    }
    return { pos: target.clone().addScaledVector(dir, dist), target };
  }

  function setPose(pose) {
    camera.position.copy(pose.pos);
    lookTarget.copy(pose.target);
    camera.lookAt(lookTarget);
  }

  function openAbout() {
    if (deskState === 'closing') return;
    if (deskState === 'on' && deskMode === 'about') return;
    const wasContact = deskState !== 'off' && deskMode === 'contact';
    deskMode = 'about';
    deskState = 'opening';
    canvas.style.cursor = 'pointer';
    const pose = deskPose();
    if (deskTimeline) {
      deskTimeline.kill();
      deskTimeline = null;
    }
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(lookTarget);
    gsap.killTweensOf(cardGroup.position);
    gsap.killTweensOf(cardGroup.rotation);
    gsap.killTweensOf(cardGroup.scale);
    gsap.killTweensOf(deskLight);
    gsap.killTweensOf(nookLight);
    const dur = 1.05;
    deskTimeline = gsap
      .timeline({
        onComplete: () => {
          deskTimeline = null;
          deskState = 'on';
        },
      })
      .to(camera.position, { x: pose.pos.x, y: pose.pos.y, z: pose.pos.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(lookTarget, { x: pose.target.x, y: pose.target.y, z: pose.target.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(deskLight, { intensity: DESK_LIGHT_I, duration: dur * 0.85, ease: 'power2.out' }, 0.05);
    if (wasContact) {
      deskTimeline
        .to(cardGroup.rotation, { x: cardBase.rotX, y: cardBase.rotY, z: cardBase.rotZ, duration: 0.85, ease: 'power2.inOut' }, 0)
        .to(cardGroup.position, { x: cardBase.x, y: cardBase.y, z: cardBase.z, duration: 0.9, ease: 'power2.inOut' }, 0)
        .to(cardGroup.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power2.inOut' }, 0)
        .to(nookLight, { intensity: lampOn ? 16 : 0.8, duration: 0.75, ease: 'power2.inOut' }, 0);
    }
  }

  function openContact() {
    if (deskState === 'closing') return;
    if (deskState === 'on' && deskMode === 'contact') return;
    const wasAbout = deskState !== 'off' && deskMode === 'about';
    deskMode = 'contact';
    deskState = 'opening';
    canvas.style.cursor = 'pointer';
    const { pos, target, cardTarget } = postcardPose();
    if (deskTimeline) {
      deskTimeline.kill();
      deskTimeline = null;
    }
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(lookTarget);
    gsap.killTweensOf(cardGroup.position);
    gsap.killTweensOf(cardGroup.rotation);
    gsap.killTweensOf(cardGroup.scale);
    gsap.killTweensOf(deskLight);
    gsap.killTweensOf(nookLight);
    const dur = 1.05;
    deskTimeline = gsap
      .timeline({
        onComplete: () => {
          deskTimeline = null;
          deskState = 'on';
        },
      })
      .to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(lookTarget, { x: target.x, y: target.y, z: target.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(cardGroup.position, { x: cardTarget.x, y: cardTarget.y, z: cardTarget.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(cardGroup.rotation, { x: 0, y: Math.PI, z: 0, duration: dur * 0.95, ease: 'power2.inOut' }, 0.04)
      .to(cardGroup.scale, { x: cardTarget.scale, y: cardTarget.scale, z: cardTarget.scale, duration: dur, ease: 'power2.inOut' }, 0)
      .to(nookLight, { intensity: lampOn ? 28 : 12, duration: dur * 0.85, ease: 'power2.out' }, 0.05);
    if (wasAbout) {
      deskTimeline.to(deskLight, { intensity: DESK_LIGHT_BASE, duration: 0.65, ease: 'power2.inOut' }, 0);
    }
  }

  function closeAbout(onClosed) {
    if (deskState === 'off') {
      if (onClosed) onClosed();
      return;
    }
    if (deskState === 'closing') return;
    deskState = 'closing';
    const wasContact = deskMode === 'contact';
    const pose = overviewPose(zoomFactor);
    if (deskTimeline) {
      deskTimeline.kill();
      deskTimeline = null;
    }
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(lookTarget);
    gsap.killTweensOf(cardGroup.position);
    gsap.killTweensOf(cardGroup.rotation);
    gsap.killTweensOf(cardGroup.scale);
    gsap.killTweensOf(deskLight);
    gsap.killTweensOf(nookLight);
    const dur = 0.95;
    deskTimeline = gsap
      .timeline({
        onComplete: () => {
          deskTimeline = null;
          deskState = 'off';
          deskMode = 'about';
          canvas.style.cursor = enabled ? 'default' : 'auto';
          if (onClosed) onClosed();
        },
      })
      .to(camera.position, { x: pose.pos.x, y: pose.pos.y, z: pose.pos.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(lookTarget, { x: pose.target.x, y: pose.target.y, z: pose.target.z, duration: dur, ease: 'power2.inOut' }, 0);
    if (wasContact) {
      deskTimeline
        .to(cardGroup.rotation, { x: cardBase.rotX, y: cardBase.rotY, z: cardBase.rotZ, duration: dur * 0.88, ease: 'power2.inOut' }, 0)
        .to(cardGroup.position, { x: cardBase.x, y: cardBase.y, z: cardBase.z, duration: dur * 0.92, ease: 'power2.inOut' }, 0)
        .to(cardGroup.scale, { x: 1, y: 1, z: 1, duration: dur * 0.92, ease: 'power2.inOut' }, 0)
        .to(nookLight, { intensity: lampOn ? 16 : 0.8, duration: 0.7, ease: 'power2.inOut' }, 0);
    } else {
      deskTimeline.to(deskLight, { intensity: DESK_LIGHT_BASE, duration: 0.65, ease: 'power2.inOut' }, 0);
    }
  }

  function closeContact(onClosed) {
    closeAbout(onClosed);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    applyDeskLayout(aspect);
    if (deskState === 'on') {
      if (deskMode === 'contact') {
        const { pos, target, cardTarget } = postcardPose();
        setPose({ pos, target });
        cardGroup.position.set(cardTarget.x, cardTarget.y, cardTarget.z);
        cardGroup.scale.setScalar(cardTarget.scale);
      } else {
        setPose(deskPose());
      }
    } else if (deskState === 'off') {
      setPose(overviewPose());
    }
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------- loop ---------------- */
  let elapsed = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    // While a cover view, an open book or an info panel sits in front, the room
    // stays still so the live sample gets the full frame budget. The scene still
    // renders while a book travels in or out of the case, and while the camera
    // moves down to the desk for the About note.
    if (!enabled && !busy && deskState === 'off') return;
    elapsed += dt;
    // clock second hand sweeps softly
    const nowSec = new Date();
    const s = nowSec.getSeconds() + nowSec.getMilliseconds() / 1000;
    secondHand.rotation.z = (-s * Math.PI) / 30;

    // drifting dust
    const pos = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      const m = moteSeeds[i];
      pos.array[i * 3] = m.x + Math.sin(elapsed * m.speed * 2.1 + m.phase) * m.drift * 0.5;
      let y = m.y - ((elapsed * m.speed * 0.22) % 1.8);
      if (y < -1.05) y += 4.4;
      pos.array[i * 3 + 1] = y;
      pos.array[i * 3 + 2] = m.z + Math.cos(elapsed * m.speed * 1.4 + m.phase) * 0.06;
    }
    pos.needsUpdate = true;
    moteMat.opacity = (lampOn ? 0.4 : 0.14) + Math.sin(elapsed * 0.7) * 0.05;

    // gentle lamp flicker (only while the lamp is on)
    if (lampOn && !lampBusy) {
      bulbMat.color.setRGB(1, 0.93 + Math.sin(elapsed * 2.2) * 0.012, 0.8 + Math.sin(elapsed * 1.7) * 0.01);
    }

    // smooth overview zoom easing
    if (deskState === 'off' && Math.abs(targetZoom - zoomFactor) > 0.0005) {
      zoomFactor += (targetZoom - zoomFactor) * Math.min(1, dt * 8);
      setPose(overviewPose(zoomFactor));
    }

    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(tick);

  function setTimeMode(nextMode) {
    if (!TIME_MODES[nextMode] || nextMode === currentTimeMode) return;
    currentTimeMode = nextMode;
    const cfg = TIME_MODES[nextMode];
    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.FogExp2(cfg.fog, 0.012);
    glassMat.map?.dispose?.();
    glassMat.map = makeWindowTexture(nextMode);
    glassMat.needsUpdate = true;
    moonLight.color.setHex(cfg.windowColor);
    gsap.to(moonLight, { intensity: cfg.windowIntensity, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGround);
    gsap.to(hemi, { intensity: cfg.hemiIntensity, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(ambient, { intensity: cfg.ambientIntensity, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
  }

  return {
    openBook,
    closeBook,
    openAbout,
    closeAbout,
    openContact,
    closeContact,
    setTimeMode,
    getTimeMode: () => currentTimeMode,
    setEnabled,
    enter,
    get activeIndex() {
      return activeIndex;
    },
    get busy() {
      return busy;
    },
    destroy() {
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleZoomKey);
      canvas.removeEventListener('wheel', handleWheel);
      renderer.setAnimationLoop(null);
      renderer.dispose();
    },
  };
}
