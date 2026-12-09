// Beauty practicals B: body massage, galvanic, faradic, vacuum suction, aromatherapy, stone therapy.
// Every prop is generated in code (lathe bottles, lofted anatomy, PBR materials, canvas decals) – no external assets.
import {
  THREE, mat, plastic, ceramic, rubber, metalMat, chrome, fabric, woodMat, glass, liquid, skinMat,
  add, box, roundedBox, cylinder, sphere, torus, lathe, latheGeometry, smoothProfile, vesselProfile, mergeGeometries,
  between, setBetween, tube, makeLabel, makeGauge, makeThermometer, makeHead, makeHand, makeBench,
  canvasTexture, noiseTexture, labelTexture, colorAt, lerp, clamp, smoothstep, rng,
} from './scene-kit.js';
import { tension, stoneTemperature, GALVANIC_AREA_CM2 } from './models.js';

const SKIN = 0xe3b393;
const PI = Math.PI, TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
const gauss = (x, c, s) => Math.exp(-(((x - c) / s) ** 2));
const mix = (a, b, t) => a + (b - a) * t;

// Monotone-ish cubic through [[x, value], …] keys (x ascending).
function keyInterp(keys, x) {
  const n = keys.length;
  if (x <= keys[0][0]) return keys[0][1];
  if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (x > keys[i + 1][0]) i++;
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1];
  const m0 = i > 0 ? (y1 - keys[i - 1][1]) / (x1 - keys[i - 1][0]) : (y1 - y0) / (x1 - x0);
  const m1 = i < n - 2 ? (keys[i + 2][1] - y0) / (keys[i + 2][0] - x0) : (y1 - y0) / (x1 - x0);
  const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
}

// Generic (nu+1)×(nv+1) parametric surface. fn(u,v,p) fills p=[x,y,z,(uvU,uvV)].
// Default winding is outward for sections x=…, (z=cos, y=sin); pass flip for the opposite handedness.
function gridGeometry(nu, nv, fn, { flip = false, poles = false, seam = true, uvScale = [1, 1] } = {}) {
  const count = (nu + 1) * (nv + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), p = [0, 0, 0, 0, 0];
  let k = 0;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv; p[3] = u * uvScale[0]; p[4] = v * uvScale[1];
    fn(u, v, p);
    pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2]; uv[k * 2] = p[3]; uv[k * 2 + 1] = p[4]; k++;
  }
  const idx = new Uint32Array(nu * nv * 6); let n = 0;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
    if (flip) { idx[n++] = a; idx[n++] = b; idx[n++] = c; idx[n++] = b; idx[n++] = d; idx[n++] = c; }
    else { idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const nor = g.attributes.normal;
  if (seam) for (let i = 0; i <= nu; i++) {
    const a = i * (nv + 1), b = a + nv; const x = nor.getX(a) + nor.getX(b), y = nor.getY(a) + nor.getY(b), z = nor.getZ(a) + nor.getZ(b), l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(a, x / l, y / l, z / l); nor.setXYZ(b, x / l, y / l, z / l);
  }
  if (poles) for (const i of (poles === 'start' ? [0] : [0, nu])) {
    let x = 0, y = 0, z = 0; for (let j = 0; j <= nv; j++) { const q = i * (nv + 1) + j; x += nor.getX(q); y += nor.getY(q); z += nor.getZ(q); }
    const l = Math.hypot(x, y, z) || 1; for (let j = 0; j <= nv; j++) nor.setXYZ(i * (nv + 1) + j, x / l, y / l, z / l);
  }
  return g;
}
// Tube-like sweep of a (possibly elliptical) cross-section along a curve; radiusFn(u) shapes it.
function sweepGeometry(curve, radiusFn, { seg = 64, radial = 20, ellipse = [1, 1], uvLen = 1 } = {}) {
  const fr = curve.computeFrenetFrames(seg, false), P = []; for (let i = 0; i <= seg; i++) P.push(curve.getPointAt(i / seg));
  return gridGeometry(seg, radial, (u, v, p) => {
    const i = Math.round(u * seg), r = radiusFn(u), a = v * TAU, cs = Math.cos(a) * ellipse[0], sn = Math.sin(a) * ellipse[1], N = fr.normals[i], B = fr.binormals[i];
    p[0] = P[i].x + (N.x * cs + B.x * sn) * r; p[1] = P[i].y + (N.y * cs + B.y * sn) * r; p[2] = P[i].z + (N.z * cs + B.z * sn) * r; p[3] = u * uvLen; p[4] = v;
  }, { flip: true, poles: true });
}
const capShape = (u, e = 0.08) => Math.sqrt(clamp(1 - Math.pow(Math.max(0, e - u, u - (1 - e)) / e, 2)));
const curveOf = pts => new THREE.CatmullRomCurve3(pts.map(p => V3(...p)));

// Helical coil wrapped around a curve (coiled leads, spiral-wound hose reinforcement).
function coilGeometry(curve, { coilR = 0.08, turns = 20, tubeR = 0.012, seg = 400, radial = 5 } = {}) {
  const fr = curve.computeFrenetFrames(seg, false), pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * turns * TAU, c = curve.getPointAt(i / seg), N = fr.normals[i], B = fr.binormals[i];
    pts.push(c.clone().addScaledVector(N, Math.cos(a) * coilR).addScaledVector(B, Math.sin(a) * coilR));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, tubeR, radial, false);
}
// Flat-ribbon line (screen traces, chart curves) that can be rewritten every frame without allocation.
function makeRibbon(maxPts, material) {
  const geo = new THREE.BufferGeometry(), arr = new Float32Array(maxPts * 6), attr = new THREE.BufferAttribute(arr, 3);
  attr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', attr);
  const idx = []; for (let i = 0; i < maxPts - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false;
  mesh.userData.set = (pts, w, z = 0) => {
    const n = Math.min(pts.length, maxPts);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const ddx = b[0] - a[0], ddy = b[1] - a[1], l = Math.hypot(ddx, ddy) || 1, dx = (-ddy / l) * w / 2, dy = (ddx / l) * w / 2;
      arr[i * 6] = pts[i][0] + dx; arr[i * 6 + 1] = pts[i][1] + dy; arr[i * 6 + 2] = z;
      arr[i * 6 + 3] = pts[i][0] - dx; arr[i * 6 + 4] = pts[i][1] - dy; arr[i * 6 + 5] = z;
    }
    attr.needsUpdate = true; geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
  };
  return mesh;
}
let glowCache = null;
const glowTex = () => glowCache || (glowCache = canvasTexture(64, 64, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}));
const glowSprite = (parent, color, size, pos, blending = THREE.AdditiveBlending, opacity = 0.9) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending, transparent: true, depthWrite: false, opacity, toneMapped: false }));
  s.scale.set(size, size, 1); s.position.set(...pos); parent.add(s); return s;
};
// Flat printed decal (labels on devices, scales, graticules).
function decal(parent, w, h, tex, pos, rot = [0, 0, 0], o = {}) {
  const m = o.basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: o.toneMapped ?? false }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: o.rough ?? 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function knob(parent, pos, { r = 0.17, h = 0.14, color = 0x2b2b32, rot = [PI / 2, 0, 0], angle = 0, accent = 0xf2f2f2, metal = false } = {}) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
  lathe(g, [[0.001, 0], [r * 1.14, 0], [r * 1.12, h * 0.2], [r, h * 0.4], [r * 0.96, h * 0.85], [r * 0.78, h], [0.001, h * 1.02]], metal ? metalMat(color, { brushed: true }) : plastic(color, { rough: 0.38 }), [0, 0, 0], undefined, 40);
  const ind = box(g, r * 0.1, 0.01, r * 0.72, mat(accent, { rough: 0.4 }), [Math.sin(angle) * r * 0.42, h * 1.0, Math.cos(angle) * r * 0.42]); ind.rotation.y = angle; ind.castShadow = false;
  const skirt = torus(g, r * 1.22, r * 0.07, mat(0x1b1b1f, { rough: 0.7 }), [0, 0.01, 0], [PI / 2, 0, 0]); skirt.castShadow = false;
  return g;
}
function feet(parent, w, d, y = 0, r = 0.09, color = 0x1d1b1a) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylinder(parent, r, r * 1.08, 0.07, rubber(color, { rough: 0.9 }), [sx * (w / 2 - 0.22), y + 0.035, sz * (d / 2 - 0.22)]); }
function plug(parent, pos, dir, { color = 0x1c1c20, pin = true } = {}) {
  const g = new THREE.Group(); g.position.set(...pos); g.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...dir).normalize()); parent.add(g);
  lathe(g, [[0.001, -0.02], [0.06, -0.02], [0.075, 0.05], [0.07, 0.2], [0.05, 0.26], [0.001, 0.26]], rubber(color, { rough: 0.5 }), [0, 0, 0], undefined, 18);
  if (pin) { cylinder(g, 0.028, 0.028, 0.16, chrome(), [0, -0.1, 0], undefined, 12); cylinder(g, 0.04, 0.04, 0.03, chrome(), [0, -0.025, 0], undefined, 12); }
  return g;
}
// Wrapped printed label on a bottle.
function wrapLabel(parent, r, y, h, lines, { arc = 2.3, bg = '#fbf7ee', fg = '#2a2320', accent = '#a8402b', pos = [0, 0, 0] } = {}) {
  const geo = new THREE.CylinderGeometry(r * 1.012, r * 1.012, h, 40, 1, true, -arc / 2, arc);
  const m = new THREE.MeshStandardMaterial({ map: labelTexture(lines, { bg, fg, accent }), roughness: 0.55, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(pos[0], y, pos[2]); mesh.castShadow = false; parent.add(mesh); return mesh;
}
// Hollow glass/plastic bottle with liquid, built from a smooth lathe profile (z axis faces camera).
function bottle(parent, { pos = [0, 0, 0], r = 0.4, h = 1.3, neckR = 0.15, glassColor = 0xdcf3f6, glassOpacity = 0.32, liquidColor = null, fill = 0.55, wall = 0.035, shoulder = 0.7 } = {}) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const outer = [[0.0005, 0], [r * 0.78, 0], [r * 0.97, 0.06], [r, h * 0.2], [r, h * shoulder - 0.05], [r * 0.9, h * (shoulder + 0.08)], [neckR * 1.5, h * 0.88], [neckR * 1.05, h * 0.935], [neckR, h * 0.96], [neckR * 1.1, h]];
  lathe(g, vesselProfile(outer, wall), glass({ color: glassColor, opacity: glassOpacity, envI: 2 }), [0, 0, 0], undefined, 56);
  let liq = null;
  if (liquidColor !== null) { const fy = wall + (h * shoulder - 0.05 - wall) * fill; liq = lathe(g, [[0.001, wall], [r * 0.8 - wall, wall], [r - wall * 1.3, wall + 0.08], [r - wall * 1.3, fy], [0.001, fy]], liquid(liquidColor, { opacity: 0.93 }), [0, 0, 0], undefined, 48); }
  return { group: g, liquid: liq };
}
const dropperTop = (parent, y, neckR, { collar = 0x1c1a19, bulb = 0x1a1818, glassH = 0 } = {}) => {
  const g = new THREE.Group(); g.position.y = y; parent.add(g);
  lathe(g, [[neckR * 0.9, -0.12], [neckR * 1.32, -0.1], [neckR * 1.34, 0.05], [neckR * 1.26, 0.2], [neckR * 1.0, 0.24]], plastic(collar, { rough: 0.3 }), [0, 0, 0], undefined, 40);
  for (let i = 0; i < 4; i++) torus(g, neckR * 1.33, 0.012, plastic(collar), [0, -0.08 + i * 0.07, 0], [PI / 2, 0, 0]).castShadow = false;
  lathe(g, [[neckR * 0.55, 0.22], [neckR * 0.95, 0.28], [neckR * 0.88, 0.5], [neckR * 0.62, 0.72], [neckR * 0.3, 0.84], [0.001, 0.87]], mat(bulb, { rough: 0.5, clearcoat: 0.3, ccRough: 0.4 }), [0, 0, 0], undefined, 36);
  if (glassH) cylinder(g, 0.032, 0.026, glassH, glass({ opacity: 0.45 }), [0, -glassH / 2 - 0.1, 0], undefined, 16);
  return g;
};
const toWorld = (local, origin, rotY) => V3(...local).applyEuler(new THREE.Euler(0, rotY, 0)).add(V3(...origin));
function drapedTowelMat(color = 0xf4efe6, scale = 1) { return fabric(color, { repeat: [1, 1], terry: true, bump: 1.6 }); }

// ═══════════════════════════════════════════ Body massage: pressure
const WK = [[-3.4, 0.5], [-2.9, 0.8], [-2.3, 1.1], [-1.7, 1.26], [-1.1, 1.18], [-0.5, 0.98], [0.3, 1.04], [1.0, 1.2], [1.7, 1.36], [2.1, 1.38], [2.4, 0.95], [2.65, 0.5]];
const HK = [[-3.4, 0.38], [-2.8, 0.55], [-2.0, 0.76], [-1.4, 0.84], [-0.6, 0.76], [0.2, 0.82], [1.0, 0.92], [1.7, 0.88], [2.2, 0.66], [2.65, 0.46]];
const BODY_BASE = 0.6, BODY_X0 = -3.4, BODY_X1 = 2.65;
function bodyPoint(x, th, p, off = 0) {
  const c = Math.cos(th), s = Math.sin(th), W = keyInterp(WK, x), H = keyInterp(HK, x);
  const zz = W * sgnPow(c, 0.78);
  let yy = 0.5 * H * (1 + sgnPow(s, 0.78));
  const top = smoothstep(clamp(s * 2.6));
  const az = Math.abs(zz);
  yy += top * (-0.075 * (0.7 + 0.5 * gauss(x, -0.6, 1.0)) * gauss(az, 0, 0.09) + 0.05 * gauss(az, 0.3, 0.14) + 0.105 * gauss(az, 0.78, 0.3) * gauss(x, 1.35, 0.5)
    + 0.28 * gauss(az, 0.58, 0.36) * gauss(x, -1.9, 0.5) - 0.05 * gauss(x, 2.2, 0.25));
  p[0] = x; p[1] = BODY_BASE - 0.02 + yy + off * (s > -0.2 ? 1 : 0); p[2] = zz * (1 + off * 0.3);
}
function bodyGeometry() { const geo = gridGeometry(150, 72, (u, v, p) => bodyPoint(lerp(BODY_X0, BODY_X1, u), v * TAU, p), { uvScale: [6, 3], seam: true }); return geo; }
function towelGeometry(x0, x1) {
  return gridGeometry(110, 72, (u, v, p) => {
    const x = lerp(x0, x1, u), th = v * TAU, c = Math.cos(th), s = Math.sin(th), d = 0.16, e = Math.min(x - x0, x1 - x), f = e < d ? Math.sqrt(clamp(1 - ((d - e) / d) ** 2)) : 1;
    const W = (keyInterp(WK, x) + 0.17) * f, H = (keyInterp(HK, x) + 0.11) * f;
    const side = 1 - Math.abs(s);
    p[0] = x; p[2] = W * sgnPow(c, 0.62) + 0.03 * Math.sin(5.5 * x + 3 * th) * side;
    p[1] = BODY_BASE + 0.015 + H * (s > 0 ? Math.pow(s, 0.55) : 0) * 1.0 + 0.03 * Math.sin(7 * x - 3.5 * th) * Math.max(0, s) + 0.1 * gauss(x, x1 - 0.14, 0.09) * Math.max(0, s) * f;
  }, { uvScale: [(x1 - x0) * 3, 18] });
}
function spiralTexture() {
  return canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#f4efe6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#cdbfae'; c.lineWidth = 7; c.beginPath();
    for (let a = 0; a < 38; a += 0.1) { const r = 6 + a * 3.1; c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } c.stroke();
  });
}

export function buildMassage() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  // ── massage couch: padded vinyl top, flat sheet, chrome legs
  const vinyl = mat(0x6f5d52, { rough: 0.4, clearcoat: 0.4, ccRough: 0.3, bumpMap: noiseTexture({ size: 256, seed: 31, octaves: 4, repeat: [6, 3] }), bumpScale: 0.3 });
  roundedBox(group, 7.1, 0.4, 4.2, 0.18, vinyl, [0, BODY_BASE - 0.2, 0]);
  roundedBox(group, 6.8, 0.12, 3.8, 0.05, metalMat(0xb9c0c6, { brushed: true }), [0, 0.15, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { cylinder(group, 0.07, 0.09, 0.2, chrome(), [sx * 3.2, 0.1, sz * 1.75]); }
  const sheet = roundedBox(group, 6.95, 0.05, 4.05, 0.025, fabric(0xf6f1e6, { terry: false, bump: 0.5 }), [0, BODY_BASE - 0.015, 0]);
  sheet.material.bumpMap = sheet.material.bumpMap; // smooth flat sheet weave
  for (const sx of [-2.45, 2.45]) { const seam = box(group, 0.03, 0.01, 4.0, mat(0xcfc4b4, { rough: 0.9 }), [sx, BODY_BASE + 0.015, 0]); seam.castShadow = false; }
  // ── client, prone
  const body = new THREE.Mesh(bodyGeometry(), skinMat(SKIN, { bump: 0.5 })); body.castShadow = true; body.receiveShadow = true; group.add(body);
  const towel = new THREE.Mesh(towelGeometry(-3.5, -1.2), drapedTowelMat(0xf3eee4)); towel.castShadow = true; towel.receiveShadow = true; group.add(towel);
  // arms resting at the sides, palms up
  const skinM = body.material;
  for (const sz of [-1, 1]) {
    const cv = curveOf([[1.95, 0.95, sz * 1.58], [1.2, 0.9, sz * 1.64], [0.4, 0.88, sz * 1.62], [-0.3, 0.84, sz * 1.54], [-0.75, 0.82, sz * 1.5]]);
    const rf = u => capShape(u, 0.05) * keyInterp([[0, 0.3], [0.35, 0.28], [0.5, 0.235], [0.7, 0.245], [1, 0.15]], u);
    const arm = new THREE.Mesh(sweepGeometry(cv, rf, { seg: 70, radial: 22, uvLen: 4 }), skinM); arm.castShadow = true; arm.receiveShadow = true; group.add(arm);
    sphere(group, 0.31, skinM, [1.9, 0.95, sz * 1.58], [0.9, 1, 1], 28);
    const hand = makeHand({ skin: SKIN }); hand.scale.setScalar(0.62); hand.rotation.order = 'YXZ'; hand.rotation.set(PI, PI / 2, 0);
    hand.position.set(-0.98, 0.80, sz * 1.5); hand.userData.setCurl(0.32); group.add(hand);
  }
  // head turned on a pillow, wrapped in a towel turban
  const headRig = new THREE.Group(); headRig.position.set(3.1, 1.38, 0.05); headRig.rotation.z = -PI / 2; headRig.rotation.x = 0; group.add(headRig);
  const H = makeHead({ skin: SKIN }); H.group.scale.setScalar(0.6); headRig.add(H.group);
  const wrap = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 26, 0, TAU, 0, 1.6), drapedTowelMat(0xf6f2ea));
  wrap.scale.set(0.99, 1.2, 1.08); wrap.rotation.x = -0.42; wrap.position.set(0, 0.04, -0.06); wrap.castShadow = true; H.group.add(wrap);
  const wrapRim = torus(H.group, 0.98, 0.07, drapedTowelMat(0xf6f2ea), [0, 0.0, -0.06], [PI / 2 - 0.42, 0, 0]); wrapRim.scale.set(1, 1.17, 1); wrapRim.position.set(0, 0.05, -0.05);
  roundedBox(group, 1.7, 0.2, 1.5, 0.09, fabric(0xf6f2ea, { terry: false, bump: 0.5 }), [3.1, BODY_BASE + 0.08, 0.05]);
  // warm skin overlay (blush) lying just above the exposed back
  const alpha = canvasTexture(128, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.filter = 'blur(12px)'; c.fillStyle = '#fff'; c.fillRect(22, 22, w - 44, h - 44); }, { srgb: false });
  const warmMat = mat(0xe0453a, { rough: 0.55, opacity: 0, depthWrite: false, alphaMap: alpha });
  warmMat.polygonOffset = true; warmMat.polygonOffsetFactor = -2; warmMat.polygonOffsetUnits = -2;
  const warm = new THREE.Mesh(gridGeometry(60, 36, (u, v, p) => bodyPoint(lerp(-1.25, 2.3, u), lerp(0.1, 0.9, v) * PI, p, 0.014), { seam: false, flip: false }), warmMat); warm.renderOrder = 2; group.add(warm);
  // therapist hand + sleek wrist cuff
  const hand = new THREE.Group(); group.add(hand);
  const handMesh = makeHand({ skin: 0xdcae92 }); handMesh.rotation.y = PI / 2; handMesh.scale.setScalar(1.05); hand.add(handMesh);
  const tx = skinMat(0xdcae92, { bump: 0.3 });
  const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 8, 20), tx);
  fore.position.set(-0.78, 0.28, -0.25); fore.rotation.set(-0.32, 0.25, 1.05); fore.castShadow = true; hand.add(fore);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.38, 28), fabric(0xf6f3ee, { terry: false, bump: 0.4 }));
  cuff.position.set(-1.18, 0.52, -0.42); cuff.rotation.set(-0.32, 0.25, 1.05); cuff.castShadow = true; hand.add(cuff);
  // pressure column
  const thermo = makeThermometer({ height: 2.8, color: 0xc2402d }); thermo.position.set(-3.75, 0.25, 1.15); group.add(thermo);
  const barLab = makeLabel('', { width: 1.7 }); barLab.position.set(-3.75, 3.85, 1.15); group.add(barLab);
  const label = makeLabel('', { width: 3.4 }); label.position.set(0.4, 4.5, 0); group.add(label);
  // oil bottle with pump, candle, rolled towels
  const oil = bottle(group, { pos: [3.95, 0, 1.4], r: 0.34, h: 1.25, neckR: 0.13, glassColor: 0xc7872f, glassOpacity: 0.55, liquidColor: 0xe0a64a, fill: 0.7 });
  wrapLabel(oil.group, 0.34, 0.5, 0.5, ['MASSAGE OIL', 'Sweet almond'], { accent: '#7a8f5d' });
  const pump = new THREE.Group(); pump.position.y = 1.25; oil.group.add(pump);
  cylinder(pump, 0.14, 0.14, 0.14, plastic(0xf5f2ea), [0, 0.04, 0], undefined, 24); cylinder(pump, 0.05, 0.05, 0.3, plastic(0xf5f2ea), [0, 0.25, 0], undefined, 14);
  lathe(pump, [[0.001, 0.4], [0.1, 0.4], [0.11, 0.46], [0.09, 0.5], [0.001, 0.5]], plastic(0xf5f2ea), [0, 0, 0], undefined, 20);
  cylinder(pump, 0.04, 0.04, 0.3, plastic(0xf5f2ea), [-0.18, 0.5, 0], [0, 0, PI / 2], 12);
  const jar = new THREE.Group(); jar.position.set(3.92, 0, -1.55); group.add(jar);
  lathe(jar, vesselProfile([[0.0005, 0], [0.42, 0], [0.46, 0.06], [0.46, 0.55], [0.42, 0.62]], 0.035), glass({ color: 0xe9e2d4, opacity: 0.4 }), [0, 0, 0], undefined, 40);
  cylinder(jar, 0.4, 0.4, 0.46, mat(0xefe6d2, { rough: 0.5, bumpMap: noiseTexture({ seed: 4 }), bumpScale: 0.2 }), [0, 0.29, 0], undefined, 36);
  cylinder(jar, 0.012, 0.012, 0.14, mat(0x2a2320), [0, 0.58, 0], undefined, 6);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), mat(0xffd27a, { emissive: 0xffa43a, ei: 3, rough: 0.2, opacity: 0.9, depthWrite: false })); flame.scale.set(1, 2.1, 1); flame.position.set(0, 0.7, 0); jar.add(flame);
  const flameGlow = glowSprite(jar, 0xffb257, 0.8, [0, 0.7, 0]);
  const towelSide = new THREE.MeshStandardMaterial({ map: spiralTexture(), roughness: 1 });
  [[-3.85, 0.26], [-3.33, 0.26], [-3.59, 0.7]].forEach(([px, py]) => {
    const rt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.15, 28), [fabric(0xf2ecdf, { repeat: [1, 1] }), towelSide, towelSide]);
    rt.rotation.x = PI / 2; rt.position.set(px, py, -1.5); rt.castShadow = true; rt.receiveShadow = true; group.add(rt);
  });
  return {
    group,
    apply({ x, r }, s, t) {
      const sweep = s > 0.3 ? Math.sin(t * 1.5) * 1.2 : -1.6;
      hand.position.set(sweep, 1.7 - x * 0.028, 0);
      handMesh.userData.setCurl(0.1 + x * 0.012);
      warm.material.opacity = clamp((r.value / 1.8) * 0.6) * s;
      thermo.userData.set(x / 10);
      barLab.userData.setText(`Pressure ${x}/10`);
      label.userData.setText(s < 0.1 ? 'Drape and warm hands' : `Skin warming +${(r.value * s).toFixed(2)} °C`);
      const fl = 1 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 7.3); flame.scale.set(1, 2.1 * fl, 1); flameGlow.scale.setScalar(0.8 * fl);
    },
  };
}

// ═══════════════════════════════════════════ shared: towel turban for the heads
function addTurban(headGroup, color = 0xf6f2ea) {
  const tm = drapedTowelMat(color);
  const wrap = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 26, 0, TAU, 0, 1.6), tm);
  wrap.scale.set(0.99, 1.2, 1.08); wrap.rotation.x = -0.42; wrap.position.set(0, 0.04, -0.06); wrap.castShadow = true; headGroup.add(wrap);
  const rim = torus(headGroup, 0.98, 0.07, tm, [0, 0.05, -0.05], [PI / 2 - 0.42, 0, 0]); rim.scale.set(1, 1.17, 1);
}
const legend = (w, h, draw) => canvasTexture(w, h, (c, W, H) => { c.clearRect(0, 0, W, H); draw(c, W, H); });
const txt = (c, s, x, y, { size = 40, color = '#e8ecef', weight = 'bold', align = 'center' } = {}) => { c.font = `${weight} ${size}px system-ui, sans-serif`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); };

// ═══════════════════════════════════════════ Galvanic: current density
export function buildGalvanic() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4 });
  const towelM = fabric(0xf4f0e8, { repeat: [1, 1], terry: true, bump: 1.6 });
  // client: head + neck, shoulders wrapped in a towel
  const H = makeHead({ skin: SKIN }); H.group.position.set(-0.8, 2.5, 0); group.add(H.group);
  addTurban(H.group);
  const BW = [[0, 1.78], [0.12, 1.86], [0.3, 1.52], [0.45, 1.0], [0.58, 0.6], [0.7, 0.52]], BD = [[0, 0.98], [0.12, 1.02], [0.3, 0.92], [0.45, 0.72], [0.58, 0.55], [0.7, 0.5]];
  const bust = new THREE.Mesh(gridGeometry(48, 72, (u, v, p) => {
    const y = u * 0.7, th = v * TAU, W = keyInterp(BW, y), D = keyInterp(BD, y), wr = 1 + 0.025 * Math.sin(th * 7 + y * 9);
    p[0] = -0.8 + W * wr * sgnPow(Math.cos(th), 0.85); p[1] = y; p[2] = -0.06 + D * wr * sgnPow(Math.sin(th), 0.85) + (Math.sin(th) > 0 ? 0.05 * gauss(y, 0.3, 0.2) : 0);
  }, { uvScale: [2.2, 14], poles: false }), towelM); bust.castShadow = true; bust.receiveShadow = true; group.add(bust);
  torus(group, 0.52, 0.11, towelM, [-0.8, 0.66, -0.06], [PI / 2, 0, 0]);
  // roller electrode that glides smoothly around the face during treatment
  const A = V3(-0.32, 2.28, 0.96), dir = V3(0.85, 0.42, 0.36).normalize(), HL = 1.6;
  const rig = new THREE.Group(); rig.position.copy(A); rig.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); group.add(rig);
  const rollerBall = sphere(rig, 0.17, chrome(), [0, 0, 0], undefined, 40);
  // Subtle equatorial groove on the chrome ball so its rolling spin is visibly clear
  torus(rollerBall, 0.168, 0.009, metalMat(0x8a9299, { rough: 0.25 }), [0, 0, 0], [0, PI / 2, 0]);
  cylinder(rig, 0.02, 0.02, 0.46, chrome(), [0, 0, 0], [0, 0, PI / 2], 12);
  for (const sx of [-1, 1]) { cylinder(rig, 0.022, 0.022, 0.5, chrome(), [sx * 0.22, 0.25, 0], undefined, 12); sphere(rig, 0.04, chrome(), [sx * 0.22, 0, 0], undefined, 12); }
  lathe(rig, [[0.001, 0.46], [0.13, 0.46], [0.14, 0.52], [0.1, 0.58], [0.11, 0.7], [0.17, 0.95], [0.2, 1.25], [0.17, 1.52], [0.12, 1.6], [0.001, 1.62]], mat(0x24262a, { rough: 0.55, clearcoat: 0.2 }), [0, 0, 0], undefined, 40);
  for (let i = 0; i < 7; i++) torus(rig, 0.185 + (i < 4 ? i * 0.006 : (6 - i) * 0.008), 0.012, rubber(0x18191c), [0, 0.88 + i * 0.075, 0], [PI / 2, 0, 0]).castShadow = false;
  torus(rig, 0.155, 0.02, chrome(), [0, 0.56, 0], [PI / 2, 0, 0]);
  const handleEnd = A.clone().addScaledVector(dir, HL + 0.02);
  // Closed facial glide path hugging the cheeks, jawline, and forehead (head centred at [-0.8, 2.5, 0])
  const rollPath = new THREE.CatmullRomCurve3([
    V3(-0.34, 2.30, 0.94), // right cheek
    V3(-0.38, 1.98, 0.86), // right jawline
    V3(-0.62, 1.84, 0.94), // chin sweep
    V3(-1.18, 2.02, 0.86), // left jawline
    V3(-1.26, 2.36, 0.92), // left cheek
    V3(-1.08, 2.86, 0.90), // left forehead
    V3(-0.56, 2.84, 0.92), // right forehead
  ], true);
  const upVec = V3(0, 1, 0), tmpDir = V3(), prevA = A.clone();
  // desktop unit
  const unitPos = [3.0, 0.07, 0.0], uRot = -0.3, unit = new THREE.Group(); unit.position.set(...unitPos); unit.rotation.y = uRot; group.add(unit);
  feet(unit, 2.5, 1.3, -0.07, 0.08);
  roundedBox(unit, 2.5, 1.5, 1.3, 0.16, plastic(0xe9e4da, { rough: 0.38 }), [0, 0.78, 0]);
  roundedBox(unit, 2.52, 0.12, 1.32, 0.05, plastic(0xcfc8bb, { rough: 0.4 }), [0, 1.5, 0]);
  roundedBox(unit, 2.3, 1.24, 0.06, 0.05, plastic(0x2c3035, { rough: 0.45, clearcoat: 0.3 }), [0, 0.74, 0.66]);
  for (let i = 0; i < 6; i++) box(unit, 1.4, 0.012, 0.05, mat(0x1c1c1f, { rough: 0.8 }), [0.3, 1.564, -0.35 + i * 0.12]).castShadow = false;
  const gauge = makeGauge({ radius: 0.46, ticks: 10 }); gauge.position.set(-0.55, 0.82, 0.72); unit.add(gauge);
  knob(unit, [0.62, 0.58, 0.69], { r: 0.25, h: 0.2, color: 0x181a1d, angle: 0.8, metal: false });
  decal(unit, 2.3, 1.24, legend(1024, 552, (c, w, h) => {
    txt(c, 'GALVANIC', 120, 62, { size: 54, align: 'left' }); txt(c, 'DIRECT CURRENT UNIT', 126, 116, { size: 24, color: '#9aa4ad', align: 'left' });
    txt(c, '0 – 1 mA', 245, 505, { size: 36, color: '#cfd6dc' }); txt(c, 'INTENSITY', 690, 400, { size: 32 });
    txt(c, 'POLARITY', 585, 470, { size: 22, color: '#9aa4ad' }); txt(c, '+', 540, 525, { size: 44, color: '#e0554a' }); txt(c, '−', 700, 525, { size: 52, color: '#aab7c4' });
  }), [0, 0.74, 0.7], [0, 0, 0], { basic: false });
  const ledMats = [0x3ddc84, 0xf2b134].map(c => mat(c, { emissive: c, ei: 0.1, rough: 0.3, clearcoat: 1 }));
  [[0.3, 1.22], [0.55, 1.22]].forEach(([lx, ly], i) => { cylinder(unit, 0.055, 0.055, 0.05, ledMats[i], [lx, ly, 0.7], [PI / 2, 0, 0], 16); });
  glowSprite(unit, 0x3ddc84, 0.3, [0.3, 1.22, 0.75], undefined, 0.5);
  const jackPos = [[1.0, 0.18, 0.7], [0.75, 0.18, 0.7]];
  jackPos.forEach(p => { cylinder(unit, 0.075, 0.075, 0.1, chrome(), [p[0], p[1], 0.7], [PI / 2, 0, 0], 20); cylinder(unit, 0.04, 0.04, 0.12, mat(0x090909), [p[0], p[1], 0.7], [PI / 2, 0, 0], 12); });
  const red = V3(...toWorld([1.0, 0.18, 0.78], unitPos, uRot)), blk = V3(...toWorld([0.75, 0.18, 0.78], unitPos, uRot));
  // passive electrode (sponge covered plate) on the shoulder
  const plate = new THREE.Group(); plate.position.set(0.48, 0.5, 0.1); plate.rotation.z = -0.38; group.add(plate);
  roundedBox(plate, 1.0, 0.05, 0.78, 0.02, rubber(0x222428, { rough: 0.6 }), [0, 0, 0]);
  roundedBox(plate, 0.96, 0.07, 0.8, 0.03, mat(0x8fa7b3, { rough: 1, sheen: 0.6, bumpMap: noiseTexture({ size: 256, seed: 14, octaves: 5, repeat: [4, 4] }), bumpScale: 2.0 }), [-0.06, 0.055, 0]);
  roundedBox(plate, 0.34, 0.045, 0.34, 0.015, rubber(0x222428), [0.62, 0, 0]); cylinder(plate, 0.075, 0.075, 0.06, chrome(), [0.66, 0.05, 0], undefined, 20); sphere(plate, 0.05, chrome(), [0.66, 0.085, 0], undefined, 14);
  plate.updateMatrixWorld(true); const stud = V3(0.66, 0.1, 0).applyMatrix4(plate.matrixWorld);
  // leads: dynamic red lead from the moving roller (in-place vertex update, zero allocation) + coiled black lead from the plate
  const leadPts = [handleEnd.clone(), V3(1.7, 3.0, 1.7), V3(2.3, 2.1, 1.65), V3(red.x - 0.1, 1.0, red.z + 0.6), red.clone()];
  const leadCurve = new THREE.CatmullRomCurve3(leadPts);
  const LEAD_SEG = 44, LEAD_RAD = 8, LEAD_R = 0.032;
  const redLeadMesh = new THREE.Mesh(new THREE.TubeGeometry(leadCurve, LEAD_SEG, LEAD_R, LEAD_RAD, false), rubber(0xb3261e, { rough: 0.35 }));
  redLeadMesh.castShadow = true; group.add(redLeadMesh);
  const lpPos = redLeadMesh.geometry.attributes.position, lpNor = redLeadMesh.geometry.attributes.normal;
  const lP = V3(), lT = V3(), lN = V3(), lB = V3(), lUp = V3(0, 1, 0), lSide = V3(1, 0, 0);
  function updateRedLead() {
    leadPts[0].copy(handleEnd);
    leadPts[1].set(mix(handleEnd.x, 1.8, 0.55), Math.max(2.1, handleEnd.y + 0.35), Math.max(1.5, handleEnd.z + 0.35));
    let vi = 0;
    for (let i = 0; i <= LEAD_SEG; i++) {
      const u = i / LEAD_SEG;
      leadCurve.getPoint(u, lP); leadCurve.getTangent(u, lT).normalize();
      lN.crossVectors(lT, Math.abs(lT.y) > 0.92 ? lSide : lUp).normalize();
      lB.crossVectors(lT, lN).normalize();
      for (let j = 0; j <= LEAD_RAD; j++) {
        const a = (j / LEAD_RAD) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const nx = lN.x * ca + lB.x * sa, ny = lN.y * ca + lB.y * sa, nz = lN.z * ca + lB.z * sa;
        lpPos.setXYZ(vi, lP.x + nx * LEAD_R, lP.y + ny * LEAD_R, lP.z + nz * LEAD_R);
        lpNor.setXYZ(vi, nx, ny, nz);
        vi++;
      }
    }
    lpPos.needsUpdate = true; lpNor.needsUpdate = true;
  }
  plug(group, red.clone().add(V3(0, 0, -0.08)).toArray(), [0, 0, -1], { color: 0xb3261e });
  { const cv = curveOf([stud.toArray(), [0.95, 0.4, 0.15], [1.3, 0.08, 0.75], [1.9, 0.06, 1.2], [2.5, 0.06, 1.2], [blk.x - 0.1, 0.12, blk.z + 0.5], blk.toArray()]);
    const cg = new THREE.Mesh(coilGeometry(cv, { coilR: 0.05, turns: 34, tubeR: 0.014, seg: 560, radial: 5 }), rubber(0x1a1a1d, { rough: 0.45 })); cg.castShadow = true; group.add(cg);
    plug(group, blk.clone().add(V3(0, 0, -0.08)).toArray(), [0, 0, -1], { color: 0x1a1a1d }); }
  // ion cloud (glowing spheres + halo), drawn over the skin so the current path is visible
  const ionMat = new THREE.MeshBasicMaterial({ color: 0x2f6fb3, depthTest: false, transparent: true, opacity: 0.95, toneMapped: false });
  const haloMat = new THREE.SpriteMaterial({ map: glowTex(), color: 0x2f6fb3, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0.55, toneMapped: false });
  const ions = [], halos = [], ionGeo = new THREE.SphereGeometry(0.04, 10, 8);
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(ionGeo, ionMat); m.renderOrder = 6; group.add(m); ions.push(m);
    const h = new THREE.Sprite(haloMat); h.scale.set(0.2, 0.2, 1); h.renderOrder = 5; group.add(h); halos.push(h);
  }
  const B = V3(0.48, 0.62, 0.2), C = V3(0.5, 1.55, 1.3);
  // props: cotton pads, gel jar, toner bottle
  const cotton = mat(0xfbfaf7, { rough: 1, sheen: 1, sheenColor: 0xffffff, bumpMap: noiseTexture({ size: 128, seed: 6, octaves: 4, repeat: [2, 2] }), bumpScale: 1.5 });
  for (let i = 0; i < 7; i++) cylinder(group, 0.36, 0.36, 0.045, cotton, [-3.6 + (i % 2) * 0.03, 0.03 + i * 0.045, 1.0 - (i % 3) * 0.02], [0, i * 0.5, 0], 36);
  const jarG = new THREE.Group(); jarG.position.set(-2.9, 0, 1.45); group.add(jarG);
  lathe(jarG, vesselProfile([[0.0005, 0], [0.4, 0], [0.45, 0.06], [0.45, 0.6], [0.42, 0.66]], 0.04), glass({ color: 0xf0efe8, opacity: 0.45 }), [0, 0, 0], undefined, 40);
  lathe(jarG, [[0.001, 0.04], [0.39, 0.05], [0.39, 0.5], [0.2, 0.56], [0.001, 0.58]], mat(0xe8f1ee, { rough: 0.25, clearcoat: 0.8 }), [0, 0, 0], undefined, 36);
  lathe(jarG, [[0.001, 0.66], [0.47, 0.66], [0.48, 0.72], [0.48, 0.86], [0.44, 0.9], [0.001, 0.9]], metalMat(0xc9ced3, { brushed: true }), [0, 0, 0], undefined, 40);
  const toner = bottle(group, { pos: [-3.95, 0, -0.35], r: 0.3, h: 1.4, neckR: 0.12, glassColor: 0xa9d8c6, glassOpacity: 0.5, liquidColor: 0xc7ebdd, fill: 0.7 });
  wrapLabel(toner.group, 0.3, 0.55, 0.5, ['TONER', 'Aloe & rose'], { accent: '#5d8f7b' });
  dropperTop(toner.group, 1.4, 0.12, { collar: 0xf2efe8, bulb: 0xf2efe8 });
  const label = makeLabel('', { width: 2.7 }); label.position.set(-0.8, 4.7, 0); group.add(label);
  const label2 = makeLabel('', { width: 3.0 }); label2.position.set(3.0, 2.75, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s, t) {
      gauge.userData.set(x * s);
      const active = s > 0.3, speed = 0.25 + x * 1.2;
      // Smoothly glide and spin the roller electrode across the mannequin's face when active
      prevA.copy(A);
      if (active) {
        const u = (t * 0.11) % 1;
        rollPath.getPointAt(u, A);
        // Point handle outward and gently toward the right so it clears the face & connects naturally to the red lead
        tmpDir.set((A.x + 0.8) * 0.65 + 0.62, (A.y - 2.35) * 0.45 + 0.38, 0.48).normalize();
        rig.position.copy(A);
        rig.quaternion.setFromUnitVectors(upVec, tmpDir);
        rollerBall.rotation.x += A.distanceTo(prevA) / 0.17;
        handleEnd.copy(A).addScaledVector(tmpDir, HL + 0.02);
        updateRedLead();
      }
      for (let i = 0; i < ions.length; i++) {
        const f = (t * speed * 0.5 + i / ions.length) % 1, q = 1 - f, ox = Math.sin(i * 3 + t) * 0.05, oy = Math.cos(i * 2 + t) * 0.05;
        const px = q * q * A.x + 2 * q * f * C.x + f * f * B.x + ox, py = q * q * A.y + 2 * q * f * C.y + f * f * B.y + oy, pz = q * q * A.z + 2 * q * f * C.z + f * f * B.z + Math.sin(i * 1.7 + t * 1.3) * 0.05;
        ions[i].visible = active; halos[i].visible = active; ions[i].position.set(px, py, pz); halos[i].position.set(px, py, pz);
      }
      const col = r.status === 'unsafe' ? 0xc0392b : r.status === 'caution' ? 0xe0a93a : 0x2f6fb3;
      ionMat.color.set(col); haloMat.color.set(col);
      ledMats[0].emissiveIntensity = active ? 2.2 : 0.1; ledMats[1].emissiveIntensity = active && r.status !== 'safe' ? 2.0 : 0.1;
      label.userData.setText(`${(x * s).toFixed(1)} mA · ${GALVANIC_AREA_CM2} cm² electrode`);
      label2.userData.setText(`${(r.value * s).toFixed(0)} µA/cm²`);
    },
  };
}

// ═══════════════════════════════════════════ Faradic: pulse frequency
// Continuous anatomical profile from elbow (-2.85) -> forearm -> narrowed oval wrist (1.65..2.05) -> metacarpal palm (2.05..2.85)
const RK_Z = [[-2.85, 0.14], [-2.75, 0.45], [-2.3, 0.58], [-1.0, 0.72], [0.1, 0.60], [1.0, 0.44], [1.65, 0.33], [1.95, 0.30], [2.25, 0.36], [2.62, 0.41], [2.80, 0.35], [2.90, 0.06]];
const RK_Y = [[-2.85, 0.12], [-2.75, 0.40], [-2.3, 0.51], [-1.0, 0.63], [0.1, 0.52], [1.0, 0.37], [1.65, 0.24], [1.95, 0.18], [2.25, 0.15], [2.62, 0.125], [2.80, 0.10], [2.90, 0.04]];
const armR = x => keyInterp(RK_Z, x);
const armRy = x => keyInterp(RK_Y, x);
const armCy = x => 0.5 + armRy(x) - 0.015;
// Conform an electrode pad layer directly to the exact tapering elliptical forearm surface at x = px.
function padGeometry(px, w, d, h, offset = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 20, 1, 20), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const xl = pos.getX(i), yl = pos.getY(i) + h / 2 + offset, zl = pos.getZ(i);
    const x = px + xl, rz = armR(x), ry = armRy(x), cy = armCy(x);
    const th = PI / 2 - clamp(zl / Math.max(rz, 0.2), -1.1, 1.1);
    const c = Math.cos(th), s = Math.sin(th);
    const surfZ = rz * sgnPow(c, 0.92);
    const surfY = cy + ry * sgnPow(s, 0.92);
    // Outward normal on the elliptical cross-section
    const nz = c / Math.max(rz, 0.2), ny = s / Math.max(ry, 0.2), nl = Math.hypot(ny, nz) || 1;
    pos.setXYZ(i, x, surfY + (ny / nl) * yl, surfZ + (nz / nl) * yl);
  }
  g.computeVertexNormals();
  return g;
}
function graticuleTexture(W, Hh, quadW, quadH, ox, oy) {
  return canvasTexture(1024, 512, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#071a10'); bg.addColorStop(1, '#03100a'); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const sx = w / quadW, sy = h / quadH, x0 = (ox - 0) * sx, x1 = x0 + W * sx, y1 = h - (oy) * sy, y0 = y1 - Hh * sy;
    c.strokeStyle = 'rgba(80,220,140,.28)'; c.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) { const x = x0 + (x1 - x0) * i / 10; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
    for (let j = 0; j <= 5; j++) { const y = y0 + (y1 - y0) * j / 5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
    c.strokeStyle = 'rgba(110,255,170,.6)'; c.lineWidth = 2.5; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = 'rgba(110,255,170,.55)'; c.lineWidth = 1.5;
    for (let i = 0; i <= 50; i++) { const x = x0 + (x1 - x0) * i / 50, ln = i % 5 ? 7 : 14; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y1 - ln); c.stroke(); }
    txt(c, 'CH1  MUSCLE TENSION', x0 + 4, y0 - 26, { size: 22, color: '#6dffaa', align: 'left', weight: '600' }); txt(c, '0.6 s window · slow motion', x1, y0 - 26, { size: 22, color: '#6dffaa', align: 'right', weight: '600' });
    txt(c, 'F max', x0 - 6, y0 + 6, { size: 18, color: '#6dffaa', align: 'right' });
  }, { aniso: 4 });
}
export function buildFaradic() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4 });
  const AZ = 0.5;
  // padded arm rest + folded towel under the elbow
  roundedBox(group, 6.4, 0.5, 2.1, 0.2, mat(0xd9d2c4, { rough: 0.45, clearcoat: 0.3, ccRough: 0.4, bumpMap: noiseTexture({ size: 256, seed: 9, octaves: 3, repeat: [4, 2] }), bumpScale: 0.2 }), [-0.1, 0.25, AZ]);
  roundedBox(group, 1.25, 1.0, 1.9, 0.26, fabric(0xf2eee5, { repeat: [1, 1], terry: true }), [-3.0, 1.0, AZ]);
  roundedBox(group, 1.25, 0.1, 1.5, 0.04, fabric(0xdfe6e2, { repeat: [1, 1], terry: true }), [-3.0, 1.52, AZ]).rotation.z = 0.02;
  // continuous lofted forearm -> wrist -> palm with a smooth translucent anatomical window around the embedded muscle
  const skin = skinMat(SKIN, { bump: 0.45 });
  const armAlpha = canvasTexture(512, 64, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    // Feathered translucent sleeve over the forearm muscle zone (u ≈ 0.13..0.58)
    const g = c.createLinearGradient(w * 0.09, 0, w * 0.62, 0);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.16, 'rgba(72,72,72,1)');
    g.addColorStop(0.84, 'rgba(72,72,72,1)');
    g.addColorStop(1.0, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.fillRect(w * 0.09, 0, w * 0.53, h);
  }, { repeat: [1, 1], srgb: false });
  armAlpha.wrapS = armAlpha.wrapT = THREE.ClampToEdgeWrapping;
  const armSkin = skinMat(SKIN, { bump: 0.45, transparent: true, opacity: 1.0, alphaMap: armAlpha, depthWrite: true });
  const nailM = mat(0xf3d4cc, { rough: 0.18, clearcoat: 0.9, ccRough: 0.08 });
  const arm = new THREE.Mesh(gridGeometry(150, 56, (u, v, p) => {
    const x = lerp(-2.85, 2.90, u), rz = armR(x), ry = armRy(x), th = v * TAU, c = Math.cos(th), s = Math.sin(th);
    const ulnar = 0.022 * gauss(x, 1.88, 0.14) * Math.max(0, -c) * Math.max(0, s);
    const palmSquare = smoothstep((x - 1.95) / 0.55);
    const exp = mix(0.92, 0.72, palmSquare);
    p[0] = x;
    p[2] = AZ + rz * sgnPow(c, exp) - ulnar * 0.4;
    p[1] = armCy(x) + ry * sgnPow(s, exp) + ulnar - 0.022 * ry * Math.max(0, -s);
    p[3] = u; p[4] = v;
  }, { poles: true, seam: true }), armSkin);
  arm.castShadow = true; arm.receiveShadow = true; arm.renderOrder = 2; group.add(arm);

  // Sculpted wider, naturally proportioned fingers & thumb emerging seamlessly from the continuous palm
  const handY = armCy(2.72);
  [[-0.245, 0.48, 0.078], [-0.082, 0.57, 0.083], [0.085, 0.54, 0.081], [0.238, 0.43, 0.068]].forEach(([dz, len, r0]) => {
    const f = new THREE.Group(); f.position.set(2.78, handY + 0.005, AZ + dz); group.add(f);
    const seg = [len * 0.42, len * 0.32, len * 0.26]; let px = 0;
    seg.forEach((l, i) => {
      const rad = r0 * (1 - i * 0.11);
      add(f, new THREE.CapsuleGeometry(rad, Math.max(0.03, l - rad * 1.05), 6, 14), skin, [px + l / 2, -i * 0.012, 0], [0, 0, PI / 2]);
      if (i === 2) {
        const nail = sphere(f, rad * 0.84, nailM, [px + l * 0.64, rad * 0.82 - i * 0.012, 0], [1.05, 0.22, 0.85], 12);
        nail.castShadow = false;
      }
      px += l;
    });
  });
  const thumb = new THREE.Group(); thumb.position.set(2.34, handY - 0.012, AZ + 0.32); thumb.rotation.set(0.04, -0.56, -0.05); group.add(thumb);
  add(thumb, new THREE.CapsuleGeometry(0.086, 0.18, 6, 14), skin, [0.13, 0, 0], [0, 0, PI / 2]);
  add(thumb, new THREE.CapsuleGeometry(0.075, 0.14, 6, 14), skin, [0.34, -0.01, 0], [0, 0, PI / 2]);
  const tNail = sphere(thumb, 0.060, nailM, [0.42, 0.055, 0], [1.05, 0.22, 0.85], 12); tNail.castShadow = false;

  // muscle belly embedded INSIDE the translucent forearm so contractions are clearly visible through the skin
  const xm = -0.8, ymid = armCy(xm) + 0.05;
  const musGeo = new THREE.SphereGeometry(1, 72, 40); musGeo.rotateZ(PI / 2);
  { const pos = musGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), k = Math.pow(Math.max(0, 1 - px * px), 0.18); pos.setY(i, pos.getY(i) * k); pos.setZ(i, pos.getZ(i) * k * (1 + 0.1 * Math.cos(px * 5))); } musGeo.computeVertexNormals(); }
  const fibre = canvasTexture(256, 256, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); const r = rng(33); for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${0.08 + r() * 0.16})`; c.lineWidth = 1 + r() * 2.5; const y = r() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 10, w * 0.7, y + (r() - 0.5) * 10, w, y + (r() - 0.5) * 8); c.stroke(); } }, { srgb: false, repeat: [1, 1] });
  const muscleMat = mat(0xb63a35, { rough: 0.42, clearcoat: 0.35, ccRough: 0.3, bumpMap: fibre, bumpScale: 1.1 });
  const muscle = new THREE.Mesh(musGeo, muscleMat); muscle.position.set(xm, ymid, AZ); muscle.castShadow = false; muscle.receiveShadow = true; muscle.renderOrder = 1; group.add(muscle);
  const flushA = new THREE.Color(0xb63a35), flushB = new THREE.Color(0xe64538);
  // gel electrode pads with snap studs and leads
  const gel = mat(0x8fb3c4, { rough: 0.25, clearcoat: 0.8, ccRough: 0.2, opacity: 0.95 }), foam = fabric(0xf3f1ec, { repeat: [1, 1], terry: false, bump: 0.5 });
  const padX = [xm - 1.2, xm + 1.2], studs = [];
  for (const px of padX) {
    const top = armCy(px) + armRy(px);
    const slope = Math.atan2((armCy(px + 0.08) + armRy(px + 0.08)) - (armCy(px - 0.08) + armRy(px - 0.08)), 0.16);
    const pad = new THREE.Group(); pad.position.set(0, 0, AZ); group.add(pad);
    const gelMesh = add(pad, padGeometry(px, 0.80, 0.80, 0.032, 0.002), gel); gelMesh.renderOrder = 3;
    const foamMesh = add(pad, padGeometry(px, 0.88, 0.88, 0.032, 0.034), foam); foamMesh.renderOrder = 3;
    const studGrp = new THREE.Group(); studGrp.position.set(px, top + 0.066, AZ); studGrp.rotation.z = slope; group.add(studGrp);
    cylinder(studGrp, 0.082, 0.082, 0.045, chrome(), [0, 0.022, 0], undefined, 20);
    sphere(studGrp, 0.048, chrome(), [0, 0.056, 0], undefined, 14);
    studs.push(V3(px - Math.sin(slope) * 0.06, top + 0.12, AZ));
  }
  // stimulator unit
  const uPos = [-3.6, 0.07, -1.6], uRot = 0.45, unit = new THREE.Group(); unit.position.set(...uPos); unit.rotation.y = uRot; group.add(unit);
  feet(unit, 1.9, 1.1, -0.07, 0.07);
  roundedBox(unit, 1.9, 1.05, 1.1, 0.14, plastic(0xe9e4da, { rough: 0.38 }), [0, 0.53, 0]);
  roundedBox(unit, 1.7, 0.86, 0.05, 0.04, plastic(0x2c3035, { rough: 0.45, clearcoat: 0.3 }), [0, 0.56, 0.56]);
  knob(unit, [-0.45, 0.52, 0.6], { r: 0.2, h: 0.17, color: 0x15171a, angle: 2.2 }); knob(unit, [0.2, 0.52, 0.6], { r: 0.2, h: 0.17, color: 0x15171a, angle: 0.7 });
  decal(unit, 1.7, 0.86, legend(1024, 518, (c, w, h) => {
    txt(c, 'FARADIC', 90, 70, { size: 62, align: 'left' }); txt(c, 'FREQUENCY', 273, 395, { size: 34 }); txt(c, 'INTENSITY', 685, 395, { size: 34 });
    txt(c, 'Hz', 273, 450, { size: 28, color: '#9aa4ad' }); txt(c, 'MUSCLE STIM', 960, 70, { size: 24, color: '#9aa4ad', align: 'right' });
  }), [0, 0.56, 0.6], [0, 0, 0]);
  const led = mat(0xff4a3a, { emissive: 0xff4a3a, ei: 0.2, rough: 0.3, clearcoat: 1 }); cylinder(unit, 0.06, 0.06, 0.05, led, [0.7, 0.8, 0.6], [PI / 2, 0, 0], 16);
  const ledGlow = glowSprite(unit, 0xff4a3a, 0.35, [0.7, 0.8, 0.66], undefined, 0.0);
  for (const jx of [0.58, 0.8]) { cylinder(unit, 0.07, 0.07, 0.1, chrome(), [jx, 0.2, 0.6], [PI / 2, 0, 0], 20); cylinder(unit, 0.035, 0.035, 0.12, mat(0x090909), [jx, 0.2, 0.6], [PI / 2, 0, 0], 12); }
  const jr = V3(...toWorld([0.58, 0.2, 0.7], uPos, uRot)), jb = V3(...toWorld([0.8, 0.2, 0.7], uPos, uRot));
  tube(group, [jr.toArray(), [jr.x + 0.3, 0.3, jr.z + 0.9], [-2.7, 2.0, 0.2], [studs[0].x - 0.2, studs[0].y + 0.45, AZ + 0.1], studs[0].toArray()], 0.026, rubber(0xb3261e, { rough: 0.35 }), 90, 8);
  tube(group, [jb.toArray(), [jb.x + 0.4, 0.2, jb.z + 0.5], [-1.4, 2.2, -0.4], [studs[1].x - 0.4, studs[1].y + 0.55, AZ - 0.2], studs[1].toArray()], 0.026, rubber(0x202024, { rough: 0.35 }), 90, 8);
  plug(group, jr.clone().add(V3(0.04, 0, 0.0)).toArray(), [0.2, 0.05, 1], { color: 0xb3261e }).rotation.z += 0; plug(group, jb.toArray(), [0.2, 0.05, 1], { color: 0x202024 });
  // oscilloscope on a bench shelf
  const SX = 0.55, SY = 2.95, SZ = -1.75, scope = new THREE.Group(); scope.position.set(SX, SY, SZ); scope.rotation.x = -0.05; group.add(scope);
  const dark = metalMat(0x30343a, { rough: 0.45 }), shelfM = mat(0x2a2d32, { rough: 0.6, metal: 0.4 });
  roundedBox(group, 6.4, 0.1, 1.7, 0.04, shelfM, [SX, 1.45, SZ]);
  for (const sx of [-1, 1]) roundedBox(group, 0.1, 1.4, 1.7, 0.03, shelfM, [SX + sx * 3.1, 0.75, SZ]);
  roundedBox(scope, 5.8, 2.9, 1.0, 0.14, plastic(0x3a3f45, { rough: 0.4 }), [0, 0, 0]);
  roundedBox(scope, 5.6, 2.7, 0.06, 0.05, plastic(0x23262a, { rough: 0.35, clearcoat: 0.5 }), [0, 0, 0.5]);
  const PW = 4.2, PH = 1.7, QW = 4.5, QH = 2.3, QX = -0.55, QY = 0.15, OX = -2.65, OY = -0.7;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(QW, QH), new THREE.MeshBasicMaterial({ map: graticuleTexture(PW, PH, QW, QH, OX - (QX - QW / 2), OY - (QY - QH / 2)), toneMapped: false })); screen.position.set(QX, QY, 0.535); scope.add(screen);
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(QW, QH), glass({ opacity: 0.06, envI: 2.5 })); glassPane.position.set(QX, QY, 0.55); scope.add(glassPane);
  roundedBox(scope, QW + 0.2, 0.06, 0.04, 0.02, dark, [QX, QY + QH / 2 + 0.08, 0.53]); roundedBox(scope, QW + 0.2, 0.06, 0.04, 0.02, dark, [QX, QY - QH / 2 - 0.08, 0.53]);
  roundedBox(scope, 0.06, QH + 0.2, 0.04, 0.02, dark, [QX - QW / 2 - 0.08, QY, 0.53]); roundedBox(scope, 0.06, QH + 0.2, 0.04, 0.02, dark, [QX + QW / 2 + 0.08, QY, 0.53]);
  [[2.4, 0.9], [2.4, 0.25], [2.4, -0.4]].forEach(([kx, ky], i) => knob(scope, [kx, ky, 0.53], { r: 0.2, h: 0.14, color: 0x15171a, angle: 0.5 + i, accent: 0xe8ecef }));
  decal(scope, 1.1, 2.7, legend(256, 640, (c, w, h) => { txt(c, 'TIME', 128, 150, { size: 28 }); txt(c, 'GAIN', 128, 285, { size: 28 }); txt(c, 'LEVEL', 128, 420, { size: 28 }); txt(c, 'CH1', 128, 560, { size: 30, color: '#6dffaa' }); }), [2.4, 0, 0.535]);
  cylinder(scope, 0.12, 0.12, 0.14, chrome(), [2.4, -0.95, 0.56], [PI / 2, 0, 0], 20); cylinder(scope, 0.045, 0.045, 0.16, mat(0x101010), [2.4, -0.95, 0.58], [PI / 2, 0, 0], 12);
  cylinder(scope, 0.05, 0.05, 0.04, mat(0x3ddc84, { emissive: 0x3ddc84, ei: 1.6 }), [2.4, 1.2, 0.54], [PI / 2, 0, 0], 12);
  tube(scope, [[-1.2, 1.45, -0.2], [-1.2, 1.9, 0], [1.2, 1.9, 0], [1.2, 1.45, -0.2]], 0.07, chrome(), 24, 10);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylinder(scope, 0.1, 0.12, 0.1, rubber(0x151515), [sx * 2.5, -1.5, sz * 0.35], undefined, 14);
  const traceMat = new THREE.MeshBasicMaterial({ color: 0x6dffaa, side: THREE.DoubleSide, toneMapped: false }), glowMat = new THREE.MeshBasicMaterial({ color: 0x2bff8f, side: THREE.DoubleSide, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const trace = makeRibbon(300, traceMat), traceGlow = makeRibbon(300, glowMat); scope.add(trace); scope.add(traceGlow);
  const plotLab = makeLabel('Muscle tension (last 0.6 s, slow motion)', { width: 4.2, font: 'bold 30px system-ui' }); plotLab.position.set(SX - 0.6, 5.05, SZ + 0.5); group.add(plotLab);
  const label = makeLabel('', { width: 3.4 }); label.position.set(0.5, 0.4, 2.3); group.add(label);
  const pts = []; for (let i = 0; i < 300; i++) pts.push([0, 0]);
  return {
    group,
    apply({ x, r }, s, t) {
      const sim = t * 0.5, active = s > 0.3;
      for (let i = 0; i < 300; i++) {
        const u = i / 299, v = active ? tension(x, Math.max(0, sim - 0.6 + u * 0.6)) : 0;
        pts[i][0] = OX + u * PW; pts[i][1] = OY + (clamp(v, 0, 1.05) / 1.05) * PH;
      }
      trace.userData.set(pts, 0.03, 0.54); traceGlow.userData.set(pts, 0.1, 0.538);
      const F = active ? tension(x, sim) : 0;
      muscle.scale.set(1.18 * (1 - 0.11 * F), 0.32 + 0.14 * F, 0.38 + 0.14 * F);
      muscle.position.y = ymid + 0.04 * F;
      muscleMat.color.copy(flushA).lerp(flushB, clamp(F));
      led.emissiveIntensity = active ? 0.2 + 3 * clamp(F) : 0.2; ledGlow.material.opacity = active ? 0.8 * clamp(F) : 0;
      label.userData.setText(s < 0.1 ? 'Place pads on the motor points' : `${x} Hz · ${r.contraction}`);
    },
  };
}

// ═══════════════════════════════════════════ Vacuum suction: pressure
export function buildVacuum() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  const skinBase = new THREE.Color(SKIN), redC = new THREE.Color(0xc42f2a);
  // skin patch (soft rounded slab with pore texture)
  roundedBox(group, 4.7, 0.8, 3.3, 0.36, skinMat(SKIN, { bump: 0.8 }), [0, 0.2, 0]);
  // skin dome that rises inside the cup
  const R = 0.9, domeMat = skinMat(SKIN, { bump: 0.8 });
  const dome = new THREE.Mesh(gridGeometry(32, 72, (u, v, p) => { const rho = u * R, a = v * TAU; p[0] = rho * Math.cos(a); p[1] = Math.pow(1 - u * u, 1.15); p[2] = rho * Math.sin(a); p[3] = p[0] * 0.5; p[4] = p[2] * 0.5; }, { flip: true, poles: 'start' }), domeMat);
  dome.position.set(0, 0.598, 0); dome.castShadow = true; dome.receiveShadow = true; group.add(dome);
  const blushTex = canvasTexture(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(210,50,44,1)'); g.addColorStop(0.55, 'rgba(210,50,44,.65)'); g.addColorStop(1, 'rgba(210,50,44,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const blush = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), new THREE.MeshBasicMaterial({ map: blushTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: true })); blush.rotation.x = -PI / 2; blush.position.y = 0.604; group.add(blush);
  // glass suction cup with rolled rim, rubber nozzle and chrome barb
  const cup = new THREE.Group(); cup.position.set(0, 0.6, 0); group.add(cup);
  const outer = smoothProfile([[1.0, 0], [1.03, 0.05], [1.0, 0.5], [0.97, 1.2], [0.86, 1.62], [0.63, 1.88], [0.38, 2.02], [0.31, 2.14]], 44), inner = smoothProfile([[0.93, 0], [0.96, 0.05], [0.93, 0.5], [0.9, 1.2], [0.79, 1.58], [0.57, 1.82], [0.33, 1.95], [0.25, 2.14]], 44);
  const loop = [...outer, ...inner.slice().reverse()].map(p => new THREE.Vector2(p.x, p.y));
  add(cup, new THREE.LatheGeometry(loop, 64), glass({ color: 0xdff3f6, opacity: 0.22, envI: 2.6 }));
  torus(cup, 0.985, 0.05, glass({ color: 0xdff3f6, opacity: 0.35, envI: 2.6 }), [0, 0.045, 0], [PI / 2, 0, 0]);
  lathe(cup, [[0.25, 2.04], [0.34, 2.06], [0.37, 2.14], [0.33, 2.3], [0.24, 2.4], [0.2, 2.5], [0.001, 2.52]], rubber(0x1d1d20, { rough: 0.55 }), [0, 0, 0], undefined, 40);
  lathe(cup, [[0.1, 2.45], [0.15, 2.52], [0.11, 2.6], [0.155, 2.7], [0.11, 2.8], [0.1, 2.95]], metalMat(0xdde1e5, { rough: 0.15 }), [0, 0, 0], undefined, 24);
  // spiral-wound clear hose to the unit
  const uPos = [3.2, 0.07, -0.8], uRot = -0.3, nozzle = V3(...toWorld([-0.7, 1.9, -0.1], uPos, uRot));
  const hose = curveOf([[0, 3.5, 0], [0.04, 3.85, 0], [0.9, 4.1, -0.15], [1.9, 3.5, -0.55], [2.5, 2.7, -0.75], [nozzle.x - 0.1, nozzle.y + 0.9, nozzle.z - 0.05], [nozzle.x, nozzle.y + 0.35, nozzle.z]]);
  add(group, sweepGeometry(hose, () => 0.085, { seg: 140, radial: 14 }), glass({ color: 0xcfe8f0, opacity: 0.42, envI: 2 }));
  const spiral = new THREE.Mesh(coilGeometry(hose, { coilR: 0.087, turns: 70, tubeR: 0.014, seg: 700, radial: 5 }), plastic(0xf2efe6, { rough: 0.4 })); spiral.castShadow = true; group.add(spiral);
  for (const [p, q] of [[V3(0, 3.5, 0), V3(0, 1, 0)], [nozzle.clone().add(V3(0, 0.3, 0)), V3(0, 1, 0)]]) { const c = cylinder(group, 0.105, 0.105, 0.08, chrome(), p.toArray(), undefined, 20); c.position.copy(p); }
  // vacuum unit
  const unit = new THREE.Group(); unit.position.set(...uPos); unit.rotation.y = uRot; group.add(unit);
  feet(unit, 2.5, 1.25, -0.07, 0.08);
  roundedBox(unit, 2.5, 1.6, 1.25, 0.16, plastic(0xeceae3, { rough: 0.36 }), [0, 0.8, 0]);
  roundedBox(unit, 2.52, 0.1, 1.27, 0.04, plastic(0x3a8f93, { rough: 0.35 }), [0, 1.6, 0]);
  roundedBox(unit, 2.3, 1.3, 0.05, 0.04, plastic(0x2c3035, { rough: 0.45, clearcoat: 0.3 }), [0, 0.76, 0.64]);
  for (let i = 0; i < 7; i++) box(unit, 0.7, 0.012, 0.05, mat(0x1c1c1f, { rough: 0.8 }), [0.6, 1.652, -0.4 + i * 0.12]).castShadow = false;
  cylinder(unit, 0.16, 0.18, 0.12, chrome(), [-0.7, 1.7, -0.1], undefined, 24); cylinder(unit, 0.11, 0.11, 0.14, mat(0x0c0c0c), [-0.7, 1.72, -0.1], undefined, 20);
  const gauge = makeGauge({ radius: 0.52, ticks: 10 }); gauge.position.set(-0.45, 0.9, 0.7); unit.add(gauge);
  knob(unit, [0.7, 0.9, 0.68], { r: 0.22, h: 0.17, color: 0x15171a, angle: 1.0 }); knob(unit, [0.7, 0.35, 0.68], { r: 0.15, h: 0.12, color: 0x15171a, angle: -0.6 });
  cylinder(unit, 0.03, 0.03, 0.2, chrome(), [-0.3, 0.2, 0.74], [PI / 2 - 0.5, 0, 0], 10); sphere(unit, 0.06, chrome(), [-0.3, 0.27, 0.83], undefined, 14);
  decal(unit, 2.3, 1.3, legend(1024, 578, (c, w, h) => { txt(c, 'VACUUM', 100, 60, { size: 54, align: 'left' }); txt(c, 'SUCTION UNIT', 106, 110, { size: 24, color: '#9aa4ad', align: 'left' }); txt(c, 'kPa', 202, 545, { size: 34, color: '#cfd6dc' }); txt(c, 'SUCTION', 700, 440, { size: 28 }); txt(c, 'PULSE', 700, 500, { size: 22, color: '#9aa4ad' }); }), [0, 0.76, 0.675], [0, 0, 0]);
  const led = mat(0x3ddc84, { emissive: 0x3ddc84, ei: 0.2, rough: 0.3, clearcoat: 1 }); cylinder(unit, 0.055, 0.055, 0.05, led, [0.95, 1.2, 0.68], [PI / 2, 0, 0], 16);
  // massage medium bottle, cream jar, folded cloth
  const med = bottle(group, { pos: [-3.3, 0, 0.7], r: 0.3, h: 1.2, neckR: 0.12, glassColor: 0xf2f0ea, glassOpacity: 0.55, liquidColor: 0xf6f1e6, fill: 0.75 });
  wrapLabel(med.group, 0.3, 0.5, 0.45, ['GEL', 'Massage medium'], { accent: '#3a8f93' });
  { const pump = new THREE.Group(); pump.position.y = 1.2; med.group.add(pump); cylinder(pump, 0.13, 0.13, 0.16, plastic(0x3a8f93), [0, 0.06, 0], undefined, 24); cylinder(pump, 0.04, 0.04, 0.28, plastic(0xf5f2ea), [0, 0.28, 0], undefined, 12); lathe(pump, [[0.001, 0.4], [0.1, 0.4], [0.11, 0.46], [0.09, 0.5], [0.001, 0.5]], plastic(0x3a8f93), [0, 0, 0], undefined, 20); cylinder(pump, 0.035, 0.035, 0.28, plastic(0x3a8f93), [0.15, 0.48, 0], [0, 0, PI / 2], 12); }
  const jar = new THREE.Group(); jar.position.set(-2.8, 0, 1.55); group.add(jar);
  lathe(jar, vesselProfile([[0.0005, 0], [0.4, 0], [0.44, 0.06], [0.44, 0.5], [0.4, 0.55]], 0.04), glass({ color: 0xe9e2d4, opacity: 0.42 }), [0, 0, 0], undefined, 36);
  lathe(jar, [[0.001, 0.05], [0.38, 0.06], [0.38, 0.45], [0.001, 0.47]], mat(0xf3eadb, { rough: 0.3, clearcoat: 0.6 }), [0, 0, 0], undefined, 32);
  lathe(jar, [[0.001, 0.55], [0.45, 0.55], [0.46, 0.62], [0.46, 0.76], [0.42, 0.8], [0.001, 0.8]], plastic(0x3a8f93), [0, 0, 0], undefined, 36);
  roundedBox(group, 1.0, 0.26, 0.9, 0.1, fabric(0xdfe8e5, { repeat: [1, 1], terry: true }), [-3.35, 0.13, -0.85], [0, 0.2, 0]);
  const label = makeLabel('', { width: 2.4 }); label.position.set(3.4, 2.55, -0.4); group.add(label);
  const label2 = makeLabel('', { width: 3.2 }); label2.position.set(0, 4.8, 0); group.add(label2);
  return {
    group,
    apply({ x, r }, s) {
      const lift = r.value * s, ery = (100 * Math.pow(x / 50, 2) * s) / 100;
      dome.scale.y = 0.08 + lift * 0.17;
      domeMat.color.copy(skinBase).lerp(redC, clamp(ery * 0.9));
      blush.material.opacity = clamp(ery * 0.55);
      gauge.userData.set((x * s) / 50);
      led.emissiveIntensity = s > 0.3 ? 2 : 0.2;
      label.userData.setText(`${(x * s).toFixed(0)} kPa`);
      label2.userData.setText(s < 0.1 ? 'Select cup and set suction to zero' : `Skin lift ${lift.toFixed(2)} mm · erythema ${(ery * 100).toFixed(0)}`);
    },
  };
}

// ═══════════════════════════════════════════ Aromatherapy: dilution
function graduationTexture() {
  return canvasTexture(256, 1024, (c, w, h) => {
    c.clearRect(0, 0, w, h); const y0 = 0.09, y1 = 2.3, yOf = ml => 0.09 + ml * 0.103;
    c.strokeStyle = '#223a55'; c.fillStyle = '#223a55'; c.lineCap = 'round';
    for (let ml = 1; ml <= 21; ml++) {
      const y = (1 - (yOf(ml) - y0) / (y1 - y0)) * h, major = ml % 5 === 0, mid = ml % 5 !== 0 && ml % 1 === 0;
      c.lineWidth = major ? 6 : 3.5; c.beginPath(); c.moveTo(w * 0.1, y); c.lineTo(w * (major ? 0.52 : 0.34), y); c.stroke();
      if (major) { c.font = 'bold 40px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(String(ml), w * 0.58, y); }
    }
    c.font = 'bold 34px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('mL', w * 0.58, h * 0.075);
    c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.1, h * 0.04); c.lineTo(w * 0.1, h); c.stroke();
  }, { aniso: 8 });
}
function lavenderGeometries() {
  const r = rng(77), stems = [], buds = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const nStem = 9;
  for (let i = 0; i < nStem; i++) {
    const a = (i / nStem) * TAU + r(), tilt = 0.06 + r() * 0.3, len = 1.2 + r() * 0.35, bend = (r() - 0.5) * 0.2;
    const pts = []; for (let k = 0; k <= 6; k++) { const f = k / 6; pts.push(V3(Math.sin(tilt) * Math.cos(a) * f * len + bend * f * f, f * len * Math.cos(tilt * 0.6), Math.sin(tilt) * Math.sin(a) * f * len)); }
    const cv = new THREE.CatmullRomCurve3(pts); stems.push(new THREE.TubeGeometry(cv, 14, 0.011, 5, false));
    const top = cv.getPointAt(1), tan = cv.getTangentAt(1), start = 0.64;
    for (let w = 0; w < 10; w++) {
      const f = start + (1 - start) * (w / 9), c0 = cv.getPointAt(Math.min(1, f)), sz = 1 - Math.pow(w / 9, 2) * 0.55;
      for (let b = 0; b < 4; b++) {
        const ang = b * PI / 2 + w * 0.9, bud = new THREE.SphereGeometry(0.036 * sz, 7, 5);
        e.set(0.35, ang, 0); q.setFromEuler(e); m.compose(c0.clone().add(V3(Math.cos(ang) * 0.028, 0, Math.sin(ang) * 0.028)), q, V3(0.9, 1.8, 0.9)); bud.applyMatrix4(m); buds.push(bud);
      }
    }
  }
  return [mergeGeometries(stems), mergeGeometries(buds)];
}
export function buildAroma() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  const TY = 0.1, BZ = 0.3;
  // wooden tray
  const wood = woodMat(0xffffff, { light: '#c79a62', dark: '#8f6a3f', repeat: [3, 1] });
  roundedBox(group, 7.7, 0.1, 3.0, 0.03, wood, [0, 0.05, -0.1]);
  for (const sz of [-1, 1]) roundedBox(group, 7.7, 0.2, 0.12, 0.04, wood, [0, 0.14, -0.1 + sz * 1.44]);
  for (const sx of [-1, 1]) roundedBox(group, 0.12, 0.2, 3.0, 0.04, wood, [sx * 3.79, 0.14, -0.1]);
  // graduated beaker with 10 mL carrier oil
  const beaker = new THREE.Group(); beaker.position.set(0, TY, BZ); group.add(beaker);
  const bOuter = [[0.0005, 0], [0.76, 0], [0.83, 0.07], [0.84, 0.25], [0.84, 2.25], [0.92, 2.4]];
  lathe(beaker, vesselProfile(bOuter, 0.05), glass({ color: 0xe3f4f6, opacity: 0.2, envI: 2.8 }), [0, 0, 0], undefined, 64);
  const grad = new THREE.Mesh(new THREE.CylinderGeometry(0.852, 0.852, 2.21, 36, 1, true, -0.55, 1.1), new THREE.MeshStandardMaterial({ map: graduationTexture(), transparent: true, roughness: 0.4, depthWrite: false })); grad.position.y = (0.09 + 2.3) / 2; beaker.add(grad);
  const liqMat = liquid(0xf1dc8a, { opacity: 0.9 });
  const liq = lathe(beaker, [[0.001, 0.055], [0.74, 0.06], [0.78, 0.13], [0.79, 1.1], [0.805, 1.15], [0.78, 1.12], [0.001, 1.12]], liqMat, [0, 0, 0], undefined, 56, false); liq.renderOrder = 1; liq.castShadow = false;
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); ripple.rotation.x = -PI / 2; ripple.position.set(0, 1.13, 0); beaker.add(ripple);
  // retort-style stand holding the dropper pipette over the beaker
  const stand = new THREE.Group(); stand.position.set(1.7, TY, -0.95); group.add(stand);
  lathe(stand, [[0.001, 0], [0.6, 0], [0.64, 0.06], [0.55, 0.14], [0.2, 0.2], [0.001, 0.2]], metalMat(0x34383d, { rough: 0.5 }), [0, 0, 0], undefined, 40);
  cylinder(stand, 0.04, 0.04, 4.3, chrome(), [0, 2.35, 0], undefined, 14); cylinder(stand, 0.09, 0.09, 0.2, chrome(), [0, 4.25, 0], undefined, 16);
  const pipX = 0, pipZ = BZ, tipY = 3.35 + TY;
  between(group, [1.7, 4.25 + TY, -0.95], [pipX + 0.14, 4.25 + TY, pipZ - 0.1], 0.03, chrome(), 10);
  torus(group, 0.1, 0.022, chrome(), [pipX, 4.25 + TY, pipZ], [PI / 2, 0, 0]);
  const pip = new THREE.Group(); pip.position.set(pipX, tipY, pipZ); group.add(pip);
  lathe(pip, [[0.012, 0], [0.026, 0.14], [0.05, 0.5], [0.062, 0.9], [0.064, 1.4]], glass({ opacity: 0.45 }), [0, 0, 0], undefined, 18);
  cylinder(pip, 0.04, 0.03, 0.3, liquid(0xa66a1c, { opacity: 0.9 }), [0, 0.2, 0], undefined, 12);
  lathe(pip, [[0.064, 1.3], [0.11, 1.34], [0.19, 1.5], [0.21, 1.78], [0.15, 2.05], [0.001, 2.12]], mat(0x1a1818, { rough: 0.45, clearcoat: 0.25 }), [0, 0, 0], undefined, 36);
  // drops
  const dropMat = mat(0xb87a22, { rough: 0.05, clearcoat: 1, opacity: 0.93, emissive: 0x3a2008, ei: 0.5 });
  const drop = sphere(group, 0.065, dropMat, [pipX, tipY, pipZ], [1, 1.35, 1], 14);
  // carrier oil bottle with cork
  const carrier = bottle(group, { pos: [-2.55, TY, 0.45], r: 0.5, h: 1.8, neckR: 0.2, glassColor: 0x5a7a4a, glassOpacity: 0.55, liquidColor: 0xe6c25f, fill: 0.78, wall: 0.04 });
  wrapLabel(carrier.group, 0.5, 0.65, 0.65, ['CARRIER OIL', 'Sweet almond'], { accent: '#8f7a3a' });
  cylinder(carrier.group, 0.23, 0.2, 0.42, mat(0xc79a62, { rough: 0.95, bumpMap: noiseTexture({ size: 128, seed: 2, octaves: 4, repeat: [2, 2] }), bumpScale: 1.5 }), [0, 1.84, 0], undefined, 24);
  // dropper bottle of essential oil (standing)
  const eo = bottle(group, { pos: [2.45, TY, 0.55], r: 0.4, h: 1.45, neckR: 0.15, glassColor: 0x8c4a14, glassOpacity: 0.62, liquidColor: 0x6a3a8f, fill: 0.62, wall: 0.04 });
  wrapLabel(eo.group, 0.4, 0.55, 0.52, ['LAVENDER', 'Essential oil'], { bg: '#f4efe6', accent: '#6a4a9a' });
  dropperTop(eo.group, 1.45, 0.15, { glassH: 1.2 });
  // row of small essential-oil bottles behind
  [[-3.3, 0x8c4a14, 0x7a8f3a], [-2.8, 0x1f3f7a, 0xd2a54a], [-2.3, 0x2e6b3a, 0xe0b84a], [-1.8, 0x8c4a14, 0xc7547a]].forEach(([bx, gc, lc], i) => {
    const b = bottle(group, { pos: [bx, TY, -1.0], r: 0.22, h: 0.85, neckR: 0.085, glassColor: gc, glassOpacity: 0.7, liquidColor: lc, fill: 0.6, wall: 0.025 });
    dropperTop(b.group, 0.85, 0.085, { glassH: 0.6 }); wrapLabel(b.group, 0.22, 0.35, 0.27, ['OIL', ['Rose', 'Orange', 'Mint', 'Lemon'][i]], { arc: 2.6, accent: ['#c7547a', '#e08a3a', '#2e8f6a', '#c8b83a'][i] });
  });
  // lavender in a ceramic bud vase
  const vase = new THREE.Group(); vase.position.set(3.35, TY, -0.8); group.add(vase);
  lathe(vase, vesselProfile([[0.0005, 0], [0.26, 0], [0.34, 0.2], [0.3, 0.5], [0.14, 0.74], [0.14, 0.9], [0.2, 0.98]], 0.035), ceramic(0xf2efe8), [0, 0, 0], undefined, 40);
  const [stemG, budG] = lavenderGeometries();
  const spray = new THREE.Group(); spray.position.set(0, 0.8, 0); vase.add(spray);
  add(spray, stemG, mat(0x6f8a4a, { rough: 0.7 })); add(spray, budG, mat(0x8a62b8, { rough: 0.6, sheen: 0.6, sheenColor: 0xd9c4f2 }));
  // dilution scale: Face / Body / Too strong
  const px = v => -2 + (v / 10) * 4, BZZ = 1.95;
  roundedBox(group, 4.7, 0.12, 0.62, 0.04, plastic(0xf6f3ec, { rough: 0.3 }), [0, 0.06, BZZ]);
  [[0, 1, 0x2d8a4f], [1, 3, 0xe0a93a], [3, 10, 0xc0392b]].forEach(([a, b, col]) => roundedBox(group, px(b) - px(a) - 0.02, 0.025, 0.2, 0.01, plastic(col, { rough: 0.25 }), [(px(a) + px(b)) / 2, 0.13, BZZ + 0.08]));
  decal(group, 4.7, 0.62, legend(1024, 135, (c, w, h) => {
    c.strokeStyle = '#2a2320'; c.fillStyle = '#2a2320';
    for (let i = 0; i <= 10; i++) { const x = (px(i) + 2.35) / 4.7 * w; c.lineWidth = 4; c.beginPath(); c.moveTo(x, h * 0.08); c.lineTo(x, h * 0.28); c.stroke(); txt(c, i === 10 ? '10 %' : String(i), x, h * 0.42, { size: 26, color: '#2a2320' }); }
    txt(c, 'TOO STRONG  3–10 %', (px(6.5) + 2.35) / 4.7 * w, h * 0.74, { size: 30, color: '#a8281e' });
  }), [0, 0.126, BZZ - 0.12], [-PI / 2, 0, 0]);
  const fl = makeLabel('Face ≤1 %', { width: 1.2, font: 'bold 34px system-ui' }); fl.position.set(px(0.5) - 0.35, 0.75, BZZ + 0.15); group.add(fl);
  const bl = makeLabel('Body ≤3 %', { width: 1.2, font: 'bold 34px system-ui' }); bl.position.set(px(2.0) + 0.35, 0.75, BZZ + 0.15); group.add(bl);
  const marker = new THREE.Group(); group.add(marker);
  add(marker, new THREE.ConeGeometry(0.13, 0.32, 20), chrome(), [0, 0.32, 0], [PI, 0, 0]); sphere(marker, 0.06, plastic(0x2a2320), [0, 0.52, 0], undefined, 14); box(marker, 0.02, 0.01, 0.62, mat(0x2a2320), [0, 0.0, 0]);
  const label = makeLabel('', { width: 3.3 }); label.position.set(0, 4.95, 0); group.add(label);
  const label2 = makeLabel('', { width: 2.4 }); label2.position.set(0, 3.9, BZ); group.add(label2);
  const carrierC = new THREE.Color(0xf1dc8a), strongC = new THREE.Color(0x8a7a2a);
  return {
    group,
    apply({ x, r }, s, t) {
      const n = Math.round(x * s), falling = s > 0.2 && s < 0.99, ph = (t / 0.9) % 1;
      liqMat.color.copy(carrierC).lerp(strongC, clamp(r.value / 6) * s);
      drop.visible = falling;
      if (falling) {
        if (ph < 0.5) { const g = smoothstep(ph / 0.5); drop.position.set(pipX, tipY - 0.02 - 0.06 * g, pipZ); drop.scale.set(g, 1.35 * g + 0.2 * g * g, g); }
        else if (ph < 0.86) { const g = (ph - 0.5) / 0.36, y1 = TY + 1.15; drop.position.set(pipX, tipY - 0.08 - g * g * (tipY - 0.08 - y1), pipZ); drop.scale.set(1, 1.35 + g * 0.5, 1); }
        else drop.visible = false;
      }
      const rp = falling && ph >= 0.86 ? (ph - 0.86) / 0.14 : -1;
      ripple.visible = rp >= 0; if (rp >= 0) { ripple.scale.setScalar(0.1 + rp * 0.85); ripple.material.opacity = 0.5 * (1 - rp); }
      marker.position.set(px(Math.min(10, r.value)), 0.12, BZZ);
      label.userData.setText(`${x} drops in 10 mL carrier oil`);
      label2.userData.setText(`${(r.value * (s < 0.2 ? 0 : 1)).toFixed(2)} % dilution · drops added ${n}`);
    },
  };
}

// ═══════════════════════════════════════════ Stone therapy: cooling
function stoneGeometry(a, b, c, seed = 1) {
  const ph = seed * 1.7;
  return gridGeometry(72, 112, (u, v, p) => {
    const th = u * PI, az = v * TAU, dx = Math.sin(th) * Math.cos(az), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(az);
    const n = 0.5 * Math.sin(2.1 * dx + 1.3 * dy + ph) * Math.cos(1.7 * dz - 0.8 * dx + ph) + 0.3 * Math.sin(3.7 * dy + 2.4 * dz + 1.1 * ph) * Math.sin(4.1 * dx - 1.9) + 0.12 * Math.sin(7 * dx + 5 * dz + ph) * Math.cos(6 * dy);
    const rr = 1 + 0.085 * n, sag = dy < 0 ? 0.62 : 1;
    p[0] = a * dx * rr * (1 + 0.1 * dz); p[1] = b * dy * rr * sag; p[2] = c * dz * rr * (1 - 0.06 * dx); p[3] = v * 3; p[4] = u * 2;
  }, { flip: true, poles: true });
}
function chartTexture(W, H, pw, ph, ox, oy, left, bottom) {
  const cw = 1024, chh = Math.round(1024 * ph / pw);
  return canvasTexture(cw, chh, (c, w, h) => {
    c.fillStyle = '#fbf8f2'; c.fillRect(0, 0, w, h);
    const sx = w / pw, sy = h / ph, X = x => (x - ox) * sx, Y = y => h - (y - oy) * sy; // plot coords → canvas
    c.strokeStyle = '#e1d8cb'; c.lineWidth = 2;
    for (let m = 0; m <= 12; m += 3) { c.beginPath(); c.moveTo(X(m / 12 * W), Y(0)); c.lineTo(X(m / 12 * W), Y(H)); c.stroke(); txt(c, String(m), X(m / 12 * W), Y(0) + 34, { size: 30, color: '#4a4039', weight: '600' }); }
    for (let T = 20; T <= 60; T += 10) { const y = (T - 20) / 40 * H; c.beginPath(); c.moveTo(X(0), Y(y)); c.lineTo(X(W), Y(y)); c.stroke(); txt(c, String(T), X(0) - 14, Y(y), { size: 30, color: '#4a4039', weight: '600', align: 'right' }); }
    c.strokeStyle = '#2a2320'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(0), Y(H)); c.lineTo(X(0), Y(0)); c.lineTo(X(W), Y(0)); c.stroke();
    c.strokeStyle = '#2d8a4f'; c.lineWidth = 4; c.setLineDash([16, 10]); c.beginPath(); c.moveTo(X(0), Y(H * 0.5)); c.lineTo(X(W), Y(H * 0.5)); c.stroke(); c.setLineDash([]);
    txt(c, '40 °C minimum', X(W) - 6, Y(H * 0.5) - 24, { size: 30, color: '#2d8a4f', align: 'right' });
    txt(c, 'time (0–12 min)', X(W / 2), Y(0) + 80, { size: 32, color: '#2a2320' });
    txt(c, 'Stone temperature (°C)', X(0), Y(H) - 36, { size: 34, color: '#2a2320', align: 'left' });
  }, { aniso: 8 });
}
export function buildStone() {
  const group = new THREE.Group();
  makeBench(group, { w: 9, d: 4.4 });
  // folded terry towels
  roundedBox(group, 3.4, 0.26, 2.3, 0.1, fabric(0xf4efe6, { repeat: [1, 1], terry: true, bump: 1.8 }), [-2.2, 0.13, 0.65]);
  roundedBox(group, 3.1, 0.22, 2.0, 0.09, fabric(0xdfe7dc, { repeat: [1, 1], terry: true, bump: 1.8 }), [-2.18, 0.37, 0.65], [0, 0.04, 0]);
  const stoneMat = mat(0x2f3033, { rough: 0.3, clearcoat: 0.55, ccRough: 0.22, envI: 1.1, bumpMap: noiseTexture({ size: 512, seed: 14, octaves: 5 }), bumpScale: 0.7, map: noiseTexture({ size: 256, seed: 21, octaves: 4, base: 0.85, amount: 0.25, srgb: true }) });
  stoneMat.emissiveMap = noiseTexture({ size: 256, seed: 19, octaves: 4, base: 0.65, amount: 0.5, srgb: true });
  const hero = new THREE.Mesh(stoneGeometry(1.15, 0.4, 0.82, 1), stoneMat); hero.position.set(-2.3, 0.48 + 0.36, 0.65); hero.rotation.y = 0.35; hero.castShadow = true; hero.receiveShadow = true; group.add(hero);
  [[-3.2, 0.48 + 0.18, 1.2, 0.34, 0.17, 0.3, 2, 1.1], [-1.35, 0.48 + 0.2, 0.2, 0.4, 0.18, 0.32, 3, -0.5]].forEach(([sx, sy, sz, a, b, c, sd, ry]) => { const m = new THREE.Mesh(stoneGeometry(a, b, c, sd), stoneMat); m.position.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); });
  // small cairn
  [[0.64, 0.22, 0.52, 0, 0, 4, 0.3], [0.46, 0.17, 0.38, 0.05, 0.02, 5, 1.2], [0.3, 0.13, 0.25, -0.03, 0.03, 6, 2.0]].reduce((y, [a, b, c, ox, oz, sd, ry]) => {
    const m = new THREE.Mesh(stoneGeometry(a, b, c, sd), stoneMat); m.position.set(-0.15 + ox, y + b * 0.92, -1.05 + oz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); return y + b * 1.65;
  }, 0.0);
  // stone heater (roaster pot)
  const heater = new THREE.Group(); heater.position.set(-3.45, 0, -1.4); group.add(heater);
  const enamel = mat(0x2b2e33, { rough: 0.3, clearcoat: 0.6, ccRough: 0.2 }), steel = metalMat(0xc9ced3, { brushed: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylinder(heater, 0.07, 0.08, 0.1, rubber(0x1a1a1a), [sx * 0.5, 0.05, sz * 0.5], undefined, 12);
  lathe(heater, [[0.001, 0.1], [0.72, 0.1], [0.8, 0.18], [0.84, 0.3], [0.84, 0.85], [0.8, 0.9], [0.001, 0.9]], enamel, [0, 0, 0], undefined, 56);
  torus(heater, 0.83, 0.025, steel, [0, 0.88, 0], [PI / 2, 0, 0]);
  lathe(heater, [[0.9, 0.86], [0.92, 0.92], [0.86, 1.1], [0.66, 1.3], [0.34, 1.42], [0.001, 1.45]], steel, [0, 0, 0], undefined, 56);
  sphere(heater, 0.1, rubber(0x1a1a1a, { rough: 0.4 }), [0, 1.5, 0], undefined, 18); cylinder(heater, 0.04, 0.04, 0.1, steel, [0, 1.43, 0], undefined, 10);
  for (const sx of [-1, 1]) roundedBox(heater, 0.22, 0.08, 0.4, 0.035, rubber(0x1a1a1a), [sx * 0.93, 0.64, 0]);
  knob(heater, [0, 0.52, 0.86], { r: 0.17, h: 0.12, color: 0x15171a, angle: 1.4 });
  const heatLed = mat(0xff3a2a, { emissive: 0xff3a2a, ei: 0.2, rough: 0.3, clearcoat: 1 }); cylinder(heater, 0.045, 0.045, 0.04, heatLed, [0.35, 0.52, 0.83], [PI / 2, 0, 0], 14).rotation.y = 0;
  tube(group, [[-3.45, 0.2, -2.2], [-3.9, 0.06, -2.1], [-4.3, 0.06, -1.6], [-4.4, 0.06, -0.8]], 0.03, rubber(0x1a1a1a, { rough: 0.5 }), 40, 8);
  // wooden bowl of massage oil
  const bowl = new THREE.Group(); bowl.position.set(0.5, 0, 1.45); group.add(bowl);
  lathe(bowl, vesselProfile([[0.0005, 0], [0.3, 0], [0.5, 0.1], [0.62, 0.3], [0.65, 0.44]], 0.05), woodMat(0xffffff, { light: '#b98a5a', dark: '#7e5532', repeat: [3, 2] }), [0, 0, 0], undefined, 52);
  lathe(bowl, [[0.001, 0.2], [0.5, 0.26], [0.57, 0.32], [0.001, 0.32]], liquid(0xd9a43c, { opacity: 0.9 }), [0, 0, 0], undefined, 40, false);
  // chart board
  const W = 3.3, Hh = 2.3, plot = new THREE.Group(); plot.position.set(0.95, 0.7, -0.6); plot.rotation.x = -0.05; group.add(plot);
  const left = 0.62, bottom = 0.6, right = 0.22, top = 0.5, pw = W + left + right, ph = Hh + bottom + top, cx = (W + right - left) / 2, cy = (Hh + top - bottom) / 2;
  roundedBox(plot, pw + 0.12, ph + 0.12, 0.08, 0.05, metalMat(0x3b3f45, { brushed: true }), [cx, cy, -0.06]);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: chartTexture(W, Hh, pw, ph, -left, -bottom, left, bottom), roughness: 0.4 })); panel.position.set(cx, cy, -0.015); panel.receiveShadow = true; plot.add(panel);
  const legM = metalMat(0x3b3f45, { brushed: true });
  between(group, [0.95 + cx - 1.2, 0.7 + cy - ph / 2, -0.7], [0.95 + cx - 1.7, 0.0, -1.5], 0.04, legM, 8); between(group, [0.95 + cx + 1.2, 0.7 + cy - ph / 2, -0.7], [0.95 + cx + 1.7, 0.0, -1.5], 0.04, legM, 8);
  roundedBox(plot, pw + 0.12, 0.12, 0.3, 0.04, legM, [cx, cy - ph / 2 - 0.02, 0.06]);
  const yOf = T => (T - 20) / 40;
  const curveMat = new THREE.MeshBasicMaterial({ color: 0xc14a2c, side: THREE.DoubleSide, toneMapped: false });
  const curve = makeRibbon(61, curveMat); plot.add(curve);
  const dot = sphere(plot, 0.1, mat(0xc14a2c, { emissive: 0xc14a2c, ei: 0.5, rough: 0.2, clearcoat: 1 }), [0, 0, 0.05], undefined, 18);
  const work = box(plot, 0.03, Hh, 0.03, mat(0x2f6fb3, { emissive: 0x2f6fb3, ei: 0.3 }), [0, Hh / 2, 0.02]);
  // steam wisps and warm glow
  const steam = [], emit = [[-2.3, 1.3, 0.65], [-3.45, 1.55, -1.4]];
  for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffffff, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); sp.visible = false; group.add(sp); steam.push(sp); }
  const warmLight = new THREE.PointLight(0xff7a3a, 0, 6, 2); warmLight.position.set(-2.3, 1.6, 1.2); group.add(warmLight);
  const label = makeLabel('', { width: 3.3 }); label.position.set(-2.3, 3.35, 0.65); group.add(label);
  const label2 = makeLabel('', { width: 3.6 }); label2.position.set(2.6, 4.2, -0.6); group.add(label2);
  const cA = new THREE.Color(0x000000), cB = new THREE.Color(0x5a1c08), cC = new THREE.Color(0xd9531a), colCold = new THREE.Color(0x2f3033), colHot = new THREE.Color(0x3a2a24);
  let key = '';
  return {
    group,
    apply({ x, r }, s, t) {
      if (key !== String(x)) {
        key = String(x);
        const pts = []; for (let i = 0; i <= 60; i++) pts.push([(i / 60) * W, clamp(yOf(stoneTemperature(x, (i / 60) * 12))) * Hh]);
        curve.userData.set(pts, 0.05, 0.04);
      }
      const wt = Math.min(12, r.value), now = wt * s, Tnow = stoneTemperature(x, now);
      dot.position.set((now / 12) * W, clamp(yOf(Tnow)) * Hh, 0.05);
      work.position.x = (wt / 12) * W; work.visible = wt > 0;
      const heat = clamp((Tnow - 35) / 20);
      if (heat < 0.5) stoneMat.emissive.copy(cA).lerp(cB, heat * 2); else stoneMat.emissive.copy(cB).lerp(cC, (heat - 0.5) * 2);
      stoneMat.emissiveIntensity = 0.7 * heat + 0.05; stoneMat.color.copy(colCold).lerp(colHot, heat);
      warmLight.intensity = 7 * heat; heatLed.emissiveIntensity = 0.2 + 2.5 * heat;
      const steamAmt = clamp((Tnow - 42) / 18);
      for (let i = 0; i < steam.length; i++) {
        const sp = steam[i], e = emit[i % 2], ph = (t * 0.3 + i / steam.length * 1.7) % 1;
        sp.visible = steamAmt > 0.02; sp.position.set(e[0] + Math.sin(i * 2.3 + t * 0.7) * 0.2 * ph, e[1] + ph * 1.5, e[2] + Math.cos(i * 1.7 + t * 0.6) * 0.15 * ph);
        sp.scale.setScalar(0.35 + ph * 0.9); sp.material.opacity = steamAmt * 0.32 * Math.sin(ph * PI);
      }
      label.userData.setText(`${Tnow.toFixed(0)} °C now (start ${x} °C)`);
      label2.userData.setText(s < 0.1 ? 'Test temperature before use' : `Usable for ${r.value.toFixed(1)} min`);
    },
  };
}
