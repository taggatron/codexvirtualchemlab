// Shared building blocks for the 3D practical scenes: physically based materials,
// procedural textures, rounded/lathe geometry, hair strands, a sculpted head and hand.
// Everything is generated in code (no external assets) so the app stays self-contained.
import * as THREE from './vendor/three.module.js';
export { THREE };

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smoothstep = t => { const c = clamp(t); return c * c * (3 - 2 * c); };
export function rng(seed = 1) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Colour ramp: stops is an array of colours, t in 0..1.
export const colorAt = (stops, t) => {
  const arr = stops.map(c => new THREE.Color(c));
  const f = clamp(t) * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f));
  return arr[i].clone().lerp(arr[i + 1], f - i);
};

// ───────────────────────────────────────────────────────── procedural textures
const texCache = new Map();
function cached(key, make) { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key); }
function canvasTexture(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(...repeat); tex.anisotropy = aniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export { canvasTexture };
// Fractal value noise (greyscale) built from upscaled random grids.
export function noiseTexture({ size = 256, seed = 3, octaves = 4, base = 0.5, amount = 0.5, repeat = [1, 1], srgb = false } = {}) {
  return cached(`noise|${size}|${seed}|${octaves}|${base}|${amount}|${repeat}|${srgb}`, () => canvasTexture(size, size, (ctx, w, h) => {
    const r = rng(seed); ctx.fillStyle = `rgb(${base * 255},${base * 255},${base * 255})`; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    for (let o = 0; o < octaves; o++) {
      const n = 4 << o, g = document.createElement('canvas'); g.width = g.height = n;
      const gc = g.getContext('2d'), id = gc.createImageData(n, n);
      for (let i = 0; i < n * n; i++) { const v = r() * 255; id.data.set([v, v, v, 255], i * 4); }
      gc.putImageData(id, 0, 0); ctx.globalAlpha = amount / (o + 1); ctx.drawImage(g, 0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  }, { repeat, srgb }));
}
export function woodTexture(light = '#d8b48a', dark = '#a77c52', { repeat = [1, 1] } = {}) {
  return cached(`wood|${light}|${dark}|${repeat}`, () => canvasTexture(1024, 512, (ctx, w, h) => {
    const r = rng(11); ctx.fillStyle = light; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = r() * h, th = 0.5 + r() * 2.5; ctx.strokeStyle = dark; ctx.globalAlpha = 0.04 + r() * 0.14; ctx.lineWidth = th;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * (2 + r() * 5));
      ctx.stroke();
    }
    ctx.globalAlpha = 0.08; ctx.fillStyle = dark;
    for (let k = 0; k < 4; k++) { const cx = r() * w, cy = r() * h; ctx.beginPath(); ctx.ellipse(cx, cy, 40 + r() * 60, 6 + r() * 8, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }, { repeat }));
}
export function weaveTexture({ repeat = [6, 6], loops = false } = {}) {
  return cached(`weave|${repeat}|${loops}`, () => canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h); const r = rng(5);
    if (loops) { for (let i = 0; i < 1400; i++) { const x = r() * w, y = r() * h, rad = 2 + r() * 3; const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(128,128,128,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); } return; }
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const flip = ((x + y) / 8) % 2; ctx.fillStyle = flip ? '#a0a0a0' : '#606060'; ctx.fillRect(x, y, 8, 8); }
  }, { repeat, srgb: false }));
}
export function skinBumpTexture() {
  return cached('skinbump', () => canvasTexture(512, 512, (ctx, w, h) => {
    const r = rng(21); ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, rad = 0.6 + r() * 1.6; ctx.fillStyle = `rgba(${r() > 0.5 ? 40 : 235},${r() > 0.5 ? 40 : 235},${r() > 0.5 ? 40 : 235},.5)`; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); }
  }, { repeat: [3, 3], srgb: false }));
}
export function labelTexture(lines, { w = 512, h = 256, bg = '#ffffff', fg = '#2a2320', accent = '#a8402b', font = 'system-ui, sans-serif' } = {}) {
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = accent; ctx.fillRect(0, 0, w, h * 0.16); ctx.fillRect(0, h * 0.9, w, h * 0.1);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const list = Array.isArray(lines) ? lines : [lines];
    list.forEach((t, i) => { ctx.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? 62 : 38}px ${font}`; ctx.fillText(t, w / 2, h * (0.4 + i * 0.25), w - 40); });
  });
}

// ───────────────────────────────────────────────────────── materials
export function mat(color, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    transparent: o.transparent ?? (o.opacity !== undefined && o.opacity < 1), opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
    clearcoat: o.clearcoat ?? 0, clearcoatRoughness: o.ccRough ?? 0.1,
    sheen: o.sheen ?? 0, sheenColor: new THREE.Color(o.sheenColor ?? 0xffffff), sheenRoughness: o.sheenRough ?? 0.5,
    envMapIntensity: o.envI ?? 1, anisotropy: o.anisotropy ?? 0, vertexColors: !!o.vertexColors,
    transmission: o.transmission ?? 0, thickness: o.thickness ?? 0, ior: o.ior ?? 1.45, specularIntensity: o.specular ?? 1,
  });
  for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'alphaMap', 'metalnessMap']) if (o[k]) m[k] = o[k];
  if (o.bumpScale !== undefined) m.bumpScale = o.bumpScale;
  if (o.alphaTest !== undefined) m.alphaTest = o.alphaTest;
  return m;
}
export const plastic = (color, o = {}) => mat(color, { rough: 0.32, clearcoat: 0.55, ccRough: 0.12, ...o });
export const ceramic = (color = 0xf5f2ec, o = {}) => mat(color, { rough: 0.12, clearcoat: 1, ccRough: 0.04, ...o });
export const rubber = (color, o = {}) => mat(color, { rough: 0.85, ...o });
export const metalMat = (color = 0xcfd5da, o = {}) => mat(color, { metal: 1, rough: o.brushed ? 0.38 : 0.16, anisotropy: o.brushed ? 0.85 : 0, envI: 1.4, ...o });
export const chrome = (o = {}) => metalMat(0xf0f3f6, { rough: 0.06, envI: 1.8, ...o });
export const fabric = (color, o = {}) => mat(color, { rough: 1, sheen: 1, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5), sheenRough: 0.6, bumpMap: weaveTexture({ repeat: o.repeat || [8, 8], loops: o.terry ?? true }), bumpScale: o.bump ?? 1.4, ...o });
export const woodMat = (color = 0xffffff, o = {}) => mat(color, { rough: 0.55, clearcoat: 0.25, ccRough: 0.4, map: woodTexture(o.light, o.dark, { repeat: o.repeat || [1, 1] }), bumpMap: noiseTexture({ size: 256, seed: 8, octaves: 3, repeat: o.repeat || [1, 1] }), bumpScale: 0.4, ...o });
export function glass(o = {}) {
  return mat(o.color ?? 0xdcf3f6, { rough: o.rough ?? 0.03, clearcoat: 1, ccRough: 0.02, opacity: o.opacity ?? 0.2, transparent: true, side: THREE.DoubleSide, depthWrite: false, envI: o.envI ?? 2.4, ior: 1.5, specular: 1, ...o.extra });
}
export const glassMat = (color = 0xdcf3f6, opacity = 0.24) => glass({ color, opacity });
export const liquid = (color, o = {}) => mat(color, { rough: 0.05, clearcoat: 1, ccRough: 0.03, opacity: o.opacity ?? 0.88, transparent: true, depthWrite: false, envI: 1.6, ...o });
export const skinMat = (color = 0xe8b99a, o = {}) => mat(color, { rough: 0.52, sheen: 0.7, sheenColor: 0xffb89a, sheenRough: 0.45, clearcoat: 0.12, ccRough: 0.35, bumpMap: skinBumpTexture(), bumpScale: o.bump ?? 0.25, ...o });
export const hairMat = (color = 0x4a2f1c, o = {}) => mat(color, { rough: 0.54, anisotropy: 0, clearcoat: 0.10, ccRough: 0.38, sheen: 0, envI: 0.45, specular: 0.32, side: THREE.DoubleSide, vertexColors: true, ...o });

// ───────────────────────────────────────────────────────── geometry helpers
export function add(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.scale.set(...scale);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// Smooth rounded box (same construction as three's RoundedBoxGeometry).
export function roundedBoxGeometry(w, h, d, radius = 0.05, segments = 3) {
  const n = segments * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), pos = g.attributes.position, nor = g.attributes.normal;
  const r = Math.min(radius, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4), half = 0.5 / n, v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); nv.copy(v);
    nv.x -= Math.sign(nv.x) * half; nv.y -= Math.sign(nv.y) * half; nv.z -= Math.sign(nv.z) * half; nv.normalize();
    pos.setXYZ(i, (w / 2 - r) * Math.sign(v.x) + nv.x * r, (h / 2 - r) * Math.sign(v.y) + nv.y * r, (d / 2 - r) * Math.sign(v.z) + nv.z * r);
    nor.setXYZ(i, nv.x, nv.y, nv.z);
  }
  return g;
}
export const box = (p, w, h, d, m, pos, rot, scale) => add(p, new THREE.BoxGeometry(w, h, d), m, pos, rot, scale);
export const roundedBox = (p, w, h, d, r, m, pos, rot, scale) => add(p, roundedBoxGeometry(w, h, d, r), m, pos, rot, scale);
export const cylinder = (p, rt, rb, h, m, pos, rot, seg = 40, open = false) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m, pos, rot);
export const sphere = (p, r, m, pos, scale, seg = 32) => add(p, new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.66 | 0)), m, pos, undefined, scale);
export const capsule = (p, r, len, m, pos, rot, scale) => add(p, new THREE.CapsuleGeometry(r, len, 8, 20), m, pos, rot, scale);
export const torus = (p, r, tube, m, pos, rot, arc = Math.PI * 2) => add(p, new THREE.TorusGeometry(r, tube, 16, 48, arc), m, pos, rot);

// Smooth a polyline of [radius, y] points with a spline, then revolve it (bottles, bowls, jars…).
export function smoothProfile(points, samples = 64) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getPoints(samples).map(p => new THREE.Vector2(Math.max(0, p.x), p.y));
}
export function latheGeometry(profile, segments = 56, smooth = true) {
  const pts = profile.map(p => (p.isVector2 ? p : new THREE.Vector2(p[0], p[1])));
  const g = new THREE.LatheGeometry(smooth ? smoothProfile(pts.map(p => [p.x, p.y]), Math.max(24, pts.length * 8)) : pts, segments);
  g.computeVertexNormals(); return g;
}
export const lathe = (p, profile, m, pos, rot, segments = 56, smooth = true) => add(p, latheGeometry(profile, segments, smooth), m, pos, rot);
// Hollow thick-walled vessel from an outer profile (bottom→top). Returns a closed loop so glass shows thickness.
export function vesselProfile(outer, wall = 0.04) {
  const inner = outer.slice().reverse().map(([r, y]) => [Math.max(0.0005, r - wall), Math.max(y, wall)]);
  const loop = [[0.0005, outer[0][1]], ...outer, ...inner];
  loop.push([0.0005, Math.max(outer[0][1], wall)]);
  return loop;
}

export function mergeGeometries(list) {
  let vCount = 0, iCount = 0;
  for (const g of list) { vCount += g.attributes.position.count; iCount += g.index ? g.index.count : g.attributes.position.count; }
  const hasColor = list.every(g => g.attributes.color), hasUV = list.every(g => g.attributes.uv);
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = hasUV ? new Float32Array(vCount * 2) : null, col = hasColor ? new Float32Array(vCount * 3) : null;
  const idx = new Uint32Array(iCount); let vo = 0, io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    if (hasUV) uv.set(g.attributes.uv.array, vo * 2); if (hasColor) col.set(g.attributes.color.array, vo * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < n; i++) idx[io++] = vo + i;
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (hasUV) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (hasColor) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// Cylinder spanning two points (wires, rods, strands). Mesh scale.y is set to the length.
export function between(parent, a, b, radius, material, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, seg), material);
  m.castShadow = true; m.receiveShadow = true;
  setBetween(m, new THREE.Vector3(...a), new THREE.Vector3(...b));
  parent.add(m);
  return m;
}
export function setBetween(mesh, va, vb) {
  const dir = new THREE.Vector3().subVectors(vb, va), len = Math.max(dir.length(), 1e-4);
  mesh.position.copy(va).addScaledVector(dir, 0.5);
  mesh.scale.set(mesh.scale.x, len, mesh.scale.z);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
export function tubeGeometry(points, radius, seg = 40, radial = 8) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, radius, radial, false);
}
export function tube(parent, points, radius, material, seg = 40, radial = 8) {
  const mesh = new THREE.Mesh(tubeGeometry(points, radius, seg, radial), material);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}
export function replaceGeometry(mesh, geometry) { mesh.geometry.dispose(); mesh.geometry = geometry; }
export function coilGeometry(radius, turns, length, tubeRadius, { axis = 'x', segments = 120 } = {}) {
  const pts = [];
  for (let i = 0; i <= segments; i++) { const u = i / segments, a = u * turns * Math.PI * 2; pts.push(axis === 'x' ? [u * length, Math.sin(a) * radius, Math.cos(a) * radius] : [Math.sin(a) * radius, u * length, Math.cos(a) * radius]); }
  return tubeGeometry(pts, tubeRadius, segments * 2, 8);
}

// ───────────────────────────────────────────────────────── hair
// strands: array of polylines ([x,y,z] points). Builds one merged, tapered tube mesh with per-strand vertex colour.
export function hairGeometry(strands, { radius = 0.012, radial = 3, taper = 0.65, shade = 0.14, seed = 7, shades = null } = {}) {
  const r = rng(seed), rings = radial;
  let vc = 0, ic = 0;
  for (const s of strands) { vc += s.length * rings; ic += (s.length - 1) * rings * 6; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
  strands.forEach((pts, si) => {
    const tone = shades ? shades[si] : 1 - shade + r() * shade * 2, rad = radius * (0.75 + r() * 0.5);
    for (let k = 0; k < pts.length; k++) {
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[Math.min(pts.length - 1, k + 1)];
      t.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
      a.crossVectors(t, Math.abs(t.y) > 0.95 ? side : up).normalize(); b.crossVectors(t, a).normalize();
      const u = k / (pts.length - 1), rr = rad * (1 - taper * u * u);
      for (let j = 0; j < rings; j++) {
        const ang = (j / rings) * Math.PI * 2, cx = Math.cos(ang), sx = Math.sin(ang);
        const nx = a.x * cx + b.x * sx, ny = a.y * cx + b.y * sx, nz = a.z * cx + b.z * sx;
        p.set(pts[k][0] + nx * rr, pts[k][1] + ny * rr, pts[k][2] + nz * rr);
        pos.set([p.x, p.y, p.z], vo * 3); nor.set([nx, ny, nz], vo * 3); col.set([tone, tone, tone], vo * 3); uv.set([u, j / rings], vo * 2); vo++;
      }
    }
    const base = vo - pts.length * rings;
    for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < rings; j++) {
      const i0 = base + k * rings + j, i1 = base + k * rings + (j + 1) % rings, i2 = i0 + rings, i3 = i1 + rings;
      idx.set([i0, i2, i1, i1, i2, i3], io); io += 6;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
// A lock of hair: `count` fine strands following `path` (root→tip) with spread and wave.
export function hairLockStrands(path, { count = 40, spreadRoot = 0.04, spreadTip = 0.09, wave = 0.02, seed = 3, lengthJitter = 0.0 } = {}) {
  const r = rng(seed), strands = [], v = new THREE.Vector3();
  const pts = path.map(p => new THREE.Vector3(...p));
  const frame = [];
  for (let k = 0; k < pts.length; k++) {
    const t = new THREE.Vector3().subVectors(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize();
    const a = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), b = new THREE.Vector3().crossVectors(t, a).normalize();
    frame.push([a, b]);
  }
  for (let i = 0; i < count; i++) {
    const ang = r() * Math.PI * 2, rad = Math.sqrt(r()), ph = r() * 6.28, amp = wave * (0.4 + r());
    const cut = lengthJitter ? Math.max(3, Math.round(pts.length * (1 - r() * lengthJitter))) : pts.length;
    const s = [];
    for (let k = 0; k < cut; k++) {
      const u = k / (pts.length - 1), spread = lerp(spreadRoot, spreadTip, u) * rad;
      const [a, b] = frame[k], w = Math.sin(u * 9 + ph) * amp * u;
      v.copy(pts[k]).addScaledVector(a, Math.cos(ang) * spread + w).addScaledVector(b, Math.sin(ang) * spread + w * 0.6);
      s.push([v.x, v.y, v.z]);
    }
    strands.push(s);
  }
  return strands;
}
export function hairLockMesh(path, opts = {}, material = hairMat(), strandOpts = {}) {
  const mesh = new THREE.Mesh(hairGeometry(hairLockStrands(path, opts), { radius: 0.011, ...strandOpts }), material);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ───────────────────────────────────────────────────────── sculpted head (face points to +z)
export const HEAD_RADII = [0.76, 1.12, 0.96];
function gauss(x, y, z, cx, cy, cz, sx, sy, sz, amp) {
  return amp * Math.exp(-((((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2)));
}
function sculptHeadGeometry() {
  const g = new THREE.SphereGeometry(1, 144, 108), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let { x, y, z } = v;
    const ax = Math.abs(x);

    // 1. Cranium & jaw silhouette (classical Loomis proportions: eye line near y = 0.05)
    // Back of skull (occiput) rounds slightly outward
    if (z < 0 && y > -0.25) z *= 1 + 0.08 * smoothstep((y + 0.25) / 0.8) * smoothstep(-z / 0.6);
    // Flatten temples (temporal planes) for realistic skull width
    const temple = smoothstep((ax - 0.45) / 0.35) * Math.exp(-(((y - 0.22) / 0.32) ** 2)) * smoothstep((z + 0.15) / 0.5);
    x *= 1 - 0.075 * temple;
    // Slightly flatten front facial mask smoothly (no sharp y cutoff)
    const faceMask = smoothstep((z - 0.22) / 0.55) * (1 - smoothstep((ax - 0.55) / 0.35)) * smoothstep((0.55 - y) / 0.30) * smoothstep((y + 0.85) / 0.25);
    z -= 0.055 * faceMask;
    // Mandible: gonial jaw angle around y = -0.45 tapering cleanly into a forward-set chin
    const lowerTaper = smoothstep((-y - 0.14) / 0.92);
    const jawAngle = Math.exp(-(((y + 0.44) / 0.24) ** 2)) * smoothstep((ax - 0.30) / 0.35) * Math.exp(-(((z - 0.08) / 0.48) ** 2));
    x *= (1 - 0.24 * lowerTaper) + 0.065 * jawAngle;
    // Bring the lower jaw and chin forward smoothly so the profile is balanced (not receding)
    const jawForward = smoothstep((-y - 0.22) / 0.55) * smoothstep((y + 0.98) / 0.22) * smoothstep((z + 0.05) / 0.55);
    z += 0.14 * jawForward;
    // Tuck submental plane cleanly under the chin toward the neck
    if (y < -0.62 && z < 0.42) {
      const submental = smoothstep((-y - 0.62) / 0.34) * smoothstep((0.42 - z) / 0.42);
      y += 0.13 * submental;
    }

    // 2. Sculpted facial features (in unit-sphere space before HEAD_RADII scaling)
    let dz = 0, dr = 0, lip = 0, ao = 0, blush = 0;
    if (z > 0.1) {
      // Forehead fullness & superciliary brow arch
      dz += gauss(ax, y, z, 0.18, 0.55, 0.82, 0.42, 0.24, 0.4, 0.045);
      dz += gauss(ax, y, z, 0.28, 0.21, 0.88, 0.24, 0.065, 0.3, 0.055); // brow ridge
      dz -= gauss(ax, y, z, 0.0, 0.13, 0.94, 0.085, 0.065, 0.2, 0.025); // nasion dip between brows

      // Recessed orbital sockets at head midline (y ≈ 0.05), naturally spaced
      const orbit = gauss(ax, y, z, 0.375, 0.055, 0.88, 0.16, 0.095, 0.25, 1);
      dz -= orbit * 0.105;
      ao += orbit * 0.15;

      // Cheekbones (zygomatic arch) & subtle cheek hollow
      dz += gauss(ax, y, z, 0.50, -0.07, 0.74, 0.19, 0.14, 0.32, 0.055);
      dr += gauss(ax, y, z, 0.58, -0.08, 0.62, 0.16, 0.14, 0.35, 0.016);
      blush += gauss(ax, y, z, 0.46, -0.14, 0.82, 0.20, 0.14, 0.32, 1);
      dz -= gauss(ax, y, z, 0.42, -0.34, 0.80, 0.18, 0.14, 0.3, 0.032); // buccal hollow
      ao += gauss(ax, y, z, 0.22, -0.26, 0.88, 0.08, 0.12, 0.2, 0.08);  // soft nasolabial shadow

      // Nose: straight dorsum/bridge sloping into a softly rounded nasal tip + alar wings + recessed nostrils
      const bridgeY = clamp((0.12 - y) / 0.31, 0, 1);
      const bridgeMask = Math.exp(-(((ax) / (0.072 + 0.032 * bridgeY)) ** 2)) * smoothstep((y + 0.24) / 0.065) * smoothstep((0.15 - y) / 0.08);
      dz += (0.04 + 0.135 * bridgeY) * bridgeMask;
      dz += gauss(ax, y, z, 0.0, -0.195, 0.94, 0.105, 0.08, 0.26, 0.048); // softly rounded nasal tip
      dz += gauss(ax, y, z, 0.128, -0.215, 0.92, 0.068, 0.052, 0.22, 0.058); // alar wings
      dz -= gauss(ax, y, z, 0.17, -0.21, 0.91, 0.035, 0.045, 0.2, 0.022);    // alar crease
      const nostril = gauss(ax, y, z, 0.072, -0.248, 0.93, 0.038, 0.022, 0.18, 1);
      dz -= nostril * 0.05;
      ao += nostril * 0.72;

      // Philtrum dimple & subtle ridges
      dz -= gauss(ax, y, z, 0.0, -0.315, 0.91, 0.035, 0.055, 0.2, 0.018);
      dz += gauss(ax, y, z, 0.045, -0.315, 0.91, 0.022, 0.055, 0.2, 0.012);

      // Mouth: Cupid's bow upper lip, crisp parting line, fuller lower lip, mentolabial fold
      const bowY = -0.395 - 0.014 * Math.exp(-((ax / 0.045) ** 2)) + 0.012 * Math.exp(-(((ax - 0.065) / 0.055) ** 2));
      const upperLip = Math.exp(-(((ax) / 0.185) ** 2)) * Math.exp(-(((y - bowY) / 0.036) ** 2)) * smoothstep((z - 0.5) / 0.35);
      const lowerLip = Math.exp(-(((ax) / 0.165) ** 2)) * Math.exp(-(((y + 0.488) / 0.044) ** 2)) * smoothstep((z - 0.5) / 0.35);
      const mouthLine = Math.exp(-(((ax) / 0.215) ** 2)) * Math.exp(-((((y + 0.442 + 0.008 * ((ax / 0.2) ** 2)) / 0.014) ** 2))) * smoothstep((z - 0.5) / 0.35);
      dz += upperLip * 0.058 + lowerLip * 0.066 - mouthLine * 0.048;
      lip += clamp(upperLip * 0.92 + lowerLip * 0.92, 0, 1);
      ao += mouthLine * 0.48 + gauss(ax, y, z, 0.22, -0.448, 0.86, 0.032, 0.022, 0.2, 0.28); // oral commissures

      // Mentolabial fold & softly rounded forward chin
      dz -= gauss(ax, y, z, 0.0, -0.595, 0.85, 0.18, 0.048, 0.25, 0.034);
      ao += gauss(ax, y, z, 0.0, -0.595, 0.85, 0.16, 0.045, 0.25, 0.09);
      dz += gauss(ax, y, z, 0.0, -0.755, 0.76, 0.245, 0.145, 0.34, 0.092);
    }

    const px = (x * (1 + dr)) * HEAD_RADII[0];
    const py = y * HEAD_RADII[1];
    const pz = (z * (1 + dr) + dz) * HEAD_RADII[2];
    pos.setXYZ(i, px, py, pz);

    // Subtle anatomical vertex coloration (warm lip vermilion, soft cheek flush, gentle cavity AO)
    const lipC = clamp(lip, 0, 1), dk = clamp(ao, 0, 1), bl = clamp(blush, 0, 1) * 0.09;
    col[i * 3]     = (1 - dk * 0.22) * (1 - lipC * 0.07);
    col[i * 3 + 1] = (1 - dk * 0.30 - bl) * (1 - lipC * 0.30);
    col[i * 3 + 2] = (1 - dk * 0.32 - bl * 0.85) * (1 - lipC * 0.28);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function irisTexture() {
  return cached('iris_v2', () => canvasTexture(256, 256, (ctx, w, h) => {
    const cx = 128, cy = 128;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 126);
    g.addColorStop(0.0, '#070504');
    g.addColorStop(0.28, '#0b0806');   // pupil
    g.addColorStop(0.31, '#5a381b');   // collarette
    g.addColorStop(0.55, '#86582c');   // iris stroma
    g.addColorStop(0.84, '#472c16');
    g.addColorStop(0.95, '#1d130b');   // limbal ring
    g.addColorStop(1.0, '#140d08');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 200; i++) {
      const a = r() * Math.PI * 2;
      ctx.strokeStyle = `rgba(${r() > 0.45 ? '210,162,96' : '38,22,10'},${0.12 + r() * 0.26})`;
      ctx.lineWidth = 1 + r() * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
      ctx.lineTo(cx + Math.cos(a) * (76 + r() * 44), cy + Math.sin(a) * (76 + r() * 44));
      ctx.stroke();
    }
    // Subtle specular catchlight baked lightly so pupil stays alive even from oblique angles
    ctx.fillStyle = 'rgba(255,252,245,0.45)';
    ctx.beginPath(); ctx.arc(cx - 20, cy - 22, 10, 0, Math.PI * 2); ctx.fill();
  }, { repeat: [1, 1] }));
}
export function makeEye(radius = 0.125, { aspect = 1 } = {}) {
  const g = new THREE.Group();
  const white = mat(0xf2eee8, { rough: 0.28, clearcoat: 0.75, ccRough: 0.08, bumpMap: noiseTexture({ size: 128, seed: 4, octaves: 3 }), bumpScale: 0.14 });
  const sclera = sphere(g, radius, white, [0, 0, 0], [aspect, 1, 1], 32);
  sclera.castShadow = false;

  // Curved spherical-cap iris sitting cleanly outside the sclera (kept circular even when sclera is ovoid)
  const thetaMax = 0.50;
  const irisGeo = new THREE.SphereGeometry(radius * 1.008, 40, 20, 0, Math.PI * 2, 0, thetaMax);
  const pos = irisGeo.attributes.position, uv = irisGeo.attributes.uv;
  const rMax = radius * 1.008 * Math.sin(thetaMax);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), pz = pos.getZ(i);
    uv.setXY(i, 0.5 + px / (2 * rMax), 0.5 - pz / (2 * rMax));
  }
  irisGeo.rotateX(Math.PI / 2);
  const irisMesh = new THREE.Mesh(irisGeo, mat(0xffffff, { rough: 0.22, clearcoat: 0.85, ccRough: 0.04, map: irisTexture() }));
  g.add(irisMesh);

  // Glossy transparent cornea bulge
  const cornea = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.022, 32, 20, 0, Math.PI * 2, 0, 0.58), glass({ opacity: 0.12, rough: 0.0, envI: 3.2 }));
  cornea.rotation.x = Math.PI / 2;
  g.add(cornea);
  return g;
}
const browStrands = (side, seed) => {
  const r = rng(seed), out = [];
  for (let i = 0; i < 145; i++) {
    const u = r();
    const x = side * (0.145 + u * 0.315);
    const arch = Math.sin(u * Math.PI * 0.88) * 0.068 - u * 0.032;
    const y = (0.205 + arch + (r() - 0.5) * 0.038) * HEAD_RADII[1];
    // Conform z smoothly to the sculpted brow-ridge curvature
    const nx = x / HEAD_RADII[0], ny = y / HEAD_RADII[1];
    const zBase = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    const z = (zBase - 0.025 + 0.052 * Math.exp(-(((Math.abs(nx) - 0.28) / 0.24) ** 2))) * HEAD_RADII[2] + 0.008;
    const dx = side * (0.032 + 0.018 * (1 - u)), dy = (0.016 - u * 0.028) + (r() - 0.5) * 0.01;
    out.push([[x, y, z], [x + dx * 0.55, y + dy * 0.6, z + 0.006 - u * 0.008], [x + dx, y + dy, z - 0.004 - u * 0.016]]);
  }
  return out;
};
// Eyelashes rooted along the exact v = 0 top margin of almondLidGeometry (in eye-local coordinates).
const upperLashStrands = (rx, ry, rz, side, seed) => {
  const rnd = rng(seed), out = [];
  for (let i = 0; i < 42; i++) {
    const u = i / 41;
    const a = lerp(-1.05, 1.05, u);
    const corner = Math.max(0, Math.cos((a / 1.22) * (Math.PI * 0.5)));
    const lift = 0.065 * side * Math.sin(a);
    const ny = 0.44 * Math.pow(corner, 0.85) + lift;
    const nx = Math.sin(a);
    const nz = Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, (nx / 1.16) ** 2 + (ny / 1.22) ** 2))) * 1.03;
    const lx = nx * rx, ly = ny * ry, lz = nz * rz;
    const len = 0.030 + 0.024 * Math.sin(u * Math.PI) + (side * a > 0 ? 0.011 : 0);
    out.push([
      [lx, ly, lz],
      [lx + Math.sin(a) * len * 0.35, ly + len * 0.18, lz + len * 0.68],
      [lx + Math.sin(a) * len * 0.72, ly + len * 0.58 + (rnd() - 0.5) * 0.006, lz + len * 0.88],
    ]);
  }
  return out;
};
// Single continuous sculpted anatomical ear (helix rim, scapha, antihelix, recessed concha/canal, tragus, earlobe).
function sculptEarGeometry(side) {
  const g = new THREE.SphereGeometry(1, 56, 40), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    // Ear local coords: y = height (-1 lobe to +1 top helix), z = front(+)/back(-), x*side = outward(+)
    const out = ux * side; // +1 = lateral (outer) ear face, -1 = medial (back of ear)
    // Ear outline shape: wider at top helix, tapered gently into rounded fleshy earlobe at bottom
    const topFlare = 1 + 0.20 * smoothstep((uy - 0.05) / 0.75) - 0.22 * smoothstep((-uy - 0.25) / 0.7);
    let y = uy * 0.235;
    let z = (uz * 0.125 * topFlare) - 0.028 * uy; // slight backward tilt at top
    // Cup the outer ear subtly outward toward the back rim, tucked in at the front attachment
    let x = out * 0.036 + smoothstep((-uz + 0.15) / 1.1) * 0.048;

    let ao = 0;
    if (out > -0.1) {
      const m = smoothstep((out + 0.1) / 0.5);
      // 1. Rolled outer helix rim around the top and posterior edge
      const rimDist = Math.hypot((uz + 0.08) / 0.88, (uy - 0.06) / 0.96);
      const helixArc = Math.exp(-(((rimDist - 0.86) / 0.15) ** 2)) * smoothstep((uy + 0.62) / 0.35) * smoothstep((0.55 - uz) / 0.45);
      x += 0.028 * helixArc * m;

      // 2. Scapha groove just inside the helix
      const scapha = Math.exp(-(((rimDist - 0.68) / 0.12) ** 2)) * smoothstep((uy + 0.35) / 0.4) * smoothstep((0.25 - uz) / 0.4);
      x -= 0.014 * scapha * m;
      ao += 0.16 * scapha * m;

      // 3. Antihelix ridge curving inside the scapha
      const antihelix = Math.exp(-(((rimDist - 0.50) / 0.13) ** 2)) * smoothstep((uy + 0.38) / 0.35) * smoothstep((0.22 - uz) / 0.4);
      x += 0.018 * antihelix * m;

      // 4. Deep recessed concha bowl & dark ear canal (meatus) at lower-anterior centre
      const concha = Math.exp(-(((uz - 0.12) / 0.32) ** 2 + ((uy + 0.08) / 0.34) ** 2));
      const canal = Math.exp(-(((uz - 0.26) / 0.16) ** 2 + ((uy + 0.12) / 0.16) ** 2));
      x -= (0.038 * concha + 0.030 * canal) * m;
      ao += (0.28 * concha + 0.52 * canal) * m;

      // 5. Tragus (small cartilaginous flap projecting backward over the front of the ear canal)
      const tragus = Math.exp(-(((uz - 0.52) / 0.18) ** 2 + ((uy + 0.12) / 0.18) ** 2));
      x += 0.026 * tragus * m;

      // 6. Soft fleshy earlobe (lobule) at the bottom
      const lobe = Math.exp(-(((uy + 0.78) / 0.26) ** 2 + ((uz - 0.05) / 0.45) ** 2));
      x += 0.014 * lobe * m;
    }

    pos.setXYZ(i, x * side, y, z);
    const dk = clamp(ao, 0, 0.75);
    col[i * 3] = 1 - dk * 0.24;
    col[i * 3 + 1] = 1 - dk * 0.32;
    col[i * 3 + 2] = 1 - dk * 0.34;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Almond/ovoid eyelid shell wrapping the eyeball and pinching cleanly into medial & lateral canthi.
function almondLidGeometry(rx, ry, rz, isUpper, side) {
  const segU = 36, segV = 12;
  const pos = new Float32Array((segU + 1) * (segV + 1) * 3);
  const idx = [];
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = lid margin (aperture edge), 1 = outer orbital blend
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const a = lerp(-1.22, 1.22, u); // horizontal sweep around eyeball front
      const corner = Math.max(0, Math.cos((a / 1.22) * (Math.PI * 0.5))); // 1 at centre, 0 at corners
      // Almond opening height tapers smoothly to 0 at inner/outer canthi, with slight outer lift
      const lift = 0.065 * side * Math.sin(a);
      const edgeY = isUpper ? (0.44 * Math.pow(corner, 0.85) + lift) : (-0.34 * Math.pow(corner, 0.9) + lift);
      const outerY = isUpper ? 1.18 : -1.08;
      const ny = lerp(edgeY, outerY, smoothstep(v));
      const nx = Math.sin(a) * lerp(1.0, 1.14, v * 0.5);
      const nz = Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, (nx / 1.16) ** 2 + (ny / 1.22) ** 2))) * lerp(1.03, 0.86, v);
      const k = (iv * (segU + 1) + iu) * 3;
      pos[k] = nx * rx; pos[k + 1] = ny * ry; pos[k + 2] = nz * rz;
    }
  }
  for (let iv = 0; iv < segV; iv++) for (let iu = 0; iu < segU; iu++) {
    const a = iv * (segU + 1) + iu, b = a + 1, c = a + segU + 1, d = c + 1;
    if (isUpper) idx.push(a, b, c, b, d, c);
    else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Scalp hair that lies over the head, then falls under gravity. length in head units (≈ 1 unit = 9 cm).
export function makeScalpHair({ color = 0x4a2f1c, length = 0.5, count = 2400, gravity = 0.05, seed = 5, wet = 0, part = 0.18, radius = 0.011, curl = 0 } = {}) {
  const r = rng(seed), strands = [], [A, B, C] = HEAD_RADII, steps = Math.max(5, Math.round(6 + length * 6));
  const n = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i < count; i++) {
    const phi = r() * Math.PI * 2 - Math.PI, hair = 1.05 + (1 - Math.cos(phi)) / 2 * 1.0 + (r() - 0.5) * 0.06;
    const theta = Math.acos(1 - r() * (1 - Math.cos(hair)));
    const sx = Math.sin(theta) * Math.sin(phi), cy = Math.cos(theta), sz = Math.sin(theta) * Math.cos(phi);
    if (cy > 0.55 && Math.abs(sx * A - part) < 0.03 && sz > 0) continue;
    p.set(sx * A * 1.02, cy * B * 1.02, sz * C * 1.02);
    // Keep hair roots cleanly outside the ear attachment zone (no hair growing out of ears)
    const earAx = Math.abs(p.x), earDy = p.y + 0.04, earDz = p.z + 0.08;
    if (earAx > 0.52 && ((earDy / 0.30) ** 2 + (earDz / 0.22) ** 2) < 1.0) continue;
    n.set(p.x / (A * A), p.y / (B * B), p.z / (C * C)).normalize();
    d.copy(n).multiplyScalar(0.55).add(new THREE.Vector3(0, -0.45, 0)).normalize();
    const seg = length * (0.85 + r() * 0.3) / steps, pts = [[p.x, p.y, p.z]], ph = r() * 6.28;
    for (let k = 1; k <= steps; k++) {
      d.lerp(down, (0.12 + k / steps) * (0.35 + gravity * 3)).normalize();
      if (curl) { d.x += Math.sin(k * 1.3 + ph) * curl; d.z += Math.cos(k * 1.3 + ph) * curl; d.normalize(); }
      p.addScaledVector(d, seg);
      // Deflect strands smoothly around the ears (sweeping behind or in front, never through the ear/canal)
      const ex = Math.abs(p.x) - 0.72, ey = p.y + 0.04, ez = p.z + 0.08;
      const earD = (ex / 0.20) ** 2 + (ey / 0.28) ** 2 + (ez / 0.21) ** 2;
      if (earD < 1.0 && Math.abs(p.x) > 0.52) {
        // Push strand around the posterior/anterior edge of the ear instead of through it
        const pushZ = ez < 0.04 ? -0.22 : 0.22;
        p.z = lerp(p.z, -0.08 + pushZ, 1 - Math.sqrt(Math.max(0, earD)));
      }
      const f = (p.x / A) ** 2 + (p.y / B) ** 2 + (p.z / C) ** 2;
      if (f < 1.07) { const s = Math.sqrt(1.07 / f); p.x *= s; p.y *= s; p.z *= s; }
      if (p.y < -0.9) { const rad = Math.hypot(p.x, p.z + 0.05); if (rad < 0.56) { const s = 0.56 / Math.max(rad, 1e-3); p.x *= s; p.z = (p.z + 0.05) * s - 0.05; } }
      pts.push([p.x, p.y, p.z]);
    }
    strands.push(pts);
  }
  const geo = hairGeometry(strands, { radius, radial: 3, taper: 0.7, shade: 0.16, seed });
  const m = new THREE.Mesh(geo, hairMat(color, { rough: lerp(0.35, 0.12, wet), clearcoat: lerp(0.35, 0.9, wet) }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function makeHead({ skin = 0xe8b99a, hair = null, eyes = true, brows = true, neck = true, browColor = 0x2a1a10 } = {}) {
  const g = new THREE.Group();
  const skinMaterial = skinMat(skin, { vertexColors: true });
  const head = new THREE.Mesh(sculptHeadGeometry(), skinMaterial); head.castShadow = true; head.receiveShadow = true; g.add(head);
  const plain = skinMat(skin);
  // Continuous sculpted anatomical ears positioned between brow line and nose base
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(sculptEarGeometry(s), skinMaterial);
    ear.position.set(s * 0.72, -0.04, -0.08);
    ear.rotation.set(-0.06, s * 0.18, s * -0.04);
    ear.castShadow = true; ear.receiveShadow = true;
    g.add(ear);
  }
  if (eyes) {
    const lashMat = hairMat(browColor, { rough: 0.35 });
    const caruncleMat = mat(0xd88880, { rough: 0.14, clearcoat: 1.0, ccRough: 0.04, sheen: 0.3, sheenColor: 0xffc8c0 });
    const eyeAspect = 1.24;
    for (const s of [-1, 1]) {
      const eye = makeEye(0.104, { aspect: eyeAspect });
      eye.position.set(s * 0.365 * HEAD_RADII[0], 0.055 * HEAD_RADII[1], 0.725 * HEAD_RADII[2]);
      eye.rotation.y = s * 0.09;
      g.add(eye);
      // Inner tear bump (lacrimal caruncle) clearly visible in the medial canthus
      const caruncle = sphere(eye, 0.024, caruncleMat, [-s * 0.104 * eyeAspect * 0.76, -0.010, 0.104 * 0.76], [1.15, 0.78, 0.85], 14);
      caruncle.castShadow = false;
      // Sculpted almond / ovoid upper & lower eyelids meeting at the inner & outer corners
      const rxU = 0.114 * eyeAspect, ryU = 0.116, rzU = 0.114;
      const upper = new THREE.Mesh(almondLidGeometry(rxU, ryU, rzU, true, s), plain);
      upper.position.copy(eye.position); upper.rotation.y = s * 0.09; upper.castShadow = true; g.add(upper);
      const lower = new THREE.Mesh(almondLidGeometry(0.112 * eyeAspect, 0.114, 0.112, false, s), plain);
      lower.position.copy(eye.position); lower.rotation.y = s * 0.09; g.add(lower);
      // Fine upper eyelashes rooted directly along the top eyelid margin (same local frame as upper lid)
      const lashes = new THREE.Mesh(hairGeometry(upperLashStrands(rxU, ryU, rzU, s, 40 + s), { radius: 0.0034, radial: 3, taper: 0.8, seed: 12 }), lashMat);
      lashes.position.copy(eye.position); lashes.rotation.y = s * 0.09; g.add(lashes);
    }
  }
  if (brows) for (const s of [-1, 1]) g.add(new THREE.Mesh(hairGeometry(browStrands(s, 3 + s), { radius: 0.0055, radial: 3, taper: 0.55, seed: 4 }), hairMat(browColor)));
  if (neck) lathe(g, [[0.45, -0.82], [0.40, -1.25], [0.42, -1.68], [0.56, -2.02]], plain, [0, 0, -0.10], undefined, 40);
  let hairMesh = null;
  if (hair) { hairMesh = makeScalpHair(hair); g.add(hairMesh); }
  return { group: g, skinMat: skinMaterial, linkedSkin: plain, head, hair: hairMesh,
    setSkin(color) { skinMaterial.color.set(color); plain.color.set(color); },
    tint(color) { skinMaterial.color.copy(color); plain.color.copy(color); } };
}

// ───────────────────────────────────────────────────────── hand (palm along x, fingers along +z, wrist toward -z)
function sculptPalmGeometry(includeWrist = true) {
  const g = new THREE.SphereGeometry(1, 48, 36), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    // Map uz ∈ [-1, 1] -> z ∈ [-0.62, +0.44] (wrist at -z, knuckles at +z)
    const zMin = includeWrist ? -0.64 : -0.42;
    const z = lerp(zMin, 0.44, (uz + 1) * 0.5);
    const t = clamp((z - (-0.52)) / 0.90, 0, 1); // 0 = wrist, 1 = knuckles
    // Cross-section width & thickness: oval wrist smoothly flaring & flattening into metacarpal palm
    const halfW = includeWrist
      ? lerp(0.30, 0.47, smoothstep(t)) + 0.045 * Math.exp(-(((t - 0.58) / 0.28) ** 2))
      : lerp(0.36, 0.47, smoothstep(t));
    const halfH = includeWrist
      ? lerp(0.175, 0.105, smoothstep(t)) + 0.018 * Math.exp(-(((t - 0.65) / 0.25) ** 2))
      : lerp(0.13, 0.105, smoothstep(t));
    // Soften ends without pinching too sharply
    const endScale = Math.sqrt(Math.max(0.001, 1 - uz * uz));
    const rx = (ux / Math.max(endScale, 1e-4)), ry = (uy / Math.max(endScale, 1e-4));
    const cap = Math.pow(endScale, 0.55);
    let px = rx * halfW * cap;
    let py = ry * halfH * cap;
    // Slight dorsal arch (back of hand slightly convex, palm gently cupped)
    py += 0.025 * Math.cos(rx * 1.4) * smoothstep(t) * (1 - Math.abs(uz) * 0.6);
    // Thenar (thumb-base) fleshy pad on +x, lower palm
    const thenar = Math.exp(-(((px - 0.28) / 0.20) ** 2)) * Math.exp(-(((z + 0.06) / 0.24) ** 2));
    py -= thenar * 0.045 * smoothstep(-ry + 0.3);
    px += thenar * 0.055 * smoothstep(rx);
    pos.setXYZ(i, px, py, z);
  }
  g.computeVertexNormals();
  return g;
}
export function makeHand({ skin = 0xe3b090, wrist = true } = {}) {
  const g = new THREE.Group(), m = skinMat(skin);
  const nailM = mat(0xf3d4cc, { rough: 0.18, clearcoat: 0.9, ccRough: 0.08 });
  const palm = new THREE.Mesh(sculptPalmGeometry(wrist), m);
  palm.castShadow = true; palm.receiveShadow = true; g.add(palm);

  const fingers = [];
  [[-0.33, 0.50, 0.062], [-0.11, 0.60, 0.067], [0.11, 0.56, 0.066], [0.32, 0.45, 0.056]].forEach(([x, len, r0]) => {
    const root = new THREE.Group(); root.position.set(x, 0.005, 0.37); g.add(root);
    const seg = [len * 0.42, len * 0.32, len * 0.26], joints = []; let parent = root;
    seg.forEach((l, i) => {
      const j = new THREE.Group(); parent.add(j); if (i) j.position.z = seg[i - 1];
      const rad = r0 * (1 - i * 0.11);
      add(j, new THREE.CapsuleGeometry(rad, Math.max(0.03, l - rad * 1.15), 6, 14), m, [0, 0, l / 2], [Math.PI / 2, 0, 0]);
      if (i === 2) {
        const nail = sphere(j, rad * 0.85, nailM, [0, rad * 0.82, l * 0.62], [0.85, 0.22, 1.05], 12);
        nail.castShadow = false;
      }
      joints.push(j); parent = j;
    });
    fingers.push(joints);
  });
  // Thumb emerging smoothly from the thenar pad
  const thumb = new THREE.Group(); thumb.position.set(0.39, -0.02, -0.02); thumb.rotation.set(0.08, -0.58, 0.06); g.add(thumb);
  add(thumb, new THREE.CapsuleGeometry(0.078, 0.19, 6, 14), m, [0, 0, 0.14], [Math.PI / 2, 0, 0]);
  add(thumb, new THREE.CapsuleGeometry(0.068, 0.14, 6, 14), m, [0, 0, 0.37], [Math.PI / 2, 0, 0]);
  const tNail = sphere(thumb, 0.056, nailM, [0, 0.054, 0.44], [0.85, 0.22, 1.05], 12); tNail.castShadow = false;

  g.userData.setCurl = c => fingers.forEach(f => f.forEach((j, i) => { j.rotation.x = c * (0.32 + i * 0.24); }));
  g.userData.setCurl(0.15);
  return g;
}

// ───────────────────────────────────────────────────────── props
export function makeBench(group, { w = 9, d = 4.2, light = '#cba67e', dark = '#956d47' } = {}) {
  const top = roundedBox(group, w, 0.3, d, 0.06, woodMat(0xffffff, { light, dark, repeat: [Math.max(1, w / 5), 1] }), [0, -0.15, 0]);
  top.castShadow = false;
  return top;
}
export function makeTowel(group, w, h, d, color = 0xf4efe6, pos = [0, 0, 0], rot = [0, 0, 0]) { return roundedBox(group, w, h, d, Math.min(0.08, h / 2.2), fabric(color, { repeat: [Math.max(2, w * 1.5), Math.max(2, d * 1.5)] }), pos, rot); }
export function makeBottle(group, { r = 0.4, h = 1.2, neckR = 0.16, neckH = 0.25, pos = [0, 0, 0], body = glass(), cap = plastic(0x2a2320), liquidColor = null, fill = 0.7, label = null, labelColor = '#ffffff' } = {}) {
  const outer = [[0.001, 0], [r * 0.9, 0.01], [r, 0.08], [r, h - 0.35 * h], [r * 0.9, h - 0.18 * h], [neckR * 1.15, h - 0.05 * h - neckH * 0.2], [neckR, h - neckH * 0.4], [neckR, h]];
  const root = new THREE.Group(); root.position.set(...pos); group.add(root);
  lathe(root, vesselProfile(outer, 0.03), body, [0, 0, 0], undefined, 48);
  let liq = null;
  if (liquidColor !== null) { const fh = (h - 0.4 * h) * fill; liq = lathe(root, [[0.001, 0.04], [r - 0.04, 0.05], [r - 0.04, 0.05 + fh], [0.001, 0.05 + fh]], liquid(liquidColor), [0, 0, 0], undefined, 40, false); }
  if (cap) cylinder(root, neckR * 1.25, neckR * 1.25, 0.2, cap, [0, h + 0.07, 0], undefined, 32);
  if (label) { const lab = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.005, r * 1.005, h * 0.36, 40, 1, true, -1.2, 2.4), new THREE.MeshStandardMaterial({ map: labelTexture(label, { bg: labelColor }), roughness: 0.5, side: THREE.DoubleSide })); lab.position.y = h * 0.4; root.add(lab); }
  return { group: root, liquid: liq };
}

// Billboard text label whose text can change.
export function makeLabel(text, { width = 2.2, font = 'bold 44px system-ui, sans-serif', color = '#2a2320', bg = 'rgba(255,255,255,.94)', border = '#d9cdbf' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, toneMapped: false }));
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
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  face.position.z = 0.061;
  g.add(face);
  cylinder(g, radius + 0.06, radius + 0.06, 0.12, metalMat(0x4a4a4e, { rough: 0.3 }), [0, 0, 0], [Math.PI / 2, 0, 0], 48);
  torus(g, radius + 0.045, 0.03, chrome(), [0, 0, 0.07]);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), glass({ opacity: 0.1, envI: 3 })); lens.position.z = 0.13; g.add(lens);
  const needlePivot = new THREE.Group(); needlePivot.position.z = 0.1; g.add(needlePivot);
  box(needlePivot, 0.04, radius * 0.82, 0.015, mat(0xb3261e, { rough: 0.3 }), [0, radius * 0.38, 0]);
  sphere(needlePivot, 0.07, chrome(), [0, 0, 0.0]);
  g.userData.set = v => { needlePivot.rotation.z = (135 - 270 * clamp(v)) * Math.PI / 180; };
  g.userData.set(0);
  return g;
}

export function makeThermometer({ height = 2.4, color = 0xd83a2e } = {}) {
  const g = new THREE.Group();
  roundedBox(g, 0.34, height + 0.3, 0.14, 0.05, plastic(0xf8f2e8, { rough: 0.45 }), [0, height / 2, 0]);
  const bulb = sphere(g, 0.2, mat(color, { emissive: color, ei: 0.25, rough: 0.12, clearcoat: 1 }), [0, 0, 0.09], undefined, 24);
  const fill = box(g, 0.1, 1, 0.1, mat(color, { emissive: color, ei: 0.25, rough: 0.12, clearcoat: 1 }), [0, 0, 0.09]);
  box(g, 0.14, height, 0.03, glass({ opacity: 0.25 }), [0, height / 2, 0.15]);
  for (let i = 0; i <= 10; i++) box(g, i % 5 === 0 ? 0.12 : 0.07, 0.012, 0.02, mat(0x2a2320), [-0.11, 0.1 + (height - 0.2) * i / 10, 0.14]);
  g.userData.set = v => { const h = Math.max(0.02, height * clamp(v)); fill.scale.y = h; fill.position.y = h / 2; };
  g.userData.bulb = bulb;
  g.userData.set(0.3);
  return g;
}

// 3D line chart with axes. setPoints([[xNorm, yNorm]…]) uses 0..1 coordinates.
export function makePlot({ width = 3.2, height = 1.8, color = 0xa8402b, maxPoints = 200 } = {}) {
  const g = new THREE.Group();
  roundedBox(g, width + 0.3, height + 0.3, 0.07, 0.03, plastic(0xfffaf3, { rough: 0.7, clearcoat: 0.2 }), [width / 2, height / 2, -0.05]);
  box(g, width, 0.025, 0.03, mat(0x2a2320), [width / 2, 0, 0]);
  box(g, 0.025, height, 0.03, mat(0x2a2320), [0, height / 2, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPoints * 3), 3));
  geometry.setDrawRange(0, 0);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, toneMapped: false }));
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

export function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) m.dispose();   // textures are cached and shared, so they are not disposed here
  });
}
