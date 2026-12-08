import {
  THREE, mat, plastic, ceramic, rubber, metalMat, chrome, fabric, woodMat, glass, glassMat, liquid, skinMat, hairMat,
  add, box, roundedBox, roundedBoxGeometry, cylinder, sphere, capsule, torus, lathe, latheGeometry, vesselProfile, mergeGeometries,
  between, setBetween, tube, tubeGeometry, replaceGeometry, hairGeometry, hairLockStrands,
  noiseTexture, canvasTexture, weaveTexture, skinBumpTexture, woodTexture,
  makeLabel, makeHead, makeEye, makeBench, makeTowel, colorAt, lerp, clamp, smoothstep, rng,
} from './scene-kit.js';
import { SKIN_DEPTH } from './models.js';

const STEEL = 0xa9b3ba, SKIN = 0xe8b99a;
const TAU = Math.PI * 2;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const skinColour = depth => colorAt(['#f6dcc8', '#e9bd9a', '#c98f68', '#9a6040', '#6a3f28', '#3d2418'], (clamp(depth, 1, 10) - 1) / 9);
const PH_STOPS = ['#e0302a', '#f08a24', '#f2d22e', '#6bbf45', '#2fa3a0', '#3a62c4', '#6a3fa8'];
const redden = (base, amount) => new THREE.Color(base).lerp(new THREE.Color(0xd23c32), clamp(amount));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ───────────────────────────────────────────────────────── local helpers
// Fluent [radius, y] profile builder for lathe parts (straight runs + rounded corners).
function prof(r0 = 0.001, y0 = 0) {
  const pts = [[r0, y0]];
  const api = {
    to(r, y) { pts.push([r, y]); return api; },
    arc(cx, cy, rad, a0, a1, n = 8) { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); } return api; },
    // rounded outer corner: from (r, y) curving to heading up
    get() { return pts; },
  };
  return api;
}
const lat = (parent, pts, material, pos, rot, seg = 56, smooth = false) => lathe(parent, pts, material, pos, rot, seg, smooth);
const group3 = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; };
const flat = (parent, geometry, material, pos, rot, scale) => { const m = add(parent, geometry, material, pos, rot, scale); return m; };
const noAO = m => { m.castShadow = false; return m; };

// Partial cylinder label wrapped on a round container (faces +z).
function wrapLabel(parent, r, y, h, texture, arc = 2.4, rot = 0, extra = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.004, r * 1.004, h, 56, 1, true, -arc / 2 + rot, arc), mat(0xffffff, { map: texture, rough: 0.5, clearcoat: 0.3, ccRough: 0.35, side: THREE.DoubleSide, ...extra }));
  m.position.y = y; m.receiveShadow = true; parent.add(m); return m;
}
// Printed brand label texture.
function brandTex(title, sub, { bg = '#f7f2ea', fg = '#2b2623', accent = '#b9573b', w = 768, h = 384, rule = true, small = null } = {}) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = accent; c.fillRect(0, 0, w, h * 0.09); c.fillRect(0, h * 0.93, w, h * 0.07);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg;
    c.font = `600 ${h * 0.2}px Georgia, 'Times New Roman', serif`; c.fillText(title, w / 2, h * 0.37, w * 0.9);
    if (rule) { c.fillStyle = accent; c.fillRect(w * 0.3, h * 0.52, w * 0.4, 3); }
    c.fillStyle = fg; c.font = `${h * 0.095}px system-ui, sans-serif`; c.fillText(sub, w / 2, h * 0.63, w * 0.88);
    if (small) { c.globalAlpha = 0.65; c.font = `${h * 0.062}px system-ui, sans-serif`; c.fillText(small, w / 2, h * 0.8, w * 0.88); c.globalAlpha = 1; }
  });
}
// Fine skin pore / micro-relief bump (centre grey), tileable-ish.
let _pore = null;
function poreBump(size = 512) {
  if (_pore) return _pore;
  _pore = canvasTexture(size, size, (c, w, h) => {
    const r = rng(77); c.fillStyle = '#8c8c8c'; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.16; c.strokeStyle = '#555';
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 8 + r() * 22; c.lineWidth = 1 + r() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    c.globalAlpha = 1;
    for (let i = 0; i < 1100; i++) { const x = r() * w, y = r() * h, rad = 2 + r() * 3.2; const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(20,20,20,.75)'); g.addColorStop(1, 'rgba(140,140,140,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); }
  }, { repeat: [3, 2], srgb: false });
  return _pore;
}
// Subtle tonal variation for skin (multiplies the base colour).
let _tone = null;
function skinTone() {
  if (_tone) return _tone;
  _tone = canvasTexture(512, 512, (c, w, h) => {
    const r = rng(31); c.fillStyle = '#f4f0ec'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 70; const g = c.createRadialGradient(x, y, 0, x, y, rad); const warm = r() > 0.5; g.addColorStop(0, warm ? 'rgba(255,200,190,.20)' : 'rgba(210,190,180,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); }
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h; c.fillStyle = `rgba(150,100,80,${0.04 + r() * 0.07})`; c.beginPath(); c.arc(x, y, 0.8 + r() * 1.6, 0, TAU); c.fill(); }
  }, { repeat: [2, 2] });
  return _tone;
}
const realSkin = (color = SKIN, o = {}) => skinMat(color, { map: skinTone(), bumpMap: poreBump(), bumpScale: o.bump ?? 0.9, rough: 0.5, ...o });

// Dome-shaped "pillow" slab built on a superellipse footprint; also gives a height function so props can sit on it.
function slabGeometry({ a = 1.9, c = 1.2, p = 3.2, H = 0.55, dome = 0.12, yEdge = 0.16, nr = 40, nf = 112, side = true, lift = 0, cutoff = 1, uvScale = 0.5 } = {}) {
  const norm = (x, z) => Math.pow(Math.pow(Math.abs(x / a), p) + Math.pow(Math.abs(z / c), p), 1 / p);
  const yf = rho => { const k = Math.pow(Math.min(1, rho), 7); return yEdge + (H - yEdge) * Math.sqrt(Math.max(0, 1 - k)) + dome * (1 - rho * rho); };
  const pos = [], uv = [], idx = [], rings = [];
  for (let i = 0; i <= nr; i++) { const rho = Math.sin((i / nr) * Math.PI / 2) * cutoff; rings.push([rho, 0]); }
  if (side) for (let k = 1; k <= 3; k++) rings.push([cutoff, -yEdge * (k / 3)]);   // vertical drop to the bench
  rings.forEach(([rho, drop], i) => {
    for (let j = 0; j < nf; j++) {
      const ph = (j / nf) * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
      const rb = 1 / Math.pow(Math.pow(Math.abs(cs / a), p) + Math.pow(Math.abs(sn / c), p), 1 / p);
      const x = cs * rb * rho, z = sn * rb * rho;
      const y = (drop ? yf(1) + drop - (yEdge - 0) * 0 : yf(rho)) + lift;
      pos.push(x, y - (drop ? 0 : 0), z); uv.push(x * uvScale, z * uvScale);
    }
  });
  const R = rings.length;
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < nf; j++) {
    const j2 = (j + 1) % nf, A = i * nf + j, B = (i + 1) * nf + j, C = i * nf + j2, D = (i + 1) * nf + j2;
    idx.push(A, C, B, B, C, D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, height: (x, z) => yf(norm(x, z)) };
}

// Chrome display rail: a printed panel on two thin posts (used for the pH chart and ΔE scale).
function signPanel(parent, { w, h, y, z, texture, postX }) {
  const g = group3(parent, [0, 0, z]);
  roundedBox(g, w, h, 0.09, 0.035, plastic(0xf6f1e8, { rough: 0.45 }), [0, y, 0]);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), mat(0xffffff, { map: texture, rough: 0.42, clearcoat: 0.5, ccRough: 0.25 }));
  face.position.set(0, y, 0.048); face.receiveShadow = true; g.add(face);
  for (const sx of [-1, 1]) {
    cylinder(g, 0.035, 0.035, y + h / 2 - 0.2, chrome(), [sx * postX, (y + h / 2 - 0.2) / 2, -0.12], undefined, 16);
    cylinder(g, 0.2, 0.22, 0.07, chrome(), [sx * postX, 0.035, -0.12], undefined, 32);
    roundedBox(g, 0.12, 0.2, 0.06, 0.02, chrome(), [sx * postX, y + h * 0.12, -0.06]);
  }
  return g;
}
// Glossy teardrop marker pin; tip points down by default (flip=true for tip up).
function markerPin(parent, color, flip = false) {
  const g = group3(parent);
  const pin = lat(g, prof(0.001, 0).to(0.025, 0.05).to(0.09, 0.21).to(0.15, 0.35).to(0.18, 0.47).to(0.14, 0.58).to(0.001, 0.62).get(), plastic(color, { rough: 0.18, clearcoat: 1 }), [0, 0, 0], undefined, 28, true);
  if (flip) { pin.rotation.x = Math.PI; pin.position.y = 0.62; }
  return g;
}

// Soft, high-contrast blotches (used as an alpha map for dry, flaky skin).
function blotchTexture(seed = 5, repeat = [2, 2]) {
  return canvasTexture(512, 512, (c, w, h) => {
    const r = rng(seed); c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, rad = 4 + r() * 18; const g = c.createRadialGradient(x, y, 0, x, y, rad); const v = 150 + r() * 105 | 0; g.addColorStop(0, `rgba(${v},${v},${v},${0.5 + r() * 0.5})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); }
  }, { repeat, srgb: false });
}
// Cotton fibres: tile of fine wispy strokes for pads / cotton wool.
let _cotton = null;
function cottonTextures() {
  if (_cotton) return _cotton;
  const bump = canvasTexture(512, 512, (c, w, h) => {
    const r = rng(9); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 10 + r() * 36, bend = (r() - 0.5) * 1.2; c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.28)'; c.lineWidth = 0.8 + r() * 1.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + bend) * l * 0.5, y + Math.sin(a + bend) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    // embossed quilting ring near the edge
    c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; c.beginPath(); c.arc(w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * h * 0.4, 3.4, 0, TAU); c.fill(); }
  }, { srgb: false, repeat: [1, 1] });
  const map = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#fbfaf7'; c.fillRect(0, 0, w, h); const r = rng(10);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; c.fillStyle = `rgba(190,185,176,${0.05 + r() * 0.1})`; c.beginPath(); c.arc(x, y, 1 + r() * 3, 0, TAU); c.fill(); }
  });
  _cotton = { bump, map }; return _cotton;
}
function cottonPad(parent, { r = 0.52, h = 0.1, pos = [0, 0, 0], rot = [0, 0, 0], material }) {
  const g = group3(parent, pos, rot);
  const m = material || mat(0xffffff, { rough: 1, sheen: 1, sheenColor: 0xffffff, sheenRough: 0.7, map: cottonTextures().map, bumpMap: cottonTextures().bump, bumpScale: 2.2 });
  const body = add(g, new THREE.CylinderGeometry(r, r, h, 72, 1), m, [0, h / 2, 0]);
  const rim = add(g, new THREE.TorusGeometry(r, h * 0.5, 14, 72), m, [0, h / 2, 0], [Math.PI / 2, 0, 0]);
  g.userData.mat = m; g.userData.body = body; g.userData.rim = rim;
  return g;
}

function pumpBottle(parent, { r = 0.52, h = 1.75, pos = [0, 0, 0], glassM, liqM, fill = 0.8, tex, capColor = 0xf3efe8, spout = -1 }) {
  const g = group3(parent, pos);
  const nr = 0.2;
  const outer = [[0.001, 0], [r * 0.8, 0.0], [r * 0.95, 0.05], [r, 0.16], [r, h * 0.6], [r * 0.985, h * 0.7], [r * 0.8, h * 0.8], [r * 0.5, h * 0.875], [nr * 1.05, h * 0.925], [nr, h * 0.945], [nr, h]];
  lat(g, vesselProfile(outer, 0.055), glassM, [0, 0, 0], undefined, 56, true);
  const ri = r - 0.056, top = h * 0.585 * fill + 0.1;
  const liq = lat(g, [[0.001, 0.08], [ri * 0.9, 0.085], [ri, 0.15], [ri, top], [ri * 0.975, top + 0.014], [0.001, top + 0.004]], liqM, [0, 0, 0], undefined, 48);
  // dip tube
  cylinder(g, 0.02, 0.02, h * 0.95, mat(0xf4f1ea, { rough: 0.35, opacity: 0.75 }), [0.03, h * 0.475 + 0.05, 0.02], undefined, 10);
  if (tex) wrapLabel(g, r, h * 0.36, h * 0.42, tex, 2.5);
  // pump: shoulder ring, collar, stem, actuator
  const cap = plastic(capColor, { rough: 0.3, clearcoat: 0.6 });
  lat(g, prof(0.001, h - 0.02).to(nr * 1.42, h - 0.02).to(nr * 1.44, h + 0.02).to(nr * 1.36, h + 0.045).to(nr * 1.36, h + 0.3).to(nr * 1.2, h + 0.325).to(nr * 0.5, h + 0.33).to(0.001, h + 0.33).get(), cap, [0, 0, 0], undefined, 48);
  for (let i = 0; i < 3; i++) torus(g, nr * 1.38, 0.008, metalMat(0xd8d8da, { rough: 0.2 }), [0, h + 0.1 + i * 0.07, 0], [Math.PI / 2, 0, 0]);
  cylinder(g, 0.065, 0.07, 0.22, chrome(), [0, h + 0.43, 0], undefined, 18);
  const head = group3(g, [0, h + 0.62, 0], [0, spout * Math.PI / 2 + Math.PI / 2 * 0, 0]);
  roundedBox(head, 0.62, 0.17, 0.27, 0.07, cap, [0, 0, 0]);
  add(head, new THREE.CylinderGeometry(0.045, 0.05, 0.3, 14), cap, [0.38, -0.02, 0], [0, 0, Math.PI / 2 - 0.12]);
  add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14), mat(0x1c1a19, { rough: 0.5 }), [0.53, -0.04, 0], [0, 0, Math.PI / 2 - 0.12]);
  roundedBox(head, 0.45, 0.025, 0.2, 0.012, plastic(0xe6e0d6, { rough: 0.3 }), [-0.04, 0.09, 0]);
  return { group: g, liquid: liq, liqTop: top };
}

// Tiny amber dropper bottle (serum).
function dropperBottle(parent, pos) {
  const g = group3(parent, pos);
  const amber = glass({ color: 0x9a5a22, opacity: 0.55, extra: { envMapIntensity: 2 } });
  const outer = [[0.001, 0], [0.26, 0], [0.32, 0.06], [0.33, 0.14], [0.33, 0.62], [0.3, 0.76], [0.19, 0.86], [0.15, 0.9], [0.15, 0.98]];
  lat(g, vesselProfile(outer, 0.04), amber, [0, 0, 0], undefined, 40, true);
  lat(g, [[0.001, 0.05], [0.27, 0.06], [0.285, 0.12], [0.285, 0.5], [0.27, 0.508], [0.001, 0.5]], liquid(0xe9b254, { opacity: 0.85 }), [0, 0, 0], undefined, 36);
  wrapLabel(g, 0.33, 0.37, 0.34, brandTex('SERUM', 'Hyaluronic · 30 ml', { bg: '#f1ebe0', accent: '#6c7f66', w: 512, h: 256, rule: false }), 2.4);
  lat(g, prof(0.001, 0.94).to(0.175, 0.94).to(0.19, 0.96).to(0.19, 1.14).to(0.17, 1.17).to(0.001, 1.17).get(), mat(0x23201e, { rough: 0.35, clearcoat: 0.6 }), [0, 0, 0], undefined, 36);
  torus(g, 0.19, 0.012, metalMat(0xc9a15a, { rough: 0.22 }), [0, 1.0, 0], [Math.PI / 2, 0, 0]);
  lat(g, [[0.001, 1.15], [0.1, 1.16], [0.17, 1.24], [0.2, 1.4], [0.17, 1.58], [0.1, 1.68], [0.001, 1.72]], rubber(0x1f1d1c, { rough: 0.55, clearcoat: 0.3 }), [0, 0, 0], undefined, 36, true);
  cylinder(g, 0.012, 0.012, 0.9, glassMat(0xeef7f7, 0.35), [0.02, 0.5, 0], undefined, 8);
  return g;
}

// ─────────────────────────────────────────── Facial: skin pH
export function buildFacial() {
  const group = new THREE.Group();
  makeBench(group, { w: 9.4, d: 4.8 });

  // Cheek section of skin with a glossy acid-mantle film and dry flakes layered on top
  const SP = { a: 1.85, c: 1.15, p: 2.8, H: 0.58, dome: 0.15 }, SX = -0.2, SZ = 0.45;
  const { geometry: slabG, height: slabH } = slabGeometry(SP);
  const slabMat = realSkin(0xdca486, { bump: 1.1 });
  const slab = add(group, slabG, slabMat, [SX, 0, SZ]);
  const filmMat = mat(0xc4ecd0, { rough: 0.08, clearcoat: 1, ccRough: 0.03, opacity: 0.3, depthWrite: false, bumpMap: noiseTexture({ size: 256, seed: 12, octaves: 4, repeat: [3, 2] }), bumpScale: 0.18, envI: 1.7, polygonOffset: true });
  filmMat.polygonOffset = true; filmMat.polygonOffsetFactor = -2;
  const film = add(group, slabGeometry({ ...SP, side: false, lift: 0.01, cutoff: 0.99 }).geometry, filmMat, [SX, 0, SZ]); film.castShadow = false;
  const flakeMat = mat(0xeed3be, { rough: 0.85, opacity: 0, alphaMap: blotchTexture(6, [3, 2]), bumpMap: blotchTexture(8, [3, 2]), bumpScale: 1.4, depthWrite: false, transparent: true });
  flakeMat.polygonOffset = true; flakeMat.polygonOffsetFactor = -3;
  const flakes = add(group, slabGeometry({ ...SP, side: false, lift: 0.016, cutoff: 0.99, uvScale: 0.9 }).geometry, flakeMat, [SX, 0, SZ]); flakes.castShadow = false;

  // pH colour chart on a display stand
  const W = 1120, Hh = 240, pxU = W / 5.6;
  const phX = ph => -2.5 + ((ph - 3) / 8) * 5;
  const chartTex = canvasTexture(W, Hh, (c) => {
    c.fillStyle = '#fbf7ef'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#8a4a6b'; c.fillRect(0, 0, W, 34);
    c.fillStyle = '#fff'; c.font = '600 22px system-ui'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('UNIVERSAL pH INDICATOR  ·  COLOUR CHART', 22, 18);
    c.textAlign = 'center';
    for (let ph = 3; ph <= 11; ph++) {
      const cx = (2.8 + phX(ph)) * pxU, bw = pxU * 0.58, col = colorAt(PH_STOPS, (ph - 3) / 8);
      const grd = c.createLinearGradient(0, 60, 0, 180); grd.addColorStop(0, '#' + col.clone().lerp(new THREE.Color(0xffffff), 0.18).getHexString()); grd.addColorStop(1, '#' + col.getHexString());
      c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.roundRect(cx - bw / 2 + 2, 66, bw, 118, 10); c.fill();
      c.fillStyle = grd; c.beginPath(); c.roundRect(cx - bw / 2, 62, bw, 118, 10); c.fill();
      c.fillStyle = '#2a2320'; c.font = '700 34px system-ui'; c.fillText(String(ph), cx, 208);
    }
    c.font = '500 20px system-ui'; c.fillStyle = '#ffffff'; c.textAlign = 'right'; c.fillText('ACID  ◂  pH  ▸  ALKALINE', W - 22, 18);
  });
  signPanel(group, { w: 5.6, h: 1.3, y: 2.7, z: -1.6, texture: chartTex, postX: 2.6 });
  const prodMark = markerPin(group, 0x2f6fb3); prodMark.position.set(0, 3.43, -1.5);
  const skinMark = markerPin(group, 0x2d8a4f, true); skinMark.position.set(phX(5.5), 1.4, -1.5);
  const skinLab = makeLabel('Skin 5.5', { width: 1.2, font: 'bold 44px system-ui' }); skinLab.position.set(phX(5.5), 1.08, -1.4); group.add(skinLab);
  const prodLab = makeLabel('', { width: 1.5 }); prodLab.position.set(0, 4.5, -1.4); group.add(prodLab);

  // pump toner bottle (indicator coloured), dropper serum, cleanser jar, cotton pads
  const liqM = liquid(0xf2d22e, { opacity: 0.9 });
  const toner = pumpBottle(group, { pos: [3.05, 0, 0.75], glassM: glass({ color: 0xe6f4f4, opacity: 0.22 }), liqM, tex: brandTex('pH TONER', 'Balancing · 200 ml', { small: 'colour shows product pH' }) });
  toner.group.rotation.y = -0.35;
  dropperBottle(group, [3.95, 0, -0.55]).rotation.y = 0.6;
  const jar = group3(group, [-3.35, 0, 0.55]);
  lat(jar, vesselProfile([[0.001, 0], [0.62, 0], [0.7, 0.07], [0.72, 0.15], [0.72, 0.52], [0.68, 0.6], [0.66, 0.68]], 0.06), ceramic(0xd9e4d6, { clearcoat: 1 }), [0, 0, 0], undefined, 56, true);
  lat(jar, prof(0.001, 0.66).to(0.67, 0.66).to(0.72, 0.7).to(0.73, 0.82).to(0.7, 0.86).to(0.5, 0.9).to(0.001, 0.92).get(), plastic(0xf6f2ea, { rough: 0.28 }), [0, 0, 0], undefined, 56);
  torus(jar, 0.725, 0.022, metalMat(0xc9a15a, { rough: 0.2 }), [0, 0.74, 0], [Math.PI / 2, 0, 0]);
  wrapLabel(jar, 0.72, 0.33, 0.3, brandTex('CLEANSER', 'Gentle cream · 150 ml', { bg: '#f1ece2', accent: '#8a4a6b', w: 640, h: 200, rule: false }), 2.6);
  jar.rotation.y = 0.35;
  const pads = group3(group, [-3.55, 0, -0.75]);
  for (let i = 0; i < 4; i++) cottonPad(pads, { r: 0.5, h: 0.09, pos: [rnd(i) * 0.08 - 0.04, i * 0.09, rnd(i + 5) * 0.08 - 0.04], rot: [0, i * 0.9, 0] });
  const stray = cottonPad(group, { r: 0.5, h: 0.09, pos: [-2.75, 0, -1.1], rot: [0, 0.4, 0.0] });

  // the active pad (moist with the product)
  const padMat = mat(0xffffff, { rough: 1, sheen: 1, sheenColor: 0xffffff, sheenRough: 0.7, map: cottonTextures().map, bumpMap: cottonTextures().bump, bumpScale: 2.2 });
  const pad = cottonPad(group, { r: 0.55, h: 0.1, material: padMat, pos: [1.9, 0.0, 1.55] });
  const label = makeLabel('', { width: 2.7 }); label.position.set(0, 0.42, 2.3); group.add(label);

  const base = new THREE.Color(0xdca486), liqCol = new THREE.Color(), tmp = new THREE.Color();
  const mantleHealthy = new THREE.Color(0xc4ecd0), mantleBad = new THREE.Color(0xd9a07a), white = new THREE.Color(0xffffff);
  const restPos = V(1.95, 0.0, 1.55), nrm = V(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  const surf = (x, z) => slabH(x - SX, z - SZ);
  return {
    group,
    apply({ x, r }, s, t) {
      const dev = r.value, k = clamp((x - 3) / 8), thin = clamp(dev / 4) * s;
      prodMark.position.x = phX(x); prodLab.position.x = phX(x); prodLab.userData.setText(`Product pH ${x}`);
      liqCol.copy(colorAt(PH_STOPS, k)); liqM.color.copy(liqCol);
      filmMat.opacity = 0.3 * (1 - 0.8 * thin);
      filmMat.color.copy(mantleHealthy).lerp(mantleBad, thin);
      filmMat.roughness = lerp(0.07, 0.5, thin); filmMat.clearcoat = lerp(1, 0.15, thin); filmMat.bumpScale = lerp(0.18, 0.5, thin);
      flakeMat.opacity = 0.55 * thin * thin;
      slabMat.color.copy(redden(base, (dev / 5) * s * (dev > 1.5 ? 1 : 0.3)));
      // pad: rests on the bench, then wipes across the skin
      const w = smoothstep((s - 0.15) / 0.3);
      const wx = SX + Math.sin(t * 1.6) * 0.95, wz = SZ + Math.cos(t * 1.2) * 0.32;
      const px = lerp(restPos.x, wx, w), pz = lerp(restPos.z, wz, w), onSkin = surf(wx, wz) + 0.03;
      const py = lerp(0, onSkin, w) + Math.sin(w * Math.PI) * 0.35;
      pad.position.set(px, py, pz);
      const e = 0.05; nrm.set(surf(wx - e, wz) - surf(wx + e, wz), 2 * e, surf(wx, wz - e) - surf(wx, wz + e)).normalize();
      q.setFromUnitVectors(up, nrm); pad.quaternion.slerp(q, 0.35 * w + 0.0); if (w < 0.01) pad.quaternion.identity();
      pad.rotation.y += 0.0; padMat.color.copy(white).lerp(liqCol, 0.22 * w);
      label.userData.setText(s < 0.1 ? 'Skin pH ≈ 5.5 (acid mantle)' : `${dev.toFixed(2)} pH units from skin`);
    },
  };
}

// ─────────────────────────────────────────── shared small props
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// Flat stick (tongue depressor): length along local +z, wide along x, thin along y; starts at z=0.
function stickGeometry(len, wide, thick, bevel = 0.012, round = 0.5) {
  const sh = new THREE.Shape(), r = Math.min(wide / 2 * round * 2, wide / 2), h = wide / 2;
  sh.moveTo(0, -h + r); sh.quadraticCurveTo(0, -h, r, -h); sh.lineTo(len - r, -h); sh.quadraticCurveTo(len, -h, len, -h + r); sh.lineTo(len, h - r); sh.quadraticCurveTo(len, h, len - r, h); sh.lineTo(r, h); sh.quadraticCurveTo(0, h, 0, h - r);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -thick / 2); g.rotateY(-Math.PI / 2); g.rotateZ(Math.PI / 2);
  return g;
}
const woodStickMat = () => woodMat(0xffffff, { light: '#ecd2a6', dark: '#c79e68', repeat: [1, 1] });

function waxStripPack(parent, pos, rot = 0) {
  const g = group3(parent, pos, [0, rot, 0]), fm = fabric(0xf8f5ef, { repeat: [5, 10], terry: false, bump: 0.7 });
  for (let i = 0; i < 5; i++) roundedBox(g, 0.78, 0.012, 1.8, 0.004, fm, [rnd(i) * 0.06, 0.007 + i * 0.013, rnd(i + 9) * 0.05], [0, (rnd(i + 3) - 0.5) * 0.12, 0]);
  return g;
}
function stripRoll(parent, pos, rot = [0, 0, 0]) {
  const g = group3(parent, pos, rot), R = 0.44, len = 1.05;
  const cloth = fabric(0xf8f4ec, { repeat: [14, 2], terry: false, bump: 0.5 });
  const core = mat(0xb48a58, { rough: 0.85, side: THREE.DoubleSide });
  const spiral = canvasTexture(256, 256, (c, w, h) => { c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,105,90,.55)'; c.lineWidth = 2; c.beginPath(); for (let a = 0; a < 40 * Math.PI; a += 0.08) { const rr = 40 + a * 1.9; if (rr > 125) break; c.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } c.stroke(); });
  add(g, new THREE.CylinderGeometry(R, R, len, 64, 1, true), cloth, [0, R, 0], [0, 0, Math.PI / 2]);
  for (const sx of [-1, 1]) {
    const ring = new THREE.RingGeometry(0.17, R, 56); const m = add(g, ring, mat(0xffffff, { map: spiral, rough: 0.95, side: THREE.DoubleSide }), [sx * len / 2, R, 0], [0, Math.PI / 2, 0]);
  }
  add(g, new THREE.CylinderGeometry(0.17, 0.17, len + 0.04, 32, 1, true), core, [0, R, 0], [0, 0, Math.PI / 2]);
  return g;
}

// Brushed-steel cabinet knob with printed temperature scale
function dialPlateTexture() {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = '#2c2a29'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#e9e4da'; c.lineWidth = 4; c.fillStyle = '#e9e4da'; c.font = '600 20px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i <= 10; i++) { const a = (-225 + 270 * i / 10) * Math.PI / 180, r1 = 108, r2 = i % 5 === 0 ? 88 : 98; c.beginPath(); c.moveTo(128 + Math.cos(a) * r1, 128 - Math.sin(a) * r1); c.lineTo(128 + Math.cos(a) * r2, 128 - Math.sin(a) * r2); c.stroke(); }
    c.fillText('MIN', 54, 214); c.fillText('MAX', 202, 214);
  });
}
function thermoPlateTexture(Hpx, Hunits, y0, L) {
  return canvasTexture(256, Hpx, (c, w, h) => {
    c.fillStyle = '#f8f5ee'; c.fillRect(0, 0, w, h);
    const py = y => ((Hunits - y) / Hunits) * h;
    // working-range bands
    c.fillStyle = 'rgba(80,170,90,.5)'; c.fillRect(w * 0.76, py(y0 + L * (45 - 34) / 21), 22, py(y0 + L * (38 - 34) / 21) - py(y0 + L * (45 - 34) / 21));
    c.fillStyle = 'rgba(220,60,50,.45)'; c.fillRect(w * 0.76, py(y0 + L), 22, py(y0 + L * (48 - 34) / 21) - py(y0 + L));
    c.fillStyle = '#2a2320'; c.strokeStyle = '#2a2320'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = '600 32px system-ui';
    for (let T = 34; T <= 55; T++) { const y = py(y0 + L * (T - 34) / 21), long = T % 5 === 0 || T === 34 || T === 55; c.lineWidth = long ? 4 : 2; c.beginPath(); c.moveTo(w * 0.52, y); c.lineTo(w * (long ? 0.34 : 0.42), y); c.stroke(); if (long) c.fillText(String(T), w * 0.3, y); }
    c.font = '700 30px system-ui'; c.textAlign = 'center'; c.fillText('°C', w * 0.3, py(y0 + L) - 44);
  });
}
function makeThermo() {
  const g = new THREE.Group(), PH = 3.0, y0 = 0.62, L = 2.0, plateC = 1.65;
  roundedBox(g, 0.75, 0.07, 0.75, 0.03, rubber(0x2a2827, { rough: 0.6 }), [0, 0.035, 0]);
  cylinder(g, 0.06, 0.06, 0.2, chrome(), [0, 0.15, -0.06], undefined, 14);
  roundedBox(g, 0.5, PH, 0.07, 0.03, mat(0xffffff, { rough: 0.5, map: thermoPlateTexture(1024, PH, y0 - (plateC - PH / 2) + 0.0, L), clearcoat: 0.4 }), [0, plateC, 0]);
  // textures are mapped over the plate so recompute with local offsets: plate spans y from plateC-PH/2
  const glassTube = lat(g, vesselProfile([[0.001, 0], [0.028, 0], [0.028, L + 0.55], [0.001, L + 0.55]], 0.012), glass({ opacity: 0.35 }), [0.07, y0 - 0.2, 0.06], undefined, 16);
  const fillM = mat(0xd83a2e, { rough: 0.15, clearcoat: 1, emissive: 0xd83a2e, ei: 0.25 });
  const fill = add(g, new THREE.CylinderGeometry(0.014, 0.014, 1, 12), fillM, [0.07, 1, 0.06]);
  const bulbG = add(g, new THREE.SphereGeometry(0.115, 22, 16), glass({ opacity: 0.3 }), [0.07, y0 - 0.26, 0.06]);
  add(g, new THREE.SphereGeometry(0.085, 22, 16), fillM, [0.07, y0 - 0.26, 0.06]);
  // clip holder
  for (const dy of [0.4, 2.5]) roundedBox(g, 0.1, 0.05, 0.11, 0.02, chrome(), [0.07, dy, 0.045]);
  const set = f => { const top = y0 + L * clamp(f), start = y0 - 0.26, len = top - start; fill.scale.y = len; fill.position.y = start + len / 2; };
  set(0.3);
  return { group: g, set, y0, L, plateC, PH };
}

// Elliptical limb lying along x (rounded ends), with a height function for the skin surface.
function limbSurface({ L = 3.7, ry = 0.78, rz = 1.0 } = {}) {
  const prm = s => { const e = Math.pow(1 - Math.pow(Math.min(1, Math.abs(s)), 8), 0.5); const k = 1 - 0.22 * s; return { e, ry: ry * k, rz: rz * (1 - 0.2 * s) * (1 + 0.05 * Math.cos(s * 2.4)) }; };
  const point = (s, ang) => { const { e, ry: a, rz: b } = prm(s); return [s * L / 2, a + a * e * Math.cos(ang), b * e * Math.sin(ang)]; };
  const top = (x, z) => { const s = clamp(x / (L / 2), -1, 1), { e, ry: a, rz: b } = prm(s); const zz = z / Math.max(1e-3, b * e); return a + a * e * Math.sqrt(Math.max(0, 1 - zz * zz)); };
  const nx = 72, nt = 72, pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) { const s = Math.sin((-1 + 2 * i / nx) * Math.PI / 2); for (let j = 0; j < nt; j++) { const ang = (j / nt) * TAU, p = point(s, ang); pos.push(...p); uv.push(p[0] * 0.5, ang * 0.45); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) { const j2 = (j + 1) % nt, A = i * nt + j, B = (i + 1) * nt + j, C = i * nt + j2, D = (i + 1) * nt + j2; idx.push(A, C, B, B, C, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { geometry: g, top, point, prm, L };
}

function waxStripeBump() {
  return canvasTexture(256, 256, (c, w, h) => {
    const r = rng(41); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) { const y = r() * h, th = 1 + r() * 3.5; c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.32)'; c.lineWidth = th; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 6, w * 0.6, y + (r() - 0.5) * 6, w, y + (r() - 0.5) * 3); c.stroke(); }
  }, { srgb: false });
}

// ─────────────────────────────────────────── Waxing: temperature
export function buildWax() {
  const group = new THREE.Group();
  makeBench(group, { w: 9.4, d: 4.8 });
  const waxMat = mat(0xd9962a, { rough: 0.2, clearcoat: 0.9, ccRough: 0.1, emissive: 0x000000, bumpMap: noiseTexture({ size: 256, seed: 14, octaves: 4, repeat: [2, 2] }), bumpScale: 0.6, envI: 1.3, sheen: 0.4, sheenColor: 0xffe3a0 });
  const skinWax = mat(0xd9962a, { rough: 0.25, clearcoat: 0.8, ccRough: 0.12, emissive: 0x000000, bumpMap: waxStripeBump(), bumpScale: 1.5, envI: 1.2, sheen: 0.3, sheenColor: 0xffe3a0 });

  // ── appliance wax heater
  const H = group3(group, [-2.3, 0, 0.0]);
  const body = plastic(0xf2eee6, { rough: 0.38, clearcoat: 0.7 });
  const dark = plastic(0x2c2a29, { rough: 0.45, clearcoat: 0.4 });
  roundedBox(H, 2.5, 0.16, 2.5, 0.06, dark, [0, 0.08, 0]);
  roundedBox(H, 2.46, 0.95, 2.46, 0.3, body, [0, 0.62, 0]);
  for (let i = 0; i < 5; i++) roundedBox(H, 1.5, 0.025, 0.04, 0.01, dark, [0, 0.28 + i * 0.06, 1.235]);  // vent slots
  // pot sunk into the top with a bezel ring
  const potOuter = [[0.001, 0.0], [0.82, 0.0], [0.9, 0.05], [0.945, 0.12], [0.95, 0.78], [0.945, 0.84]];
  const potY = 0.98;
  lat(H, vesselProfile(potOuter, 0.045), metalMat(0xc9ced2, { brushed: true }), [0, potY, 0], undefined, 64, true);
  lat(H, prof(1.02, 1.0).to(1.1, 1.0).to(1.14, 1.05).to(1.14, 1.12).arc(1.06, 1.12, 0.08, 0, Math.PI / 2, 6).to(0.98, 1.2).to(0.96, 1.1).to(0.96, 1.0).get(), plastic(0xe4dfd5, { rough: 0.3 }), [0, 0, 0], undefined, 64);
  const waxTopY = potY + 0.7;
  const waxPool = lat(H, [[0.001, waxTopY - 0.0], [0.76, waxTopY - 0.002], [0.88, waxTopY + 0.004], [0.915, waxTopY + 0.03], [0.93, waxTopY - 0.15], [0.001, waxTopY - 0.15]], waxMat, [0, 0, 0], undefined, 64);
  waxPool.castShadow = false;
  for (const sx of [-1, 1]) { roundedBox(H, 0.2, 0.09, 0.3, 0.035, metalMat(0xc9ced2, { brushed: true }), [sx * 1.02, potY + 0.74, 0]); }
  // solidified drips on the pot rim
  // control panel: knob, scale plate, indicator LED
  const panel = group3(H, [0, 0.55, 1.235]);
  add(panel, new THREE.CircleGeometry(0.4, 48), mat(0xffffff, { map: dialPlateTexture(), rough: 0.5 }), [0, 0, 0.004]);
  const knob = group3(panel, [0, 0, 0.01]);
  const knobBody = lat(knob, prof(0.001, 0).to(0.2, 0).to(0.215, 0.02).to(0.2, 0.14).to(0.17, 0.17).to(0.001, 0.17).get(), metalMat(0x35373a, { rough: 0.35 }), [0, 0, 0], [Math.PI / 2, 0, 0], 48);
  lat(knob, prof(0.001, 0.17).to(0.14, 0.17).to(0.14, 0.185).to(0.001, 0.185).get(), chrome(), [0, 0, 0], [Math.PI / 2, 0, 0], 40);
  roundedBox(knob, 0.035, 0.17, 0.02, 0.01, mat(0xf2f0ea, { rough: 0.3 }), [0, 0.1, 0.19]);
  const ledMat = mat(0x44cc66, { emissive: 0x44cc66, ei: 1.2, rough: 0.2, clearcoat: 1 });
  torus(panel, 0.062, 0.012, chrome(), [0.62, 0.3, 0.02]);
  sphere(panel, 0.05, ledMat, [0.62, 0.3, 0.03], [1, 1, 0.7], 20);
  // power cable
  tube(group, [[-2.3, 0.18, -1.25], [-2.3, 0.07, -1.75], [-1.4, 0.05, -2.05], [0.2, 0.05, -2.2], [1.8, 0.05, -2.45]], 0.045, rubber(0x1b1a19, { rough: 0.5 }), 60, 10);

  // ── digital-style liquid thermometer on a stand
  const th = makeThermo(); th.group.position.set(-3.85, 0, 0.95); th.group.rotation.y = 0.18; group.add(th.group);
  const label = makeLabel('', { width: 1.9 }); label.position.set(-3.7, 3.75, 0.95); group.add(label);

  // ── spatulas
  const spatulaPivot = group3(group, [0, 0, 0]);
  const stickM = woodStickMat();
  const sp = add(spatulaPivot, stickGeometry(2.5, 0.19, 0.045), stickM, [0, 0, 0]);
  const blob = capsule(spatulaPivot, 0.09, 0.3, mat(0xe0a038, { rough: 0.3, clearcoat: 0.6 }), [0, -0.01, 0.2], [Math.PI / 2, 0, 0], [1, 0.5, 1]);
  const tip = V(-2.0, 1.55, -0.1), dir = V(0.72, 0.5, 0.6).normalize();
  spatulaPivot.position.copy(tip); spatulaPivot.lookAt(tip.clone().add(dir));
  const sp2 = group3(group, [-0.65, 0.025, -1.35], [0, 0.6, 0]);
  add(sp2, stickGeometry(2.5, 0.19, 0.045), stickM, [0, 0, -1.2]).rotation.set(0, 0, 0);
  add(sp2, new THREE.CapsuleGeometry(0.085, 0.4, 6, 12), mat(0xe0a038, { rough: 0.35, clearcoat: 0.6 }), [0, 0.04, 1.0], [Math.PI / 2, 0, 0]).scale.set(1, 0.4, 1);
  const sp3 = group3(group, [0.05, 0.02, -1.9], [0, 2.6, 0]);
  add(sp3, stickGeometry(2.5, 0.19, 0.045), stickM, [0, 0, -1.25]);

  // ── fabric strips: pack + roll
  waxStripPack(group, [-0.5, 0, 1.55], 0.25);
  stripRoll(group, [-1.0, 0, 2.05], [0, 0.18, 0]);

  // ── forearm / leg practice limb with fine hairs and the wax patch
  const LIMB = group3(group, [2.15, 0, 0.1], [0, 0.0, 0]);
  const limb = limbSurface({ L: 3.9, ry: 0.82, rz: 1.06 });
  const limbMat = realSkin(0xdca486, { bump: 1.3 });
  add(LIMB, limb.geometry, limbMat);
  // hairs
  const HN = 1100, hairGeo = new THREE.CylinderGeometry(0.0012, 0.0045, 1, 4, 1); hairGeo.translate(0, 0.5, 0);
  const hairMesh = new THREE.InstancedMesh(hairGeo, mat(0xffffff, { rough: 0.6 }), HN); hairMesh.castShadow = true; hairMesh.frustumCulled = false; LIMB.add(hairMesh);
  const hairData = [], tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpD = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < HN; i++) {
    const s = (rnd(i * 3 + 1) * 2 - 1) * 0.93, ang = (rnd(i * 3 + 2) - 0.5) * 3.8 + (rnd(i + 99) - 0.5) * 0.1, p = limb.point(s, ang), pr = limb.prm(s);
    const n = V(0.1 * s, Math.cos(ang) / pr.ry, Math.sin(ang) / pr.rz).normalize();
    const d = n.clone().multiplyScalar(0.55).add(V(-0.85, 0, 0)).normalize();
    const len = 0.07 + rnd(i * 5 + 4) * 0.07;
    hairData.push({ p, d, len });
    col.setHSL(0.06 + rnd(i) * 0.03, 0.45, 0.04 + rnd(i + 7) * 0.06); hairMesh.setColorAt(i, col);
  }
  const waxCenterX = 0.2, waxCenterZ = 0.0;
  let hairKey = '';
  const placeHairs = (ax, az, on) => {
    const k = `${ax.toFixed(2)}|${on}`; if (k === hairKey) return; hairKey = k;
    for (let i = 0; i < HN; i++) {
      const h = hairData[i]; const inside = on && Math.pow((h.p[0] - waxCenterX) / (ax * 1.05), 2) + Math.pow((h.p[2] - waxCenterZ) / (az * 1.05), 2) < 1;
      tmpP.set(h.p[0], h.p[1], h.p[2]); tmpQ.setFromUnitVectors(V(0, 1, 0), inside ? V(-1, 0.15, 0).normalize() : h.d); tmpS.set(1, inside ? h.len * 0.8 : h.len, 1);
      tmpM.compose(tmpP, tmpQ, tmpS); hairMesh.setMatrixAt(i, tmpM);
    }
    hairMesh.instanceMatrix.needsUpdate = true;
  };
  // wax patch conforming to the limb (positions rewritten only when the spread changes)
  const NR = 16, NF = 64, wpos = new Float32Array((NR + 1) * NF * 3), wuv = new Float32Array((NR + 1) * NF * 2), widx = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NF; j++) { const j2 = (j + 1) % NF, A = i * NF + j, B = (i + 1) * NF + j, C = i * NF + j2, D = (i + 1) * NF + j2; widx.push(A, C, B, B, C, D); }
  const waxGeo = new THREE.BufferGeometry(); waxGeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3)); waxGeo.setAttribute('uv', new THREE.BufferAttribute(wuv, 2)); waxGeo.setIndex(widx);
  const waxPatch = new THREE.Mesh(waxGeo, skinWax); waxPatch.castShadow = true; waxPatch.receiveShadow = true; waxPatch.frustumCulled = false; LIMB.add(waxPatch);
  let waxKey = '';
  const updateWax = (ax, az, thick, bead) => {
    const key = `${ax.toFixed(3)}|${az.toFixed(3)}|${thick.toFixed(3)}`; if (key === waxKey) return; waxKey = key;
    for (let i = 0; i <= NR; i++) {
      const rho = Math.sin((i / NR) * Math.PI / 2);
      for (let j = 0; j < NF; j++) {
        const ph = (j / NF) * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
        const wob = 1 + 0.07 * Math.sin(3 * ph + 1.3) + 0.05 * Math.sin(5 * ph + 0.4) + 0.035 * Math.sin(9 * ph + 2.0) + 0.03 * bead * Math.sin(13 * ph + 0.7);
        const rb = 1 / Math.pow(Math.pow(Math.abs(cs), 3) + Math.pow(Math.abs(sn), 3), 1 / 3);
        const x = waxCenterX + cs * rb * rho * ax * wob, z = waxCenterZ + sn * rb * rho * az * wob;
        const th = thick * Math.pow(Math.max(0, 1 - Math.pow(rho, 5)), 0.55) + bead * 0.03 * Math.exp(-Math.pow((rho - 0.9) / 0.07, 2)) + 0.004;
        const k = (i * NF + j);
        wpos[k * 3] = x; wpos[k * 3 + 1] = limb.top(x, z) + th; wpos[k * 3 + 2] = z; wuv[k * 2] = x * 0.8; wuv[k * 2 + 1] = z * 0.8;
      }
    }
    waxGeo.attributes.position.needsUpdate = true; waxGeo.attributes.uv.needsUpdate = true; waxGeo.computeVertexNormals();
    waxGeo.computeBoundingSphere();
  };
  const label2 = makeLabel('', { width: 3.4 }); label2.position.set(2.15, 2.55, 0.1); group.add(label2);

  const base = new THREE.Color(0xdca486), cA = new THREE.Color(), ledOk = new THREE.Color(0x44cc66), ledHot = new THREE.Color(0xffa020), ledBad = new THREE.Color(0xff3320), ledCold = new THREE.Color(0x4a90e2);
  return {
    group,
    apply({ x, r }, s, t) {
      const heat = clamp((x - 34) / 21), fluid = clamp((x - 34) / 14);
      waxMat.color.copy(colorAt(['#c98d2e', '#dc9a28', '#eaa93a'], heat)); skinWax.color.copy(waxMat.color);
      waxMat.emissive.copy(colorAt(['#000000', '#7a3a08', '#ff8a20'], heat)); waxMat.emissiveIntensity = 0.45 * heat; skinWax.emissive.copy(waxMat.emissive); skinWax.emissiveIntensity = 0.05 * heat;
      waxMat.roughness = lerp(0.42, 0.12, fluid); waxMat.bumpScale = lerp(1.4, 0.25, fluid); skinWax.roughness = lerp(0.5, 0.15, fluid);
      th.set((x - 34) / 21);
      knob.rotation.z = (135 - 270 * heat) * Math.PI / 180;
      ledMat.color.copy(x < 38 ? ledCold : x <= 45 ? ledOk : x <= 48 ? ledHot : ledBad); ledMat.emissive.copy(ledMat.color);
      label.userData.setText(`${x} °C`);
      const sp0 = lerp(0.55, 1.2, fluid), grow = lerp(0.4, sp0, s);
      const ax = 1.15 * grow, az = 0.72 * grow * (0.9 + 0.3 * fluid), thick = lerp(0.12, 0.034, fluid) * (0.5 + 0.5 * s);
      waxPatch.visible = s > 0.25;
      updateWax(ax, az, thick, 1 - fluid * 0.75);
      placeHairs(ax, az, s > 0.25);
      limbMat.color.copy(redden(base, (r.value / 100) * s * 0.9));
      spatulaPivot.position.y = tip.y + Math.sin(t * 2) * 0.04 * (s > 0.3 ? 1 : 0);
      label2.userData.setText(s < 0.1 ? 'Patch test the temperature first' : `Burn risk ${(r.value).toFixed(1)} / 100`);
    },
  };
}

// ─────────────────────────────────────────── Tint: eye close-up
// Everything lives in eye-local coordinates (eye centre at the origin, face looks down +z).
const EYE = { R: 1.3, W: 1.25, Hu: 0.62, Hl: 0.42, cz: -0.62, plane: -0.2 };
const gauss1 = (d, s) => Math.exp(-(d * d) / (s * s));
const smax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
const eyeG = (x, y) => { const yc = y - 0.1 * (x / EYE.W), h = yc > 0 ? EYE.Hu : EYE.Hl; return Math.pow(Math.abs(x) / EYE.W, 2.2) + Math.pow(Math.abs(yc) / h, 1.9); };
const ballZ = (x, y) => EYE.cz + Math.sqrt(Math.max(0, EYE.R * EYE.R - x * x - y * y));
const shellZ = (x, y) => { const Rl = EYE.R + 0.07; return EYE.cz + Math.sqrt(Math.max(0, Rl * Rl - x * x - y * y)); };
const roll = (x, y) => { const q = Math.pow(Math.pow(Math.abs(x) / 3.9, 3) + Math.pow(Math.abs(y - 0.1) / 2.5, 3), 1 / 3); return -2.6 * smoothstep((q - 0.6) / 0.42); };
function faceZ(x, y) {
  let zf = EYE.plane;
  zf += 0.46 * gauss1(y - (1.95 + 0.06 * x), 0.62) * (1 - 0.55 * smoothstep(Math.abs(x) / 4));                 // brow ridge
  zf += 0.2 * gauss1(y - 1.3, 0.28) * smoothstep((EYE.W * 1.2 - Math.abs(x)) / 1.2 + 0.5);                      // lid fullness under the brow
  zf -= 0.11 * gauss1(y - (EYE.Hu + 0.5 + 0.09 * x / EYE.W), 0.075) * smoothstep((EYE.W * 1.15 - Math.abs(x)) / 0.5);  // lid crease
  zf -= 0.07 * gauss1(y + EYE.Hl + 0.62, 0.1) * smoothstep((EYE.W - x) / 1.2);                                  // tear trough
  zf += 0.2 * gauss1(y + 0.95, 0.4) * gauss1(x, 1.35);                                                          // lower lid/eye bag
  zf += 0.5 * gauss1(x + 3.15, 0.85);                                                                           // nose bridge
  zf += 0.3 * gauss1(y + 2.2, 0.9) * gauss1(x - 0.8, 2.4);                                                      // cheekbone
  const skin = smax(zf, shellZ(x, y), 0.3);
  return skin + roll(x, y);
}
function faceGeometry(nx = 200, ny = 130) {
  const X0 = -4.0, X1 = 4.0, Y0 = -2.7, Y1 = 2.7, pos = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + (X1 - X0) * i / nx, y = Y0 + (Y1 - Y0) * j / ny, g = eyeG(x, y);
    let z = faceZ(x, y); if (g < 1) z = Math.min(z, ballZ(x, y) - 0.12);
    pos.push(x, y, z); uv.push(x * 0.7, y * 0.7);
    // vertex tone: pink lid margin, darker tear trough, blush on cheek, deeper crease
    const mg = gauss1(Math.max(0, g - 1), 0.5), trough = gauss1(y + EYE.Hl + 0.55, 0.4) * smoothstep((EYE.W + 0.6 - x) / 1.4), crease = gauss1(y - (EYE.Hu + 0.5), 0.09), blush = gauss1(y + 1.6, 0.9) * gauss1(x - 0.6, 2);
    col.push(1 - 0.02 * trough - 0.06 * crease, 1 - 0.14 * mg - 0.13 * trough - 0.07 * crease - 0.06 * blush, 1 - 0.13 * mg - 0.09 * trough - 0.06 * crease - 0.06 * blush);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
function veinTexture() {
  return canvasTexture(1024, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h); const r = rng(61), cx = w * 0.25, cy = h * 0.5;
    for (const sx of [-1, 1]) {
      const g = c.createRadialGradient(cx + sx * w * 0.2, cy, 5, cx + sx * w * 0.2, cy, h * 0.3); g.addColorStop(0, 'rgba(210,90,80,.34)'); g.addColorStop(1, 'rgba(210,90,80,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        let x = cx + sx * w * (0.2 + r() * 0.04), y = cy + (r() - 0.5) * h * 0.38, ang = Math.PI * (sx > 0 ? 1 : 0) + (r() - 0.5) * 0.9;
        c.strokeStyle = `rgba(190,50,48,${0.25 + r() * 0.3})`; c.lineWidth = 0.8 + r() * 1.4; c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 14; k++) { ang += (r() - 0.5) * 0.7; x += Math.cos(ang) * (5 + r() * 6); y += Math.sin(ang) * (5 + r() * 6) * 0.8; c.lineTo(x, y); if (r() < 0.14) { c.stroke(); c.beginPath(); c.moveTo(x, y); } }
        c.stroke();
      }
    }
  }, { srgb: true, aniso: 4 });
}
// Curved, tapered lashes growing from the lid margin
function lashStrands(upper, n, seed) {
  const r = rng(seed), out = [], { W, Hu, Hl } = EYE;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.2 + r() * 0.6) / n, x = lerp(-W * 0.9, W * 0.96, t), u = Math.abs(x) / W;
    const m = Math.pow(Math.max(0, 1 - Math.pow(u, 2.2)), 1 / 1.9), y = (upper ? Hu : -Hl) * m + 0.1 * (x / W);
    const root = V(x, y, shellZ(x, y) + 0.015);
    const outward = V(x * 0.22, y * 1.1, 0).normalize(), len = (upper ? lerp(0.45, 1.0, smoothstep(t * 1.15)) * (1 - 0.35 * smoothstep((t - 0.82) / 0.18)) : lerp(0.2, 0.42, Math.sin(t * Math.PI))) * (0.82 + r() * 0.36);
    const d0 = V(outward.x * 0.7 + (r() - 0.5) * 0.12, outward.y * (upper ? 1.0 : 1.0) * 0.8, 0.62).normalize();
    const curl = upper ? V(x * 0.1, 1, 0.55) : V(x * 0.05, -0.6, 0.4);
    const pts = [], p = root.clone(), steps = 7;
    for (let k = 0; k <= steps; k++) {
      pts.push([p.x, p.y, p.z]);
      const f = k / steps, dir = d0.clone().lerp(curl, f * (upper ? 1.15 : 0.85)).normalize();
      p.addScaledVector(dir, len / steps);
    }
    out.push(pts);
  }
  return out;
}
function browStrands(n, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const u = r(), x = lerp(-2.7, 3.0, u), yc = 2.05 + 0.5 * (1 - Math.pow((x - 0.5) / 3.3, 2)) - 0.1 * Math.max(0, x - 1.5), half = 0.34 * (1 - 0.6 * smoothstep((u - 0.45) / 0.55)) * (0.7 + 0.3 * Math.sin(Math.PI * u));
    const y = yc + (r() - 0.5) * 2 * half; let px = x, py = y;
    const flow = V(lerp(0.35, 1, smoothstep((u - 0.1) / 0.5)), lerp(0.85, 0.12, smoothstep(u * 1.3)) * 0.8 - 0.05 * (r()), 0).normalize();
    const pts = [], len = 0.3 + r() * 0.2, steps = 5;
    for (let k = 0; k <= steps; k++) { pts.push([px, py, faceZ(px, py) + 0.02 + k * 0.012]); const f = k / steps; px += (flow.x + (r() - 0.5) * 0.15) * len / steps; py += (flow.y * (1 - 0.3 * f) - 0.05 * f) * len / steps; }
    out.push(pts);
  }
  return out;
}
function eyePadGeometry() {
  const nu = 40, nv = 12, pos = [], uv = [], idx = [];
  const top = t => -0.12 - 0.78 * (1 - Math.pow(t / 1.7, 2)), thick = (u, v) => 0.12 * Math.pow(Math.sin(Math.PI * v), 0.6) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 3)), 0.6);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, x = lerp(-1.7, 1.7, u), tp = top(x), bt = tp - 0.62 * Math.pow(Math.max(0, 1 - Math.pow(x / 1.7, 2)), 0.7) - 0.06, y = lerp(tp, bt, v);
    pos.push(x, y, faceZ(x, y) + 0.012 + thick(u, v)); uv.push(x * 0.5, y * 0.5);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function timerFace() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#2a2320'; c.strokeStyle = '#2a2320'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let m = 0; m < 15; m++) {
      const a = (m / 15) * TAU - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); c.lineWidth = m % 5 === 0 ? 5 : 3;
      c.beginPath(); c.moveTo(256 + ca * 232, 256 + sa * 232); c.lineTo(256 + ca * (m % 5 === 0 ? 200 : 212), 256 + sa * (m % 5 === 0 ? 200 : 212)); c.stroke();
      c.font = `${m % 5 === 0 ? 700 : 500} ${m % 5 === 0 ? 40 : 30}px system-ui`; c.fillText(String(m === 0 ? 15 : m), 256 + ca * 168, 256 + sa * 168);
    }
    c.font = '600 28px system-ui'; c.fillStyle = '#7a6b60'; c.fillText('MIN', 256, 360);
  });
}
function makeTimer() {
  const g = new THREE.Group(), R = 0.86;
  const body = group3(g, [0, 0.98, 0], [-0.24, 0, 0]);
  roundedBox(g, 1.15, 0.12, 0.8, 0.05, plastic(0x2c2b2a, { rough: 0.4 }), [0, 0.06, 0.02]);
  lat(body, prof(0.001, 0).to(R * 0.98, 0).to(R * 1.04, 0.05).to(R * 1.06, 0.3).to(R * 1.0, 0.4).to(R * 0.9, 0.44).to(0.001, 0.44).get(), plastic(0xb3261e, { rough: 0.28, clearcoat: 0.8 }), [0, 0, 0.0], [Math.PI / 2, 0, 0], 64).position.z = -0.38;
  const face = group3(body, [0, 0, 0.1]);
  add(face, new THREE.CircleGeometry(R * 0.9, 64), mat(0xffffff, { map: timerFace(), rough: 0.5 }), [0, 0, 0]).castShadow = false;
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(R * 0.5, 48, Math.PI / 2 - 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0x6a4a8a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); sweep.position.z = 0.004; face.add(sweep);
  torus(body, R * 0.96, 0.04, chrome(), [0, 0, 0.12]);
  const hand = group3(body, [0, 0, 0.16]);
  box(hand, 0.045, R * 0.78, 0.012, mat(0x1c1a19, { rough: 0.3 }), [0, R * 0.34, 0]);
  box(hand, 0.07, 0.18, 0.012, mat(0xb3261e, { rough: 0.3 }), [0, R * 0.74, 0]);
  sphere(hand, 0.07, chrome(), [0, 0, 0.01], undefined, 18);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 48, 12, 0, TAU, 0, 0.8), glass({ opacity: 0.1, envI: 3 })); lens.rotation.x = Math.PI / 2; lens.scale.y = 0.12; lens.position.z = 0.04; body.add(lens);
  const knob = lat(body, prof(0.001, 0).to(0.17, 0).to(0.19, 0.02).to(0.19, 0.18).to(0.001, 0.2).get(), metalMat(0xd8d8da, { brushed: true }), [0, R * 1.06, -0.18], undefined, 24);
  return { group: g, sweep, hand };
}

export function buildTint() {
  const group = new THREE.Group();
  makeBench(group, { w: 9.4, d: 4.6 });
  const E = group3(group, [0, 2.2, 0]);

  // face region
  const faceM = realSkin(0xe3ad8e, { vertexColors: true, side: THREE.DoubleSide, bump: 1.7 });
  const faceMesh = add(E, faceGeometry(), faceM, [0, 0, 0]);
  // eyeball
  const eye = makeEye(EYE.R); eye.position.set(0, 0, EYE.cz); eye.rotation.set(-0.03, 0.1, 0); E.add(eye);
  const veins = new THREE.Mesh(new THREE.SphereGeometry(EYE.R * 1.004, 56, 40), new THREE.MeshBasicMaterial({ map: veinTexture(), transparent: true, depthWrite: false, toneMapped: true, opacity: 0.9 }));
  veins.position.copy(eye.position); E.add(veins);
  // lid margin + caruncle
  const border = []; for (let k = 0; k < 96; k++) { const th = (k / 96) * TAU, cs = Math.cos(th), sn = Math.sin(th), x = EYE.W * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / 2.2), h = sn > 0 ? EYE.Hu : EYE.Hl, y = h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 1.9) + 0.1 * (x / EYE.W); border.push([x, y, ballZ(x, y) + 0.075]); }
  const mTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(border.map(p => V(...p)), true), 160, 0.05, 10, true), mat(0xc77f7c, { rough: 0.3, clearcoat: 0.9, ccRough: 0.1, sheen: 0.5, sheenColor: 0xffb0a0 })); mTube.castShadow = true; E.add(mTube);
  sphere(E, 0.12, mat(0xd98a86, { rough: 0.3, clearcoat: 0.9 }), [-EYE.W * 0.88, -0.07, ballZ(-EYE.W * 0.88, -0.07) - 0.02], [1.1, 0.9, 0.6], 18);
  // lashes and brows (strand meshes, colour driven by tint depth)
  const lashMat = hairMat(0xc9a27a, { rough: 0.28, clearcoat: 0.5 }), browMat = hairMat(0xb08a62, { rough: 0.4 });
  const lashU = new THREE.Mesh(hairGeometry(lashStrands(true, 96, 3), { radius: 0.021, radial: 4, taper: 0.8, shade: 0.12, seed: 3 }), lashMat);
  const lashL = new THREE.Mesh(hairGeometry(lashStrands(false, 52, 5), { radius: 0.014, radial: 4, taper: 0.8, shade: 0.12, seed: 5 }), lashMat);
  const brows = new THREE.Mesh(hairGeometry(browStrands(620, 9), { radius: 0.0125, radial: 3, taper: 0.55, shade: 0.2, seed: 9 }), browMat);
  for (const m of [lashU, lashL, brows]) { m.castShadow = true; m.receiveShadow = true; E.add(m); }
  // under-eye pad
  const padM = mat(0xf7f5f0, { rough: 0.9, sheen: 0.9, sheenColor: 0xffffff, sheenRough: 0.6, bumpMap: noiseTexture({ size: 256, seed: 22, octaves: 5, repeat: [2, 2] }), bumpScale: 1.2 });
  const pad = add(E, eyePadGeometry(), padM, [0, 0, 0]);

  // tint dish with brush
  const dish = group3(group, [-3.0, 0, 1.35], [0, 0.4, 0]);
  lat(dish, vesselProfile([[0.001, 0], [0.38, 0], [0.55, 0.05], [0.66, 0.18], [0.7, 0.3], [0.71, 0.36]], 0.05), ceramic(0xf4f1ea, { clearcoat: 1 }), [0, 0, 0], undefined, 56, true);
  const paste = lat(dish, [[0.001, 0.31], [0.25, 0.3], [0.5, 0.265], [0.62, 0.22], [0.64, 0.14], [0.001, 0.14]], mat(0x1a110c, { rough: 0.18, clearcoat: 1, ccRough: 0.1, bumpMap: noiseTexture({ size: 256, seed: 30, octaves: 3 }), bumpScale: 0.5 }), [0, 0, 0], undefined, 48, true);
  const brush = group3(dish, [0.0, 0.3, 0.0], [0, 0, 0]);
  const brushBody = group3(brush, [0, 0, 0], [0, 0.0, -0.42]); brushBody.position.set(0.1, 0.22, 0.0); brushBody.rotation.set(0, 0, -0.35);
  lat(brushBody, prof(0.001, 0).to(0.035, 0).to(0.045, 0.5).to(0.04, 1.6).to(0.03, 1.9).to(0.001, 1.92).get(), plastic(0x1f1d1c, { rough: 0.25, clearcoat: 0.9 }), [0, 0.2, 0], undefined, 18);
  lat(brushBody, prof(0.001, 0).to(0.05, 0).to(0.05, 0.4).to(0.035, 0.46).get(), metalMat(0xd2d6da, { rough: 0.2 }), [0, -0.2, 0], undefined, 24);
  const bristleStrands = []; { const r = rng(2); for (let i = 0; i < 70; i++) { const a = r() * TAU, rr = Math.sqrt(r()) * 0.035, bx = Math.cos(a) * rr, bz = Math.sin(a) * rr; bristleStrands.push([[bx, 0, bz], [bx * 1.2, -0.08, bz * 1.2], [bx * 0.6, -0.18, bz * 0.6], [bx * 0.2, -0.26, bz * 0.2]]); } }
  const bristles = new THREE.Mesh(hairGeometry(bristleStrands, { radius: 0.005, radial: 3, taper: 0.3, shade: 0.15 }), hairMat(0x1a120d, { rough: 0.5 })); bristles.position.y = -0.2; brushBody.add(bristles);
  // tint tube + developer bottle
  const tube1 = group3(group, [-3.9, 0, 0.1], [0, 0.4, 0]);
  lat(tube1, prof(0.001, 0).to(0.2, 0).to(0.22, 0.04).to(0.22, 1.0).to(0.12, 1.12).to(0.12, 1.3).to(0.001, 1.32).get(), plastic(0x2c2a2e, { rough: 0.3 }), [0, 0, 0], [0, 0, 0], 32);
  wrapLabel(tube1, 0.22, 0.55, 0.7, brandTex('LASH TINT', 'Natural Black · 15 ml', { bg: '#2c2a2e', fg: '#f3ecd8', accent: '#c9a15a', w: 512, h: 256, rule: false }), 2.7);
  const tint = makeTimer(); tint.group.position.set(3.55, 0, 1.0); tint.group.rotation.y = -0.15; group.add(tint.group);
  const clockLab = makeLabel('', { width: 1.3 }); clockLab.position.set(3.55, 2.45, 1.1); group.add(clockLab);
  const label = makeLabel('', { width: 3.0 }); label.position.set(0, 5.05, 0); group.add(label);
  let key = '';
  const natural = new THREE.Color();
  return {
    group,
    apply({ x, r }, s) {
      const depth = r.value * s / 100;
      lashMat.color.copy(colorAt(['#c9a27a', '#7a5a3a', '#14100e'], depth));
      browMat.color.copy(colorAt(['#b08a62', '#6a4a30', '#17110d'], depth));
      const theta = (x / 15) * TAU * Math.max(0.03, s), k = theta.toFixed(2);
      if (k !== key) { key = k; replaceGeometry(tint.sweep, new THREE.CircleGeometry(0.86 * 0.5, 48, Math.PI / 2 - theta, Math.max(0.001, theta))); }
      tint.hand.rotation.z = -theta;
      clockLab.userData.setText(`${x} min`);
      label.userData.setText(s < 0.1 ? 'Natural lash colour' : `Colour depth ${(r.value * s).toFixed(0)} %`);
    },
  };
}
// ─────────────────────────────────────────── Manicure: file grit
export function buildNails() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });

  // Plush folded manicure towel / wrist rest
  makeTowel(group, 5.2, 0.42, 2.45, 0xf6f0e8, [0.15, 0.21, 0.05]);
  makeTowel(group, 4.9, 0.08, 2.2, 0xede3d8, [0.15, 0.45, 0.05]);

  // Anatomically tapered finger resting on the towel (pointing +x)
  const fingerMat = skinMat(0xe5b494, { bump: 0.32 });
  const fProf = [
    [0.001, -2.1], [0.56, -2.08], [0.58, -1.6], [0.60, -1.15], [0.55, -0.75],
    [0.54, -0.3], [0.51, 0.15], [0.47, 0.55], [0.40, 0.84], [0.26, 0.98], [0.001, 1.04],
  ];
  const finger = lathe(group, fProf, fingerMat, [0, 0.94, 0.05], [0, 0, -Math.PI / 2], 44, true);
  finger.scale.set(0.86, 1.0, 0.96);

  // Subtle knuckle crease rings
  const creaseMat = skinMat(0xd49d7d, { rough: 0.65 });
  for (const cx of [-1.22, -1.12, -1.02]) torus(group, 0.52, 0.014, creaseMat, [cx, 0.94, 0.05], [0, Math.PI / 2, 0], Math.PI * 0.65);

  // Natural arched nail plate (pink nail bed + pale crescent lunula + cuticle fold + creamy free edge)
  const nailGroup = group3(group, [0.22, 1.38, 0.05]);
  // Cuticle fold
  torus(nailGroup, 0.42, 0.04, skinMat(0xdca788), [-0.52, -0.02, 0], [Math.PI / 2, 0, -Math.PI / 2], Math.PI);
  // Glossy pink nail bed
  const nailBed = sphere(nailGroup, 0.92, mat(0xf0c2b9, { rough: 0.12, clearcoat: 1, ccRough: 0.05 }), [0.04, 0, 0], [0.88, 0.14, 0.48], 36);
  // Pale half-moon lunula at base of nail
  sphere(nailGroup, 0.34, mat(0xf9ece6, { rough: 0.2, clearcoat: 0.8 }), [-0.46, 0.04, 0], [0.75, 0.16, 0.85], 24);
  // Creamy free edge + 30 micro-segments that roughen inversely with grit
  roundedBox(nailGroup, 0.24, 0.055, 0.84, 0.02, mat(0xfbf4e8, { rough: 0.24, clearcoat: 0.65 }), [0.82, -0.01, 0], [0, 0, -0.08]);
  const edge = [];
  const edgeMat = mat(0xf4eadb, { rough: 0.42 });
  for (let i = 0; i < 30; i++) edge.push(box(nailGroup, 0.05, 0.065, 0.042, edgeMat, [0.95, 0.0, -0.40 + i * 0.0276]));

  // Realistic salon emery board (wood core + grit-textured abrasive faces + rounded ends)
  const gritBump = noiseTexture({ size: 256, seed: 55, octaves: 4, amount: 0.85, repeat: [8, 2] });
  const fileMat = mat(0x8c8c8c, { rough: 0.92, bumpMap: gritBump, bumpScale: 0.65 });
  const file = group3(group, [1.55, 1.82, 0.42], [0, 0.48, -0.22]);
  roundedBox(file, 3.85, 0.045, 0.46, 0.02, woodMat(0xffffff, { light: '#d6b489', dark: '#a67f54' }), [0, 0, 0]);
  roundedBox(file, 3.82, 0.032, 0.44, 0.015, fileMat, [0, 0.036, 0]);
  roundedBox(file, 3.82, 0.032, 0.44, 0.015, fileMat, [0, -0.036, 0]);

  // Keratin filing dust particles
  const dust = [];
  const dustMat = mat(0xfcf7ef, { rough: 0.95 });
  for (let i = 0; i < 60; i++) dust.push(sphere(group, 0.02 + rnd(i) * 0.018, dustMat, [0, 0, 0], undefined, 6));

  // Salon manicure props: cuticle oil dropper bottle, orangewood stick, 4-way foam buffer block
  const oilGrp = group3(group, [-3.35, 0, -1.1]);
  lat(oilGrp, vesselProfile([[0.001, 0], [0.34, 0.01], [0.38, 0.08], [0.38, 0.72], [0.28, 0.88], [0.15, 0.96], [0.15, 1.08]], 0.03), glass({ color: 0xf4f0e4, opacity: 0.3 }), [0, 0, 0], undefined, 36);
  lat(oilGrp, [[0.001, 0.05], [0.34, 0.05], [0.34, 0.58], [0.001, 0.58]], liquid(0xe6b848, { opacity: 0.9 }), [0, 0, 0], undefined, 32, false);
  wrapLabel(oilGrp, 0.38, 0.40, 0.38, brandTex('CUTICLE OIL', 'Almond & Vit E', { accent: '#c06a73', bg: '#fffaf5' }), 2.2, 0.35);
  cylinder(oilGrp, 0.16, 0.16, 0.22, plastic(0x232122, { rough: 0.3 }), [0, 1.15, 0], undefined, 24);
  sphere(oilGrp, 0.11, rubber(0x1f1d1f), [0, 1.38, 0], [0.95, 1.55, 0.95], 16);

  // 4-way pastel buffer block & orangewood stick
  const buf = group3(group, [3.35, 0.22, -1.05], [0, -0.35, 0]);
  roundedBox(buf, 1.45, 0.44, 0.44, 0.04, plastic(0xf4d2d8, { rough: 0.75 }), [0, 0, 0]);
  roundedBox(buf, 1.44, 0.05, 0.42, 0.01, plastic(0xffffff, { rough: 0.6 }), [0, 0.21, 0]);
  cylinder(group, 0.025, 0.035, 2.2, woodMat(0xffffff, { light: '#dfbe92', dark: '#b58d5e' }), [-3.1, 0.035, 1.15], [0, 0.3, Math.PI / 2], 14);

  const label = makeLabel('', { width: 2.0 }); label.position.set(0.2, 3.25, 0); group.add(label);
  const label2 = makeLabel('', { width: 3.3 }); label2.position.set(0.2, 2.55, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s, t) {
      const roughness = 80 / x, removal = clamp(r.value / 100);
      fileMat.color.copy(colorAt(['#343438', '#8a8a90', '#dadade'], (x - 80) / 240));
      fileMat.bumpScale = lerp(1.1, 0.18, (x - 80) / 240);
      file.position.x = 1.55 + (s > 0.3 ? Math.sin(t * 7) * 0.35 : 0.55);
      edge.forEach((m, i) => {
        m.position.x = 0.95 + (rnd(i * 3.1) - 0.5) * 0.16 * roughness * (0.2 + 0.8 * s);
        m.scale.y = 0.65 + rnd(i + 17) * roughness;
      });
      const n = Math.round(60 * removal * (s > 0.3 ? 1 : 0));
      dust.forEach((d, i) => {
        d.visible = i < n;
        const f = (t * 0.7 + rnd(i) * 3) % 1;
        d.position.set(1.2 + rnd(i + 40) * 0.5, 1.42 - f * 0.85, -0.45 + rnd(i + 77) * 0.95);
      });
      label.userData.setText(`${x} grit`);
      label2.userData.setText(s < 0.1 ? 'Choose the file' : `Edge roughness ${(roughness * 100).toFixed(0)} / 100`);
    },
  };
}

// ─────────────────────────────────────────── Make-up: foundation match
export function buildMakeup() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });

  // Anatomically accurate client head with soft pulled-back hair + salon drape collar
  const headObj = makeHead({
    skin: skinColour(SKIN_DEPTH).getHex(),
    hair: { color: 0x1e130c, length: 0.42, count: 1600, gravity: 0.04, seed: 14, radius: 0.013 },
  });
  const head = headObj.group;
  head.position.set(0, 2.38, -0.15); head.scale.setScalar(1.12); group.add(head);
  if (headObj.hair) { headObj.hair.material.roughness = 0.62; headObj.hair.material.clearcoat = 0.08; headObj.hair.material.sheen = 0.15; }
  // Smooth dark scalp-volume cap tucked under the hair strands so hair looks full and natural
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.98, 36, 24, 0, TAU, 0, 1.52), mat(0x1b120b, { rough: 0.68 }));
  hairCap.scale.set(0.86, 1.13, 0.98); hairCap.rotation.x = -0.35; hairCap.position.set(0, 0.06, -0.04); head.add(hairCap);
  // White salon headband keeping hair cleanly off the forehead
  torus(head, 0.87, 0.075, fabric(0xf7f3ed, { repeat: [6, 2] }), [0, 0.40, -0.02], [1.18, 0, 0]);
  // Soft draped shoulders/cape base
  lat(group, [[0.55, 0.02], [1.45, 0.02], [1.32, 0.24], [0.72, 0.42], [0.56, 0.44]], fabric(0xf6f2ec, { repeat: [6, 6] }), [0, 0, -0.26], undefined, 40, true);

  // Conforming foundation test swatch blended neatly onto the right jawline
  const patchMat = mat(skinColour(6), { rough: 0.46, sheen: 0.35, clearcoat: 0.08 });
  const patch = sphere(head, 0.24, patchMat, [0.36, -0.52, 0.62], [1.25, 0.68, 0.28], 24);
  patch.rotation.set(0.28, 0.46, -0.22);

  // Side-by-side Skin vs Foundation comparison swatches on a sleek easel (left)
  const easel = group3(group, [-3.25, 0, 0.45], [0, 0.25, 0]);
  roundedBox(easel, 1.38, 2.55, 0.08, 0.03, plastic(0x232022, { rough: 0.35 }), [0, 2.15, -0.06]);
  roundedBox(easel, 1.1, 0.1, 0.65, 0.03, plastic(0x232022, { rough: 0.35 }), [0, 0.05, 0]);
  cylinder(easel, 0.055, 0.065, 1.15, metalMat(0xcfd4d9, { brushed: true }), [0, 0.62, -0.06], undefined, 16);
  const cmpSkin = roundedBox(easel, 1.05, 0.92, 0.08, 0.03, mat(skinColour(SKIN_DEPTH), { rough: 0.48 }), [0, 2.75, 0.02]);
  const cmpFound = roundedBox(easel, 1.05, 0.92, 0.08, 0.03, mat(skinColour(6), { rough: 0.48 }), [0, 1.65, 0.02]);
  const cl1 = makeLabel('Skin', { width: 0.95, font: 'bold 48px system-ui' }); cl1.position.set(-3.25, 3.72, 0.55); group.add(cl1);
  const cl2 = makeLabel('Foundation', { width: 1.35, font: 'bold 42px system-ui' }); cl2.position.set(-3.25, 0.95, 0.55); group.add(cl2);

  // Professional 10-pan foundation palette compact along front of bench
  roundedBox(group, 6.28, 0.14, 0.86, 0.04, plastic(0x1f1d1f, { rough: 0.25, clearcoat: 0.7 }), [0, 0.07, 1.55]);
  for (let i = 1; i <= 10; i++) {
    const px = -2.7 + (i - 1) * 0.6;
    roundedBox(group, 0.52, 0.06, 0.62, 0.02, metalMat(0xc8ccd0, { rough: 0.3 }), [px, 0.145, 1.55]);
    roundedBox(group, 0.46, 0.05, 0.54, 0.015, mat(skinColour(i), { rough: 0.42, clearcoat: 0.2 }), [px, 0.175, 1.55]);
  }
  const sel = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 16), plastic(0xb03d2a, { rough: 0.25 }));
  sel.rotation.x = Math.PI; group.add(sel);
  const skinMark = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 16), plastic(0x2d8a4f, { rough: 0.25 }));
  skinMark.position.set(-2.7 + (SKIN_DEPTH - 1) * 0.6, 0.12, 2.08); group.add(skinMark);
  const pLab = makeLabel(`Skin ${SKIN_DEPTH}`, { width: 1.15, font: 'bold 42px system-ui' }); pLab.position.set(-2.7 + (SKIN_DEPTH - 1) * 0.6, 0.55, 2.25); group.add(pLab);

  // Salon make-up props (right): glass foundation pump bottle, beauty sponge, kabuki brush
  const bottle = group3(group, [2.95, 0, 0.45], [0, -0.35, 0]);
  lat(bottle, vesselProfile([[0.001, 0], [0.34, 0.01], [0.38, 0.06], [0.38, 1.18], [0.34, 1.24], [0.16, 1.28], [0.16, 1.38]], 0.035), glass({ color: 0xf4f0ec, opacity: 0.28 }), [0, 0, 0], undefined, 40);
  const bottleLiq = lat(bottle, [[0.001, 0.06], [0.33, 0.06], [0.33, 1.05], [0.001, 1.05]], mat(skinColour(6), { rough: 0.35, clearcoat: 0.3 }), [0, 0, 0], undefined, 36, false);
  wrapLabel(bottle, 0.38, 0.64, 0.52, brandTex('FOUNDATION', 'Satin Match 30 mL', { bg: '#fffdf9', fg: '#262120', accent: '#b0526a' }), 2.2, 0);
  cylinder(bottle, 0.19, 0.19, 0.24, plastic(0x1f1d1f, { rough: 0.25 }), [0, 1.48, 0], undefined, 24);
  roundedBox(bottle, 0.34, 0.08, 0.10, 0.03, plastic(0x1f1d1f, { rough: 0.25 }), [0.12, 1.66, 0]);
  // Teardrop beauty blender sponge
  lat(group, [[0.001, 0], [0.22, 0.06], [0.30, 0.22], [0.26, 0.42], [0.14, 0.62], [0.001, 0.72]], mat(0xd87a82, { rough: 0.92, bumpMap: poreBump(), bumpScale: 0.5 }), [3.75, 0, 0.95], [0, 0, 0.18], 28, true);

  // ΔE colour-difference zone bar above the head
  const zones = [[0, 2.3, 0x2d8a4f], [2.3, 6, 0xe0a93a], [6, 18, 0xc0392b]], zx = v => -3 + (v / 18) * 6;
  zones.forEach(([a, b, col]) => roundedBox(group, zx(b) - zx(a), 0.12, 0.16, 0.03, plastic(col, { rough: 0.3 }), [(zx(a) + zx(b)) / 2, 4.45, -0.1]));
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.30, 16), plastic(0x2a2320, { rough: 0.3 }));
  marker.rotation.x = Math.PI; group.add(marker);
  const label = makeLabel('', { width: 2.9 }); label.position.set(0, 5.05, -0.1); group.add(label);

  return {
    group,
    apply({ x, r }, s) {
      const col = skinColour(x);
      patchMat.color.copy(col); cmpFound.material.color.copy(col); bottleLiq.material.color.copy(col);
      patch.visible = s > 0.2;
      sel.position.set(-2.7 + (x - 1) * 0.6, 0.42, 1.55);
      const dE = r.value * s;
      marker.position.set(zx(Math.min(18, dE)), 4.74, -0.1);
      label.userData.setText(s < 0.1 ? 'Test shade at the jawline' : `ΔE ${dE.toFixed(1)} at jawline`);
    },
  };
}

// ─────────────────────────────────────────── Hygiene: disinfectant contact time
export function buildHygiene() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });

  // Classic Barbicide-style salon glass disinfectant jar with chrome lid & stainless lift basket
  const jar = group3(group, [-2.25, 0, 0.1]);
  const jProf = vesselProfile([[0.001, 0], [0.92, 0.01], [1.02, 0.08], [1.04, 2.15], [1.08, 2.28], [1.04, 2.34]], 0.055);
  noAO(lat(jar, jProf, glass({ color: 0xe2f5f8, opacity: 0.25 }), [0, 0, 0], undefined, 56, true));
  // Translucent blue disinfectant liquid with glossy top meniscus
  noAO(lat(jar, [[0.001, 0.08], [0.96, 0.08], [0.97, 1.78], [0.88, 1.75], [0.001, 1.75]], liquid(0x4cb8d8, { opacity: 0.48 }), [0, 0, 0], undefined, 48, false));
  // Perforated stainless strainer tray + central lift rod + chrome lid
  const stainless = metalMat(0xd6dce0, { brushed: true });
  cylinder(jar, 0.88, 0.88, 0.05, stainless, [0, 0.16, 0], undefined, 40);
  cylinder(jar, 0.04, 0.04, 2.48, chrome(), [0, 1.38, 0], undefined, 16);
  lat(jar, [[0.001, 2.32], [1.10, 2.32], [1.10, 2.42], [0.92, 2.46], [0.18, 2.50], [0.18, 2.62], [0.001, 2.66]], chrome(), [0, 0, 0], undefined, 48, false);
  // Stainless steel grooming scissors & tweezers submerged inside the jar
  const steel = chrome({ rough: 0.12 });
  roundedBox(jar, 0.09, 1.95, 0.04, 0.015, steel, [-0.24, 1.15, 0.12], [0, 0.2, 0.14]);
  roundedBox(jar, 0.09, 1.95, 0.04, 0.015, steel, [0.18, 1.15, -0.08], [0, -0.3, -0.13]);
  torus(jar, 0.18, 0.032, steel, [-0.42, 2.08, 0.14], [0, 0.2, 0]);
  torus(jar, 0.18, 0.032, steel, [0.36, 2.08, -0.10], [0, -0.3, 0]);
  wrapLabel(jar, 1.045, 0.95, 0.62, brandTex('DISINFECTANT', 'Bactericidal · 5-Log', { bg: '#f4fbfe', fg: '#154458', accent: '#2886a8' }), 1.8, 0);

  // Clean folded salon towel & sterilisation pouch beside jar
  makeTowel(group, 1.75, 0.18, 1.35, 0xf7f4ef, [-0.15, 0.09, 1.25], [0, 0.18, 0]);

  // Polished chrome magnifying glass on a stand (right)
  const mag = group3(group, [2.05, 2.35, 0.0]);
  torus(mag, 1.36, 0.095, chrome(), [0, 0, 0]);
  torus(mag, 1.28, 0.035, plastic(0x242224, { rough: 0.4 }), [0, 0, 0.02]);
  // Stand post & turned wooden handle
  cylinder(group, 0.065, 0.08, 1.02, stainless, [2.05, 0.51, 0], undefined, 20);
  roundedBox(group, 1.15, 0.12, 0.85, 0.04, metalMat(0x889098, { brushed: true }), [2.05, 0.06, 0]);
  // Magnified sterile tool surface disc
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.27, 48), mat(0xeef6f2, { rough: 0.3, clearcoat: 0.5 }));
  disc.position.z = -0.03; mag.add(disc);
  const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(1.28, 48), glass({ color: 0xe6f8ff, opacity: 0.10, envI: 3 }));
  lensGlass.position.z = 0.08; mag.add(lensGlass);

  // 700 instanced 3D glossy rod-shaped bacteria (count updated cheaply every frame)
  const N = 700;
  const bacGeo = new THREE.CapsuleGeometry(0.022, 0.045, 4, 8);
  const bacMat = mat(0x2b8a4e, { rough: 0.25, clearcoat: 0.85, emissive: 0x0d361d, ei: 0.35 });
  const microbes = new THREE.InstancedMesh(bacGeo, bacMat, N);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = rnd(i) * TAU, rr = Math.sqrt(rnd(i + 900)) * 1.14;
    dummy.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.015);
    dummy.rotation.set(0.15, 0.1, rnd(i + 313) * TAU);
    const sc = 0.72 + rnd(i + 501) * 0.55; dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    microbes.setMatrixAt(i, dummy.matrix);
  }
  microbes.instanceMatrix.needsUpdate = true;
  microbes.frustumCulled = false;
  mag.add(microbes);

  const magLab = makeLabel('Magnified view of the tool surface', { width: 3.2, font: 'bold 34px system-ui' }); magLab.position.set(2.05, 4.05, 0); group.add(magLab);
  const label = makeLabel('', { width: 2.8 }); label.position.set(-2.25, 3.2, 0.1); group.add(label);
  const label2 = makeLabel('', { width: 3.4 }); label2.position.set(2.05, 0.65, 0.75); group.add(label2);
  return {
    group,
    apply({ x, r }, s) {
      const log = r.value * s, left = Math.max(0, Math.round(N * Math.pow(10, -log)));
      microbes.count = left;
      label.userData.setText(`Contact ${x} s`);
      label2.userData.setText(`${log.toFixed(1)}-log reduction · ${left} of ${N} microbes left`);
    },
  };
}
