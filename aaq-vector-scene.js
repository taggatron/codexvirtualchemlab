import * as THREE from './vendor/three.module.js?v=20260823-1';

// Molecular displays are enlarged, time-compressed teaching diagrams. No
// dimensions, sequence, production setting or manufacturing route is specified.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => v * v * (3 - 2 * v);
const between = (v, a, b) => ease(clamp((v - a) / (b - a)));
const phase = (s, n) => s.stage >= n ? 1 : s.stage === n - 1 && s.running ? clamp(s.progress || 0) : 0;
const C = { dark: 0x163d4b, ivory: 0xeaf1ee, teal: 0x31b8aa, gold: 0xf0bc62, purple: 0x9479cf, blue: 0x559ec3, pink: 0xda8fa7 };
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .08, ...extra });
const glass = (opacity = .16) => new THREE.MeshPhysicalMaterial({ color: 0xcfeef4, transparent: true, opacity, roughness: .08, metalness: .02, side: THREE.DoubleSide, depthWrite: false, clearcoat: .8 });
function mesh(p, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat); m.position.set(x, y, z); m.castShadow = !mat.transparent; m.receiveShadow = true; p.add(m); return m;
}
function sphere(p, r, mat, x = 0, y = 0, z = 0) { return mesh(p, new THREE.SphereGeometry(r, 32, 24), mat, x, y, z); }
function box(p, w, h, d, mat, x = 0, y = 0, z = 0) { return mesh(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z); }
function cylinder(p, r, h, mat, x = 0, y = 0, z = 0) { return mesh(p, new THREE.CylinderGeometry(r, r, h, 48), mat, x, y, z); }
function round(p, w, h, d, mat, x = 0, y = 0, z = 0, r = .05) {
  r = Math.min(r, w / 4, h / 4, d / 4); const a = w / 2, b = h / 2, s = new THREE.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSegments: 3, bevelSize: r, bevelThickness: r, curveSegments: 5, steps: 1 }); g.center(); return mesh(p, g, mat, x, y, z);
}
function tube(p, points, r, mat, segments = 50) { return mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(a => Array.isArray(a) ? V(...a) : a)), segments, r, 8, false), mat); }
function segment(p, start, end, r, mat) {
  const a = V(...start), b = V(...end), m = cylinder(p, r, a.distanceTo(b), mat); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); return m;
}
function ring(p, r, thick, mat, x, y, z, horizontal = false) { const m = mesh(p, new THREE.TorusGeometry(r, thick, 10, 80), mat, x, y, z); if (horizontal) m.rotation.x = Math.PI / 2; return m; }
function surface(p, w, h, x, y, z, pixelWidth = 1400) {
  const canvas = document.createElement('canvas'); canvas.width = pixelWidth; canvas.height = Math.round(pixelWidth * h / w);
  const ctx = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const m = mesh(p, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }), x, y, z); m.castShadow = m.receiveShadow = false;
  return { canvas, ctx, map, mesh: m };
}
function label(p, text, w, h, x, y, z, color = '#224c59', background = '#eaf1ee') {
  const panel = surface(p, w, h, x, y, z), { ctx, canvas, map } = panel;
  ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = color; ctx.font = `700 ${canvas.height * .47}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, canvas.width / 2, canvas.height * .51, canvas.width * .94); map.needsUpdate = true; return panel;
}
function arrow(p, a, b, color = C.teal, r = .026) {
  const dir = V(...b).sub(V(...a)), length = dir.length(), g = new THREE.Group(); p.add(g); g.position.set(...a); g.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  cylinder(g, r, length - .14, material(color), 0, (length - .14) / 2, 0);
  mesh(g, new THREE.ConeGeometry(r * 3.5, .18, 18), material(color), 0, length - .09, 0); return g;
}
function makeDNA(p, length = 1.65, r = .15, color = C.gold) {
  const g = new THREE.Group(); p.add(g); const points = [];
  for (let i = 0; i <= 100; i++) { const u = i / 100, a = u * Math.PI * 6; points.push([(u - .5) * length, Math.sin(a) * r, Math.cos(a) * r]); }
  tube(g, points, .025, material(color, { emissive: 0x664112, emissiveIntensity: .12 }), 100);
  // One backbone and short bases signify vector DNA, not a pre-made miRNA.
  for (let i = 0; i < 30; i++) { const u = i / 29, a = u * Math.PI * 6; segment(g, [(u - .5) * length, Math.sin(a) * r, Math.cos(a) * r], [(u - .5) * length, Math.sin(a) * r * .3, Math.cos(a) * r * .3], .018, material(i % 2 ? 0xf4ddb0 : 0xe39a45)); }
  return g;
}
function capsid(p, radius = .72, expanded = false) {
  const g = new THREE.Group(); p.add(g); const shape = new THREE.IcosahedronGeometry(radius, 0), attr = shape.attributes.position, facets = [];
  for (let i = 0; i < attr.count; i += 3) {
    const vertices = [0, 1, 2].map(j => V(attr.getX(i + j), attr.getY(i + j), attr.getZ(i + j))), centre = vertices[0].clone().add(vertices[1]).add(vertices[2]).divideScalar(3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flatMap(v => v.clone().sub(centre).multiplyScalar(.955).toArray()), 3)); geo.computeVertexNormals();
    const face = mesh(g, geo, material(i % 2 ? C.teal : 0x76d0c1, { metalness: .22, roughness: .28, side: THREE.DoubleSide })); face.position.copy(centre); face.userData.centre = centre; facets.push(face);
    const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vertices.map(v => v.clone().sub(centre).multiplyScalar(.955))), new THREE.LineBasicMaterial({ color: 0x146f73, transparent: true, opacity: .65 })); face.add(edge);
    const bead = sphere(face, radius * .07, material(0xa4e6d6, { metalness: .25 }), 0, 0, 0); bead.castShadow = false;
  }
  shape.dispose();
  const dna = makeDNA(g, radius * 1.33, radius * .17); dna.rotation.z = .3;
  return { g, facets, dna, setAssembly(v) { facets.forEach((f, i) => { const distance = 1 + (1 - v) * (expanded ? .35 : .65); f.position.copy(f.userData.centre).multiplyScalar(distance); f.visible = !(v > .8 && f.userData.centre.z > radius * .25 && i % 2 === 0); }); } };
}
function tinyVector(p, r = .1) {
  const g = new THREE.Group(); p.add(g); mesh(g, new THREE.IcosahedronGeometry(r, 1), material(C.teal, { metalness: .22, roughness: .26 })); ring(g, r * .68, .009, material(C.gold), 0, 0, r * .78); return g;
}
function vial(p, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  cylinder(g, .31, .89, glass(.32), 0, .51, 0); sphere(g, .31, glass(.2), 0, .15, 0).scale.y = .32;
  cylinder(g, .15, .21, glass(.4), 0, 1.05, 0); cylinder(g, .2, .12, material(0xa4b7be, { metalness: .8, roughness: .2 }), 0, 1.2, 0); cylinder(g, .15, .03, material(C.teal), 0, 1.277, 0);
  for (let i = 0; i < 20; i++) cylinder(g, .01, .095, material(0x7e969e), Math.cos(i * Math.PI / 10) * .202, 1.2, Math.sin(i * Math.PI / 10) * .202);
  const liquid = cylinder(g, .275, .58, material(0x8edbd4, { transparent: true, opacity: .53, roughness: .12, depthWrite: false }), 0, .42, 0);
  label(g, 'AAV5', .48, .18, 0, .65, .306); label(g, 'TEACHING MODEL', .5, .11, 0, .47, .31);
  return { g, liquid };
}

export function buildVectorScene(scene) {
  const root = scene.root, views = Array.from({ length: 5 }, () => { const g = new THREE.Group(); root.add(g); return g; });
  const dark = material(C.dark, { metalness: .2, roughness: .3 }), ivory = material(C.ivory), steel = material(0x9bb0b6, { metalness: .78, roughness: .23 });
  // A solid museum-style molecular workstation anchors the enlarged diagrams.
  const deck = new THREE.Group(); deck.position.set(0, .02, .08); root.add(deck);
  round(deck, 5.66, .23, 2.16, dark, 0, .17, 0, .075); round(deck, 5.47, .055, 2.04, ivory, 0, .315, 0, .02);
  round(deck, 5.07, .025, .035, material(C.teal, { emissive: 0x159383, emissiveIntensity: .5 }), 0, .215, 1.105, .005);
  for (const x of [-2.45, 2.45]) for (const z of [-.8, .8]) cylinder(deck, .1, .11, dark, x, .025, z);
  const heading = surface(root, 5.6, .26, 0, 3.3, .04);
  const subheading = surface(root, 5.5, .16, 0, 3.03, .06);
  const monitor = new THREE.Group(); monitor.position.set(0, .04, 1.48); root.add(monitor);
  round(monitor, 5.4, .56, .36, dark, 0, .32, 0, .06); const screen = surface(monitor, 5.11, .38, 0, .34, .195);
  scene.connectMains(monitor, 'aaq-vector-molecular-display', [0, .2, -.2], 'left', [[-3.15, .05, -2.5], [-3.12, .05, -.8], [-3.12, .05, 1.18], [-.25, .05, 1.2]]);

  // 1. A DNA expression cassette is assembled as components, not nucleotide instructions.
  const cassetteView = views[0], cassette = new THREE.Group(); cassetteView.add(cassette); cassette.position.set(0, 1.24, .2);
  const cassettePieces = [];
  const components = [{ x: -1.95, w: .5, color: C.blue, text: 'ITR' }, { x: -.94, w: 1.3, color: C.purple, text: 'CONTROL' }, { x: .65, w: 1.75, color: C.gold, text: 'miRNA GENE' }, { x: 1.95, w: .5, color: C.blue, text: 'ITR' }];
  for (let i = 0; i < components.length; i++) {
    const d = components[i], g = new THREE.Group(); cassette.add(g); g.position.x = d.x; round(g, d.w, .38, .28, material(d.color), 0, 0, 0, .05); label(g, d.text, d.w * .94, .19, 0, 0, .17, '#153b49', i === 2 ? '#f0bc62' : i === 1 ? '#c0b2e2' : '#9cc9df'); cassettePieces.push(g);
  }
  const assembledDNA = makeDNA(cassetteView, 4.2, .2); assembledDNA.position.set(0, 2.05, .15);
  for (const x of [-2.25, 2.25]) { cylinder(cassetteView, .07, .78, steel, x, .76, .1); sphere(cassetteView, .11, steel, x, 1.15, .1); }
  label(cassetteView, 'DNA ENCODING AN ARTIFICIAL microRNA', 4.8, .22, 0, 2.61, .15, '#805519');
  label(cassetteView, 'Payload DNA replaces the viral coding region', 4.9, .19, 0, .66, .46);

  // 2. Producer-cell functions are separated from the DNA carried in the vector.
  const packageView = views[1], cell = new THREE.Group(); packageView.add(cell); cell.position.set(-1.46, 1.62, .02);
  sphere(cell, .99, glass(.22)).scale.set(1, 1.03, .7);
  const membrane = ring(cell, 1, .032, material(0xa3cdb5), 0, 0, .1); membrane.scale.y = 1.03;
  sphere(cell, .39, material(0x9d86bb, { transparent: true, opacity: .42, depthWrite: false }), -.15, .02, .06).scale.z = .6;
  const nucleusDNA = makeDNA(cell, .5, .055); nucleusDNA.position.set(-.15, .02, .37);
  for (let i = 0; i < 10; i++) { const a = i * 2.4, r = .52 + (i % 3) * .09, o = sphere(cell, .09, material(0x90b5ba), Math.cos(a) * r, Math.sin(a) * r, .06); o.scale.set(1.5, .7, .7); o.rotation.z = a; }
  const cellVectors = Array.from({ length: 6 }, (_, i) => { const o = tinyVector(cell, .095); o.position.set(Math.cos(i * 2.4) * .57, Math.sin(i * 2.4) * .54, .43); return o; });
  label(packageView, 'PRODUCER CELL', 2.1, .2, -1.45, 2.76, .1);
  label(packageView, 'Insect-cell system · schematic', 2.45, .16, -1.45, .49, .45);
  const bigCapsid = capsid(packageView, .8, true); bigCapsid.g.position.set(1.4, 1.6, .12);
  label(packageView, 'AAV5 PROTEIN CAPSID', 2.45, .2, 1.45, 2.76, .1, '#0b7d73');
  label(packageView, 'DNA payload inside · cutaway', 2.5, .16, 1.45, .49, .45);
  arrow(packageView, [-.26, 1.65, .28], [.25, 1.65, .28], C.gold);

  // 3. Fraction routing is a conceptual purification display, not a protocol.
  const purifyView = views[2], column = new THREE.Group(); purifyView.add(column); column.position.set(-.4, .4, -.03);
  round(column, 1.12, .16, .95, dark, 0, .06, 0); cylinder(column, .32, 1.78, glass(.24), 0, 1.1, 0); cylinder(column, .38, .12, steel, 0, .23, 0); cylinder(column, .38, .14, steel, 0, 2.01, 0);
  const columnFill = cylinder(column, .285, 1.54, material(0xaddbd7, { transparent: true, opacity: .24, depthWrite: false }), 0, 1.1, 0);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = .18 * Math.sqrt((i % 7) / 7), o = sphere(column, .034, material(0xe6dfc7, { transparent: true, opacity: .7 }), Math.cos(a) * rr, .44 + (i / 26) * 1.2, Math.sin(a) * rr); o.castShadow = false; }
  const crude = new THREE.Group(); purifyView.add(crude); crude.position.set(-1.9, 1.74, .05);
  sphere(crude, .63, glass(.17)); ring(crude, .64, .018, material(0xaac6c6), 0, 0, .02);
  const crudeParticles = Array.from({ length: 12 }, (_, i) => { const o = i % 3 === 0 ? sphere(crude, .075, material(C.pink)) : tinyVector(crude, .075); const a = i * 2.4; o.position.set(Math.cos(a) * .46, Math.sin(a) * .43, Math.sin(i) * .2); return o; });
  arrow(purifyView, [-1.2, 1.7, .13], [-.82, 1.7, .13]);
  const product = vial(purifyView, 1.64, .38, .1);
  tube(purifyView, [[-.39, .62, .05], [.23, .6, .05], [.6, 1.08, .05], [1.31, 1.27, .05]], .018, material(0x80bfb6));
  const purifyParticles = Array.from({ length: 8 }, () => tinyVector(purifyView, .07));
  const rejected = Array.from({ length: 6 }, () => sphere(purifyView, .065, material(C.pink)));
  const waste = round(purifyView, .78, .07, .6, material(0xdcc9ce), .44, .41, .49); label(purifyView, 'SEPARATED MATERIAL', 1.45, .16, .43, .68, .78, '#916775');
  label(purifyView, 'MIXTURE', 1.2, .18, -1.9, 2.59, .1); label(purifyView, 'SEPARATION', 1.4, .18, -.4, 2.59, .1); label(purifyView, 'VECTOR SAMPLE', 1.65, .18, 1.65, 2.59, .1, '#0b7d73');

  // 4. A large laboratory display reveals fictional evidence by category.
  const qcView = views[3], qcVector = capsid(qcView, .8); qcVector.g.position.set(-1.48, 1.75, .12); qcVector.setAssembly(1);
  label(qcView, 'INSPECT THE EVIDENCE', 2.15, .2, -1.46, 2.75, .1);
  const qcVial = vial(qcView, -1.45, .36, .14); qcVial.g.scale.setScalar(.52);
  round(qcView, 2.7, 2.13, .17, dark, 1.12, 1.68, .06, .06); const qcScreen = surface(qcView, 2.47, 1.9, 1.12, 1.68, .154);
  cylinder(qcView, .12, .25, steel, 1.12, .5, -.01);

  // 5. Neuronal mechanism is a separate explanatory model, never administration.
  const neuronView = views[4], neuron = new THREE.Group(); neuronView.add(neuron); neuron.position.set(-1.5, 1.58, .06); neuron.scale.setScalar(.88);
  const neuronPaint = material(0xd7b3b6, { roughness: .5 });
  sphere(neuron, .72, material(0xdbb7c0, { transparent: true, opacity: .32, depthWrite: false })).scale.z = .55;
  ring(neuron, .73, .035, neuronPaint, 0, 0, .05);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7, x = Math.cos(a), y = Math.sin(a), end = [.99 * x, .99 * y, -.02];
    tube(neuron, [[.64 * x, .64 * y, 0], [.84 * x, .84 * y, .02], end], .04, neuronPaint);
    for (const sign of [-1, 1]) tube(neuron, [end, [1.08 * x - sign * .1 * y, 1.08 * y + sign * .1 * x, -.02], [1.15 * x - sign * .17 * y, 1.15 * y + sign * .17 * x, -.04]], .021, neuronPaint);
  }
  sphere(neuron, .34, material(0xa996c7, { transparent: true, opacity: .6, depthWrite: false }), -.12, .04, .17).scale.z = .65;
  const neuronDNA = makeDNA(neuron, .44, .055); neuronDNA.position.set(-.12, .04, .42);
  const enteringVector = tinyVector(neuronView, .13);
  const rna = new THREE.Group(); neuronView.add(rna); rna.position.set(.43, 2.04, .17);
  const rnaPoints = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; rnaPoints.push([Math.cos(a) * .17, Math.sin(a) * .27, 0]); } rnaPoints.push([.18, -.31, 0], [.25, -.44, 0]);
  tube(rna, rnaPoints, .028, material(C.gold));
  const mrna = new THREE.Group(); neuronView.add(mrna); mrna.position.set(1.62, 1.7, .2);
  const fragments = [];
  for (let i = 0; i < 9; i++) { const x = (i - 4) * .15, frag = tube(mrna, [[x - .06, Math.sin(i) * .045, 0], [x, Math.sin(i + .5) * .05, .01], [x + .06, Math.sin(i + 1) * .04, 0]], .027, material(C.purple)); fragments.push(frag); }
  const proteins = Array.from({ length: 8 }, (_, i) => { const g = new THREE.Group(); neuronView.add(g); g.position.set(.77 + (i % 4) * .39, .77 + Math.floor(i / 4) * .28, .15); for (let j = 0; j < 5; j++) sphere(g, .055, material(i % 2 ? C.blue : C.pink), Math.cos(j * 1.4) * .07, Math.sin(j * 1.4) * .05, j * .008); return g; });
  arrow(neuronView, [-.55, 1.95, .2], [.06, 1.95, .2], C.gold);
  arrow(neuronView, [.68, 2.02, .2], [1.19, 1.77, .2], C.gold);
  label(neuronView, 'NEURON', 1.55, .2, -1.5, 2.72, .1); label(neuronView, 'microRNA', 1.05, .18, .42, 2.55, .2, '#9a681f'); label(neuronView, 'HTT mRNA', 1.27, .18, 1.67, 2.13, .2, '#7456a1');
  label(neuronView, 'Normal + mutant HTT protein', 2.7, .17, 1.2, .49, .45);

  const headings = ['ASSEMBLE THE DNA PAYLOAD', 'PACKAGE THE AAV5 VECTOR', 'SEPARATE THE VECTOR SAMPLE', 'REVIEW THE QUALITY CHECKS', 'FOLLOW THE CELLULAR MECHANISM'];
  const subtitles = ['An expression cassette · not free microRNA', 'Producer functions stay separate from the therapeutic cargo', 'Conceptual separation · no manufacturing settings', 'Fictional teaching evidence · not a real batch decision', 'DNA → microRNA → HTT mRNA → less HTT protein'];
  let lastPaint = '';
  scene.updates.push((state, time, redraw) => {
    const view = state.running ? Math.min(4, state.stage) : state.stage === 0 ? 0 : Math.min(4, state.stage - 1), progress = state.running ? clamp(state.progress || 0) : 0;
    views.forEach((g, i) => { g.visible = i === view; });
    const dnaP = phase(state, 1), packP = phase(state, 2), purifyP = phase(state, 3), qcP = phase(state, 4), mechanismP = phase(state, 5), held = Number(state.parameter) > 0;
    cassettePieces.forEach((g, i) => { const p = between(dnaP, i * .12, .55 + i * .12); g.position.y = (1 - p) * (.43 + .09 * i); g.position.x = components[i].x + (1 - p) * (i < 2 ? -.16 : .16); g.rotation.z = (1 - p) * (i % 2 ? -.07 : .07); });
    assembledDNA.rotation.x = time * .14; assembledDNA.scale.x = .7 + .3 * dnaP;
    bigCapsid.setAssembly(between(packP, .2, .88)); bigCapsid.g.rotation.y = .35 + Math.sin(time * .25) * .22; bigCapsid.g.rotation.z = .12;
    bigCapsid.dna.scale.setScalar(.25 + .75 * between(packP, .04, .42)); cellVectors.forEach((g, i) => { g.visible = packP > .18 + i * .08; g.rotation.y = time * .3 + i; });
    crudeParticles.forEach((g, i) => { g.visible = purifyP < .8 || i % 3 === 0; g.rotation.y = time * .3 + i; });
    const flow = purifyP > .08 && purifyP < .93;
    purifyParticles.forEach((g, i) => { g.visible = flow; const q = (purifyP * 2.5 + i / 8) % 1; if (q < .45) g.position.set(-.4 + Math.sin(i) * .1, 2.19 - q / .45 * 1.48, .2); else { const t = (q - .45) / .55; g.position.set(-.4 + t * 2.04, .7 + Math.sin(t * Math.PI) * .37, .2); } g.rotation.y = time + i; });
    rejected.forEach((g, i) => { g.visible = purifyP > .2; const p = clamp((purifyP - .2 - i * .04) / .45); g.position.set(-.35 + p * .78 + Math.sin(i) * .14, 1.04 - p * .58, .45 + Math.cos(i) * .13); });
    product.liquid.scale.y = .12 + .88 * purifyP; product.liquid.position.y = .14 + .29 * (.12 + .88 * purifyP);
    qcVector.g.rotation.y = .35 + Math.sin(time * .25) * .3; qcVector.g.rotation.z = .08;
    const uptake = between(mechanismP, .02, .27), expression = between(mechanismP, .25, .55), targeting = between(mechanismP, .52, .83);
    enteringVector.visible = mechanismP > 0 && mechanismP < .3; enteringVector.position.set(-2.65 + uptake * 1.03, 2.54 - uptake * .79, .35); enteringVector.rotation.y = time;
    neuronDNA.visible = uptake >= .85; rna.visible = expression > 0; rna.scale.setScalar(.15 + .85 * expression); rna.position.x = .15 + .28 * expression;
    fragments.forEach((g, i) => { g.position.y = targeting * Math.sin(i * 2.2) * .26; g.position.x = targeting * (i - 4) * .035; g.rotation.z = targeting * Math.sin(i) * .65; g.visible = targeting < .72 || i % 3 === 0; });
    proteins.forEach((g, i) => { g.visible = mechanismP < .84 || i < 4; g.scale.setScalar(1 - between(mechanismP, .75, .98) * (i < 4 ? 0 : .8)); });
    const phaseName = view === 0 ? dnaP === 0 ? 'cassette-ready' : dnaP < 1 ? 'assembling-DNA-cassette' : 'cassette-assembled'
      : view === 1 ? packP === 0 ? 'producer-cell-ready' : packP < .88 ? 'packaging-DNA-in-capsid' : 'packaged-vector'
        : view === 2 ? purifyP === 0 ? 'separation-ready' : purifyP < 1 ? 'separating-vector-and-other-material' : 'sample-separated'
          : view === 3 ? qcP === 0 ? 'quality-review-ready' : qcP < 1 ? 'revealing-quality-evidence' : 'quality-evidence-ready'
            : mechanismP === 0 ? 'mechanism-ready' : mechanismP < .28 ? 'neuronal-uptake' : mechanismP < .55 ? 'microRNA-expression' : mechanismP < .84 ? 'HTT-mRNA-targeting' : 'reduced-HTT-production';
    root.userData.vectorMotion = { phase: phaseName, activeView: view, stage: state.stage, schematic: true, cargoDNA: true, capsidType: 'AAV5', adenovirus: false, packaged: packP >= 1, packagingProgress: packP, purified: purifyP >= 1, purificationProgress: purifyP, qualityChecksRevealed: Math.min(4, Math.floor(qcP * 4 + .001)), mechanismPhase: phaseName, mechanismProgress: mechanismP, referenceMechanismOnly: held && view === 4, clinicalAdministration: false, payloadContainsViralCodingGenes: false, includesBothNormalAndMutantHTT: true, editsPatientDNA: false };
    const signature = `${view}:${Math.floor(progress * 40)}:${state.stage}:${Number(state.parameter)}`;
    if (signature === lastPaint && !redraw) return; lastPaint = signature;
    paintLabel(heading, headings[view], '#173f4c', '#eaf0ef');
    paintLabel(subheading, view === 4 && held ? 'REFERENCE MECHANISM · NOT THIS HELD TEACHING BATCH' : subtitles[view], held && view === 4 ? '#96631d' : '#587780', '#eaf0ef');
    paintMonitor(screen, view, [dnaP, packP, purifyP, qcP, mechanismP][view], held);
    paintQC(qcScreen, qcP, Number(state.parameter));
  });
}
function paintLabel(panel, text, color, background) {
  const { ctx: c, canvas: { width: w, height: h }, map } = panel; c.fillStyle = background; c.fillRect(0, 0, w, h); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `750 ${h * .48}px system-ui`; c.fillText(text, w / 2, h * .52, w * .97); map.needsUpdate = true;
}
function paintMonitor(panel, view, progress, held) {
  const { ctx: c, canvas: { width: w, height: h }, map } = panel;
  c.fillStyle = '#0d2d38'; c.fillRect(0, 0, w, h);
  const titles = ['DNA PAYLOAD', 'AAV5 PACKAGING', 'SAMPLE SEPARATION', 'FICTIONAL QUALITY EVIDENCE', held ? 'REFERENCE MECHANISM' : 'CELLULAR MECHANISM'];
  const copy = ['AAV is different from adenovirus', 'Viral production genes are not the therapeutic cargo', 'Separate vector material from unwanted material', 'Identity · purity · DNA cargo · biological activity', 'Lowers normal and mutant HTT · does not repair DNA'];
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `750 ${h * .22}px system-ui`; c.fillStyle = '#84dcc9'; c.fillText(titles[view], w * .035, h * .29, w * .82);
  c.font = `550 ${h * .18}px system-ui`; c.fillStyle = '#d0e2e7'; c.fillText(copy[view], w * .035, h * .61, w * .93);
  for (let i = 0; i < 5; i++) { c.fillStyle = i < view ? '#3cbaa6' : i === view ? '#e9bc68' : '#375560'; c.fillRect(w * (.035 + i * .19), h * .85, w * .17 * (i === view ? .25 + progress * .75 : 1), h * .035); }
  map.needsUpdate = true;
}
function paintQC(panel, progress, batch) {
  const { ctx: c, canvas: { width: w, height: h }, map } = panel;
  c.fillStyle = '#f2f6f2'; c.fillRect(0, 0, w, h); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#315a63'; c.font = `750 ${h * .065}px system-ui`; c.fillText('TEACHING BATCH CHECKS', w * .06, h * .09, w * .88);
  const rows = [['IDENTITY', batch === 1 ? 'Mismatch signal' : 'Expected identity'], ['PURITY', batch === 2 ? 'Impurity signal' : 'No flagged signal'], ['PACKAGED DNA', 'Intact cargo signal'], ['BIOLOGICAL ACTIVITY', 'RNA-silencing signal']];
  rows.forEach(([title, detail], i) => { const shown = progress + .00025 >= (i + 1) / 4, flagged = shown && ((batch === 1 && i === 0) || (batch === 2 && i === 1)), y = h * (.24 + i * .185); c.fillStyle = shown ? flagged ? '#f3e5cc' : '#dceee7' : '#e6ece9'; c.fillRect(w * .055, y - h * .06, w * .89, h * .145); c.fillStyle = shown ? flagged ? '#b2792d' : '#188777' : '#a0b3b6'; c.beginPath(); c.arc(w * .12, y + h * .005, h * .022, 0, Math.PI * 2); c.fill(); c.font = `750 ${h * .044}px system-ui`; c.fillStyle = '#36565e'; c.fillText(title, w * .2, y - h * .015); c.font = `550 ${h * .048}px system-ui`; c.fillStyle = shown ? flagged ? '#875c22' : '#306e62' : '#829b9e'; c.fillText(shown ? detail : 'Awaiting evidence', w * .2, y + h * .038, w * .7); });
  map.needsUpdate = true;
}
