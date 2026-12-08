import * as THREE from './vendor/three.module.js?v=20260823-1';

// Anatomical teaching models and compressed animation, not a neurosurgical plan.
// The procedure diagrams deliberately do not identify the blinded data groups.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = value => Math.max(0, Math.min(1, value));
const interval = (value, start, end) => clamp((value - start) / (end - start));
const ease = value => value * value * (3 - 2 * value);
const phase = (state, step) => state.stage >= step ? 1 : state.stage === step - 1 && state.running ? clamp(state.progress || 0) : 0;
const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .42, metalness: .06, ...options });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material); object.position.set(x, y, z);
  object.castShadow = !material.transparent; object.receiveShadow = true; parent.add(object); return object;
}
function roundGeometry(w, h, d, r = .06) {
  r = Math.min(r, w / 3, h / 3, d / 3);
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, steps: 1, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 6 }); g.center(); return g;
}
function rounded(parent, w, h, d, material, x = 0, y = 0, z = 0, r = .06) { return mesh(parent, roundGeometry(w, h, d, r), material, x, y, z); }
function sphere(parent, r, material, x = 0, y = 0, z = 0) { return mesh(parent, new THREE.SphereGeometry(r, 28, 20), material, x, y, z); }
function tube(parent, points, radius, material, segments = 52) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => Array.isArray(point) ? V(...point) : point)), segments, radius, 8, false), material);
}
function cylinder(parent, radius, length, material, x = 0, y = 0, z = 0) { return mesh(parent, new THREE.CylinderGeometry(radius, radius, length, 24), material, x, y, z); }
function panel(parent, w, h, x, y, z, resolution = 1024) {
  const canvas = document.createElement('canvas'); canvas.width = resolution; canvas.height = Math.round(resolution * h / w);
  const context = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const plane = mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }), x, y, z);
  plane.castShadow = plane.receiveShadow = false;
  return { canvas, context, map, plane };
}
function plaque(parent, title, w, h, x, y, z, foreground = '#173d48', background = '#edf6f3') {
  const p = panel(parent, w, h, x, y, z, 1024), c = p.context;
  c.fillStyle = background; c.fillRect(0, 0, p.canvas.width, p.canvas.height);
  c.fillStyle = foreground; c.font = `750 ${p.canvas.height * .48}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, p.canvas.width / 2, p.canvas.height * .52, p.canvas.width * .95); p.map.needsUpdate = true; return p;
}

function cortexGeometry(side) {
  const geometry = new THREE.SphereGeometry(1, 72, 50), positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    let x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const theta = Math.atan2(z, x), phi = Math.acos(Math.max(-1, Math.min(1, y)));
    const fold = 1 + .018 * Math.sin(theta * 17 + Math.sin(phi * 7) * 2.7) * Math.sin(phi * 16) + .012 * Math.sin(theta * 25 + phi * 12);
    // Slightly flattened medial wall and a fuller frontal lobe.
    x *= .59 * fold; y *= .79 * fold; z *= .67 * fold * (1 + .07 * y);
    positions.setXYZ(i, x + side * .40, y + 1.98, z - .06);
  }
  geometry.computeVertexNormals(); return geometry;
}

function brainDisplay(parent, x, active) {
  const g = new THREE.Group(); g.position.set(x, .02, -.12); parent.add(g);
  const dark = mat(0x183c4c, { metalness: .28, roughness: .29 }), ivory = mat(0xe9f0ee), steel = mat(0xa3babd, { metalness: .8, roughness: .26 });
  rounded(g, 2.73, .22, 1.72, dark, 0, .15, 0, .09);
  rounded(g, 2.55, .09, 1.56, ivory, 0, .29, 0, .035);
  const light = mat(active ? 0x48dac8 : 0xb8a6e4, { emissive: active ? 0x087f74 : 0x7861a0, emissiveIntensity: .4, roughness: .3 });
  rounded(g, 2.23, .035, .027, light, 0, .22, .878, .008);
  for (const xx of [-1.1, 1.1]) for (const zz of [-.62, .62]) cylinder(g, .1, .12, dark, xx, .045, zz);
  // Physical clear support below the anatomical model.
  cylinder(g, .15, .83, new THREE.MeshPhysicalMaterial({ color: 0xb9dce3, transparent: true, opacity: .25, metalness: .04, roughness: .1, depthWrite: false }), 0, .75, -.14);
  const rim = mesh(g, new THREE.TorusGeometry(.57, .025, 10, 80), steel, 0, .36, -.14); rim.rotation.x = Math.PI / 2;
  const cortex = new THREE.MeshPhysicalMaterial({ color: 0xdcaeb6, transparent: true, opacity: .18, roughness: .42, metalness: .0, depthWrite: false, side: THREE.DoubleSide });
  const ridgeMaterial = mat(0xc18c9e, { transparent: true, opacity: .48, depthWrite: false, roughness: .62 });
  const shell = new THREE.Group(); g.add(shell);
  for (const side of [-1, 1]) {
    const hemisphere = mesh(shell, cortexGeometry(side), cortex); hemisphere.name = active ? 'active-cortex-cutaway' : 'sham-cortex-cutaway'; hemisphere.renderOrder = 3;
    // Curving, irregular sulcal ridges follow the outer cortical surface. The
    // anterior medial window stays clear so deep nuclei remain visible.
    for (let band = 0; band < 13; band++) {
      const points = [];
      for (let step = 0; step <= 44; step++) {
        const u = step / 44, phi = .18 + u * 2.65;
        const theta = (side < 0 ? Math.PI : 0) + (band - 6) * .178 + .105 * Math.sin(u * 13 + band * 1.7) + .035 * Math.sin(u * 34 + band);
        points.push([side * .4 + .601 * Math.sin(phi) * Math.cos(theta), 1.98 + .802 * Math.cos(phi), -.06 + .681 * Math.sin(phi) * Math.sin(theta)]);
      }
      tube(shell, points, .018 + (band % 3) * .003, ridgeMaterial, 48).renderOrder = 4;
    }
    // Frontal crown folds establish the recognisable two-lobed silhouette.
    for (let band = 0; band < 5; band++) {
      const points = [];
      for (let step = 0; step <= 35; step++) {
        const u = step / 35, angle = -.55 + u * 1.52, phi = .31 + band * .17 + .055 * Math.sin(u * 12 + band);
        points.push([side * (.4 + .60 * Math.sin(phi) * Math.cos(angle)), 1.98 + .80 * Math.cos(phi), -.06 + .68 * Math.sin(phi) * Math.sin(angle)]);
      }
      tube(shell, points, .024, ridgeMaterial, 40).renderOrder = 4;
    }
  }
  const stem = tube(g, [[0, 1.5, -.13], [.02, 1.15, -.21], [.07, .92, -.2]], .13, mat(0xc2acaa), 30);
  const cerebellumPaint = mat(0xbca0af, { roughness: .64 });
  for (const side of [-1, 1]) {
    const cerebellum = sphere(g, .34, cerebellumPaint, side * .27, 1.29, -.45); cerebellum.scale.set(1, .72, .86);
    for (let band = 0; band < 6; band++) {
      const points = [];
      for (let step = 0; step <= 18; step++) { const a = .15 + step / 18 * 2.85; points.push([side * .27 + Math.cos(a) * .29, 1.12 + band * .049, -.45 + Math.sin(a) * .25]); }
      tube(g, points, .012, ridgeMaterial, 24);
    }
  }
  const caudateMaterial = mat(0xf1a852, { emissive: 0x9b4c0e, emissiveIntensity: .12, roughness: .34 });
  const putamenMaterial = mat(0x37b7c0, { emissive: 0x087b89, emissiveIntensity: .15, roughness: .3 });
  const caudates = [], putamens = [], targets = [];
  for (const side of [-1, 1]) {
    const caudate = tube(g, [[side * .25, 1.72, .28], [side * .22, 1.94, .33], [side * .22, 2.20, .22], [side * .34, 2.32, -.04], [side * .44, 2.20, -.27], [side * .37, 1.98, -.38]], .078, caudateMaterial, 60);
    caudate.name = `${active ? 'active' : 'sham'}-${side < 0 ? 'left' : 'right'}-caudate`; caudates.push(caudate);
    const head = sphere(g, .115, caudateMaterial, side * .25, 1.80, .28); head.scale.set(.9, 1.2, 1);
    const putamen = sphere(g, .23, putamenMaterial, side * .56, 1.89, .05); putamen.scale.set(.68, 1.51, .86); putamen.rotation.z = -side * .13;
    putamen.name = `${active ? 'active' : 'sham'}-${side < 0 ? 'left' : 'right'}-putamen`; putamens.push(putamen);
    targets.push(V(side * .25, 1.92, .29), V(side * .56, 1.89, .08));
  }
  // Pale ventricular cavities help situate the caudate heads medially.
  const ventricles = mat(0xe5f7fc, { transparent: true, opacity: .46, depthWrite: false, roughness: .2 });
  for (const side of [-1, 1]) tube(g, [[side * .07, 1.65, .12], [side * .09, 2.05, .15], [side * .14, 2.22, -.1], [side * .20, 2.0, -.35]], .038, ventricles, 40);
  const midline = tube(g, [[0, 2.7, .03], [0, 2.51, .23], [0, 2.3, .42]], .011, mat(0xa0acb5, { transparent: true, opacity: .55 }), 24);
  plaque(g, active ? 'AMT-130 DELIVERY' : 'SHAM PROCEDURE', 2.53, .23, 0, 3.09, .02, active ? '#0b716b' : '#6c527c');
  plaque(g, active ? 'AAV5 vector carries a miRNA gene' : 'No AMT-130 · no brain infusion', 2.58, .17, 0, 2.86, .12, '#4b6571', '#eaf0ef');
  return { g, targets, caudates, putamens, caudateMaterial, putamenMaterial, shell, stem, midline };
}

function catheter(parent) {
  const g = new THREE.Group(); parent.add(g);
  const needle = cylinder(g, .018, .42, mat(0xc3d8df, { metalness: .75, roughness: .2 }), 0, .21, 0);
  cylinder(g, .052, .14, mat(0x2a7892), 0, .49, 0);
  cylinder(g, .038, .10, mat(0xd9f0ed), 0, .61, 0);
  const halo = mesh(g, new THREE.TorusGeometry(.11, .014, 8, 40), mat(0x55dccb, { emissive: 0x138d87, emissiveIntensity: .4 }), 0, .69, 0); halo.rotation.x = Math.PI / 2;
  return { g, needle };
}

export function buildAMT130Scene(scene) {
  const root = scene.root, dark = mat(0x183b4d, { metalness: .18, roughness: .3 }), ivory = mat(0xe9f0ed);
  const active = brainDisplay(root, -1.55, true), sham = brainDisplay(root, 1.55, false);
  const labelBoard = new THREE.Group(); labelBoard.position.set(0, 1.01, 1.02); root.add(labelBoard);
  plaque(labelBoard, 'CAUDATE', 1.1, .17, -.75, .02, .08, '#92540a');
  plaque(labelBoard, 'PUTAMEN', 1.1, .17, .75, .02, .08, '#087c85');
  sphere(labelBoard, .047, mat(0xf1a852), -1.35, .02, .08);
  sphere(labelBoard, .047, mat(0x37b7c0), .15, .02, .08);

  const device = new THREE.Group(); device.position.set(0, .14, 1.48); device.scale.x = .88; root.add(device);
  rounded(device, 5.97, .71, .43, dark, 0, .39, 0, .07);
  rounded(device, 5.81, .58, .05, ivory, 0, .40, .239, .035);
  const trialScreen = panel(device, 2.77, .46, -1.44, .41, .271, 1200);
  const mechanismScreen = panel(device, 2.77, .46, 1.44, .41, .271, 1200);
  for (const side of [-1, 1]) rounded(device, .44, .11, .34, dark, side * 2.4, .055, 0, .025);
  scene.connectMains(device, 'aaq-amt130-clinical-display', [0, .26, -.25], 'left', [[-3.19, .05, -2.49], [-3.25, .05, -.5], [-3.1, .05, 1.0], [-.4, .05, 1.13]]);

  const activeCatheter = catheter(active.g), shamMarker = new THREE.Group(); sham.g.add(shamMarker);
  const superficialRing = mesh(shamMarker, new THREE.TorusGeometry(.13, .022, 12, 48), mat(0xb9a3d6, { emissive: 0x574177, emissiveIntensity: .3 }), .34, 2.78, 0); superficialRing.rotation.x = -Math.PI / 2;
  const scalpPoint = sphere(shamMarker, .047, mat(0xd8c5e8), .34, 2.78, 0);

  const deliveryParticles = [], distributed = [], vectorPaint = mat(0xc3f5ab, { emissive: 0x7edab6, emissiveIntensity: .85, roughness: .3 });
  for (let index = 0; index < 18; index++) {
    const particle = mesh(active.g, new THREE.IcosahedronGeometry(.025, 1), vectorPaint); particle.castShadow = false; deliveryParticles.push(particle);
  }
  for (let targetIndex = 0; targetIndex < 4; targetIndex++) for (let index = 0; index < 18; index++) {
    const angle = index * 2.399963, radius = .035 + .12 * Math.sqrt(index / 18), centre = active.targets[targetIndex];
    const particle = sphere(active.g, .018 + (index % 3) * .003, vectorPaint, centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle) * radius * 1.3, centre.z + Math.sin(index * 1.9) * .08);
    particle.castShadow = false; distributed.push({ particle, targetIndex, index });
  }
  const targetHalos = active.targets.map((position, index) => {
    const ring = mesh(active.g, new THREE.TorusGeometry(index % 2 ? .24 : .16, .009, 8, 64), mat(index % 2 ? 0x71edeb : 0xffd78d, { transparent: true, opacity: .7, emissive: index % 2 ? 0x139a9d : 0xb57524, emissiveIntensity: .5, depthWrite: false }), position.x, position.y, position.z + .13);
    ring.scale.y = index % 2 ? 1.4 : 1.05; return ring;
  });
  let lastScreen = '';
  const home = V(-.32, 3.11, .02), retract = V(.05, 3.17, -.04);
  const update = (state, time, redraw) => {
    const allocation = phase(state, 1), delivery = phase(state, 2), followup = phase(state, 3);
    // Four abstract target visits represent bilateral caudate and putamen.
    // Timing and geometry have no clinical units or correspondence to a route.
    const entering = interval(delivery, .02, .10), sequence = interval(delivery, .10, .79) * 4;
    const targetIndex = Math.min(3, Math.floor(sequence)), within = sequence - Math.floor(sequence), target = active.targets[targetIndex];
    const previous = active.targets[Math.max(0, targetIndex - 1)];
    const retreat = interval(delivery, .79, .87), shamProgress = interval(delivery, .87, 1);
    activeCatheter.g.visible = delivery > 0 && delivery < .88;
    const entry = target.clone().add(V(0, .4, 0));
    if (delivery < .1) activeCatheter.g.position.copy(home).lerp(entry, ease(entering));
    else if (delivery < .79) {
      const from = targetIndex === 0 ? entry : previous.clone().add(V(0, .22, 0));
      activeCatheter.g.position.copy(from).lerp(target, ease(interval(within, 0, .24)));
    } else activeCatheter.g.position.copy(active.targets[3]).lerp(retract, ease(retreat));
    const infusing = delivery >= .10 && delivery < .79 && within > .24;
    deliveryParticles.forEach((particle, index) => {
      particle.visible = infusing;
      const q = (within * 4 + index / deliveryParticles.length) % 1;
      particle.position.copy(target).add(V(Math.sin(index * 2.4) * .012, (1 - q) * .4, Math.cos(index * 2.4) * .012));
      particle.rotation.set(time * .4 + index, time * .6, 0);
    });
    distributed.forEach(({ particle, targetIndex: ti, index }) => {
      const coverage = clamp(sequence - ti - .24) / .76;
      particle.visible = delivery >= .79 || coverage > index / 18;
      particle.scale.setScalar(.82 + .12 * Math.sin(time * 2 + index));
    });
    targetHalos.forEach((halo, index) => { halo.visible = delivery > .1 && (index === targetIndex || delivery >= .79); halo.material.opacity = index === targetIndex && infusing ? .4 + .3 * Math.sin(time * 4) : .3; });
    const expression = followup;
    active.caudateMaterial.emissiveIntensity = .12 + .16 * expression;
    active.putamenMaterial.emissiveIntensity = .15 + .16 * expression;
    shamMarker.visible = shamProgress > 0;
    superficialRing.scale.setScalar(1 + Math.sin(shamProgress * Math.PI) * .2);
    const phaseName = state.stage === 0 ? state.running ? 'concealed-random-allocation' : 'consent-and-baseline'
      : state.stage === 1 ? !state.running ? 'procedure-comparison-ready' : delivery < .1 ? 'active-catheter-approach' : delivery < .79 ? infusing ? 'vector-delivery-to-striatum' : 'illustrative-target-transition' : delivery < .87 ? 'active-catheter-withdrawal' : 'superficial-sham-comparison'
        : state.stage === 2 ? state.running ? 'blinded-follow-up-and-rna-mechanism' : 'procedures-complete' : 'follow-up-complete';
    root.userData.amt130Motion = {
      phase: phaseName, stage: state.stage, schematic: true, activeInfusion: infusing, shamInfusion: false, shamBrainPenetration: false,
      infusionProgress: interval(delivery, .10, .79), targetRegions: ['bilateral caudate', 'bilateral putamen'],
      targetRegion: targetIndex % 2 ? 'putamen' : 'caudate', targetHemisphere: targetIndex < 2 ? 'left' : 'right',
      caudateDeliveryProgress: (clamp(sequence) + clamp(sequence - 2)) / 2,
      putamenDeliveryProgress: (clamp(sequence - 1) + clamp(sequence - 3)) / 2,
      catheterVisible: activeCatheter.g.visible, superficialShamVisible: shamMarker.visible,
      participantsAssigned: Math.round(26 * allocation), followupMonth: Math.round(12 * followup),
      mechanismPhase: expression < .25 ? 'vector-carries-miRNA-gene' : expression < .6 ? 'cell-produces-miRNA' : 'miRNA-targets-HTT-mRNA',
      vectorDelivered: delivery >= .79, procedureDiagramsIdentifyBlindedGroups: false,
      includesBothNormalAndMutantHTT: true, bilateralCaudateAndPutamen: true
    };
    const screenKey = `${phaseName}:${Math.floor(allocation * 30)}:${Math.floor(followup * 60)}:${state.stage}:${state.unblinded}`;
    if (screenKey === lastScreen && !redraw) return;
    lastScreen = screenKey;
    paintTrial(trialScreen, allocation, followup, state);
    paintMechanism(mechanismScreen, expression, delivery);
  };
  scene.updates.push(update);
  update({ stage: 0, progress: 0, running: false }, 0, true);
}

function screenBase(panelObject, title) {
  const { context: c, canvas } = panelObject, w = canvas.width, h = canvas.height;
  c.fillStyle = '#092b36'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#9dc7ce'; c.font = '700 25px system-ui'; c.textAlign = 'left'; c.fillText(title, 26, 35);
  return { c, w, h };
}
function paintTrial(p, allocation, followup, state) {
  const { c, w, h } = screenBase(p, 'CLINICAL TRIAL · TEACHING DATA');
  if (followup > 0 || state.stage >= 3) {
    c.fillStyle = '#79e0c9'; c.font = '750 36px system-ui'; c.fillText(`MONTH ${Math.round(12 * followup)} / 12`, 26, 89);
    c.fillStyle = '#d2e6e8'; c.font = '600 23px system-ui'; c.fillText('Safety • function • masked assessment', 26, 128);
    c.fillStyle = '#254c59'; c.fillRect(26, h - 33, w - 52, 9); c.fillStyle = '#79e0c9'; c.fillRect(26, h - 33, (w - 52) * followup, 9);
  } else {
    c.fillStyle = '#d2e6e8'; c.font = '650 26px system-ui'; c.fillText(allocation >= 1 ? '26 allocated · identities concealed' : allocation ? 'Randomising synthetic participants…' : 'Consent → baseline → randomise', 26, 79);
    for (let index = 0; index < 26; index++) {
      const initialX = 40 + index * 41, initialY = 128;
      const targetX = index < 16 ? 40 + index * 33 : 666 + (index - 16) * 43;
      const q = ease(clamp(allocation * 1.6 - index / 50));
      c.beginPath(); c.arc(initialX + (targetX - initialX) * q, initialY + Math.sin(q * Math.PI) * (index % 2 ? -12 : 12), 10, 0, Math.PI * 2);
      c.fillStyle = q > .98 ? '#87cdd7' : '#6e8f9b'; c.fill();
    }
    c.fillStyle = '#87aeb8'; c.font = '600 18px system-ui'; c.fillText('Diagram labels do not reveal the blinded data codes', 26, h - 17);
  }
  p.map.needsUpdate = true;
}
function paintMechanism(p, expression, delivery) {
  const { c, w, h } = screenBase(p, 'HOW THE INVESTIGATIONAL VECTOR WORKS');
  const labels = ['AAV5 + miRNA gene', 'Cell makes miRNA', 'Targets HTT mRNA'];
  const centres = [202, 597, 991], progress = delivery < 1 ? 0 : Math.min(2, Math.floor(expression * 3));
  labels.forEach((label, index) => {
    c.fillStyle = index <= progress && delivery >= 1 ? '#93e6ce' : '#557b89';
    if (index === 0) {
      c.beginPath(); for (let point = 0; point < 6; point++) { const angle = point / 6 * Math.PI * 2, x = centres[index] + Math.cos(angle) * 23, y = 82 + Math.sin(angle) * 23; point ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.moveTo(centres[index] - 12, 82); for (let x = 0; x < 25; x++) c.lineTo(centres[index] - 12 + x, 82 + Math.sin(x * .5) * 5); c.stroke();
    } else {
      c.strokeStyle = c.fillStyle; c.lineWidth = 4; c.beginPath();
      for (let x = 0; x < 65; x++) { const y = 82 + Math.sin(x * .19 + (index === progress ? expression * 6 : 0)) * 9; x ? c.lineTo(centres[index] - 32 + x, y) : c.moveTo(centres[index] - 32, y); } c.stroke();
      if (index === 2) { c.strokeStyle = '#efc68b'; c.beginPath(); c.moveTo(centres[index] - 17, 68); c.lineTo(centres[index] + 17, 68); c.stroke(); }
    }
    c.font = '650 22px system-ui'; c.textAlign = 'center'; c.fillText(label, centres[index], 128);
    if (index < 2) { c.fillStyle = '#6b99a5'; c.font = '700 40px system-ui'; c.fillText('→', centres[index] + 195, 96); }
  });
  c.textAlign = 'left'; c.fillStyle = '#b5d4db'; c.font = '600 19px system-ui'; c.fillText('Aims to lower both normal and mutant huntingtin', 26, h - 17);
  p.map.needsUpdate = true;
}
