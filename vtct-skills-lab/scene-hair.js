// Hairdressing practical scenes: product-photography style salon equipment built entirely from code.
import { THREE, mat, plastic, ceramic, rubber, metalMat, chrome, fabric, woodMat, glass, liquid, hairMat, canvasTexture, noiseTexture,
  labelTexture, add, box, roundedBox, roundedBoxGeometry, cylinder, sphere, capsule, torus, lathe, latheGeometry, vesselProfile, smoothProfile,
  mergeGeometries, between, setBetween, tube, tubeGeometry, replaceGeometry, hairGeometry, hairLockStrands, makeHead, makeBench, makeTowel,
  makeLabel, makeGauge, makeThermometer, colorAt, lerp, clamp, smoothstep, rng, HEAD_RADII } from './scene-kit.js';
import { LEVEL_COLOURS, HAIR_LIFT_START, LIGHTEN_START } from './models.js';

const TAU = Math.PI * 2;
const HAIR = 0x5a3a22;
const levelX = level => -2.7 + (level - 1) * 0.6;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// ───────────────────────────────────────────────────────── local helpers
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; };
const noShadow = m => { m.castShadow = false; return m; };
const noCast = list => { list.forEach(m => { m.castShadow = false; }); };

// Brushed stainless / polished / rubber / black plastic used all over the salon.
function baseMats() {
  return {
    steel: metalMat(0xd4d9de, { brushed: true }),
    steelDark: metalMat(0x8f979e, { brushed: true }),
    polished: chrome(),
    blackRubber: rubber(0x1c1c1e, { rough: 0.9 }),
    blackPlastic: plastic(0x1a1a1c, { rough: 0.38 }),
    whitePlastic: plastic(0xf4f3ef, { rough: 0.38 }),
  };
}

// Many boxes merged into one geometry: [w,h,d,x,y,z] (combs, ridges, bristle blocks).
function mergedBoxes(items) {
  return mergeGeometries(items.map(([w, h, d, x, y, z]) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }));
}
// Rounded slab with box-projected UVs (the kit's roundedBox squeezes UVs into the middle of each face).
function slabGeometry(w, h, d, r = 0.02) {
  const g = roundedBoxGeometry(w, h, d, r), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    else if (ay >= ax) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5);
    else uv.setXY(i, p.getZ(i) / d + 0.5, p.getY(i) / h + 0.5);
  }
  return g;
}

// Knurled cylinder (thumb screws, caps): extruded star profile standing on y=0.
function knurledGeometry(r, h, teeth = 28, depth = 0.08) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * TAU, rr = i % 2 ? r * (1 - depth) : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
const extrude = (shape, depth, bevel = 0.006, seg = 24) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g; };

// Soft round gradient used for steam / heat haze sprites.
let softTex = null;
function softTexture() {
  if (softTex) return softTex;
  softTex = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { aniso: 1 });
  return softTex;
}

// A lock of fine strands. Returns a mesh whose material colour sets the hair colour.
function lockMesh(path, { count = 50, spreadRoot = 0.04, spreadTip = 0.06, wave = 0.01, seed = 3, radius = 0.009, radial = 3, taper = 0.4, shade = 0.12, jitter = 0 } = {}, material) {
  const strands = hairLockStrands(path, { count, spreadRoot, spreadTip, wave, seed, lengthJitter: jitter });
  const m = new THREE.Mesh(hairGeometry(strands, { radius, radial, taper, shade, seed }), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Fine-tooth comb lying along x (spine along +z side, teeth toward -z).
function makeComb(parent, { pos = [0, 0, 0], rot = [0, 0, 0], len = 2.4, teethLen = 0.42, coarse = 0.4, color = 0x18181a } = {}) {
  const g = grp(parent, pos, rot), m = plastic(color, { rough: 0.3, clearcoat: 0.8 });
  const items = [], n = Math.floor(len / 0.04);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 0.04 + i * 0.04, fine = i / n > coarse, tl = teethLen * (fine ? 0.92 : 1);
    items.push([fine ? 0.016 : 0.026, 0.05, tl, x, 0, -tl / 2]);
  }
  add(g, mergedBoxes(items), m, [0, 0.03, 0]);
  add(g, roundedBoxGeometry(len, 0.07, 0.16, 0.03), m, [0, 0.03, 0.04]);
  return g;
}

// Pump-action trigger spray bottle (≈1.9 units tall).
function sprayBottle(parent, { pos = [0, 0, 0], rot = [0, 0, 0], s = 1, fluid = 0xbfe4f0, tint = 0xeaf3f5, headColor = 0xf3f2ee, label = null, labelBg = '#ffffff', labelAccent = '#3d8a98' } = {}) {
  const g = grp(parent, pos, rot); g.scale.setScalar(s);
  const outer = [[0.001, 0], [0.33, 0.0], [0.4, 0.06], [0.41, 0.3], [0.41, 1.1], [0.36, 1.38], [0.2, 1.58], [0.17, 1.66]];
  noShadow(lathe(g, vesselProfile(outer, 0.025), glass({ color: tint, opacity: 0.32 }), [0, 0, 0], undefined, 40));
  noShadow(lathe(g, [[0.001, 0.03], [0.38, 0.035], [0.38, 0.88], [0.001, 0.88]], liquid(fluid, { opacity: 0.8 }), [0, 0, 0], undefined, 36, false));
  cylinder(g, 0.014, 0.014, 1.7, plastic(0xf2f2f2), [0.02, 0.88, 0], undefined, 8);
  const head = plastic(headColor, { rough: 0.34 });
  add(g, knurledGeometry(0.21, 0.24, 36, 0.06), head, [0, 1.62, 0]);
  cylinder(g, 0.16, 0.18, 0.12, head, [0, 1.9, 0], undefined, 28);
  capsule(g, 0.15, 0.5, head, [0.2, 2.02, 0], [0, 0, Math.PI / 2]);
  cylinder(g, 0.07, 0.085, 0.12, plastic(0xcfd3d6, { rough: 0.2 }), [0.56, 2.02, 0], [0, 0, Math.PI / 2], 20);
  cylinder(g, 0.035, 0.035, 0.02, mat(0x222222), [0.625, 2.02, 0], [0, 0, Math.PI / 2], 12);
  const ts = new THREE.Shape(); ts.moveTo(0, 0); ts.quadraticCurveTo(0.08, -0.12, 0.02, -0.34); ts.quadraticCurveTo(-0.02, -0.4, -0.08, -0.34); ts.quadraticCurveTo(-0.02, -0.14, -0.1, 0); ts.closePath();
  add(g, extrude(ts, 0.1, 0.012), head, [0.32, 1.88, 0]);
  if (label) {
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.418, 0.418, 0.62, 40, 1, true, -1.15, 2.3), new THREE.MeshPhysicalMaterial({ map: labelTexture(label, { bg: labelBg, accent: labelAccent }), roughness: 0.4, clearcoat: 0.3, side: THREE.DoubleSide }));
    lab.position.y = 0.62; g.add(lab);
  }
  return g;
}

// Real-looking scissors: extruded blades with bevels, finger rings, tension screw. Returns { group, setOpen(angle) }.
function makeScissors({ scale = 1 } = {}) {
  const g = new THREE.Group(), shears = metalMat(0xe2e6ea, { rough: 0.1, envI: 1.9 }), insert = rubber(0x222428, { rough: 0.6 }), dark = metalMat(0xb4bcc4, { rough: 0.22 });
  const blade = new THREE.Shape();
  blade.moveTo(1.18, 0); blade.bezierCurveTo(0.95, 0.04, 0.5, 0.1, 0.0, 0.115); blade.lineTo(-0.1, 0.1); blade.lineTo(-0.1, 0); blade.lineTo(1.18, 0);
  const bladeGeo = extrude(blade, 0.028, 0.008), ringGeo = new THREE.TorusGeometry(0.16, 0.036, 14, 40), insertGeo = new THREE.TorusGeometry(0.135, 0.022, 10, 36);
  const half = flip => {
    const h = new THREE.Group();
    add(h, bladeGeo, shears);
    const tang = between(h, [-0.05, 0.03, 0], [-0.44, -0.2, 0], 0.036, shears, 12); tang.scale.z = 0.6; h.add(tang); tang.castShadow = true;
    add(h, ringGeo, shears, [-0.62, -0.34, 0], [0, 0, 0], [1.05, 0.95, 0.55]);
    add(h, insertGeo, insert, [-0.62, -0.34, 0], [0, 0, 0], [1.05, 0.95, 0.9]);
    if (flip) h.scale.y = -1;
    return h;
  };
  const a = half(false), b = half(true);
  a.position.z = 0.03; b.position.z = -0.03;
  g.add(a, b);
  cylinder(g, 0.062, 0.062, 0.16, dark, [0, 0, 0], [Math.PI / 2, 0, 0], 20);
  sphere(g, 0.07, dark, [0, 0, 0.085], [1, 1, 0.45], 16); sphere(g, 0.07, dark, [0, 0, -0.085], [1, 1, 0.45], 16);
  box(g, 0.09, 0.012, 0.02, mat(0x30343a, { rough: 0.5 }), [0, 0, 0.12], [0, 0, 0.6]);
  g.scale.setScalar(scale);
  return { group: g, setOpen(angle) { a.rotation.z = angle; b.rotation.z = -angle; } };
}

// Fine plastic/steel hair clip ("crocodile" sectioning clip).
function makeClip(parent, { pos = [0, 0, 0], rot = [0, 0, 0], color = 0x2a2a2e } = {}) {
  const g = grp(parent, pos, rot), m = plastic(color, { rough: 0.35 }), st = metalMat(0xc9cfd4, { brushed: true });
  const sh = new THREE.Shape(); sh.moveTo(0, 0.0); sh.lineTo(0.9, 0.0); sh.quadraticCurveTo(1.0, 0.0, 1.0, 0.05); sh.lineTo(0.95, 0.12); sh.lineTo(0.0, 0.2); sh.closePath();
  const half = extrude(sh, 0.3, 0.012);
  const lo = add(g, half, m, [-0.5, 0.03, 0]); const hi = add(g, half, m, [-0.5, 0.2, 0], [0, 0, -0.06], [1, -0.55, 1]);
  hi.position.y = 0.19;
  noCast([lo]);
  cylinder(g, 0.035, 0.035, 0.34, st, [-0.5, 0.12, 0], [Math.PI / 2, 0, 0], 12);
  for (let i = 0; i < 6; i++) box(g, 0.025, 0.04, 0.26, m, [0.28 + i * 0.045, 0.06, 0]);
  g.scale.setScalar(0.42);
  return g;
}

// Printed card/clipboard texture drawing helper.
function paperTex(draw, w = 640, h = 480) { return canvasTexture(w, h, draw, { aniso: 4 }); }

// ─────────────────────────────────────────── Consultation: elasticity test
function rulerTexture(lengthUnits, zeroOffset, pxPerUnit = 300) {
  const w = Math.min(1024, Math.round(lengthUnits * pxPerUnit)), h = 192;
  return canvasTexture(w, h, (ctx, W, H) => {
    ctx.fillStyle = '#dde0e3'; ctx.fillRect(0, 0, W, H);
    const sx = W / lengthUnits, x0 = zeroOffset * sx, per = 0.04 * sx;      // 1 % of stretch = 0.04 units
    ctx.fillStyle = '#16181a'; ctx.strokeStyle = '#16181a'; ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(H * 0.17)}px system-ui, sans-serif`;
    for (let p = 0; p <= (lengthUnits - zeroOffset) / 0.04; p += 1) {
      const x = x0 + p * per, major = p % 10 === 0, mid = p % 5 === 0;
      if (!major && p % 2) continue;
      ctx.lineWidth = major ? 3 : 1.6;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * (major ? 0.36 : mid ? 0.27 : 0.19)); ctx.stroke();
      if (major) ctx.fillText(String(p), x, H * 0.58);
    }
    // traffic-light bands: poor / reduced / good elasticity
    const band = (from, to, col, text) => { ctx.fillStyle = col; ctx.fillRect(x0 + from * per, H * 0.72, (to - from) * per, H * 0.2); ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(H * 0.11)}px system-ui, sans-serif`; ctx.fillText(text, x0 + (from + to) / 2 * per, H * 0.83); };
    band(0, 14, '#b3392b', 'POOR'); band(14, 22, '#d9962b', 'REDUCED'); band(22, (lengthUnits - zeroOffset) / 0.04, '#3f8f57', 'GOOD');
    ctx.fillStyle = '#16181a'; ctx.font = `bold ${Math.round(H * 0.11)}px system-ui, sans-serif`; ctx.textAlign = 'left';
    ctx.fillText('STRETCH  %', 10, H * 0.34);
  }, { aniso: 8 });
}

function clampJaw(parent, dir, hy, M, knobMat) {
  const g = grp(parent);
  roundedBox(g, 0.78, 0.2, 0.86, 0.06, M.steelDark, [dir * 0.39, 0.1, 0]);                       // foot
  { const ch = hy - 0.38; roundedBox(g, 0.34, ch, 0.62, 0.05, M.steel, [dir * 0.2, 0.15 + ch / 2, 0]); }   // column
  roundedBox(g, 0.62, 0.17, 0.62, 0.04, M.steel, [dir * 0.31, hy - 0.2 - 0.0, 0]);                // lower jaw
  roundedBox(g, 0.58, 0.13, 0.6, 0.04, M.steel, [dir * 0.29, hy + 0.17, 0]);                      // upper jaw
  box(g, 0.5, 0.05, 0.5, M.blackRubber, [dir * 0.3, hy - 0.087, 0]);                              // rubber pads
  box(g, 0.5, 0.05, 0.5, M.blackRubber, [dir * 0.3, hy + 0.088, 0]);
  cylinder(g, 0.05, 0.05, 0.55, M.polished, [dir * 0.32, hy + 0.45, 0], undefined, 16);           // screw
  cylinder(g, 0.13, 0.13, 0.03, M.polished, [dir * 0.32, hy + 0.255, 0], undefined, 24);          // washer
  add(g, knurledGeometry(0.17, 0.2, 26, 0.09), knobMat, [dir * 0.32, hy + 0.58, 0]);              // thumb screw
  cylinder(g, 0.1, 0.1, 0.012, M.polished, [dir * 0.32, hy + 0.782, 0], undefined, 20);
  for (const z of [-0.2, 0.2]) cylinder(g, 0.028, 0.028, 0.015, M.polished, [dir * 0.2, hy - 0.5, z * 1.55], [Math.PI / 2, 0, 0], 12);   // cap screws
  return g;
}

export function buildConsult() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.2 });
  const M = baseMats(), base = 4, x0 = -2.6, hy = 1.95;

  // test rig rail
  const rail = roundedBox(group, 7.0, 0.16, 1.0, 0.05, metalMat(0xc4cacf, { brushed: true }), [0.35, 0.1, 0]);
  box(group, 6.6, 0.02, 0.14, mat(0x111214, { rough: 0.5 }), [0.35, 0.185, 0]);
  for (const [fx, fz] of [[-2.9, -0.35], [-2.9, 0.35], [3.6, -0.35], [3.6, 0.35]]) cylinder(group, 0.09, 0.1, 0.04, M.blackRubber, [fx, 0.02, fz], undefined, 16);
  rail.position.y = 0.1;

  const knobMat = plastic(0x202226, { rough: 0.45 });
  const clampA = clampJaw(group, -1, hy, M, knobMat); clampA.position.set(x0, 0.19, 0);
  clampA.position.y = 0.19 - 0.0;
  const clampB = clampJaw(group, 1, hy, M, knobMat); clampB.position.set(x0 + base, 0.19, 0);
  // clamps are modelled with the strand level at hy above their own origin; lift strand to the same height
  const sy = 0.19 + hy;
  // sliding cursor arm + red pointer reaching forward to the ruler on its stand
  const arm = grp(clampB, [0.0, 0, 0]);
  roundedBox(arm, 0.07, 0.06, 0.62, 0.02, M.steel, [0.0, 0.2, 0.74]);
  box(arm, 0.028, 0.62, 0.022, mat(0xc02f26, { rough: 0.3, clearcoat: 0.6 }), [0.0, 0.5, 1.07]);

  // the wet test strand: ~40 fine fibres between the jaws (stretches along x)
  const strandMat = hairMat(HAIR, { rough: 0.22, clearcoat: 0.9, ccRough: 0.1 });
  const paths = []; const rr = rng(21);
  for (let i = 0; i < 34; i++) {
    const ang = rr() * TAU, rad = Math.sqrt(rr()) * 0.06, ph = rr() * 6.28, amp = 0.004 * (0.5 + rr()), pts = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12, w = Math.sin(u * 8 + ph) * amp; pts.push([u * base, Math.cos(ang) * rad + w, Math.sin(ang) * rad * 0.8 + w * 0.7]); }
    paths.push(pts);
  }
  const strand = new THREE.Mesh(hairGeometry(paths, { radius: 0.0078, radial: 4, taper: 0, shade: 0.14, seed: 4 }), strandMat);
  strand.castShadow = true; strand.position.set(x0, sy, 0); group.add(strand);

  // laminated test panel with a stainless ruler screwed to it behind the strand
  const panelMat = plastic(0xf1eee8, { rough: 0.5, clearcoat: 0.25 });
  roundedBox(group, 7.7, 3.5, 0.12, 0.05, panelMat, [0.35, 1.75, -0.86]);
  for (const fx of [-3.1, 3.7]) roundedBox(group, 0.5, 0.22, 0.7, 0.04, M.steelDark, [fx, 0.11, -0.7]);
  const rulerLen = 2.85, zeroOff = 0.45, rulerTex = rulerTexture(rulerLen, zeroOff), rx0 = x0 + base - zeroOff, rz = 1.08, ry = 0.48;
  const rulerMat = metalMat(0xffffff, { brushed: true, map: rulerTex, rough: 0.34 });
  add(group, slabGeometry(rulerLen, 0.56, 0.035, 0.012), rulerMat, [rx0 + rulerLen / 2, ry, rz]).castShadow = true;
  for (const fx of [rx0 + 0.25, rx0 + rulerLen - 0.25]) { roundedBox(group, 0.4, 0.07, 0.34, 0.025, M.steelDark, [fx, 0.04, rz]); roundedBox(group, 0.1, 0.26, 0.06, 0.02, M.steelDark, [fx, 0.18, rz - 0.01]); }

  // peripheral props: client record clipboard, petri dish of spare strands, fine-tooth comb, spray
  const cb = grp(group, [-2.5, 0.0, 1.35], [0, 0.12, 0]);
  const board = grp(cb, [0, 0.30, 0], [-1.25, 0, 0]);
  roundedBox(board, 1.9, 1.4, 0.06, 0.02, woodMat(0xffffff, { light: '#c8a275', dark: '#8d6a44' }), [0, 0, 0]);
  const cardTex = paperTex((ctx, w, h) => {
    ctx.fillStyle = '#fbf9f4'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a8402b'; ctx.fillRect(0, 0, w, 62);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('CLIENT RECORD CARD', 24, 43);
    ctx.fillStyle = '#2a2320'; ctx.font = '21px system-ui, sans-serif';
    ['Client: _______________', 'Date: ______  Stylist: _____', 'Chemical services (12 mo): ___', 'Skin test:  [ ] pass  [ ] n/a', 'Porosity:  low   med   high'].forEach((t, i) => ctx.fillText(t, 24, 108 + i * 46));
    ['ELASTICITY TEST (wet strand)', '  stretch .............. %', '  [ ] proceed', '  [ ] treat first', '  [ ] do not proceed'].forEach((t, i) => { ctx.font = (i ? '' : 'bold ') + '21px system-ui, sans-serif'; ctx.fillText(t, 345, 108 + i * 46); });
    ctx.strokeStyle = '#b9c4cf'; ctx.lineWidth = 1.5;
    ctx.fillStyle = '#2a2320'; ctx.fillText('Notes:', 24, 360);
    for (let y = 395; y < 470; y += 26) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(616, y); ctx.stroke(); }
  });
  add(board, new THREE.PlaneGeometry(1.74, 1.22), mat(0xffffff, { rough: 0.9, map: cardTex }), [0, -0.04, 0.034]).castShadow = false;
  roundedBox(board, 0.62, 0.22, 0.05, 0.03, metalMat(0xc9ced3, { brushed: true }), [0, 0.93, 0.07]);
  cylinder(board, 0.045, 0.045, 0.2, M.polished, [0, 0.96, 0.12], [0, 0, Math.PI / 2], 14);
  cylinder(cb, 0.045, 0.045, 1.1, plastic(0x23415f, { rough: 0.3 }), [-0.95, 0.11, 0.85], [0, 0, Math.PI / 2 + 0.3], 16);
  cylinder(cb, 0.0, 0.045, 0.14, M.polished, [-1.5, 0.11, 0.62], [0, 0, Math.PI / 2 + 0.3], 16);
  roundedBox(cb, 1.0, 0.25, 0.28, 0.04, woodMat(0xffffff, { light: '#c8a275', dark: '#8d6a44' }), [0, 0.12, -0.9], [0, 0.0, 0]);

  const petri = grp(group, [-3.85, 0, -0.1]);
  noShadow(lathe(petri, vesselProfile([[0.001, 0], [0.55, 0.0], [0.6, 0.04], [0.6, 0.24]], 0.03), glass({ color: 0xeaf6f8, opacity: 0.28 }), [0, 0, 0], undefined, 48));
  noShadow(lathe(petri, [[0.001, 0.035], [0.54, 0.04], [0.54, 0.08], [0.001, 0.08]], liquid(0xd8eef2, { opacity: 0.5 }), [0, 0, 0], undefined, 40, false));
  const spare = hairMat(HAIR, { rough: 0.22, clearcoat: 0.9 });
  for (let i = 0; i < 4; i++) {
    const pts = []; const a = i * 1.9 + 0.4;
    for (let k = 0; k <= 14; k++) { const u = k / 14 - 0.5; pts.push([u * 0.95 * Math.cos(a) - Math.sin(a) * 0.08 * Math.sin(u * 7 + i), 0.075, u * 0.95 * Math.sin(a) + Math.cos(a) * 0.08 * Math.sin(u * 7 + i)]); }
    petri.add(lockMesh(pts, { count: 7, spreadRoot: 0.012, spreadTip: 0.014, wave: 0.004, seed: 30 + i, radius: 0.0075, radial: 4, taper: 0.1 }, spare));
  }
  const lid = noShadow(lathe(group, vesselProfile([[0.001, 0.0], [0.64, 0.0], [0.65, 0.03], [0.65, 0.12]], 0.025), glass({ color: 0xeaf6f8, opacity: 0.25 }), [-3.95, 0.0, 0.95], undefined, 48));
  lid.rotation.x = 0; lid.position.y = 0.0;
  makeComb(group, { pos: [-0.5, 0.0, 1.75], rot: [0, 0.1, 0], len: 2.0 });
  sprayBottle(group, { pos: [4.05, 0, 1.55], s: 1.05, label: ['WATER', 'fine mist'], labelAccent: '#3d8a98' });

  const label = makeLabel('', { width: 2.6 }); label.position.set(0, 3.45, 0); group.add(label);
  const colourHealthy = new THREE.Color(HAIR), colourWeak = new THREE.Color(0xb89c78), tmp = new THREE.Color();
  return {
    group,
    apply({ x, r }, s) {
      const stretch = (r.value * s) / 100, L = base * (1 + stretch);
      strand.scale.x = L / base;
      clampB.position.x = x0 + L;
      strandMat.color.copy(colourHealthy).lerp(colourWeak, x / 8);
      const thin = r.status === 'unsafe' ? 0.7 : r.status === 'caution' ? 0.88 : 1;
      strand.scale.y = strand.scale.z = thin;
      label.userData.setText(s < 0.05 ? 'Strand at rest' : `Stretch ${(r.value * s).toFixed(1)} %`);
    },
  };
}

// ─────────────────────────────────────────── Shampoo: water temperature
// Hair that clings to a head then falls along an arbitrary gravity direction expressed in head-local space.
function wetScalpHair({ color = 0x2f1d12, length = 1.4, count = 1300, seed = 9, radius = 0.014, down, steps = 12 }) {
  const r = rng(seed), strands = [], [A, B, C] = HEAD_RADII;
  const n = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const phi = r() * TAU - Math.PI, hair = 1.05 + (1 - Math.cos(phi)) / 2 + (r() - 0.5) * 0.06;
    const theta = Math.acos(1 - r() * (1 - Math.cos(hair)));
    p.set(Math.sin(theta) * Math.sin(phi) * A * 1.02, Math.cos(theta) * B * 1.02, Math.sin(theta) * Math.cos(phi) * C * 1.02);
    n.set(p.x / (A * A), p.y / (B * B), p.z / (C * C)).normalize();
    d.copy(n).multiplyScalar(0.5).addScaledVector(down, 0.5).normalize();
    const seg = length * (0.85 + r() * 0.3) / steps, pts = [[p.x, p.y, p.z]], ph = r() * 6.28;
    for (let k = 1; k <= steps; k++) {
      d.lerp(down, 0.25 + k / steps * 0.45).normalize();
      d.x += Math.sin(k * 0.9 + ph) * 0.018; d.normalize();
      p.addScaledVector(d, seg);
      const f = (p.x / A) ** 2 + (p.y / B) ** 2 + (p.z / C) ** 2;
      if (f < 1.07) { const s = Math.sqrt(1.07 / f); p.x *= s; p.y *= s; p.z *= s; }
      pts.push([p.x, p.y, p.z]);
    }
    strands.push(pts);
  }
  const m = new THREE.Mesh(hairGeometry(strands, { radius, radial: 3, taper: 0.7, shade: 0.18, seed }), hairMat(color, { rough: 0.16, clearcoat: 1, ccRough: 0.08, sheen: 0.2 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Thin cylinder between two points as raw geometry (for merging).
const cylBetweenGeo = (a, b, r, seg = 5) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r * 0.8, len, seg, 1, true);
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)));
  return g;
};
let waterTex = null;
const waterDashes = () => waterTex || (waterTex = (() => {
  const t = canvasTexture(16, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6a6a6a'; ctx.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let y = 0; y < h;) { const len = 20 + r() * 56; ctx.fillStyle = `rgb(${200 + r() * 55 | 0},${200 + r() * 55 | 0},255)`; ctx.fillRect(0, y, w, len); y += len + 10 + r() * 22; }
  }, { srgb: false, repeat: [1, 1], aniso: 2 });
  return t;
})());

function foamClump(radius, seed, segs = 8) {
  const r = rng(seed), list = [], n = 9 + (r() * 5 | 0);
  for (let i = 0; i < n; i++) {
    const rr = (i === 0 ? 0.16 : 0.07 + r() * 0.1) * radius / 0.2, d = i === 0 ? 0 : (0.05 + r() * 0.13) * radius / 0.2, a = r() * TAU, e = r() * 1.3 + 0.1;
    const g = new THREE.SphereGeometry(rr, segs, Math.max(5, segs - 2)); g.translate(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d * 0.9, Math.sin(a) * Math.cos(e) * d); list.push(g);
  }
  return mergeGeometries(list);
}

export function buildShampoo() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 5 });
  const M = baseMats();
  const ceram = mat(0xf4f1ea, { rough: 0.22, clearcoat: 0.45, ccRough: 0.18, envI: 0.55 }), chromeM = M.polished;

  // ceramic backwash basin: pedestal, flared bowl, rolled rim, drain
  const basin = grp(group, [0, 0, 0]);
  lathe(basin, [[0.001, 0.0], [0.95, 0.0], [0.98, 0.05], [0.8, 0.14], [0.55, 0.35], [0.5, 0.7], [0.62, 1.0], [1.1, 1.3], [1.7, 1.55], [2.05, 1.74], [2.1, 1.8]], ceram, [0, 0, 0], undefined, 72);
  lathe(basin, [[2.06, 1.82], [1.95, 1.72], [1.5, 1.3], [0.95, 1.06], [0.4, 0.97], [0.001, 0.955]], ceram, [0, 0, 0], undefined, 72);
  torus(basin, 2.05, 0.085, ceram, [0, 1.79, 0], [Math.PI / 2, 0, 0]).scale.set(1, 1, 1);
  torus(basin, 0.3, 0.035, chromeM, [0, 0.965, 0], [Math.PI / 2, 0, 0]);
  cylinder(basin, 0.27, 0.27, 0.01, mat(0x15171a, { rough: 0.5 }), [0, 0.95, 0], undefined, 32);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; box(basin, 0.5, 0.012, 0.03, chromeM, [0, 0.96, 0], [0, a, 0]); }
  // water pool in the bowl
  const poolMat = liquid(0x4aa3df, { opacity: 0.55 });
  noShadow(add(basin, new THREE.CircleGeometry(1.2, 40), poolMat, [0, 1.0, 0], [-Math.PI / 2, 0, 0]));

  // neck rest, reclined mannequin head over the bowl with wet hair, rolled towel
  roundedBox(group, 2.4, 0.34, 0.8, 0.12, rubber(0x34383d, { rough: 0.8 }), [0, 1.72, 1.98]);
  const ROT = -1.1, TW = -0.75, S = 1.15;
  const hd = makeHead({ skin: 0xe8b99a, hair: null });
  const head = hd.group; head.position.set(0, 2.85, -0.15); head.rotation.set(ROT, TW, 0); head.scale.setScalar(S); group.add(head);
  const hq = new THREE.Quaternion().setFromEuler(head.rotation);
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(hq.clone().invert());
  head.add(wetScalpHair({ down, length: 0.95, count: 1500, steps: 11 }));
  const roll = add(head, new THREE.TorusGeometry(0.58, 0.2, 20, 40), fabric(0xf6f2ea, { repeat: [8, 3], terry: true }), [0, -1.72, -0.06], [Math.PI / 2, 0, 0]);
  roll.scale.set(1, 1, 0.95);

  // chrome riser, thermostatic mixer and overhead shower
  const px = 2.55, pz = -1.55;
  cylinder(group, 0.2, 0.22, 0.06, chromeM, [px, 0.03, pz], undefined, 28);
  cylinder(group, 0.07, 0.07, 5.0, chromeM, [px, 2.55, pz], undefined, 20);
  cylinder(group, 0.12, 0.12, 0.1, chromeM, [px, 1.4, pz], undefined, 22);
  cylinder(group, 0.19, 0.19, 0.5, chromeM, [px - 0.3, 1.4, pz], [0, 0, Math.PI / 2], 28);
  for (const [k, c] of [[-0.62, 0xd83a2e], [-0.62, 0x3a7bd8]]) { void k; void c; }
  add(group, knurledGeometry(0.2, 0.12, 24, 0.06), chromeM, [px - 0.58, 1.4, pz], [0, 0, Math.PI / 2]);
  add(group, new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: 0xd8442f }), [px - 0.72, 1.4, pz], [0, -Math.PI / 2, 0]);
  const armPts = [[px, 5.0, pz], [px, 5.35, pz], [px - 0.5, 5.48, pz + 0.3], [px - 1.5, 5.4, pz + 0.9], [0.7, 5.28, -0.15], [0.2, 5.12, -0.12], [0.2, 4.85, -0.12]];
  tube(group, armPts, 0.07, chromeM, 90, 14);
  const sh = grp(group, [0.2, 4.55, -0.12]);
  lathe(sh, [[0.001, 0.0], [0.5, 0.0], [0.56, 0.03], [0.56, 0.09], [0.4, 0.22], [0.14, 0.3], [0.08, 0.42]], chromeM, [0, 0, 0], undefined, 48);
  cylinder(sh, 0.5, 0.5, 0.012, mat(0x16181b, { rough: 0.6 }), [0, -0.004, 0], undefined, 40);
  const nozzleGeo = new THREE.CylinderGeometry(0.03, 0.036, 0.03, 8), nozzlePts = [];
  const ringN = [[0, 1], [0.14, 6], [0.28, 11], [0.41, 16]];
  ringN.forEach(([rad, n]) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + rad * 3; nozzlePts.push([Math.cos(a) * rad, Math.sin(a) * rad]); } });
  const nozzles = new THREE.InstancedMesh(nozzleGeo, rubber(0x7e8e9a, { rough: 0.7 }), nozzlePts.length);
  const dum = new THREE.Object3D();
  nozzlePts.forEach(([x, z], i) => { dum.position.set(x, -0.012, z); dum.updateMatrix(); nozzles.setMatrixAt(i, dum.matrix); });
  sh.add(nozzles);

  // streams of clear refractive water (single merged mesh with scrolling alpha + Fresnel-like specular/iridescence; zero multi-pass cost)
  const streamMat = mat(0xeaf6fc, { rough: 0.02, clearcoat: 1, ccRough: 0.01, ior: 1.333, opacity: 0.38, transparent: true, depthWrite: false, alphaMap: waterDashes(), envI: 3.6, side: THREE.DoubleSide });
  streamMat.iridescence = 0.22; streamMat.iridescenceIOR = 1.33; streamMat.reflectivity = 1.0;
  const sGeos = nozzlePts.map(([x, z], i) => {
    const ex = (0.2 + x * 0.55), ez = -0.12 + z * 0.5 + 0.12, ey = 3.82 - 0.55 * (ex * ex / 0.9 + (ez + 0.1) * (ez + 0.1));
    return cylBetweenGeo([0.2 + x, 4.53, -0.12 + z], [ex, ey, ez], 0.011 + (i % 3) * 0.002);
  });
  const streams = new THREE.Mesh(mergeGeometries(sGeos), streamMat); group.add(streams);
  const dropGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const dropMat = mat(0xf0f9fd, { rough: 0.01, clearcoat: 1, ccRough: 0.01, ior: 1.333, opacity: 0.42, transparent: true, depthWrite: false, envI: 4.0 });
  dropMat.iridescence = 0.25; dropMat.iridescenceIOR = 1.33; dropMat.reflectivity = 1.0;
  const NDROP = 80, drops = new THREE.InstancedMesh(dropGeo, dropMat, NDROP); drops.frustumCulled = false; group.add(drops);
  const dinfo = Array.from({ length: NDROP }, (_, i) => {
    const a = rnd(i + 3) * TAU, rad = Math.sqrt(rnd(i + 70)) * 0.95;
    return { x: Math.cos(a) * rad * 0.9, z: Math.sin(a) * rad * 0.95 - 0.1, y0: 2.1 + rnd(i + 5) * 1.1 - rad * 0.35, ph: rnd(i + 200), sp: 0.8 + rnd(i + 11) * 0.6 };
  });

  // foam clumps on the hair
  const foamMat = mat(0xffffff, { rough: 0.32, sheen: 0.6, sheenColor: 0xdfeeff, clearcoat: 0.7, ccRough: 0.25 });
  foamMat.iridescence = 0.35; foamMat.iridescenceIOR = 1.25;
  const foamGeos = [foamClump(0.24, 1), foamClump(0.2, 2), foamClump(0.28, 3), foamClump(0.22, 4)];
  const foam = [];
  const NF = 40, foamGroup = grp(head);
  {
    // candidate scalp spots that the camera can see, sorted so foam grows from the hairline backwards
    const camDir = new THREE.Vector3(0, 0.2, 0.98).normalize(), cands = [], nv = new THREE.Vector3();
    for (let i = 0; i < 900; i++) {
      const yy = 1 - (i + 0.5) / 900 * 1.7 + 0.0, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), a = i * 2.399963;
      const dir = new THREE.Vector3(Math.cos(a) * rad, yy, Math.sin(a) * rad);
      const phi = Math.atan2(dir.x, dir.z), theta = Math.acos(clamp(dir.y, -1, 1)), hair = 1.05 + (1 - Math.cos(phi)) / 2;
      if (theta > hair - 0.15) continue;
      nv.copy(dir).applyQuaternion(hq);
      const vis = nv.dot(camDir);
      if (vis < 0.12) continue;
      cands.push({ dir: dir.clone(), score: vis + rnd(i) * 0.5 });
    }
    cands.sort((u, v) => v.score - u.score);
    const chosen = [], minD = 0.42;
    for (const c of cands) { if (chosen.length >= NF) break; if (chosen.every(o => o.dir.distanceTo(c.dir) > minD * 0.6)) chosen.push(c); }
    chosen.sort((u, v) => v.dir.y - u.dir.y);
    chosen.forEach(({ dir }, i) => {
      const m = new THREE.Mesh(foamGeos[i % 4], foamMat); m.castShadow = true;
      m.position.set(dir.x * HEAD_RADII[0] * 1.07, dir.y * HEAD_RADII[1] * 1.06, dir.z * HEAD_RADII[2] * 1.07);
      m.scale.setScalar(0.85 + rnd(i + 9) * 0.6); m.rotation.set(rnd(i) * 3, rnd(i + 2) * 3, 0);
      foamGroup.add(m); foam.push(m);
    });
  }
  const nFoam = foam.length;

  // thermometer on a weighted holder + steam wisps
  roundedBox(group, 0.8, 0.4, 0.55, 0.12, rubber(0x2c2f33, { rough: 0.7 }), [3.5, 0.2, 0.9]);
  const thermo = makeThermometer({ height: 2.3 }); thermo.position.set(3.5, 0.55, 0.9); group.add(thermo);
  const label = makeLabel('', { width: 1.6 }); label.position.set(3.5, 3.75, 0.9); group.add(label);
  const steam = []; const steamTex = softTexture();
  for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0, color: 0xffffff })); sp.userData.o = i; group.add(sp); steam.push(sp); }

  // shampoo pump bottle, conditioner and spare towels
  const mk = (x, z, col, name, h = 1.35) => {
    const g = grp(group, [x, 0, z]);
    lathe(g, [[0.001, 0], [0.4, 0.0], [0.46, 0.06], [0.47, 0.3], [0.47, h - 0.3], [0.38, h - 0.1], [0.2, h + 0.1], [0.17, h + 0.22]], plastic(col, { rough: 0.25, clearcoat: 0.9 }), [0, 0, 0], undefined, 44);
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.475, h * 0.5, 40, 1, true, -1.3, 2.6), new THREE.MeshPhysicalMaterial({ map: labelTexture([name, 'for all hair types'], { bg: '#ffffff', accent: '#2f6f8a' }), roughness: 0.4, clearcoat: 0.4, side: THREE.DoubleSide }));
    lab.position.y = h * 0.45; g.add(lab);
    add(g, knurledGeometry(0.2, 0.22, 30, 0.05), M.whitePlastic, [0, h + 0.2, 0]);
    cylinder(g, 0.045, 0.05, 0.28, M.whitePlastic, [0, h + 0.56, 0], undefined, 14);
    roundedBox(g, 0.5, 0.17, 0.22, 0.07, M.whitePlastic, [0.12, h + 0.72, 0]);
    cylinder(g, 0.05, 0.06, 0.2, M.whitePlastic, [0.38, h + 0.7, 0], [0, 0, Math.PI / 2], 14);
    return g;
  };
  mk(-3.6, 1.2, 0xe9dfc8, 'SHAMPOO'); mk(-2.95, 1.6, 0xd7dcec, 'CONDITIONER', 1.2);
  const tcol = [0xf4efe6, 0xdfe7ec, 0xf4efe6];
  tcol.forEach((c, i) => makeTowel(group, 1.5, 0.22, 1.0, c, [-3.5 + (i % 2) * 0.03, 0.11 + i * 0.22, -1.3], [0, 0.12 * (i - 1), 0]));

  const cold = new THREE.Color(0x4aa3df), skinBase = new THREE.Color(0xe8b99a), skinHot = new THREE.Color(0xd8503c), tint = new THREE.Color();
  let waterKey = '';
  return {
    group,
    apply(st, s, t) {
      const T = st.x, k = clamp((T - 20) / 30);
      const wk = String(T);
      if (wk !== waterKey) {
        waterKey = wk;
        // Keep water crystal-clear (imperceptible shift from cool-clear to warm-clear; thermometer + steam show temperature)
        const c = colorAt(['#dcf3fc', '#eaf6fc', '#f4fafd'], k);
        streamMat.color.copy(c); dropMat.color.copy(c);
        poolMat.color.copy(colorAt(['#cdeaf6', '#d8eff8', '#e2f2f8'], k));
        thermo.userData.set((T - 15) / 40);
      }
      const on = s > 0.2;
      streams.visible = on; drops.visible = on; poolMat.opacity = on ? 0.44 : 0.0;
      waterTex.offset.y = -t * 1.6;
      if (on) {
        for (let i = 0; i < NDROP; i++) {
          const d = dinfo[i], f = (t * d.sp * 0.55 + d.ph) % 1, y = d.y0 - (d.y0 - 1.05) * f * f;
          dum.position.set(d.x * (1 + f * 0.1), y, d.z); dum.scale.set(1, 1 + f * 2.4, 1); dum.updateMatrix(); drops.setMatrixAt(i, dum.matrix);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      const n = Math.round(nFoam * clamp(st.r.value / 100) * smoothstep((s - 0.6) / 0.4));
      foam.forEach((f, i) => { f.visible = i < n; });
      hd.tint(tint.copy(skinBase).lerp(skinHot, clamp((T - 38) / 12) * s));
      label.userData.setText(`${T} °C`);
      steam.forEach((sp, i) => {
        const f = (t * 0.28 + i / steam.length) % 1, show = T > 42 && s > 0.2;
        sp.visible = show;
        if (!show) return;
        const a = i * 2.4;
        sp.position.set(Math.cos(a) * (0.9 + f * 0.4), 1.5 + f * 2.7, Math.sin(a) * 0.7 + 0.1);
        sp.scale.setScalar(0.5 + f * 1.1); sp.material.opacity = 0.32 * Math.sin(f * Math.PI) * clamp((T - 42) / 5);
      });
    },
  };
}

// ─────────────────────────────────────────── Cutting: elevation and layers
function protractorTexture() {
  return canvasTexture(1024, 1024, (ctx, W) => {
    const c = W / 2, R = W / 2;
    ctx.clearRect(0, 0, W, W);
    ctx.strokeStyle = '#1b1d20'; ctx.fillStyle = '#1b1d20'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const pt = (deg, r) => [c + Math.cos(deg * Math.PI / 180) * R * r, c - Math.sin(deg * Math.PI / 180) * R * r];
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c, c, R * 0.985, 0, -Math.PI / 2, true); ctx.stroke();
    ctx.beginPath(); ctx.arc(c, c, R * 0.62, 0, -Math.PI / 2, true); ctx.stroke();
    for (let d = 0; d <= 90; d++) {
      const major = d % 10 === 0, mid = d % 5 === 0, [x1, y1] = pt(d, 0.985), [x2, y2] = pt(d, major ? 0.88 : mid ? 0.92 : 0.95);
      ctx.lineWidth = major ? 5 : mid ? 3.5 : 2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (major) { ctx.font = 'bold 40px system-ui, sans-serif'; const [tx, ty] = pt(d, 0.8); ctx.fillText(String(d), tx, ty); }
    }
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + R * 0.62, c); ctx.moveTo(c, c); ctx.lineTo(c, c - R * 0.62); ctx.stroke();
    ctx.font = 'bold 34px system-ui, sans-serif'; const [lx, ly] = pt(45, 0.45); ctx.fillText('ELEVATION', lx, ly);
  }, { aniso: 8 });
}

export function buildCut() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4 });
  const M = baseMats(), cy = 2.35;

  // training head on a weighted stand, facing +x so the fan of locks is seen in profile
  const hd = makeHead({ skin: 0xe6b595, hair: { color: HAIR, length: 0.14, count: 1500, part: 5, radius: 0.0085, seed: 12 } });
  const head = hd.group; head.position.set(0, cy, 0); head.rotation.y = Math.PI / 2; group.add(head);
  lathe(group, [[0.001, 0.0], [1.0, 0.0], [1.02, 0.06], [0.95, 0.14], [0.5, 0.2], [0.2, 0.22]], M.blackRubber, [-0.05, 0, 0], undefined, 48);
  cylinder(group, 0.1, 0.1, 0.5, M.polished, [-0.05, 0.42, 0], undefined, 20);
  lathe(group, [[0.001, 0.0], [0.5, 0.0], [0.52, 0.04], [0.52, 0.18], [0.46, 0.22], [0.001, 0.22]], metalMat(0x25272a, { rough: 0.35 }), [-0.05, 0.18, 0], undefined, 36);
  cylinder(group, 0.5, 0.46, 0.14, M.blackPlastic, [-0.05, 0.32, 0], undefined, 36);

  // elevation fan of hair locks (each lock = ~40 fine fibres, scaled along its own axis)
  const N = 9, lockMat = hairMat(HAIR, { rough: 0.3, clearcoat: 0.5 });
  const unit = [0, 0.2, 0.4, 0.6, 0.8, 1.0].map(u => [0, u, 0]);
  const locks = [];
  for (let i = 0; i < N; i++) {
    const alpha = ((90 + i * (105 / (N - 1))) * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(alpha), Math.sin(alpha), 0);
    const root = new THREE.Vector3(Math.cos(alpha) * 0.99, cy + Math.sin(alpha) * 1.12, 0);
    const row = [];
    [-0.36, -0.12, 0.12, 0.36].forEach((z, j) => {
      const m = lockMesh(unit, { count: 40, spreadRoot: 0.075, spreadTip: 0.11, wave: 0.02, seed: i * 7 + j + 1, radius: 0.0105, radial: 3, taper: 0.35, shade: 0.16 }, lockMat);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.set(root.x, root.y, z); group.add(m); row.push(m);
    });
    locks.push({ root, dir, row });
  }
  // guide line connecting the lock tips
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const guide = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xe3a53f })); guide.frustumCulled = false; group.add(guide);

  // professional shears, animated open/close at the shortest lock
  const sc = makeScissors({ scale: 1.15 });
  const scHolder = grp(group); scHolder.add(sc.group); sc.group.rotation.set(1.0, Math.PI, 0);

  // acrylic protractor on its own stand
  const ps = grp(group, [2.85, 0, 0.0]);
  lathe(ps, [[0.001, 0.0], [0.6, 0.0], [0.62, 0.05], [0.5, 0.12], [0.12, 0.14]], M.blackRubber, [0, 0, 0], undefined, 36);
  cylinder(ps, 0.07, 0.07, 1.1, M.polished, [0, 0.65, -0.05], undefined, 16);
  const proto = grp(ps, [0, 1.2, 0]);
  const qs = new THREE.Shape(); qs.moveTo(0, 0); qs.lineTo(1.6, 0); qs.absarc(0, 0, 1.6, 0, Math.PI / 2, false); qs.lineTo(0, 0);
  noShadow(add(proto, extrude(qs, 0.03, 0.006, 48), glass({ color: 0xe6f1f6, opacity: 0.22, rough: 0.05 })));
  const decalMat = new THREE.MeshPhysicalMaterial({ map: protractorTexture(), transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  noShadow(add(proto, new THREE.CircleGeometry(1.6, 64, 0, Math.PI / 2), decalMat, [0, 0, 0.025]));
  cylinder(proto, 0.07, 0.07, 0.14, M.polished, [0, 0, 0.03], [Math.PI / 2, 0, 0], 16);
  const sectorMat = new THREE.MeshBasicMaterial({ color: 0xa8402b, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const sector = noShadow(add(proto, new THREE.CircleGeometry(1.2, 40, 0, 0.5), sectorMat, [0, 0, 0.032]));
  const armPivot = grp(proto, [0, 0, 0.06]);
  roundedBox(armPivot, 1.65, 0.05, 0.02, 0.01, metalMat(0xb83b2c, { rough: 0.25, clearcoat: 0.8 }), [0.82, 0, 0]);
  const protoLabel = makeLabel('', { width: 1.8 }); protoLabel.position.set(3.85, 3.55, 0); group.add(protoLabel);
  const diffLabel = makeLabel('', { width: 2.9 }); diffLabel.position.set(0.4, 5.15, 0); group.add(diffLabel);

  // bench props: cutting comb, sectioning clips, water spray, cape
  makeComb(group, { pos: [-1.4, 0, 1.55], rot: [0, 0.25, 0], len: 2.2 });
  makeClip(group, { pos: [0.2, 0.0, 1.2], rot: [0, 0.6, 0] }); makeClip(group, { pos: [0.75, 0.0, 1.45], rot: [0, -0.4, 0], color: 0xb23a48 });
  makeClip(group, { pos: [1.2, 0.0, 1.0], rot: [0, 1.0, 0], color: 0x2a2a2e });
  sprayBottle(group, { pos: [-3.4, 0, 0.9], s: 1.0, label: ['WATER', 'fine mist'] });
  const pad = roundedBox(group, 2.2, 0.06, 0.6, 0.03, mat(0x1c1c1e, { rough: 0.9 }), [-1.5, 0.03, 1.55], [0, 0.25, 0]); void pad;

  let key = '';
  const tips = new Float32Array(N * 3), tmpA = new THREE.Vector3();
  return {
    group,
    apply({ x, r }, s, t) {
      const theta = (x * Math.PI) / 180, base = 0.9, span = 1.8 * Math.sin(theta) * (0.15 + 0.85 * s);
      locks.forEach((sd, i) => {
        const len = base + span * (i / (N - 1));
        sd.row.forEach(m => { m.scale.y = len; });
        tmpA.copy(sd.root).addScaledVector(sd.dir, len);
        tips[i * 3] = tmpA.x; tips[i * 3 + 1] = tmpA.y; tips[i * 3 + 2] = 0.58;
      });
      guide.geometry.attributes.position.array.set(tips); guide.geometry.attributes.position.needsUpdate = true;
      const first = locks[0], tip = first.root.clone().addScaledVector(first.dir, base);
      scHolder.position.set(tip.x + 0.05, tip.y + 0.02, 0.1);
      sc.setOpen(0.1 + (s > 0.05 ? 0.2 * (0.5 + 0.5 * Math.sin(t * 6)) : 0.02));
      const k = String(x);
      if (k !== key) { key = k; replaceGeometry(sector, new THREE.CircleGeometry(1.2, 40, 0, Math.max(0.001, theta))); }
      armPivot.rotation.z = theta;
      protoLabel.userData.setText(`Elevation ${x}°`);
      diffLabel.userData.setText(s < 0.1 ? 'Guide length set' : `Layer difference ${(r.value * s).toFixed(1)} cm`);
    },
  };
}
// ─────────────────────────────────────────── Style & finish: heated tool
export function buildStyle() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  const M = baseMats();

  // Ribbed silicone heat-protection mat on the bench
  const matBase = roundedBox(group, 5.4, 0.10, 2.35, 0.04, rubber(0x282628, { rough: 0.9 }), [0, 0.05, 0.05]);
  matBase.receiveShadow = true;
  const ribs = [];
  for (let i = -9; i <= 9; i++) ribs.push([0.06, 0.025, 2.05, i * 0.25, 0.108, 0.05]);
  add(group, mergedBoxes(ribs), rubber(0x363438, { rough: 0.88 }));

  // Professional ceramic-barrel curling tong resting above the heat mat
  const tong = grp(group, [-0.25, 2.1, 0]);
  const barrelMat = mat(0x745f57, { metal: 0.38, rough: 0.22, clearcoat: 0.9, ccRough: 0.08 });
  cylinder(tong, 0.44, 0.44, 3.15, barrelMat, [0.15, 0, 0], [0, 0, Math.PI / 2], 44);
  // Cool-tip insulated nose cap
  lathe(tong, [[0.44, 0], [0.43, 0.12], [0.36, 0.24], [0.18, 0.34], [0.001, 0.36]], M.blackRubber, [1.72, 0, 0], [0, 0, -Math.PI / 2], 36, true);
  // Chrome collar & heat-guard ring
  cylinder(tong, 0.47, 0.46, 0.16, M.polished, [-1.45, 0, 0], [0, 0, Math.PI / 2], 40);
  // Spring-loaded chrome styling clamp along the lower-front side of the barrel
  const clampBar = roundedBox(tong, 2.75, 0.10, 0.26, 0.04, M.polished, [0.12, -0.50, 0.10]);
  clampBar.rotation.x = 0.22;
  roundedBox(tong, 0.55, 0.14, 0.28, 0.05, M.blackRubber, [-1.48, -0.52, 0.14], [0.22, 0, 0.25]); // thumb lever
  cylinder(tong, 0.04, 0.04, 0.32, M.steelDark, [-1.20, -0.46, 0.12], [Math.PI / 2, 0, 0], 12);     // hinge pin
  // Sculpted ergonomic matte-black handle
  lathe(tong, [[0.36, 0], [0.42, 0.18], [0.39, 0.65], [0.35, 1.35], [0.38, 1.85], [0.32, 2.1], [0.18, 2.2]], M.blackRubber, [-1.52, 0, 0], [0, 0, Math.PI / 2], 36, true);
  // Silver accent ring & glowing LED status indicator on handle
  cylinder(tong, 0.415, 0.415, 0.05, M.polished, [-2.15, 0, 0], [0, 0, Math.PI / 2], 32);
  const ledMat = mat(0xff5522, { emissive: 0xff4411, ei: 1.4, rough: 0.2 });
  sphere(tong, 0.055, ledMat, [-2.42, 0.34, 0.14], [1, 0.5, 1], 14);
  // Swivel cord boot & power cable draping cleanly onto the bench
  cylinder(tong, 0.13, 0.18, 0.38, M.blackPlastic, [-3.72, 0, 0], [0, 0, Math.PI / 2], 20);
  tube(group, [[-4.15, 2.1, 0], [-4.55, 1.55, -0.3], [-4.35, 0.55, -0.95], [-3.5, 0.12, -1.45], [-2.2, 0.08, -1.65]], 0.048, M.blackRubber, 44, 10);

  // Heat-protectant spray bottle on left-front & brass sectioning clip on right-front
  const spray = grp(group, [-3.4, 0, 1.2], [0, 0.45, 0]);
  lathe(spray, [[0.001, 0], [0.34, 0.01], [0.37, 0.08], [0.37, 1.15], [0.32, 1.32], [0.16, 1.44], [0.16, 1.6]], plastic(0x283038, { rough: 0.22, clearcoat: 0.8 }), [0, 0, 0], undefined, 40);
  const sprayLab = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.65, 36, 1, true, -1.15, 2.3), mat(0xffffff, { map: labelTexture(['HEAT SHIELD', '230 °C Protect'], { bg: '#20262c', fg: '#f6efe7', accent: '#d1704b' }), rough: 0.4 }));
  sprayLab.position.y = 0.65; spray.add(sprayLab);
  cylinder(spray, 0.17, 0.17, 0.26, M.polished, [0, 1.72, 0], undefined, 24);
  cylinder(spray, 0.14, 0.14, 0.18, M.blackPlastic, [0, 1.92, 0], undefined, 24);

  // Multi-strand hair ribbon passing smoothly across the heated barrel
  const strandMat = hairMat(HAIR, { rough: 0.30, clearcoat: 0.55, ccRough: 0.22 });
  const hairMesh = new THREE.Mesh(new THREE.BufferGeometry(), strandMat);
  hairMesh.castShadow = true; hairMesh.receiveShadow = true;
  group.add(hairMesh);

  // Soft rising heat-shimmer wisps
  const haze = Array.from({ length: 6 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xffa85a, transparent: true, opacity: 0.28, depthWrite: false }));
    sp.scale.set(0.9, 0.9, 1); group.add(sp); return sp;
  });

  const gauge = makeGauge({ radius: 0.72 }); gauge.position.set(3.45, 2.85, 0.65); group.add(gauge);
  roundedBox(group, 0.26, 2.15, 0.22, 0.04, M.steelDark, [3.45, 1.07, 0.52]);
  roundedBox(group, 1.0, 0.10, 0.8, 0.04, M.steelDark, [3.45, 0.05, 0.52]);
  const label = makeLabel('', { width: 1.8 }); label.position.set(3.45, 3.95, 0.65); group.add(label);
  const label2 = makeLabel('', { width: 3.1 }); label2.position.set(-0.2, 4.45, 0); group.add(label2);

  const straight = new THREE.Color(HAIR), burnt = new THREE.Color(0x281911);
  let key = '';
  const rSeed = 41;
  return {
    group,
    apply({ x, r }, s, t) {
      const hold = (1 - Math.exp(-(x - 80) / 55)), risk = r.value / 100;
      const heat = clamp((x - 100) / 130);
      barrelMat.color.copy(colorAt(['#745f57', '#b64b35', '#e86f28'], heat));
      barrelMat.emissive.copy(colorAt(['#000000', '#7a1c0e', '#ff5a10'], heat));
      barrelMat.emissiveIntensity = 0.75 * (0.15 + 0.85 * s);
      ledMat.emissive.copy(colorAt(['#33a86b', '#f2a52a', '#ff2e1a'], heat));
      gauge.userData.set(heat);
      label.userData.setText(`${x} °C`);
      label2.userData.setText(s < 0.1 ? 'Heat protection applied' : `Hold ${(hold * 100 * s).toFixed(0)} %  ·  Damage risk ${(r.value * s).toFixed(0)}`);
      const wave = (1 - hold * s) * 0.52 + 0.015;
      const k = `${x}|${s.toFixed(2)}`;
      if (k !== key) {
        key = k;
        const rr = rng(rSeed), strands = [];
        for (let i = 0; i < 48; i++) {
          const z = lerp(-0.62, 0.62, i / 47) + (rr() - 0.5) * 0.03;
          const ph = rr() * TAU, dz = (rr() - 0.5) * 0.05;
          const pts = [];
          for (let j = 0; j <= 16; j++) {
            const u = j / 16;
            const px = lerp(-3.2, 3.1, u);
            let py;
            if (px < -0.9) py = 2.6 + (px + 0.9) * -0.45 + Math.sin(u * 10 + ph) * 0.04;
            else if (px < 0.95) py = 2.58 + Math.cos((px / 0.95) * Math.PI * 0.5) * 0.04;
            else {
              const d = px - 0.95;
              py = 2.55 - d * 0.62 + wave * Math.sin(d * 3.8 + ph * 0.45) * 0.42;
            }
            pts.push([px, py + (rr() - 0.5) * 0.014, z + dz * u]);
          }
          strands.push(pts);
        }
        replaceGeometry(hairMesh, hairGeometry(strands, { radius: 0.0095, radial: 3, taper: 0.45, shade: 0.14, seed: rSeed }));
      }
      strandMat.color.copy(straight).lerp(burnt, risk * s * 0.72);
      haze.forEach((sp, i) => {
        const f = (t * 0.45 + i / 6) % 1;
        sp.visible = x > 140 && s > 0.2;
        sp.position.set(-1.1 + (i % 3) * 1.05 + Math.sin(t * 1.5 + i) * 0.08, 2.65 + f * 1.35, (i % 2 ? 0.15 : -0.15));
        sp.material.opacity = 0.26 * Math.sin(f * Math.PI) * heat;
        const sc = 0.55 + f * 0.65; sp.scale.set(sc, sc, 1);
      });
    },
  };
}

// ─────────────────────────────────────────── Colour chart (levels 1–10) helper: hanging hair tresses
function hairTressMesh(colourHex, { width = 0.36, length = 1.05, count = 44, seed = 7, flat = false } = {}) {
  const rr = rng(seed), strands = [];
  for (let i = 0; i < count; i++) {
    const ox = lerp(-width / 2, width / 2, i / (count - 1)) + (rr() - 0.5) * 0.015;
    const oz = (rr() - 0.5) * (flat ? 0.03 : 0.07), ph = rr() * TAU, wv = 0.014 * (0.4 + rr());
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      if (flat) pts.push([ox * (1 - 0.12 * u) + Math.sin(u * 5 + ph) * wv, 0.025 + Math.sin(u * Math.PI) * 0.015, lerp(-length / 2, length / 2, u)]);
      else pts.push([ox * (1 - 0.15 * u) + Math.sin(u * 5 + ph) * wv, -u * length, oz * (1 - 0.3 * u) + Math.cos(u * 4 + ph) * wv * 0.5]);
    }
    strands.push(pts);
  }
  const m = new THREE.Mesh(hairGeometry(strands, { radius: 0.011, radial: 3, taper: 0.35, shade: 0.10, seed }), hairMat(colourHex));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function levelChart(group, startLevel) {
  const M = baseMats();
  const yRail = 2.72;
  // Brushed aluminium & walnut swatch display stand
  roundedBox(group, 6.45, 0.14, 0.52, 0.04, woodMat(0xffffff, { light: '#7b583a', dark: '#4f3520' }), [levelX(5.5), 0.07, -0.35]);
  for (const sx of [levelX(0.65), levelX(10.35)]) {
    cylinder(group, 0.055, 0.065, yRail, M.steel, [sx, yRail / 2, -0.35], undefined, 20);
    cylinder(group, 0.13, 0.15, 0.06, M.polished, [sx, 0.14, -0.35], undefined, 20);
  }
  cylinder(group, 0.048, 0.048, 6.3, M.polished, [levelX(5.5), yRail, -0.35], [0, 0, Math.PI / 2], 24);
  roundedBox(group, 6.2, 0.24, 0.06, 0.02, plastic(0x23201e, { rough: 0.45 }), [levelX(5.5), yRail - 0.18, -0.35]);

  // 10 real hanging hair tresses with numbered metallic ferrule tabs
  LEVEL_COLOURS.forEach((col, i) => {
    const x = levelX(i + 1);
    const holder = grp(group, [x, yRail - 0.24, -0.32]);
    // Numbered tab
    const tabTex = canvasTexture(128, 128, (ctx) => {
      ctx.fillStyle = '#25211f'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#c8b39a'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 116, 116);
      ctx.fillStyle = '#fff9f0'; ctx.font = 'bold 68px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 64, 68);
    });
    add(holder, slabGeometry(0.42, 0.28, 0.10, 0.02), mat(0xffffff, { map: tabTex, rough: 0.35 }), [0, 0.02, 0]);
    const tress = hairTressMesh(col, { width: 0.38, length: 1.92, count: 46, seed: 10 + i });
    tress.position.set(0, -0.10, 0.01);
    holder.add(tress);
  });

  // Start & target pointer markers sliding along the rail
  const startMark = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 18), plastic(0x2867a8, { rough: 0.25 }));
  startMark.rotation.x = Math.PI; startMark.position.set(levelX(startLevel), yRail + 0.26, -0.32); group.add(startMark);
  const goalMark = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 18), plastic(0xb03d2a, { rough: 0.25 }));
  goalMark.rotation.x = Math.PI; goalMark.position.set(levelX(startLevel), yRail + 0.26, -0.32); group.add(goalMark);
  const bar = roundedBox(group, 1, 0.07, 0.08, 0.02, plastic(0xb03d2a, { rough: 0.25 }), [0, yRail + 0.10, -0.32]);
  const startLab = makeLabel(`Start ${startLevel}`, { width: 1.05, font: 'bold 48px system-ui' });
  startLab.position.set(levelX(startLevel), yRail + 0.68, -0.32); group.add(startLab);

  return {
    set(level) {
      const x0 = levelX(startLevel), x1 = levelX(level), w = Math.max(0.01, Math.abs(x1 - x0));
      goalMark.position.x = x1;
      bar.scale.x = w; bar.position.x = (x0 + x1) / 2;
    },
  };
}

// Crinkled silver foil sheet (grid plane with deterministic micro-crinkles)
function foilSheet(parent, w, d, pos, seed = 9) {
  const g = new THREE.PlaneGeometry(w, d, 24, 16); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, rr = rng(seed);
  for (let i = 0; i < p.count; i++) p.setY(i, 0.012 + (rr() - 0.5) * 0.022 + Math.sin(p.getX(i) * 5 + p.getZ(i) * 4) * 0.008);
  g.computeVertexNormals();
  return add(parent, g, metalMat(0xdce1e5, { rough: 0.24, envI: 1.5, side: THREE.DoubleSide }), pos);
}

// ─────────────────────────────────────────── Colour: developer strength
export function buildColour() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 5 });
  const M = baseMats();
  const chart = levelChart(group, HAIR_LIFT_START);

  // Salon ceramic/matte-black tint mixing bowl with glossy cream & tint brush
  const bowlPos = [-2.55, 0, 1.38];
  lathe(group, vesselProfile([[0.001, 0], [0.46, 0.01], [0.54, 0.06], [0.68, 0.42], [0.72, 0.50]], 0.045), plastic(0x222022, { rough: 0.26, clearcoat: 0.7 }), bowlPos, undefined, 48);
  const mixMat = mat(0x7c4a3d, { rough: 0.16, clearcoat: 0.85, ccRough: 0.12 });
  lathe(group, [[0.001, 0.34], [0.22, 0.36], [0.44, 0.34], [0.59, 0.32], [0.59, 0.26]], mixMat, bowlPos, undefined, 40, true);
  // Tint brush resting across bowl rim
  const brush = grp(group, [-2.55, 0.54, 1.38], [0, 0.35, -0.18]);
  lathe(brush, [[0.001, -0.85], [0.022, -0.7], [0.055, -0.1], [0.068, 0.45], [0.06, 0.55]], M.blackPlastic, [0, 0, 0], [0, 0, -Math.PI / 2], 16);
  roundedBox(brush, 0.14, 0.09, 0.36, 0.02, M.polished, [0.58, 0, 0]);
  const bristles = [];
  for (let i = -5; i <= 5; i++) bristles.push([0.32, 0.06, 0.022, 0.78, 0, i * 0.03]);
  add(brush, mergedBoxes(bristles), plastic(0x252325, { rough: 0.7 }));

  // Crimped aluminium colour tube lying beside the bowl
  const tubeGrp = grp(group, [-1.1, 0.18, 1.55], [0, -0.25, 0]);
  const tubeTex = labelTexture(['PERMANENT', '60 mL · 1:1'], { bg: '#7d2842', fg: '#fff7f2', accent: '#d8b48a' });
  cylinder(tubeGrp, 0.18, 0.18, 1.12, mat(0xffffff, { metal: 0.55, rough: 0.28, map: tubeTex }), [0, 0, 0], [0, 0, Math.PI / 2], 32);
  roundedBox(tubeGrp, 0.16, 0.03, 0.36, 0.01, metalMat(0xc8ccd0, { rough: 0.28 }), [-0.62, 0, 0]); // crimped end
  cylinder(tubeGrp, 0.11, 0.175, 0.12, metalMat(0xd6dadf, { rough: 0.22 }), [0.62, 0, 0], [0, 0, Math.PI / 2], 24);
  add(tubeGrp, knurledGeometry(0.11, 0.22, 18, 0.08), M.blackPlastic, [0.78, 0, 0], [0, 0, -Math.PI / 2]);

  // HDPE Salon Developer bottle with printed label and applicator nozzle
  const devGrp = grp(group, [0.55, 0, 1.38]);
  lathe(devGrp, [[0.001, 0], [0.36, 0.01], [0.41, 0.08], [0.41, 1.05], [0.35, 1.25], [0.16, 1.36], [0.16, 1.48]], plastic(0xf5f4f0, { rough: 0.36, clearcoat: 0.35 }), [0, 0, 0], undefined, 48);
  const devLabTex = labelTexture(['DEVELOPER', 'Hydrogen Peroxide'], { bg: '#faf8f4', fg: '#1f2328', accent: '#2867a8' });
  const devWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.415, 0.68, 40, 1, true, -1.25, 2.5), mat(0xffffff, { map: devLabTex, rough: 0.42 }));
  devWrap.position.y = 0.58; devGrp.add(devWrap);
  lathe(devGrp, [[0.18, 1.46], [0.18, 1.64], [0.06, 1.88], [0.045, 1.92], [0.001, 1.92]], M.blackPlastic, [0, 0, 0], undefined, 28);
  const devLabel = makeLabel('', { width: 1.9 }); devLabel.position.set(0.55, 0.22, 2.25); group.add(devLabel);

  // Crinkled foil sheet with a real multi-strand lifted hair swatch on the right
  foilSheet(group, 1.65, 1.05, [2.65, 0.01, 1.45], 14);
  const foilTress = hairTressMesh(LEVEL_COLOURS[HAIR_LIFT_START - 1], { width: 0.48, length: 1.25, count: 52, seed: 33, flat: true });
  foilTress.position.set(2.65, 0.04, 1.45); foilTress.rotation.y = Math.PI / 2;
  group.add(foilTress);

  const footLabel = makeLabel('', { width: 2.8 }); footLabel.position.set(0, 4.05, -0.3); group.add(footLabel);
  const mixStart = new THREE.Color(0x6e3d35), mixLight = new THREE.Color(0xb68b7a);
  return {
    group,
    apply({ x, r }, s) {
      const L = HAIR_LIFT_START + (r.targetLevel - HAIR_LIFT_START) * s;
      chart.set(L);
      foilTress.material.color.copy(colorAt(LEVEL_COLOURS, (clamp(L, 1, 10) - 1) / 9));
      mixMat.color.copy(mixStart).lerp(mixLight, x / 40);
      devLabel.userData.setText(`${x} vol · ${r.peroxide.toFixed(1)} % H₂O₂`);
      footLabel.userData.setText(s < 0.1 ? `Starting at level ${HAIR_LIFT_START}` : `Lift ${(r.lift * s).toFixed(1)} → level ${L.toFixed(1)}`);
    },
  };
}

// ─────────────────────────────────────────── Lightening: development time
function timerFaceTex(maxMin = 50) {
  return canvasTexture(512, 512, (ctx) => {
    const cx = 256, cy = 256;
    ctx.fillStyle = '#fbf7f0'; ctx.beginPath(); ctx.arc(cx, cy, 248, 0, TAU); ctx.fill();
    for (let i = 0; i < maxMin; i++) {
      const a = -Math.PI / 2 + (i / maxMin) * TAU, major = i % 5 === 0;
      ctx.strokeStyle = major ? '#25201e' : '#968b80'; ctx.lineWidth = major ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (major ? 196 : 212), cy + Math.sin(a) * (major ? 196 : 212));
      ctx.lineTo(cx + Math.cos(a) * 234, cy + Math.sin(a) * 234); ctx.stroke();
      if (major) {
        ctx.fillStyle = '#25201e'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i === 0 ? maxMin : i), cx + Math.cos(a) * 162, cy + Math.sin(a) * 162);
      }
    }
    ctx.fillStyle = '#8b7d70'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('MINUTES', cx, cy + 72);
  });
}
export function buildLighten() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 5 });
  const M = baseMats();
  const chart = levelChart(group, LIGHTEN_START);

  // Mechanical salon timer on stand (left-front)
  const clock = grp(group, [-3.35, 1.15, 1.35], [0, 0.22, 0]);
  roundedBox(clock, 1.1, 0.14, 0.65, 0.04, M.blackPlastic, [0, -1.08, -0.02]);
  cylinder(clock, 0.86, 0.86, 0.22, M.polished, [0, 0, -0.06], [Math.PI / 2, 0, 0], 48);
  torus(clock, 0.85, 0.045, plastic(0xa8402b, { rough: 0.25 }), [0, 0, 0.04]);
  cylinder(clock, 0.18, 0.16, 0.18, M.polished, [0, 0.94, -0.04], undefined, 24);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.81, 48), new THREE.MeshBasicMaterial({ map: timerFaceTex(50), toneMapped: false }));
  face.position.z = 0.055; clock.add(face);
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(0.68, 2), new THREE.MeshBasicMaterial({ color: 0xc8943a, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  sweep.position.z = 0.065; clock.add(sweep);
  const handPivot = grp(clock, [0, 0, 0.085]);
  box(handPivot, 0.045, 0.68, 0.02, M.blackPlastic, [0, 0.28, 0]);
  sphere(clock, 0.065, M.polished, [0, 0, 0.09], undefined, 16);
  const glassCover = new THREE.Mesh(new THREE.CircleGeometry(0.82, 48), glass({ opacity: 0.12, envI: 3 }));
  glassCover.position.z = 0.105; clock.add(glassCover);
  const clockLab = makeLabel('', { width: 1.35 }); clockLab.position.set(-3.35, 2.45, 1.35); group.add(clockLab);

  // Lightening powder tub beside timer
  const tub = grp(group, [-1.55, 0, 1.45]);
  lathe(tub, [[0.001, 0], [0.46, 0.01], [0.50, 0.06], [0.52, 0.82], [0.49, 0.86]], plastic(0x284e78, { rough: 0.34, clearcoat: 0.4 }), [0, 0, 0], undefined, 40);
  const tubWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.505, 0.48, 36, 1, true, -1.2, 2.4), mat(0xffffff, { map: labelTexture(['LIGHTENER', 'Blue Powder'], { bg: '#f5f8fc', fg: '#1d3554', accent: '#284e78' }), rough: 0.4 }));
  tubWrap.position.y = 0.46; tub.add(tubWrap);
  cylinder(tub, 0.53, 0.53, 0.14, M.whitePlastic, [0, 0.90, 0], undefined, 40);

  // Crinkled foil with multi-strand Level Reached hair tress + ceramic Underlying Pigment swatch dish
  foilSheet(group, 1.5, 1.0, [0.65, 0.01, 1.5], 21);
  const levelTress = hairTressMesh(LEVEL_COLOURS[LIGHTEN_START - 1], { width: 0.45, length: 1.15, count: 48, seed: 55, flat: true });
  levelTress.position.set(0.65, 0.04, 1.5); levelTress.rotation.y = Math.PI / 2;
  group.add(levelTress);

  lathe(group, vesselProfile([[0.001, 0], [0.52, 0.01], [0.60, 0.08], [0.64, 0.24]], 0.05), ceramic(0xf6f2ea), [2.45, 0, 1.5], undefined, 44);
  const pigMat = mat(0x8a2a1a, { rough: 0.22, clearcoat: 0.85, ccRough: 0.14 });
  cylinder(group, 0.54, 0.52, 0.08, pigMat, [2.45, 0.15, 1.5], undefined, 40);

  const swLab = makeLabel('Level reached', { width: 1.45, font: 'bold 38px system-ui' }); swLab.position.set(0.65, 0.65, 2.05); group.add(swLab);
  const pgLab = makeLabel('', { width: 2.0, font: 'bold 36px system-ui' }); pgLab.position.set(2.45, 0.72, 2.05); group.add(pgLab);
  const topLab = makeLabel('', { width: 2.9 }); topLab.position.set(0, 4.05, -0.3); group.add(topLab);

  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      const lvl = LIGHTEN_START + (r.targetLevel - LIGHTEN_START) * s;
      chart.set(lvl);
      levelTress.material.color.copy(colorAt(LEVEL_COLOURS, (clamp(lvl, 1, 10) - 1) / 9));
      pigMat.color.set(r.pigment.colour);
      pgLab.userData.setText(`Pigment: ${r.pigment.name}`);
      const theta = (x / 50) * TAU * Math.max(0.05, s), k = theta.toFixed(2);
      if (k !== key) { key = k; replaceGeometry(sweep, new THREE.CircleGeometry(0.68, 48, Math.PI / 2 - theta, Math.max(0.001, theta))); }
      handPivot.rotation.z = -theta;
      clockLab.userData.setText(`${x} min`);
      topLab.userData.setText(s < 0.1 ? `Starting at level ${LIGHTEN_START}` : `Level ${lvl.toFixed(1)} · lift ${(r.lift * s).toFixed(1)}`);
    },
  };
}

// ─────────────────────────────────────────── Perming: rod diameter
function permRodGeometry(r, len) {
  // Authentic concave salon perm rod profile (flared ends, gently waisted centre)
  const half = len / 2;
  const pts = [
    [0.001, -half], [r * 1.08, -half], [r * 1.12, -half + 0.10], [r * 0.96, -half + 0.18],
    [r * 0.88, -half * 0.4], [r * 0.86, 0], [r * 0.88, half * 0.4],
    [r * 0.96, half - 0.18], [r * 1.12, half - 0.10], [r * 1.08, half], [0.001, half],
  ];
  return latheGeometry(pts, 40, false);
}
export function buildPerm() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  const M = baseMats();

  // Hero perm rod on the left (supported on slim acrylic display cradles)
  const rodMat = plastic(0x3a7bb2, { rough: 0.34, clearcoat: 0.55 });
  const rod = new THREE.Mesh(permRodGeometry(0.3, 3.0), rodMat);
  rod.position.set(-1.85, 2.05, 0.1); rod.rotation.z = Math.PI / 2; rod.castShadow = true; rod.receiveShadow = true; group.add(rod);
  // Rubber retaining band spanning end-to-end across the rod
  const band = new THREE.Mesh(new THREE.BufferGeometry(), rubber(0xe8d5b5, { rough: 0.85 }));
  band.position.set(-1.85, 2.05, 0.1); group.add(band);

  // Translucent white end-paper tucked at the rod centre
  const endPaper = roundedBox(group, 0.55, 0.015, 0.42, 0.005, mat(0xfdfbf7, { rough: 0.85, opacity: 0.72, transparent: true }), [-1.85, 2.42, 0.1], [0.2, 0, 0]);

  // Multi-strand wound hair & relaxed helical curl
  const woundMat = hairMat(HAIR, { rough: 0.28, clearcoat: 0.6 });
  const wound = new THREE.Mesh(new THREE.BufferGeometry(), woundMat); wound.castShadow = true; group.add(wound);
  const curl = new THREE.Mesh(new THREE.BufferGeometry(), hairMat(HAIR, { rough: 0.32, clearcoat: 0.45 })); curl.castShadow = true; group.add(curl);

  // Neat salon tray & rack of 5 reference concave perm rods (6, 12, 18, 24, 30 mm)
  roundedBox(group, 4.9, 0.12, 1.05, 0.04, plastic(0xf5f1ea, { rough: 0.42 }), [0, 0.06, -1.35]);
  const rackDia = [6, 12, 18, 24, 30];
  const rackColors = [0xd8889a, 0x3a7bb2, 0xe2b85c, 0x8a6ab0, 0x6ea88b];
  const rack = rackDia.map((d, i) => {
    const r = d * 0.0125;
    const m = new THREE.Mesh(permRodGeometry(r, 0.78), plastic(rackColors[i], { rough: 0.35, clearcoat: 0.45 }));
    m.position.set(-1.8 + i * 0.9, 0.14 + r * 1.12, -1.35);
    m.rotation.x = Math.PI / 2; m.castShadow = true; m.receiveShadow = true; group.add(m);
    return m;
  });

  // Salon Perm Lotion & Neutraliser bottles at back-left & back-right
  const makePermBottle = (pos, title, col) => {
    const b = grp(group, pos);
    lathe(b, [[0.001, 0], [0.28, 0.01], [0.32, 0.06], [0.32, 0.92], [0.25, 1.12], [0.12, 1.2], [0.12, 1.3]], plastic(0xf6f4ef, { rough: 0.35 }), [0, 0, 0], undefined, 32);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.56, 32, 1, true, -1.2, 2.4), mat(0xffffff, { map: labelTexture([title, 'Salon Formula'], { bg: '#ffffff', fg: '#262320', accent: col }), rough: 0.45 }));
    wrap.position.y = 0.52; b.add(wrap);
    cylinder(b, 0.13, 0.13, 0.22, plastic(col, { rough: 0.3 }), [0, 1.4, 0], undefined, 20);
  };
  makePermBottle([-3.65, 0, -1.2], 'PERM LOTION', '#7b4a8e');
  makePermBottle([3.65, 0, -1.2], 'NEUTRALISER', '#3a7bb2');

  const lab1 = makeLabel('', { width: 2.1 }); lab1.position.set(-1.85, 3.55, 0.1); group.add(lab1);
  const lab2 = makeLabel('', { width: 2.1 }); lab2.position.set(2.15, 3.55, 0.1); group.add(lab2);
  const lab3 = makeLabel('', { width: 3.3 }); lab3.position.set(0, 0.65, 1.65); group.add(lab3);

  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      const radius = 0.025 * x, k = `${x}|${s.toFixed(2)}`;
      if (k !== key) {
        key = k;
        replaceGeometry(rod, permRodGeometry(radius, 3.0));
        replaceGeometry(band, tubeGeometry([[-1.48, 0, 0], [-1.35, -radius * 1.18, 0.05], [0, -radius * 1.05, 0.08], [1.35, -radius * 1.18, 0.05], [1.48, 0, 0]], 0.024, 32, 6));
        endPaper.position.y = 2.05 + radius + 0.04;
        endPaper.visible = s > 0.15;

        // Multi-strand wound hair helix (18 parallel fine strands)
        const turns = 6, wound01 = Math.max(0.04, s), steps = Math.max(8, Math.round(turns * 14 * wound01));
        const wStrands = [], rr = rng(71);
        for (let si = 0; si < 18; si++) {
          const xOff = lerp(-0.12, 0.12, si / 17), rOff = (rr() - 0.5) * 0.015, pts = [];
          for (let i = 0; i <= steps; i++) {
            const u = i / (turns * 14), a = u * turns * TAU;
            const rad = radius * 0.92 + 0.032 + rOff;
            pts.push([-3.0 + u * 2.3 + xOff, 2.05 + Math.sin(a) * rad, 0.1 + Math.cos(a) * rad]);
          }
          wStrands.push(pts);
        }
        replaceGeometry(wound, hairGeometry(wStrands, { radius: 0.0095, radial: 3, taper: 0.25, shade: 0.14, seed: 71 }));

        // Multi-strand relaxed curl helix (24 fine hairs)
        const cr = 0.0375 * x, cSteps = 64, cStrands = [], rr2 = rng(83);
        for (let si = 0; si < 24; si++) {
          const angOff = (rr2() - 0.5) * 0.24, rOff = (rr2() - 0.5) * 0.06, xOff = (rr2() - 0.5) * 0.08, pts = [];
          for (let i = 0; i <= cSteps; i++) {
            const u = i / cSteps, a = u * 4 * TAU + angOff;
            const rad = Math.max(0.06, cr + rOff);
            pts.push([0.85 + u * 2.55 + xOff, 2.05 + Math.sin(a) * rad, 0.1 + Math.cos(a) * rad]);
          }
          cStrands.push(pts);
        }
        replaceGeometry(curl, hairGeometry(cStrands, { radius: 0.0095, radial: 3, taper: 0.5, shade: 0.15, seed: 83 }));
        curl.visible = s > 0.3;
      }
      const near = rackDia.reduce((best, d, i) => Math.abs(d - x) < Math.abs(rackDia[best] - x) ? i : best, 0);
      rack.forEach((m, i) => { m.material.emissive.set(i === near ? rackColors[i] : 0x000000); m.material.emissiveIntensity = i === near ? 0.35 : 0; m.scale.setScalar(i === near ? 1.12 : 0.96); });
      lab1.userData.setText(`${x} mm rod`);
      lab2.userData.setText(`Curl ≈ ${r.value} mm`);
      lab3.userData.setText(`${r.details[0].value} mm of hair per turn`);
    },
  };
}
