import { THREE, mat, glassMat, add, box, cylinder, sphere, between, setBetween, tube, tubeGeometry, replaceGeometry, makeLabel, makeGauge, makeThermometer, makeHead, colorAt, lerp, clamp, smoothstep } from './scene-kit.js';
import { LEVEL_COLOURS, HAIR_LIFT_START, LIGHTEN_START } from './models.js';

const STEEL = 0xa9b3ba, CREAM = 0xf7efe3, WOOD = 0xc9a27a, HAIR = 0x5a3a22;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const levelX = level => -2.7 + (level - 1) * 0.6;

function bench(group, w = 9, d = 4.2) {
  box(group, w, 0.3, d, mat(0xdcc7aa, { rough: 0.8 }), [0, -0.15, 0]);
}

// ─────────────────────────────────────────── Consultation: elasticity test
export function buildConsult() {
  const group = new THREE.Group();
  bench(group);
  const base = 4, x0 = -2.6;
  const steel = mat(STEEL, { metal: 0.5, rough: 0.35 });
  box(group, 0.45, 1.1, 0.7, steel, [x0 - 0.22, 1.25, 0]);
  const strandMat = mat(HAIR, { rough: 0.5 });
  const strand = cylinder(group, 0.05, 0.05, 1, strandMat, [0, 1.25, 0], [0, 0, Math.PI / 2], 10);
  const clampB = box(group, 0.45, 1.1, 0.7, steel, [x0 + base + 0.22, 1.25, 0]);
  box(group, 7.6, 0.14, 0.5, mat(CREAM), [x0 + 3.2, 0.1, 1.2]);
  for (let i = 0; i <= 14; i++) box(group, 0.025, i % 5 === 0 ? 0.32 : 0.2, 0.03, mat(0x2a2320), [x0 + i * base * 0.1, 0.22, 1.2]);
  for (let i = 0; i <= 3; i++) { const lab = makeLabel(`${i * 15}%`, { width: 0.7 }); lab.position.set(x0 + i * 15 * base / 100 * 1, 0.62, 1.2); group.add(lab); }
  for (let i = 0; i < 3; i++) cylinder(group, 0.03, 0.03, 1.4, mat(HAIR), [-3.4 + i * 0.12, 0.05, -1.4], [0, 0, Math.PI / 2], 8);
  box(group, 1.3, 0.04, 0.9, mat(0xffffff), [3, 0.02, -1.2], [0, 0.2, 0]);
  const label = makeLabel('', { width: 2.6 }); label.position.set(0, 2.55, 0); group.add(label);
  const colourHealthy = new THREE.Color(HAIR), colourWeak = new THREE.Color(0xb89c78);
  return {
    group,
    apply({ x, r }, s) {
      const stretch = (r.value * s) / 100, L = base * (1 + stretch);
      strand.scale.y = L; strand.position.x = x0 + L / 2;
      clampB.position.x = x0 + L + 0.22;
      strandMat.color.copy(colourHealthy).lerp(colourWeak, x / 8);
      strand.scale.x = strand.scale.z = r.status === 'unsafe' ? 0.6 : 1;
      label.userData.setText(s < 0.05 ? 'Strand at rest' : `Stretch ${(r.value * s).toFixed(1)} %`);
    },
  };
}

// ─────────────────────────────────────────── Shampoo: water temperature
export function buildShampoo() {
  const group = new THREE.Group();
  bench(group, 9, 5);
  const ceramic = mat(0xf4f1ec, { rough: 0.25 });
  cylinder(group, 1.75, 1.15, 1.0, ceramic, [0, 0.75, 0], undefined, 40, true).material.side = THREE.DoubleSide;
  cylinder(group, 1.15, 1.15, 0.12, ceramic, [0, 0.28, 0], undefined, 40);
  cylinder(group, 0.5, 0.7, 0.4, mat(STEEL, { metal: 0.5 }), [0, 0.2, 0]);
  const { group: head, skinMat } = makeHead({ skin: 0xe8b99a });
  head.position.set(0, 2.25, 0); head.rotation.x = -1.1; group.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.03, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.66), mat(HAIR, { rough: 0.6 }));
  cap.scale.set(0.95, 1.14, 1.04); cap.castShadow = true; head.add(cap);
  cylinder(group, 0.08, 0.08, 1.2, mat(STEEL, { metal: 0.6 }), [0, 4.6, -0.8]);
  cylinder(group, 0.55, 0.42, 0.18, mat(STEEL, { metal: 0.6 }), [0, 4.2, 0.1]);
  cylinder(group, 0.07, 0.07, 1.1, mat(STEEL, { metal: 0.6 }), [0, 4.9, -0.2], [Math.PI / 2, 0, 0]);
  const drops = []; const dropGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.28, 5);
  const dropMat = new THREE.MeshStandardMaterial({ color: 0x4aa3df, roughness: 0.15, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(dropGeo, dropMat); const a = rnd(i) * Math.PI * 2, r = rnd(i + 90) * 0.42; m.userData = { a, r, ph: rnd(i + 200) }; group.add(m); drops.push(m); }
  const foam = []; const foamMat = mat(0xffffff, { rough: 0.9 });
  for (let i = 0; i < 40; i++) { const m = sphere(group, 0.1 + rnd(i + 5) * 0.12, foamMat, [0, 0, 0], undefined, 10); const a = rnd(i) * Math.PI * 2, b = rnd(i + 40) * 1.2; m.position.set(Math.cos(a) * Math.sin(b) * 0.9, 2.25 + 0.55 + Math.cos(b) * 0.6, Math.sin(a) * Math.sin(b) * 0.9 - 0.6); foam.push(m); }
  const thermo = makeThermometer({ height: 2.3 }); thermo.position.set(3.4, 0.6, 0.5); group.add(thermo);
  const label = makeLabel('', { width: 1.6 }); label.position.set(3.4, 3.6, 0.5); group.add(label);
  const steam = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })); m.rotation.x = Math.PI / 2; group.add(m); steam.push(m); }
  const cold = new THREE.Color(0x4aa3df), hot = new THREE.Color(0xe8573d), skinBase = new THREE.Color(0xe8b99a), skinHot = new THREE.Color(0xd8503c);
  let state = { x: 38, r: { value: 0 }, s: 0 };
  return {
    group,
    apply(st, s, t) {
      state = { ...st, s };
      const T = st.x, k = clamp((T - 20) / 30);
      dropMat.color.copy(colorAt(['#4aa3df', '#8fd0ea', '#f2b36a', '#e8573d'], k));
      drops.forEach(d => {
        const { a, r, ph } = d.userData, f = (t * 1.3 + ph) % 1;
        d.visible = s > 0.2;
        d.position.set(Math.cos(a) * r * (0.4 + f), 4.1 - f * 1.6, Math.sin(a) * r * (0.4 + f) + 0.1);
      });
      const n = Math.round(40 * clamp(st.r.value / 100) * smoothstep((s - 0.6) / 0.4));
      foam.forEach((f, i) => { f.visible = i < n; });
      skinMat.color.copy(skinBase).lerp(skinHot, clamp((T - 38) / 12) * s);
      thermo.userData.set((T - 15) / 40);
      label.userData.setText(`${T} °C`);
      steam.forEach((m, i) => { m.visible = T > 42 && s > 0.2; m.position.set(0, 3.2 + ((t * 0.4 + i / 3) % 1) * 1.1, 0.1); m.material.opacity = 0.4 * (1 - ((t * 0.4 + i / 3) % 1)); });
    },
  };
}

// ─────────────────────────────────────────── Cutting: elevation and layers
export function buildCut() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const skin = mat(0xe8b99a, { rough: 0.7 });
  const cy = 2.5;
  sphere(group, 1, skin, [0, cy, 0], [1, 1.1, 0.9], 36);
  sphere(group, 0.2, skin, [1.0, cy - 0.1, 0], [1, 1, 0.8], 12);
  cylinder(group, 0.42, 0.5, 1.4, skin, [-0.1, cy - 1.45, 0]);
  cylinder(group, 0.9, 1.1, 0.12, mat(0x3a3330), [-0.1, 0.06, 0]);
  cylinder(group, 0.12, 0.12, 0.8, mat(0x3a3330), [-0.1, 0.5, 0]);
  const N = 9, strandMat = mat(HAIR, { rough: 0.6 }), tipMat = mat(0xd9b072, { rough: 0.5 });
  const strands = [], tips = [];
  for (let i = 0; i < N; i++) {
    const alpha = ((90 + i * (105 / (N - 1))) * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(alpha), Math.sin(alpha), 0);
    const root = new THREE.Vector3(Math.cos(alpha) * 0.98, cy + Math.sin(alpha) * 1.08, 0);
    const row = [];
    for (const z of [-0.28, 0, 0.28]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), strandMat); m.castShadow = true; group.add(m); row.push({ m, z }); }
    const tip = sphere(group, 0.07, tipMat, [0, 0, 0], undefined, 10); tips.push(tip);
    strands.push({ root, dir, row });
  }
  const scissors = new THREE.Group(); group.add(scissors);
  const bladeA = box(scissors, 0.9, 0.05, 0.07, mat(STEEL, { metal: 0.8, rough: 0.2 }), [0.4, 0, 0]);
  const bladeB = box(scissors, 0.9, 0.05, 0.07, mat(STEEL, { metal: 0.8, rough: 0.2 }), [0.4, 0, 0]);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16), mat(0x2a2320)); ringA.position.set(-0.1, 0.12, 0); scissors.add(ringA);
  const ringB = ringA.clone(); ringB.position.y = -0.12; scissors.add(ringB);
  const proto = new THREE.Group(); proto.position.set(3.3, 1.2, 0); group.add(proto);
  const baseArc = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.05, 48, 1, 0, Math.PI / 2), mat(0x6b6560, { side: THREE.DoubleSide })); proto.add(baseArc);
  box(proto, 1.6, 0.03, 0.03, mat(0x6b6560), [0.8, 0, 0]);
  const sector = new THREE.Mesh(new THREE.CircleGeometry(0.9, 2), new THREE.MeshBasicMaterial({ color: 0xa8402b, transparent: true, opacity: 0.35, side: THREE.DoubleSide })); proto.add(sector);
  const arm = box(proto, 1.6, 0.05, 0.05, mat(0xa8402b), [0.8, 0, 0.01]); const armPivot = new THREE.Group(); proto.add(armPivot); armPivot.add(arm); arm.position.x = 0.8;
  const protoLabel = makeLabel('', { width: 1.8 }); protoLabel.position.set(0.5, 1.5, 0); proto.add(protoLabel);
  const diffLabel = makeLabel('', { width: 2.9 }); diffLabel.position.set(0.4, 5.1, 0); group.add(diffLabel);
  let key = '';
  return {
    group,
    apply({ x, r }, s, t) {
      const theta = (x * Math.PI) / 180, base = 0.9, span = 1.8 * Math.sin(theta) * (0.15 + 0.85 * s);
      strands.forEach((sd, i) => {
        const len = base + span * (i / (N - 1));
        const end = sd.root.clone().addScaledVector(sd.dir, len);
        sd.row.forEach(({ m, z }) => setBetween(m, new THREE.Vector3(sd.root.x, sd.root.y, z), new THREE.Vector3(end.x, end.y, z)));
        tips[i].position.set(end.x, end.y, 0.3);
      });
      const first = strands[0], endFirst = first.root.clone().addScaledVector(first.dir, base);
      scissors.position.set(endFirst.x + 0.15, endFirst.y + 0.05, 0.35);
      scissors.rotation.z = Math.PI / 2 + 0.1;
      const open = 0.12 + (s > 0.05 ? 0.16 * (0.5 + 0.5 * Math.sin(t * 6)) : 0.02);
      bladeA.rotation.z = open; bladeB.rotation.z = -open;
      const k = String(x);
      if (k !== key) { key = k; replaceGeometry(sector, new THREE.CircleGeometry(0.9, 40, 0, Math.max(0.001, theta))); }
      armPivot.rotation.z = theta;
      protoLabel.userData.setText(`Elevation ${x}°`);
      diffLabel.userData.setText(s < 0.1 ? 'Guide length set' : `Layer difference ${(r.value * s).toFixed(1)} cm`);
    },
  };
}

// ─────────────────────────────────────────── Style & finish: heated tool
export function buildStyle() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  box(group, 5.2, 0.12, 2.2, mat(0x3a3330, { rough: 0.9 }), [0, 0.06, 0]);
  const barrelMat = mat(0x555555, { metal: 0.5, rough: 0.3 });
  cylinder(group, 0.5, 0.5, 3.4, barrelMat, [0, 2.2, 0], [0, 0, Math.PI / 2], 36);
  box(group, 1.7, 0.38, 0.5, mat(0x2a2320), [-2.55, 2.2, 0]);
  const gauge = makeGauge({ radius: 0.7 }); gauge.position.set(3.4, 3.0, 0.8); group.add(gauge);
  const label = makeLabel('', { width: 1.9 }); label.position.set(3.4, 4.1, 0.8); group.add(label);
  const label2 = makeLabel('', { width: 2.9 }); label2.position.set(0, 4.6, 0); group.add(label2);
  const strandMat = mat(HAIR, { rough: 0.5 });
  const meshes = [-0.6, -0.2, 0.2, 0.6].map(z => { const m = new THREE.Mesh(new THREE.BufferGeometry(), strandMat); m.castShadow = true; m.userData.z = z; group.add(m); return m; });
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff9a4a, transparent: true, opacity: 0.4 })); m.rotation.y = Math.PI / 2; group.add(m); return m; });
  const root = new THREE.Color(HAIR), burnt = new THREE.Color(0x2a1d14), straight = new THREE.Color(HAIR);
  let key = '';
  return {
    group,
    apply({ x, r }, s, t) {
      const hold = 100 * (1 - Math.exp(-(x - 80) / 55)) / 100, risk = r.value / 100;
      const heat = clamp((x - 100) / 130);
      barrelMat.color.copy(colorAt(['#555555', '#c0392b', '#ff7a1a'], heat));
      barrelMat.emissive.copy(colorAt(['#000000', '#a01810', '#ff6a10'], heat)); barrelMat.emissiveIntensity = 0.9 * (0.15 + 0.85 * s);
      gauge.userData.set((x - 100) / 130);
      label.userData.setText(`${x} °C`);
      label2.userData.setText(s < 0.1 ? 'Heat protection applied' : `Hold ${(hold * 100 * s).toFixed(0)} %  ·  Damage risk ${(r.value * s).toFixed(0)}`);
      const wave = (1 - hold * s) * 0.55 + 0.02;
      const k = `${x}|${s.toFixed(2)}`;
      if (k !== key) {
        key = k;
        meshes.forEach(m => {
          const z = m.userData.z, pts = [[-3.4, 3.7, z], [-2.0, 3.2, z], [-0.8, 2.78, z], [0, 2.74, z], [0.8, 2.68, z]];
          for (let i = 1; i <= 6; i++) pts.push([0.8 + i * 0.45, 2.6 - i * 0.3 + wave * Math.sin(i * 1.5 + z * 3) * 0.45, z]);
          replaceGeometry(m, tubeGeometry(pts, 0.032, 60, 5));
        });
      }
      strandMat.color.copy(straight).lerp(burnt, risk * s * 0.8);
      rings.forEach((m, i) => { const f = (t * 0.5 + i / 3) % 1; m.visible = x > 140 && s > 0.2; m.position.set(0, 2.8 + f * 1.1, 0); m.material.opacity = 0.4 * (1 - f) * heat; });
    },
  };
}

// ─────────────────────────────────────────── Colour chart (levels 1–10) helper
function levelChart(group, startLevel, withNumbers = true) {
  const mats = LEVEL_COLOURS.map(c => mat(c, { rough: 0.8 }));
  mats.forEach((m, i) => {
    box(group, 0.52, 1.0, 0.2, m, [levelX(i + 1), 1.0, 0]);
    if (withNumbers) { const l = makeLabel(String(i + 1), { width: 0.62, font: 'bold 56px system-ui' }); l.position.set(levelX(i + 1), 0.28, 0.3); group.add(l); }
  });
  box(group, 6.1, 0.12, 0.5, mat(0x3a3330), [levelX(5.5), 0.45, 0]);
  const startMark = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 12), mat(0x2f6fb3)); startMark.rotation.x = Math.PI; group.add(startMark);
  const goalMark = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 12), mat(0xa8402b)); goalMark.rotation.x = Math.PI; group.add(goalMark);
  const bar = box(group, 1, 0.09, 0.12, mat(0xa8402b), [0, 1.78, 0.12]);
  startMark.position.set(levelX(startLevel), 1.95, 0.12);
  const startLab = makeLabel(`Start ${startLevel}`, { width: 1.0, font: 'bold 52px system-ui' }); startLab.position.set(levelX(startLevel), 2.45, 0); group.add(startLab);
  return {
    set(level) {
      const x0 = levelX(startLevel), x1 = levelX(level), w = Math.max(0.01, Math.abs(x1 - x0));
      goalMark.position.set(x1, 1.95, 0.12);
      bar.scale.x = w; bar.position.x = (x0 + x1) / 2;
    },
  };
}

// ─────────────────────────────────────────── Colour: developer strength
export function buildColour() {
  const group = new THREE.Group();
  bench(group, 9, 5);
  const chart = levelChart(group, HAIR_LIFT_START);
  const bowl = cylinder(group, 0.6, 0.42, 0.4, mat(0xf4f1ec, { rough: 0.3, side: THREE.DoubleSide }), [-2.3, 0.2, 1.7], undefined, 28, true);
  const mix = cylinder(group, 0.5, 0.5, 0.05, mat(0x6a3b36, { rough: 0.5 }), [-2.3, 0.3, 1.7], undefined, 28);
  cylinder(group, 0.22, 0.22, 1.2, mat(0x8a2d4a, { rough: 0.4 }), [-1.2, 0.22, 1.9], [0, 0, Math.PI / 2], 20);
  cylinder(group, 0.1, 0.22, 0.2, mat(0xe8e0d4), [-0.5, 0.22, 1.9], [0, 0, Math.PI / 2], 20);
  const devGlass = cylinder(group, 0.38, 0.38, 1.2, glassMat(0xd8f1f4, 0.35), [0.6, 0.6, 1.8]);
  const liquid = cylinder(group, 0.33, 0.33, 0.95, mat(0xf6f6ff, { rough: 0.2, opacity: 0.9 }), [0.6, 0.5, 1.8]);
  cylinder(group, 0.12, 0.2, 0.25, mat(0x2a2320), [0.6, 1.35, 1.8]);
  const devLabel = makeLabel('', { width: 1.5 }); devLabel.position.set(0.6, 0.1, 2.6); group.add(devLabel);
  const foil = box(group, 1.3, 0.06, 0.8, mat(0x74512b, { rough: 0.8 }), [2.8, 0.03, 1.9]);
  box(group, 1.5, 0.03, 1.0, mat(0xcfd3d6, { metal: 0.7, rough: 0.35 }), [2.8, 0.015, 1.9]);
  const footLabel = makeLabel('', { width: 2.6 }); footLabel.position.set(0, 3.2, 0); group.add(footLabel);
  const mixStart = new THREE.Color(0x6a3b36);
  return {
    group,
    apply({ x, r }, s) {
      const L = HAIR_LIFT_START + (r.targetLevel - HAIR_LIFT_START) * s;
      chart.set(L);
      foil.material.color.copy(colorAt(LEVEL_COLOURS, (clamp(L, 1, 10) - 1) / 9));
      mix.material.color.copy(mixStart).lerp(new THREE.Color(0x8a5a4a), x / 40);
      liquid.material.color.setHSL(0.6, 0.15, 0.92);
      devLabel.userData.setText(`${x} vol · ${r.peroxide.toFixed(1)} % H₂O₂`);
      footLabel.userData.setText(s < 0.1 ? `Starting at level ${HAIR_LIFT_START}` : `Lift ${(r.lift * s).toFixed(1)} → level ${L.toFixed(1)}`);
    },
  };
}

// ─────────────────────────────────────────── Lightening: development time
export function buildLighten() {
  const group = new THREE.Group();
  bench(group, 9, 5);
  const chart = levelChart(group, LIGHTEN_START);
  const clock = new THREE.Group(); clock.position.set(-3.9, 1.5, 1.4); group.add(clock);
  cylinder(clock, 0.8, 0.8, 0.12, mat(0xfff8ef, { rough: 0.4 }), [0, 0, 0], [Math.PI / 2, 0, 0], 40);
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(0.7, 2), new THREE.MeshBasicMaterial({ color: 0xa8402b, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); sweep.position.z = 0.07; clock.add(sweep);
  const handPivot = new THREE.Group(); handPivot.position.z = 0.1; clock.add(handPivot); box(handPivot, 0.05, 0.7, 0.03, mat(0x2a2320), [0, 0.35, 0]);
  const clockLab = makeLabel('', { width: 1.3 }); clockLab.position.set(-3.9, 2.6, 1.4); group.add(clockLab);
  const levelSwatch = box(group, 1.2, 0.8, 0.12, mat(0x74512b), [0.5, 0.45, 1.9]);
  const pigSwatch = box(group, 1.2, 0.8, 0.12, mat(0x8a2a1a), [2.0, 0.45, 1.9]);
  const swLab = makeLabel('Level reached', { width: 1.3, font: 'bold 40px system-ui' }); swLab.position.set(0.5, 1.15, 1.9); group.add(swLab);
  const pgLab = makeLabel('', { width: 1.9, font: 'bold 38px system-ui' }); pgLab.position.set(2.1, 1.15, 1.9); group.add(pgLab);
  const topLab = makeLabel('', { width: 2.9 }); topLab.position.set(0, 3.2, 0); group.add(topLab);
  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      const lvl = LIGHTEN_START + (r.targetLevel - LIGHTEN_START) * s;
      chart.set(lvl);
      levelSwatch.material.color.copy(colorAt(LEVEL_COLOURS, (clamp(lvl, 1, 10) - 1) / 9));
      pigSwatch.material.color.set(r.pigment.colour);
      pgLab.userData.setText(`Pigment: ${r.pigment.name}`);
      const theta = (x / 50) * Math.PI * 2 * Math.max(0.05, s);
      const k = theta.toFixed(2);
      if (k !== key) { key = k; replaceGeometry(sweep, new THREE.CircleGeometry(0.7, 48, Math.PI / 2 - theta, Math.max(0.001, theta))); }
      handPivot.rotation.z = -theta;
      clockLab.userData.setText(`${x} min`);
      topLab.userData.setText(s < 0.1 ? `Starting at level ${LIGHTEN_START}` : `Level ${lvl.toFixed(1)} · lift ${(r.lift * s).toFixed(1)}`);
    },
  };
}

// ─────────────────────────────────────────── Perming: rod diameter
export function buildPerm() {
  const group = new THREE.Group();
  bench(group, 9, 4);
  const rodMat = mat(0x3f7fb5, { rough: 0.45 });
  const rod = cylinder(group, 0.3, 0.3, 3.0, rodMat, [-1.9, 2.0, 0], [0, 0, Math.PI / 2], 32);
  const wound = new THREE.Mesh(new THREE.BufferGeometry(), mat(HAIR, { rough: 0.5 })); wound.castShadow = true; group.add(wound);
  const curl = new THREE.Mesh(new THREE.BufferGeometry(), mat(HAIR, { rough: 0.5 })); curl.castShadow = true; group.add(curl);
  const tray = box(group, 4.6, 0.12, 0.8, mat(0xf4f1ec), [0, 0.06, -1.4]);
  const rackDia = [6, 12, 18, 24, 30], rack = rackDia.map((d, i) => cylinder(group, d * 0.0125, d * 0.0125, 0.7, mat(0x9dbfdc, { rough: 0.5 }), [-1.7 + i * 0.85, 0.2 + d * 0.0125, -1.4], [Math.PI / 2, 0, 0], 20));
  const lab1 = makeLabel('', { width: 2.1 }); lab1.position.set(-1.9, 3.5, 0); group.add(lab1);
  const lab2 = makeLabel('', { width: 2.1 }); lab2.position.set(2.2, 3.5, 0); group.add(lab2);
  const lab3 = makeLabel('', { width: 3.2 }); lab3.position.set(0, 0.6, 1.8); group.add(lab3);
  let key = '';
  return {
    group,
    apply({ x, r }, s) {
      const radius = 0.025 * x, k = `${x}|${s.toFixed(2)}`;
      if (k !== key) {
        key = k;
        rod.geometry.dispose(); rod.geometry = new THREE.CylinderGeometry(radius, radius, 3.0, 32);
        const turns = 6, windPts = [];
        const wound01 = Math.max(0.02, s);
        const n = Math.max(4, Math.round(turns * 14 * wound01));
        for (let i = 0; i <= n; i++) { const u = i / (turns * 14), a = u * turns * Math.PI * 2; windPts.push([-3.1 + u * (2.4), 2.0 + Math.sin(a) * (radius + 0.045), Math.cos(a) * (radius + 0.045)]); }
        replaceGeometry(wound, tubeGeometry(windPts, 0.04, Math.max(8, n * 3), 5));
        const cr = 0.0375 * x, cp = [], cn = 4 * 16;
        for (let i = 0; i <= cn; i++) { const u = i / cn, a = u * 4 * Math.PI * 2; cp.push([0.9 + u * 2.6, 2.0 + Math.sin(a) * cr, Math.cos(a) * cr]); }
        replaceGeometry(curl, tubeGeometry(cp, 0.045, 120, 5));
        curl.visible = s > 0.3;
      }
      const near = rackDia.reduce((best, d, i) => Math.abs(d - x) < Math.abs(rackDia[best] - x) ? i : best, 0);
      rack.forEach((m, i) => m.material.color.set(i === near ? 0x3f7fb5 : 0x9dbfdc));
      lab1.userData.setText(`${x} mm rod`);
      lab2.userData.setText(`Curl ≈ ${r.value} mm`);
      lab3.userData.setText(`${r.details[0].value} mm of hair per turn`);
    },
  };
}
