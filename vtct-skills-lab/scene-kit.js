import * as THREE from './vendor/three.module.js';
export { THREE };

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smoothstep = t => { const c = clamp(t); return c * c * (3 - 2 * c); };

export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    transparent: o.opacity !== undefined && o.opacity < 1, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
  });
}
export const glassMat = (color = 0xd8f1f4, opacity = 0.28) => mat(color, { rough: 0.08, metal: 0.05, opacity, side: THREE.DoubleSide, depthWrite: false });

export function add(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.scale.set(...scale);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export const box = (p, w, h, d, m, pos, rot, scale) => add(p, new THREE.BoxGeometry(w, h, d), m, pos, rot, scale);
export const cylinder = (p, rt, rb, h, m, pos, rot, seg = 32, open = false) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m, pos, rot);
export const sphere = (p, r, m, pos, scale, seg = 24) => add(p, new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.66 | 0)), m, pos, undefined, scale);

export const colorAt = (stops, t) => {
  const arr = stops.map(c => new THREE.Color(c));
  const f = clamp(t) * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f));
  return arr[i].clone().lerp(arr[i + 1], f - i);
};

// Cylinder spanning two points (used for hair strands, wires, rods).
export function between(parent, a, b, radius, material, seg = 6) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va), len = dir.length() || 1e-4;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, seg), material);
  m.castShadow = true;
  setBetween(m, va, vb);
  parent.add(m);
  return m;
}
export function setBetween(mesh, va, vb) {
  const dir = new THREE.Vector3().subVectors(vb, va), len = Math.max(dir.length(), 1e-4);
  mesh.position.copy(va).addScaledVector(dir, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
export function tube(parent, points, radius, material, seg = 40, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, radial, false), material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
export function replaceGeometry(mesh, geometry) { mesh.geometry.dispose(); mesh.geometry = geometry; }
export function tubeGeometry(points, radius, seg = 40, radial = 6) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, radius, radial, false);
}

// Billboard text label whose text can change.
export function makeLabel(text, { width = 2.2, font = 'bold 44px system-ui, sans-serif', color = '#2a2320', bg = 'rgba(255,255,255,.92)', border = '#d9cdbf' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(width, width / 4, 1);
  sprite.renderOrder = 20;
  let last = null;
  sprite.userData.setText = value => {
    if (value === last) return;
    last = value;
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(4, 8, 504, 112, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(value), 256, 66, 480);
    texture.needsUpdate = true;
  };
  sprite.userData.setText(text);
  return sprite;
}

// Round dial with a needle. set(0..1) sweeps the needle across 270°.
export function makeGauge({ radius = 0.8, ticks = 10, color = '#fff8ef' } = {}) {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#2a2320'; c.lineWidth = 5;
  for (let i = 0; i <= ticks; i++) {
    const a = (-225 + (270 * i) / ticks) * Math.PI / 180, r1 = 100, r2 = i % 5 === 0 ? 78 : 88;
    c.beginPath(); c.moveTo(128 + Math.cos(a) * r1, 128 - Math.sin(a) * r1); c.lineTo(128 + Math.cos(a) * r2, 128 - Math.sin(a) * r2); c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.061;
  g.add(face);
  cylinder(g, radius + 0.06, radius + 0.06, 0.12, mat(0x3a3330, { metal: 0.4, rough: 0.35 }), [0, 0, 0], [Math.PI / 2, 0, 0], 48);
  const needlePivot = new THREE.Group(); needlePivot.position.z = 0.1; g.add(needlePivot);
  const needle = box(needlePivot, 0.04, radius * 0.82, 0.02, mat(0xb3261e), [0, radius * 0.38, 0]);
  sphere(needlePivot, 0.07, mat(0x2a2320), [0, 0, 0.0]);
  g.userData.set = v => { needlePivot.rotation.z = (135 - 270 * clamp(v)) * Math.PI / 180; };
  g.userData.set(0);
  return g;
}

export function makeThermometer({ height = 2.4, color = 0xd83a2e } = {}) {
  const g = new THREE.Group();
  box(g, 0.34, height + 0.3, 0.14, mat(0xf8f2e8, { rough: 0.5 }), [0, height / 2, 0]);
  const bulb = sphere(g, 0.2, mat(color, { emissive: color, ei: 0.25 }), [0, 0, 0.09], undefined, 16);
  const fill = box(g, 0.1, 1, 0.1, mat(color, { emissive: color, ei: 0.25 }), [0, 0, 0.09]);
  g.userData.set = v => { const h = Math.max(0.02, height * clamp(v)); fill.scale.y = h; fill.position.y = h / 2; };
  g.userData.bulb = bulb;
  g.userData.set(0.3);
  return g;
}

// 3D line chart with axes. setPoints([[xNorm, yNorm]…]) uses 0..1 coordinates.
export function makePlot({ width = 3.2, height = 1.8, color = 0xa8402b, maxPoints = 200 } = {}) {
  const g = new THREE.Group();
  box(g, width + 0.2, height + 0.2, 0.05, mat(0xfffaf3, { rough: 0.9 }), [width / 2, height / 2, -0.04]);
  box(g, width, 0.025, 0.03, mat(0x2a2320), [width / 2, 0, 0]);
  box(g, 0.025, height, 0.03, mat(0x2a2320), [0, height / 2, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPoints * 3), 3));
  geometry.setDrawRange(0, 0);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color }));
  line.frustumCulled = false;
  g.add(line);
  const extras = new THREE.Group(); g.add(extras);
  g.userData.setPoints = pts => {
    const attr = geometry.attributes.position, n = Math.min(pts.length, maxPoints);
    for (let i = 0; i < n; i++) attr.setXYZ(i, pts[i][0] * width, pts[i][1] * height, 0.02);
    attr.needsUpdate = true; geometry.setDrawRange(0, n);
  };
  g.userData.width = width; g.userData.height = height; g.userData.extras = extras;
  return g;
}

// Procedural head used for hair and make-up scenes. Face points to +z.
export function makeHead({ skin = 0xe8b99a } = {}) {
  const g = new THREE.Group();
  const skinMat = mat(skin, { rough: 0.7 });
  const head = sphere(g, 1, skinMat, [0, 0, 0], [0.92, 1.12, 1.0], 40);
  sphere(g, 0.17, skinMat, [0, -0.12, 1.0], [0.8, 1, 1.1], 16);                       // nose
  sphere(g, 0.16, skinMat, [-0.92, -0.02, 0.0], [0.4, 1, 0.8], 12);                   // ears
  sphere(g, 0.16, skinMat, [0.92, -0.02, 0.0], [0.4, 1, 0.8], 12);
  cylinder(g, 0.42, 0.5, 1.0, skinMat, [0, -1.25, -0.05], undefined, 24);
  const dark = mat(0x2a2320, { rough: 0.4 });
  sphere(g, 0.075, dark, [-0.33, 0.12, 0.88], [1, 0.7, 0.5], 12);
  sphere(g, 0.075, dark, [0.33, 0.12, 0.88], [1, 0.7, 0.5], 12);
  box(g, 0.32, 0.045, 0.06, mat(0xb06a5a), [0, -0.52, 0.9]);
  return { group: g, skinMat, head };
}

export function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose?.(); m.dispose(); }
  });
}
