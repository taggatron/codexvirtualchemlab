import { THREE, mat, glassMat, add, box, cylinder, sphere, between, setBetween, tube, tubeGeometry, replaceGeometry, makeLabel, makeGauge, makeThermometer, makePlot, makeHead, colorAt, lerp, clamp, smoothstep } from './scene-kit.js';
import { SKIN_DEPTH, tension, stoneTemperature, stoneWorkingTime, GALVANIC_AREA_CM2 } from './models.js';

const STEEL = 0xa9b3ba, CREAM = 0xf7efe3, SKIN = 0xe8b99a;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const skinColour = depth => colorAt(['#f6dcc8', '#e9bd9a', '#c98f68', '#9a6040', '#6a3f28', '#3d2418'], (clamp(depth, 1, 10) - 1) / 9);
const PH_STOPS = ['#e0302a', '#f08a24', '#f2d22e', '#6bbf45', '#2fa3a0', '#3a62c4', '#6a3fa8'];
const redden = (base, amount) => new THREE.Color(base).lerp(new THREE.Color(0xd23c32), clamp(amount));

function bench(group, w = 9, d = 4.2) { box(group, w, 0.3, d, mat(0xe3d3c6, { rough: 0.8 }), [0, -0.15, 0]); }
function sectorMesh(color) { return new THREE.Mesh(new THREE.CircleGeometry(0.7, 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); }

// ─────────────────────────────────────────── Facial: skin pH
export function buildFacial() {
  const group = new THREE.Group();
  bench(group, 9, 4.6);
  const slab = box(group, 4.2, 0.6, 2.6, mat(SKIN, { rough: 0.7 }), [0, 0.3, 0.3]);
  const mantle = box(group, 4.2, 0.06, 2.6, mat(0x7ccf8a, { rough: 0.2, opacity: 0.75, depthWrite: false }), [0, 0.63, 0.3]);
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 64;
  const c = canvas.getContext('2d'), grad = c.createLinearGradient(0, 0, 512, 0);
  PH_STOPS.forEach((col, i) => grad.addColorStop(i / (PH_STOPS.length - 1), col));
  c.fillStyle = grad; c.fillRect(0, 0, 512, 64);
  c.fillStyle = '#2a2320'; c.font = 'bold 26px system-ui'; c.textAlign = 'center';
  for (let ph = 3; ph <= 11; ph++) c.fillText(String(ph), 14 + ((ph - 3) / 8) * 484, 52);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.62), new THREE.MeshBasicMaterial({ map: tex })); strip.position.set(0, 2.7, -1.6); group.add(strip);
  const phX = ph => -2.5 + ((ph - 3) / 8) * 5;
  const prodMark = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 12), mat(0x2f6fb3)); prodMark.rotation.x = Math.PI; prodMark.position.set(0, 3.25, -1.55); group.add(prodMark);
  const skinMark = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.35, 12), mat(0x2d8a4f)); skinMark.position.set(phX(5.5), 2.22, -1.55); group.add(skinMark);
  const skinLab = makeLabel('Skin 5.5', { width: 1.2, font: 'bold 44px system-ui' }); skinLab.position.set(phX(5.5), 1.85, -1.5); group.add(skinLab);
  const prodLab = makeLabel('', { width: 1.5 }); prodLab.position.set(0, 3.75, -1.5); group.add(prodLab);
  const bottleGlass = cylinder(group, 0.42, 0.42, 1.5, glassMat(0xd8f1f4, 0.3), [3.1, 0.75, 1.2]);
  const liquid = cylinder(group, 0.37, 0.37, 1.1, mat(0xf2d22e, { opacity: 0.9, rough: 0.2 }), [3.1, 0.6, 1.2]);
  cylinder(group, 0.16, 0.22, 0.3, mat(0x2a2320), [3.1, 1.6, 1.2]);
  const pad = cylinder(group, 0.5, 0.5, 0.12, mat(0xffffff, { rough: 0.95 }), [0, 0.74, 0.5]);
  const label = makeLabel('', { width: 3.2 }); label.position.set(0, 1.9, 1.8); group.add(label);
  const base = new THREE.Color(SKIN);
  return {
    group,
    apply({ x, r }, s, t) {
      const dev = r.value, k = clamp((x - 3) / 8);
      prodMark.position.x = phX(x); prodLab.position.x = phX(x); prodLab.userData.setText(`Product pH ${x}`);
      liquid.material.color.copy(colorAt(PH_STOPS, k));
      mantle.material.opacity = 0.75 * (1 - clamp(dev / 4) * s);
      mantle.material.color.set(0x7ccf8a).lerp(new THREE.Color(0xd9a07a), clamp(dev / 4) * s);
      slab.material.color.copy(redden(base, (dev / 5) * s * (dev > 1.5 ? 1 : 0.3)));
      pad.position.x = s > 0.3 ? Math.sin(t * 1.6) * 1.3 : 2.0; pad.position.z = 0.5 + (s > 0.3 ? Math.cos(t * 1.2) * 0.4 : 0.6);
      label.userData.setText(s < 0.1 ? 'Skin pH ≈ 5.5 (acid mantle)' : `${dev.toFixed(2)} pH units from skin`);
    },
  };
}

// ─────────────────────────────────────────── Waxing: temperature
export function buildWax() {
  const group = new THREE.Group();
  bench(group, 9, 4.4);
  box(group, 2.2, 0.35, 2.2, mat(0x3a3330), [-2.3, 0.18, 0]);
  cylinder(group, 1.0, 0.85, 0.9, mat(0xf4f1ec, { rough: 0.3, side: THREE.DoubleSide }), [-2.3, 0.8, 0], undefined, 36, true);
  const waxMat = mat(0xe6a53a, { rough: 0.2, emissive: 0x000000 });
  cylinder(group, 0.9, 0.9, 0.06, waxMat, [-2.3, 1.15, 0], undefined, 36);
  const spatula = box(group, 0.12, 0.05, 1.8, mat(0xcfa97a), [-1.4, 1.45, 0.5], [0.5, 0.3, 0]);
  const thermo = makeThermometer({ height: 2.0 }); thermo.position.set(-4.0, 0.2, 0.8); group.add(thermo);
  const patch = box(group, 3.4, 0.4, 2.4, mat(SKIN, { rough: 0.7 }), [1.7, 0.2, 0]);
  const strip = box(group, 1.6, 0.07, 0.8, waxMat, [1.7, 0.43, 0]);
  const label = makeLabel('', { width: 1.9 }); label.position.set(-4.0, 2.9, 0.8); group.add(label);
  const label2 = makeLabel('', { width: 3.4 }); label2.position.set(1.7, 1.8, 0); group.add(label2);
  const base = new THREE.Color(SKIN);
  return {
    group,
    apply({ x, r }, s, t) {
      const heat = clamp((x - 34) / 21), spread = lerp(0.55, 1.2, clamp((x - 34) / 14));
      waxMat.color.copy(colorAt(['#d9a24a', '#e6a53a', '#f1b650'], heat));
      waxMat.emissive.copy(colorAt(['#000000', '#7a3a08', '#ff8a20'], heat)); waxMat.emissiveIntensity = 0.45 * heat;
      thermo.userData.set((x - 34) / 21);
      label.userData.setText(`${x} °C`);
      strip.scale.set(lerp(0.4, spread, s), 1, lerp(0.5, spread * 1.2, s));
      strip.visible = s > 0.25;
      patch.material.color.copy(redden(base, (r.value / 100) * s * 0.9));
      spatula.position.y = 1.45 + Math.sin(t * 2) * 0.05 * (s > 0.3 ? 1 : 0);
      label2.userData.setText(s < 0.1 ? 'Patch test the temperature first' : `Burn risk ${(r.value).toFixed(1)} / 100`);
    },
  };
}

// ─────────────────────────────────────────── Tinting: development time
export function buildTint() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const skin = mat(SKIN, { rough: 0.7 });
  sphere(group, 3.0, skin, [0, 2.1, -1.2], [1.15, 0.75, 0.3], 36);
  sphere(group, 1, mat(0xfdfdfd, { rough: 0.25 }), [0, 2.1, -0.2], [1.5, 0.9, 0.6], 36);
  cylinder(group, 0.5, 0.5, 0.08, mat(0x6b4a2a, { rough: 0.3 }), [0, 2.1, 0.38], [Math.PI / 2, 0, 0], 28);
  cylinder(group, 0.22, 0.22, 0.1, mat(0x0c0a09), [0, 2.1, 0.42], [Math.PI / 2, 0, 0], 20);
  const lid = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 12, 44, Math.PI), mat(0xd9a589, { rough: 0.7 })); lid.scale.set(1, 0.62, 1); lid.position.set(0, 2.05, 0.1); lid.castShadow = true; group.add(lid);
  const lashMat = mat(0xc9a27a, { rough: 0.5 });
  const lashes = [];
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (0.06 + 0.88 * (i / 25)), nx = Math.cos(a), ny = Math.sin(a) * 0.62;
    const base = new THREE.Vector3(nx * 1.5, 2.05 + ny * 1.5, 0.28), tip = base.clone().add(new THREE.Vector3(nx * 0.55, Math.abs(ny) * 0.9 + 0.25, 0.28));
    lashes.push(between(group, base.toArray(), tip.toArray(), 0.022, lashMat, 5));
  }
  const pad = box(group, 2.4, 0.1, 0.55, mat(0xffffff, { rough: 0.95 }), [0, 1.18, 0.4], [-0.2, 0, 0]);
  const clock = new THREE.Group(); clock.position.set(3.7, 2.2, 0.3); group.add(clock);
  cylinder(clock, 0.8, 0.8, 0.12, mat(0xfff8ef, { rough: 0.4 }), [0, 0, 0], [Math.PI / 2, 0, 0], 40);
  const sweep = sectorMesh(0x4a3b57); sweep.position.z = 0.07; clock.add(sweep);
  const hand = new THREE.Group(); hand.position.z = 0.1; clock.add(hand); box(hand, 0.05, 0.7, 0.03, mat(0x2a2320), [0, 0.35, 0]);
  const clockLab = makeLabel('', { width: 1.3 }); clockLab.position.set(3.7, 3.3, 0.3); group.add(clockLab);
  const label = makeLabel('', { width: 3.0 }); label.position.set(0, 4.0, 0); group.add(label);
  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      const depth = r.value * s / 100;
      lashMat.color.copy(colorAt(['#c9a27a', '#7a5a3a', '#14100e'], depth));
      const theta = (x / 15) * Math.PI * 2 * Math.max(0.03, s), k = theta.toFixed(2);
      if (k !== key) { key = k; replaceGeometry(sweep, new THREE.CircleGeometry(0.7, 48, Math.PI / 2 - theta, Math.max(0.001, theta))); }
      hand.rotation.z = -theta;
      clockLab.userData.setText(`${x} min`);
      label.userData.setText(s < 0.1 ? 'Natural lash colour' : `Colour depth ${(r.value * s).toFixed(0)} %`);
    },
  };
}

// ─────────────────────────────────────────── Manicure: file grit
export function buildNails() {
  const group = new THREE.Group();
  bench(group, 9, 4.2);
  const skin = mat(0xe3b090, { rough: 0.7 });
  box(group, 5.2, 0.5, 2.4, mat(0xf4f1ec, { rough: 0.95 }), [0.2, 0.25, 0]);
  cylinder(group, 0.55, 0.55, 3.0, skin, [-0.8, 0.95, 0], [0, 0, Math.PI / 2], 28);
  sphere(group, 0.55, skin, [0.7, 0.95, 0], undefined, 24);
  const nail = sphere(group, 0.95, mat(0xf2c9c0, { rough: 0.15 }), [0.2, 1.45, 0], [0.9, 0.12, 0.5], 28);
  const freeEdge = box(group, 0.28, 0.07, 0.95, mat(0xfaf3ea, { rough: 0.3 }), [1.07, 1.45, 0], [0, 0, -0.1]);
  const edge = []; const edgeMat = mat(0xf2e3d8, { rough: 0.5 });
  for (let i = 0; i < 30; i++) edge.push(box(group, 0.05, 0.08, 0.05, edgeMat, [1.2, 1.46, -0.45 + i * 0.031]));
  const fileMat = mat(0x9a9a9a, { rough: 0.9 });
  const file = new THREE.Group(); group.add(file);
  box(file, 4.0, 0.1, 0.5, fileMat, [0, 0, 0]);
  box(file, 4.0, 0.03, 0.45, mat(0x2a2320), [0, -0.065, 0]);
  file.position.set(1.7, 1.9, 0.5); file.rotation.set(0, 0.5, -0.25);
  const dust = []; const dustMat = mat(0xfaf3ea, { rough: 0.9 });
  for (let i = 0; i < 60; i++) dust.push(sphere(group, 0.025 + rnd(i) * 0.02, dustMat, [0, 0, 0], undefined, 6));
  const label = makeLabel('', { width: 2.2 }); label.position.set(0, 3.2, 0); group.add(label);
  const label2 = makeLabel('', { width: 3.4 }); label2.position.set(0, 2.5, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s, t) {
      const roughness = (80 / x), removal = clamp(r.value / 100);
      fileMat.color.copy(colorAt(['#3a3a3a', '#8a8a8a', '#d6d6d6'], (x - 80) / 240));
      file.position.x = 1.7 + (s > 0.3 ? Math.sin(t * 7) * 0.35 : 0.6);
      edge.forEach((m, i) => { m.position.x = 1.2 + (rnd(i * 3.1) - 0.5) * 0.18 * roughness * (0.2 + 0.8 * s); m.scale.y = 0.6 + rnd(i + 17) * roughness; });
      const n = Math.round(60 * removal * (s > 0.3 ? 1 : 0));
      dust.forEach((d, i) => { d.visible = i < n; const f = (t * 0.7 + rnd(i) * 3) % 1; d.position.set(1.3 + rnd(i + 40) * 0.5, 1.5 - f * 0.9, -0.5 + rnd(i + 77) * 1.0); });
      label.userData.setText(`${x} grit`);
      label2.userData.setText(s < 0.1 ? 'Choose the file' : `Edge roughness ${(roughness * 100).toFixed(0)} / 100`);
    },
  };
}

// ─────────────────────────────────────────── Make-up: foundation match
export function buildMakeup() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const { group: head, skinMat } = makeHead({ skin: skinColour(SKIN_DEPTH).getHex() });
  head.position.set(0, 2.5, 0); head.scale.setScalar(1.15); group.add(head);
  skinMat.color.copy(skinColour(SKIN_DEPTH));
  const patchMat = mat(0xe9bd9a, { rough: 0.8 });
  const patch = new THREE.Mesh(new THREE.SphereGeometry(1.012, 28, 14, Math.PI / 2 + 0.15, 0.95, 1.95, 0.5), patchMat);
  patch.scale.set(0.92, 1.12, 1.0); head.add(patch);
  const cmpSkin = box(group, 0.9, 0.9, 0.15, mat(skinColour(SKIN_DEPTH)), [-3.3, 3.1, 0.6]);
  const cmpFound = box(group, 0.9, 0.9, 0.15, mat(skinColour(6)), [-3.3, 2.1, 0.6]);
  const cl1 = makeLabel('Skin', { width: 0.9, font: 'bold 50px system-ui' }); cl1.position.set(-3.3, 3.8, 0.7); group.add(cl1);
  const cl2 = makeLabel('Foundation', { width: 1.3, font: 'bold 44px system-ui' }); cl2.position.set(-3.3, 1.45, 0.7); group.add(cl2);
  const palette = [];
  for (let i = 1; i <= 10; i++) palette.push(box(group, 0.5, 0.5, 0.2, mat(skinColour(i)), [-2.7 + (i - 1) * 0.6, 0.55, 1.8]));
  const sel = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 12), mat(0xa8402b)); sel.rotation.x = Math.PI; group.add(sel);
  const skinMark = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 12), mat(0x2d8a4f)); skinMark.position.set(-2.7 + (SKIN_DEPTH - 1) * 0.6, 0.12, 1.8); group.add(skinMark);
  const pLab = makeLabel(`Skin ${SKIN_DEPTH}`, { width: 1.1, font: 'bold 44px system-ui' }); pLab.position.set(-2.7 + (SKIN_DEPTH - 1) * 0.6, -0.3, 1.9); group.add(pLab);
  const zones = [[0, 2.3, 0x2d8a4f], [2.3, 6, 0xe0a93a], [6, 18, 0xc0392b]], zx = v => -3 + (v / 18) * 6;
  zones.forEach(([a, b, col]) => box(group, zx(b) - zx(a), 0.12, 0.2, mat(col), [(zx(a) + zx(b)) / 2, 4.65, 0]));
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 12), mat(0x2a2320)); marker.rotation.x = Math.PI; group.add(marker);
  const label = makeLabel('', { width: 2.9 }); label.position.set(0, 5.25, 0); group.add(label);
  return {
    group,
    apply({ x, r }, s) {
      patchMat.color.copy(skinColour(x)); cmpFound.material.color.copy(skinColour(x));
      patch.visible = s > 0.2;
      sel.position.set(-2.7 + (x - 1) * 0.6, 1.0, 1.8);
      const dE = r.value * s;
      marker.position.set(zx(Math.min(18, dE)), 4.95, 0);
      label.userData.setText(s < 0.1 ? 'Test shade at the jawline' : `ΔE ${dE.toFixed(1)} at jawline`);
    },
  };
}

// ─────────────────────────────────────────── Hygiene: disinfectant contact time
export function buildHygiene() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  cylinder(group, 1.1, 1.1, 2.2, glassMat(0xd8f1f4, 0.3), [-2.4, 1.1, 0], undefined, 36, true);
  cylinder(group, 1.05, 1.05, 1.7, mat(0x9fd8e8, { opacity: 0.45, rough: 0.1, depthWrite: false }), [-2.4, 0.95, 0]);
  const steel = mat(STEEL, { metal: 0.8, rough: 0.25 });
  box(group, 0.1, 2.0, 0.08, steel, [-2.55, 1.2, 0], [0, 0, 0.12]); box(group, 0.1, 2.0, 0.08, steel, [-2.25, 1.2, 0], [0, 0, -0.12]);
  const lens = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 12, 48), mat(0x3a3330)); lens.position.set(2.0, 2.3, 0); group.add(lens);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ color: 0xf1f7f4, transparent: true, opacity: 0.85 })); disc.position.set(2.0, 2.3, -0.02); group.add(disc);
  const N = 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = rnd(i) * Math.PI * 2, rr = Math.sqrt(rnd(i + 900)) * 1.18; pos[i * 3] = 2.0 + Math.cos(a) * rr; pos[i * 3 + 1] = 2.3 + Math.sin(a) * rr; pos[i * 3 + 2] = 0.03; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x2d8a4f, size: 0.07, sizeAttenuation: true })); points.frustumCulled = false; group.add(points);
  const magLab = makeLabel('Magnified view of the tool surface', { width: 3.2, font: 'bold 34px system-ui' }); magLab.position.set(2.0, 4.0, 0); group.add(magLab);
  const label = makeLabel('', { width: 3.4 }); label.position.set(-2.4, 3.1, 0); group.add(label);
  const label2 = makeLabel('', { width: 3.4 }); label2.position.set(2.0, 0.55, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s) {
      const log = r.value * s, left = Math.max(0, Math.round(N * Math.pow(10, -log)));
      geo.setDrawRange(0, left);
      label.userData.setText(`Contact ${x} s`);
      label2.userData.setText(`${log.toFixed(1)}-log reduction · ${left} of ${N} dots left`);
    },
  };
}

// ─────────────────────────────────────────── Body massage: pressure
export function buildMassage() {
  const group = new THREE.Group();
  bench(group, 9, 4.4);
  box(group, 6.4, 0.3, 3.2, mat(0x6b5a4a, { rough: 0.9 }), [0, 0.15, 0]);
  box(group, 6.2, 0.08, 3.0, mat(0xffffff, { rough: 0.95 }), [0, 0.34, 0]);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 3.2, 8, 28), mat(SKIN, { rough: 0.7 }));
  body.rotation.z = Math.PI / 2; body.scale.set(0.5, 1, 0.95); body.position.set(0, 0.95, 0); body.castShadow = true; group.add(body);
  const warm = box(group, 3.0, 0.02, 1.5, mat(0xd23c32, { opacity: 0, depthWrite: false }), [0, 1.52, 0]);
  const hand = new THREE.Group(); group.add(hand);
  const handMat = mat(0xd9a589, { rough: 0.6 });
  box(hand, 0.9, 0.2, 0.8, handMat, [0, 0, 0]);
  for (let i = 0; i < 4; i++) box(hand, 0.14, 0.15, 0.6, handMat, [-0.33 + i * 0.22, 0, 0.62]);
  box(hand, 0.18, 0.16, 0.5, handMat, [0.56, 0, 0.25], [0, -0.7, 0]);
  const bar = box(group, 0.3, 1, 0.3, mat(0xa8402b), [3.7, 0, 0.8]); box(group, 0.4, 3.0, 0.05, mat(0xe4d8cb), [3.7, 1.5, 0.7]);
  const barLab = makeLabel('', { width: 1.6 }); barLab.position.set(3.7, 3.4, 0.8); group.add(barLab);
  const label = makeLabel('', { width: 3.4 }); label.position.set(0, 3.0, 0); group.add(label);
  return {
    group,
    apply({ x, r }, s, t) {
      const sweep = s > 0.3 ? Math.sin(t * 1.5) * 1.2 : -1.6;
      hand.position.set(sweep, 1.7 - x * 0.028, 0);
      warm.material.opacity = clamp((r.value / 1.8) * 0.6) * s;
      bar.scale.y = Math.max(0.01, 3.0 * x / 10); bar.position.y = bar.scale.y / 2;
      barLab.userData.setText(`Pressure ${x}/10`);
      label.userData.setText(s < 0.1 ? 'Drape and warm hands' : `Skin warming +${(r.value * s).toFixed(2)} °C`);
    },
  };
}

// ─────────────────────────────────────────── Galvanic: current density
export function buildGalvanic() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const { group: head } = makeHead({ skin: SKIN });
  head.position.set(-0.8, 2.5, 0); group.add(head);
  const roller = sphere(group, 0.2, mat(STEEL, { metal: 0.8, rough: 0.25 }), [-0.28, 2.3, 0.9], undefined, 16);
  between(group, [-0.28, 2.3, 0.9], [0.7, 3.0, 1.9], 0.07, mat(0x3a3330), 10);
  box(group, 1.6, 0.06, 1.1, mat(STEEL, { metal: 0.7, rough: 0.35 }), [-1.5, 1.15, -0.6], [0.2, 0.5, 0.25]);
  const unit = box(group, 2.0, 1.6, 1.0, mat(0xe9e2d6, { rough: 0.5 }), [3.0, 0.8, 0]);
  const gauge = makeGauge({ radius: 0.5, ticks: 10 }); gauge.position.set(3.0, 1.0, 0.52); group.add(gauge);
  tube(group, [[0.7, 3.0, 1.9], [1.6, 2.6, 1.6], [2.4, 1.9, 0.8], [2.6, 1.4, 0.5]], 0.025, mat(0xc0392b), 30);
  tube(group, [[-1.5, 1.15, -0.6], [-0.5, 0.5, -1.0], [1.6, 0.4, -0.6], [2.4, 0.9, -0.2]], 0.025, mat(0x2a2320), 30);
  const ions = []; const ionMat = mat(0x2f6fb3, { emissive: 0x2f6fb3, ei: 0.5 });
  for (let i = 0; i < 30; i++) ions.push(sphere(group, 0.045, ionMat, [0, 0, 0], undefined, 8));
  const A = new THREE.Vector3(-0.28, 2.3, 0.9), B = new THREE.Vector3(-1.4, 1.3, -0.5);
  const label = makeLabel('', { width: 2.6 }); label.position.set(-0.8, 4.4, 0); group.add(label);
  const label2 = makeLabel('', { width: 3.0 }); label2.position.set(3.0, 2.2, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s, t) {
      gauge.userData.set(x * s);
      const speed = 0.25 + x * 1.2;
      ions.forEach((p, i) => { const f = (t * speed * 0.5 + i / ions.length) % 1; p.visible = s > 0.3; p.position.lerpVectors(A, B, f); p.position.x += Math.sin(i * 3 + t) * 0.05; p.position.y += Math.cos(i * 2 + t) * 0.05; });
      ionMat.color.set(r.status === 'unsafe' ? 0xc0392b : r.status === 'caution' ? 0xe0a93a : 0x2f6fb3);
      label.userData.setText(`${(x * s).toFixed(1)} mA · ${GALVANIC_AREA_CM2} cm² electrode`);
      label2.userData.setText(`${(r.value * s).toFixed(0)} µA/cm²`);
    },
  };
}

// ─────────────────────────────────────────── Faradic: pulse frequency
export function buildFaradic() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const skin = mat(SKIN, { rough: 0.7 });
  cylinder(group, 0.6, 0.55, 4.2, skin, [0, 1.15, 0.4], [0, 0, Math.PI / 2], 28);
  const muscleMat = mat(0xb23a3a, { rough: 0.5 });
  const muscle = sphere(group, 1, muscleMat, [0, 1.62, 0.4], [1.5, 0.28, 0.42], 28);
  [-1.3, 1.3].forEach(px => cylinder(group, 0.38, 0.38, 0.1, mat(0x8a8f94, { metal: 0.3 }), [px, 1.76, 0.4], undefined, 20));
  const unit = box(group, 1.8, 1.2, 1.0, mat(0xe9e2d6, { rough: 0.5 }), [-3.6, 0.6, -0.4]);
  tube(group, [[-3.6, 1.2, -0.2], [-2.6, 2.3, 0.2], [-1.6, 2.1, 0.4], [-1.3, 1.8, 0.4]], 0.025, mat(0xc0392b), 24);
  tube(group, [[-3.3, 1.2, -0.2], [-2.0, 2.9, 0.4], [1.0, 2.8, 0.6], [1.3, 1.8, 0.4]], 0.025, mat(0x2a2320), 40);
  const plot = makePlot({ width: 4.2, height: 1.7, color: 0xa8402b, maxPoints: 320 }); plot.position.set(-1.9, 3.3, -0.9); group.add(plot);
  const plotLab = makeLabel('Muscle tension (last 0.6 s, slow motion)', { width: 4.2, font: 'bold 30px system-ui' }); plotLab.position.set(0.2, 5.4, -0.9); group.add(plotLab);
  const label = makeLabel('', { width: 3.4 }); label.position.set(0, 0.55, 2.0); group.add(label);
  return {
    group,
    apply({ x, r }, s, t) {
      const sim = t * 0.5, active = s > 0.3;
      const pts = [];
      if (active) for (let i = 0; i < 300; i++) { const u = i / 299, v = tension(x, Math.max(0, sim - 0.6 + u * 0.6)); pts.push([u, clamp(v, 0, 1.05) / 1.05]); }
      plot.userData.setPoints(pts);
      const F = active ? tension(x, sim) : 0;
      muscle.scale.set(1.5 * (1 - 0.1 * F), 0.28 + 0.2 * F, 0.42 + 0.18 * F);
      muscleMat.color.set(0xb23a3a).lerp(new THREE.Color(0xe0584a), F);
      label.userData.setText(s < 0.1 ? 'Place pads on the motor points' : `${x} Hz · ${r.contraction}`);
    },
  };
}

// ─────────────────────────────────────────── Vacuum suction: pressure
export function buildVacuum() {
  const group = new THREE.Group();
  bench(group, 9, 4.4);
  const skinBase = new THREE.Color(SKIN);
  const slab = box(group, 4.4, 0.6, 3.0, mat(SKIN, { rough: 0.7 }), [0, 0.3, 0]);
  const domeMat = mat(SKIN, { rough: 0.6 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.position.set(0, 0.6, 0); dome.castShadow = true; group.add(dome);
  cylinder(group, 0.95, 0.95, 1.9, glassMat(0xd8f1f4, 0.28), [0, 1.55, 0], undefined, 36, true);
  cylinder(group, 0.5, 0.5, 0.3, mat(0x3a3330), [0, 2.65, 0]);
  const unit = box(group, 2.0, 1.4, 1.0, mat(0xe9e2d6, { rough: 0.5 }), [3.2, 0.7, -0.8]);
  const gauge = makeGauge({ radius: 0.5, ticks: 10 }); gauge.position.set(3.2, 0.9, -0.28); group.add(gauge);
  tube(group, [[0, 2.8, 0], [0.6, 3.4, 0], [2.0, 3.0, -0.4], [2.8, 1.6, -0.8]], 0.07, mat(0x7fb7c7, { opacity: 0.8 }), 30);
  const label = makeLabel('', { width: 2.4 }); label.position.set(3.2, 1.9, -0.4); group.add(label);
  const label2 = makeLabel('', { width: 3.2 }); label2.position.set(0, 3.9, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s) {
      const lift = r.value * s, ery = (100 * Math.pow(x / 50, 2) * s) / 100;
      dome.scale.set(1, (0.08 + lift * 0.17) / 0.85, 1);
      domeMat.color.copy(skinBase).lerp(new THREE.Color(0xc42f2a), ery * 0.9);
      gauge.userData.set((x * s) / 50);
      label.userData.setText(`${(x * s).toFixed(0)} kPa`);
      label2.userData.setText(s < 0.1 ? 'Select cup and set suction to zero' : `Skin lift ${lift.toFixed(2)} mm · erythema ${(ery * 100).toFixed(0)}`);
    },
  };
}

// ─────────────────────────────────────────── Aromatherapy: dilution
export function buildAroma() {
  const group = new THREE.Group();
  bench(group, 9, 4.4);
  cylinder(group, 0.82, 0.82, 2.4, glassMat(0xd8f1f4, 0.28), [0, 1.2, 0], undefined, 36, true);
  const liquid = cylinder(group, 0.78, 0.78, 1.5, mat(0xf1dc8a, { rough: 0.15, opacity: 0.85, depthWrite: false }), [0, 0.8, 0]);
  for (let i = 1; i <= 3; i++) box(group, 0.12, 0.03, 0.04, mat(0x2a2320), [0.84, i * 0.7, 0]);
  cylinder(group, 0.36, 0.36, 1.2, mat(0x6b3d1c, { opacity: 0.9, rough: 0.2 }), [-2.5, 0.6, 0]);
  cylinder(group, 0.16, 0.2, 0.35, mat(0x2a2320), [-2.5, 1.35, 0]);
  const tipY = 3.3;
  between(group, [-2.5, 1.5, 0], [-0.5, tipY + 0.2, 0], 0.07, mat(0x2a2320), 8);
  cylinder(group, 0.38, 0.38, 1.4, glassMat(0xf6e9b5, 0.45), [2.5, 0.7, 0]);
  const drops = [], dropMat = mat(0x8a5a1c, { rough: 0.1, emissive: 0x3a2008, ei: 0.4 });
  for (let i = 0; i < 6; i++) drops.push(sphere(group, 0.07, dropMat, [0, 0, 0], [1, 1.3, 1], 10));
  const parts = [[0, 1, 0x2d8a4f, 'Face'], [1, 3, 0xe0a93a, 'Body'], [3, 10, 0xc0392b, 'Too strong']], px = v => -2 + (v / 10) * 4;
  parts.forEach(([a, b, col, name]) => { box(group, px(b) - px(a), 0.12, 0.3, mat(col), [(px(a) + px(b)) / 2, 0.06, 2.0]); });
  const fl = makeLabel('Face ≤1 %', { width: 1.2, font: 'bold 34px system-ui' }); fl.position.set(px(0.5) - 0.2, 0.62, 2.3); group.add(fl);
  const bl = makeLabel('Body ≤3 %', { width: 1.2, font: 'bold 34px system-ui' }); bl.position.set(px(2.0) + 0.3, -0.12, 2.3); group.add(bl);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 12), mat(0x2a2320)); marker.rotation.x = Math.PI; group.add(marker);
  const label = makeLabel('', { width: 3.3 }); label.position.set(0, 4.3, 0); group.add(label);
  const label2 = makeLabel('', { width: 2.4 }); label2.position.set(0, 3.45, 0); group.add(label2);
  const carrier = new THREE.Color(0xf1dc8a), strong = new THREE.Color(0x8a7a2a);
  return {
    group,
    apply({ x, r }, s, t) {
      const n = Math.round(x * s);
      liquid.material.color.copy(carrier).lerp(strong, clamp(r.value / 6) * s);
      drops.forEach((d, i) => { const f = (t * 1.1 + i / 6) % 1; d.visible = s > 0.2 && s < 0.99; d.position.set(-0.5, tipY - f * 1.5, 0); });
      marker.position.set(px(Math.min(10, r.value)), 0.45, 2.0);
      label.userData.setText(`${x} drops in 10 mL carrier oil`);
      label2.userData.setText(`${(r.value * (s < 0.2 ? 0 : 1)).toFixed(2)} % dilution · drops added ${n}`);
    },
  };
}

// ─────────────────────────────────────────── Stone therapy: cooling
export function buildStone() {
  const group = new THREE.Group();
  bench(group, 9, 4.4);
  box(group, 3.6, 0.3, 2.4, mat(0xf4efe6, { rough: 0.95 }), [-2.3, 0.15, 0.4]);
  box(group, 3.3, 0.06, 2.1, mat(0xe0d6c4, { rough: 0.95 }), [-2.3, 0.33, 0.4]);
  const stoneMat = mat(0x2f3033, { rough: 0.35, emissive: 0x000000 });
  const stone = sphere(group, 1, stoneMat, [-2.3, 0.78, 0.4], [1.3, 0.42, 0.95], 32);
  const plot = makePlot({ width: 3.6, height: 2.4, color: 0xa8402b, maxPoints: 80 }); plot.position.set(1.0, 0.7, -0.6); group.add(plot);
  const yOf = T => (T - 20) / 40, W = 3.6, H = 2.4;
  box(plot, W, 0.025, 0.03, mat(0x2d8a4f), [W / 2, yOf(40) * H, 0.02]);
  const floorLab = makeLabel('40 °C minimum', { width: 1.5, font: 'bold 32px system-ui' }); floorLab.position.set(W * 0.82, yOf(40) * H + 0.2, 0.05); plot.add(floorLab);
  const xLab = makeLabel('time (0–12 min)', { width: 1.6, font: 'bold 32px system-ui' }); xLab.position.set(W / 2, -0.28, 0.02); plot.add(xLab);
  const dot = sphere(plot, 0.09, mat(0xa8402b, { emissive: 0xa8402b, ei: 0.4 }), [0, 0, 0.05], undefined, 12);
  const work = box(plot, 0.03, 2.4, 0.03, mat(0x2f6fb3), [0, H / 2, 0.02]);
  const label = makeLabel('', { width: 3.3 }); label.position.set(-2.3, 2.3, 0.4); group.add(label);
  const label2 = makeLabel('', { width: 3.6 }); label2.position.set(2.8, 3.5, -0.6); group.add(label2);
  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      if (key !== String(x)) {
        key = String(x);
        const pts = []; for (let i = 0; i <= 60; i++) pts.push([i / 60, clamp(yOf(stoneTemperature(x, (i / 60) * 12)))]);
        plot.userData.setPoints(pts);
      }
      const wt = Math.min(12, r.value), now = wt * s, Tnow = stoneTemperature(x, now);
      dot.position.set((now / 12) * W, clamp(yOf(Tnow)) * H, 0.05);
      work.position.x = (wt / 12) * W; work.visible = wt > 0;
      const heat = clamp((Tnow - 35) / 20);
      stoneMat.emissive.copy(colorAt(['#000000', '#5a1c08', '#d9531a'], heat)); stoneMat.emissiveIntensity = 0.55 * heat + 0.05;
      stoneMat.color.copy(colorAt(['#2f3033', '#3a2a24'], heat));
      label.userData.setText(`${Tnow.toFixed(0)} °C now (start ${x} °C)`);
      label2.userData.setText(s < 0.1 ? 'Test temperature before use' : `Usable for ${r.value.toFixed(1)} min`);
    },
  };
}
