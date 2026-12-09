import * as THREE from './vendor/three.module.js?v=20260823-1';

const BENCH_Y = 0.10;
const canvasCache = new Map();

function cachedCanvas(key, width, height, painter) {
  let canvas = canvasCache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    painter(canvas.getContext('2d'), width, height);
    canvasCache.set(key, canvas);
  }
  return canvas;
}

function makeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, equirect = false, maxAniso = 4 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  if (equirect) {
    texture.mapping = THREE.EquirectangularReflectionMapping;
  } else {
    if (repeatX !== 1 || repeatY !== 1) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
    }
    texture.anisotropy = Math.min(8, maxAniso || 4);
  }
  texture.needsUpdate = true;
  return texture;
}

function seededRandom(seedStart) {
  let s = seedStart >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function createProceduralCanvases() {
  const studioEnv = cachedCanvas('studioEnv', 256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#f9fdff');
    grad.addColorStop(0.24, '#e7f2f6');
    grad.addColorStop(0.47, '#ccdce3');
    grad.addColorStop(0.51, '#759eae');
    grad.addColorStop(0.68, '#2b5f75');
    grad.addColorStop(1.0, '#143444');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Overhead lab softboxes for crisp studio speculars on brushed metals & brass.
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fillRect(24, 10, 82, 18);
    ctx.fillRect(146, 12, 76, 16);
    ctx.fillStyle = 'rgba(255,250,240,0.68)';
    ctx.fillRect(10, 34, 52, 18);
    ctx.fillStyle = 'rgba(210,242,255,0.62)';
    ctx.fillRect(190, 30, 56, 20);
  });

  const brushedMetal = cachedCanvas('brushedMetal', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(19403);
    ctx.fillStyle = '#d5dde0';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const shade = 200 + Math.floor((rnd() - 0.5) * 34);
      ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 7})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 420; i++) {
      const bright = rnd() > 0.45;
      ctx.fillStyle = bright ? `rgba(255,255,255,${0.05 + rnd() * 0.14})` : `rgba(75,92,100,${0.04 + rnd() * 0.12})`;
      ctx.fillRect(rnd() * w, rnd() * h, 26 + rnd() * 96, 1 + (rnd() > 0.7 ? 1 : 0));
    }
  });

  const castLead = cachedCanvas('castLead', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(82217);
    ctx.fillStyle = '#6c7780';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const light = rnd() > 0.48;
      ctx.fillStyle = light ? `rgba(170,182,190,${0.07 + rnd() * 0.15})` : `rgba(40,48,54,${0.09 + rnd() * 0.16})`;
      const r = 1.2 + rnd() * 5.2;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, r * (0.8 + rnd() * 0.7), r * (0.7 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = `rgba(186,196,202,${0.05 + rnd() * 0.08})`;
      ctx.lineWidth = 0.8 + rnd() * 1.4;
      ctx.beginPath();
      const sx = rnd() * w, sy = rnd() * h;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rnd() - 0.5) * 44, sy + (rnd() - 0.5) * 44);
      ctx.stroke();
    }
  });

  const hammeredEnamel = cachedCanvas('hammeredEnamel', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(55109);
    ctx.fillStyle = '#828d94';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 4.5;
      const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0.2, x, y, r);
      g.addColorStop(0, 'rgba(176,188,196,0.22)');
      g.addColorStop(0.65, 'rgba(110,122,130,0.08)');
      g.addColorStop(1, 'rgba(54,64,70,0.20)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const cartridgePaper = cachedCanvas('cartridgePaper', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(31973);
    ctx.fillStyle = '#fdf9ee';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rnd() > 0.5 ? `rgba(218,207,183,${0.08 + rnd() * 0.16})` : `rgba(255,255,252,${0.12 + rnd() * 0.2})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2);
    }
    for (let i = 0; i < 240; i++) {
      ctx.strokeStyle = `rgba(196,184,158,${0.10 + rnd() * 0.14})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI * 2, len = 4 + rnd() * 11;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
  });

  const oakWood = cachedCanvas('oakWood', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(66341);
    ctx.fillStyle = '#c59967';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const wave = Math.sin(y * 0.14) * 8 + Math.sin(y * 0.045) * 6;
      const tone = Math.round(wave + (rnd() - 0.5) * 10);
      ctx.fillStyle = `rgb(${194 + tone},${150 + Math.round(tone * 0.85)},${98 + Math.round(tone * 0.65)})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(128,84,42,0.14)' : 'rgba(235,204,156,0.12)';
      ctx.fillRect(rnd() * w, rnd() * h, 24 + rnd() * 90, 1 + rnd() * 1.4);
    }
  });

  const contactShadow = cachedCanvas('contactShadow', 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.16, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0, 'rgba(5, 22, 32, 0.48)');
    g.addColorStop(0.55, 'rgba(5, 22, 32, 0.24)');
    g.addColorStop(1, 'rgba(5, 22, 32, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  return { studioEnv, brushedMetal, castLead, hammeredEnamel, cartridgePaper, oakWood, contactShadow };
}

function drawRadiationTrefoil(ctx, cx, cy, r, fg = '#1b2226', bg = '#f2c124') {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.stroke();

  ctx.fillStyle = fg;
  const innerR = r * 0.31, outerR = r * 0.94;
  for (let i = 0; i < 3; i++) {
    const start = -Math.PI / 6 - i * (Math.PI * 2 / 3);
    const end = start - Math.PI / 3;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, end, start);
    ctx.arc(cx, cy, innerR, start, end, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Exact-dimension chamfered box: bevel expands the inset 2D profile so the
// resulting geometry's outer bounding box matches (w, h, d) accurately.
function roundedBox(w, h, d, r = 0.032, smooth = 3) {
  const rad = Math.min(r, w * 0.42, h * 0.42, d * 0.42);
  const iw = Math.max(0.002, w * 0.5 - rad);
  const ih = Math.max(0.002, h * 0.5 - rad);
  const corner = Math.min(rad * 0.65, iw * 0.5, ih * 0.5);
  const shape = new THREE.Shape();
  shape.moveTo(-iw + corner, -ih);
  shape.lineTo(iw - corner, -ih);
  shape.quadraticCurveTo(iw, -ih, iw, -ih + corner);
  shape.lineTo(iw, ih - corner);
  shape.quadraticCurveTo(iw, ih, iw - corner, ih);
  shape.lineTo(-iw + corner, ih);
  shape.quadraticCurveTo(-iw, ih, -iw, ih - corner);
  shape.lineTo(-iw, -ih + corner);
  shape.quadraticCurveTo(-iw, -ih, -iw + corner, -ih);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - rad * 2),
    bevelEnabled: true,
    bevelSegments: smooth,
    steps: 1,
    bevelSize: rad,
    bevelThickness: rad,
    curveSegments: smooth * 2
  });
  geo.center();
  return geo;
}

function cyl(rTop, rBot, h, mat, segs = 36) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
}

function addRubberFeet(parent, xs, zs, footR = 0.052, footH = 0.034, mat) {
  for (const x of xs) {
    for (const z of zs) {
      const foot = cyl(footR * 0.88, footR, footH, mat, 18);
      foot.position.set(x, footH / 2, z);
      parent.add(foot);
    }
  }
}

function addBoltHead(parent, x, y, z, mat, r = 0.016, axis = 'z') {
  const head = cyl(r, r, r * 0.7, mat, 10);
  if (axis === 'z') head.rotation.x = Math.PI / 2;
  else if (axis === 'x') head.rotation.z = Math.PI / 2;
  head.position.set(x, y, z);
  parent.add(head);
  return head;
}

function addKnurledThumbscrew(parent, x, y, z, axis, length, brassMat, steelMat, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  if (axis === 'x') grp.rotation.z = -Math.PI / 2;
  else if (axis === '-x') grp.rotation.z = Math.PI / 2;
  else if (axis === 'z') grp.rotation.x = Math.PI / 2;
  else if (axis === '-z') grp.rotation.x = -Math.PI / 2;
  const shaft = cyl(0.02 * scale, 0.02 * scale, length, steelMat, 16);
  shaft.position.y = length * 0.5;
  grp.add(shaft);
  const collar = cyl(0.034 * scale, 0.034 * scale, 0.022 * scale, brassMat, 18);
  collar.position.y = length * 0.74;
  grp.add(collar);
  const knob = cyl(0.054 * scale, 0.054 * scale, 0.048 * scale, brassMat, 20);
  knob.position.y = length + 0.014 * scale;
  grp.add(knob);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008 * scale, 0.042 * scale, 0.011 * scale), brassMat);
    rib.position.set(Math.cos(a) * 0.052 * scale, length + 0.014 * scale, Math.sin(a) * 0.052 * scale);
    rib.rotation.y = -a;
    grp.add(rib);
  }
  parent.add(grp);
  return grp;
}

function makePlateMesh(width, height, painter, maxAniso = 4, { doubleSide = false, renderOrder = 10 } = {}) {
  const aspect = width / Math.max(0.01, height);
  const cw = 640, ch = Math.max(128, Math.round(cw / aspect));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  painter(canvas.getContext('2d'), cw, ch);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAniso);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      transparent: true,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide
    })
  );
  mesh.renderOrder = renderOrder;
  mesh.userData.noShadow = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function makeSpecPlaque(title, subtitle, width, height, {
  bg = '#f6f9f8',
  border = '#2c5b69',
  titleColor = '#17323d',
  subColor = '#4a6570',
  trefoil = false,
  rivets = true
} = {}, maxAniso = 4) {
  return makePlateMesh(width, height, (ctx, w, h) => {
    const r = Math.min(w, h) * 0.09;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, r);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(8, Math.round(h * 0.055));
    ctx.stroke();

    if (rivets) {
      ctx.fillStyle = 'rgba(130,148,156,0.55)';
      const inset = Math.max(18, Math.round(h * 0.13));
      const rr = Math.max(5, Math.round(h * 0.032));
      for (const rx of [inset, w - inset]) {
        for (const ry of [inset, h - inset]) {
          ctx.beginPath();
          ctx.arc(rx, ry, rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const leftPad = trefoil ? h * 0.92 : 0;
    if (trefoil) {
      drawRadiationTrefoil(ctx, h * 0.50, h * 0.50, h * 0.30, '#182126', '#f2c328');
    }
    const textCenterX = leftPad + (w - leftPad) * 0.5;
    const maxW = (w - leftPad) * 0.86;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = titleColor;
    ctx.font = `800 ${Math.round(h * (subtitle ? 0.31 : 0.42))}px Inter, -apple-system, Arial, sans-serif`;
    ctx.fillText(title, textCenterX, subtitle ? h * 0.38 : h * 0.51, maxW);
    if (subtitle) {
      ctx.fillStyle = subColor;
      ctx.font = `700 ${Math.round(h * 0.185)}px Inter, -apple-system, Arial, sans-serif`;
      ctx.fillText(subtitle, textCenterX, h * 0.71, maxW);
    }
  }, maxAniso);
}

// Painted rotated so text runs cleanly along the horizontal cylinder axis when
// applied to a CylinderGeometry rotated z = Math.PI / 2!
function makeGmSleeveCanvas() {
  return cachedCanvas('gmSleeveLabel', 256, 768, (ctx, w, h) => {
    ctx.fillStyle = '#20333d';
    ctx.fillRect(0, 0, w, h);
    // Yellow end trim rings (top & bottom of canvas -> left & right ends of sleeve)
    ctx.fillStyle = '#f2c328';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 24, w, 24);
    // Rotate +90 deg so the horizontal text reads cleanly left-to-right on the front face
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(Math.PI / 2);
    drawRadiationTrefoil(ctx, -238, 0, 52, '#182126', '#f2c328');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2f8fa';
    ctx.font = '800 62px Inter, -apple-system, Arial, sans-serif';
    ctx.fillText('GM TUBE', -154, -24);
    ctx.fillStyle = '#9dd0db';
    ctx.font = '700 36px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('ZP1481 · EHT 420 V', -154, 38);
    ctx.restore();
  });
}

export function createNuclearRadiationRig(renderer, state) {
  const g = new THREE.Group();
  g.name = 'nuclear-radiation-apparatus';

  const maxAniso = renderer.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
  const canvases = createProceduralCanvases();
  const envTex = makeTexture(canvases.studioEnv, { srgb: true, equirect: true });
  const brushedTex = makeTexture(canvases.brushedMetal, { repeatX: 2, repeatY: 2, maxAniso });
  const leadTex = makeTexture(canvases.castLead, { repeatX: 2, repeatY: 2, maxAniso });
  const enamelTex = makeTexture(canvases.hammeredEnamel, { repeatX: 2, repeatY: 2, maxAniso });
  const paperTex = makeTexture(canvases.cartridgePaper, { repeatX: 1, repeatY: 1, maxAniso });
  const oakTex = makeTexture(canvases.oakWood, { repeatX: 2, repeatY: 1, maxAniso });
  const shadowTex = makeTexture(canvases.contactShadow, { srgb: true, maxAniso: 2 });

  // Fast, studio-calibrated PBR materials (MeshStandardMaterial + studio envMap
  // keeps shader compiles & software/integrated GPU frames snappy while
  // rendering rich metallic speculars and tactile matte/enamel contrasts).
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8e1e5, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.008,
    metalness: 0.84, roughness: 0.22, envMap: envTex, envMapIntensity: 1.25
  });
  const polishedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe6eef1, metalness: 0.90, roughness: 0.14, envMap: envTex, envMapIntensity: 1.35
  });
  const slateEnamelMat = new THREE.MeshStandardMaterial({
    color: 0x3f535f, bumpMap: enamelTex, bumpScale: 0.011,
    metalness: 0.26, roughness: 0.34, envMap: envTex, envMapIntensity: 0.95
  });
  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x263842, metalness: 0.34, roughness: 0.32, envMap: envTex, envMapIntensity: 0.90
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1d272c, roughness: 0.84, metalness: 0.04
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xddb14c, metalness: 0.86, roughness: 0.20, envMap: envTex, envMapIntensity: 1.30
  });
  const castLeadMat = new THREE.MeshStandardMaterial({
    color: 0x76828b, map: leadTex, bumpMap: leadTex, bumpScale: 0.022,
    metalness: 0.56, roughness: 0.52, envMap: envTex, envMapIntensity: 0.92
  });
  const darkLeadMat = new THREE.MeshStandardMaterial({
    color: 0x5c6871, map: leadTex, bumpMap: leadTex, bumpScale: 0.024,
    metalness: 0.52, roughness: 0.56, envMap: envTex, envMapIntensity: 0.86
  });
  const navyInstrumentMat = new THREE.MeshStandardMaterial({
    color: 0x22445a, metalness: 0.24, roughness: 0.24, envMap: envTex, envMapIntensity: 1.05
  });
  const ivoryFaceMat = new THREE.MeshStandardMaterial({
    color: 0xedf3f1, roughness: 0.28, metalness: 0.05, envMap: envTex, envMapIntensity: 0.55
  });
  const oakTrayMat = new THREE.MeshStandardMaterial({
    color: 0xdbb482, map: oakTex, bumpMap: oakTex, bumpScale: 0.01,
    roughness: 0.40, metalness: 0.02, envMap: envTex, envMapIntensity: 0.5
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf1c229, roughness: 0.32, metalness: 0.12, envMap: envTex, envMapIntensity: 0.7
  });
  const feltMat = new THREE.MeshStandardMaterial({ color: 0x18242a, roughness: 0.96, metalness: 0.02 });
  const apertureVoidMat = new THREE.MeshStandardMaterial({ color: 0x0b1317, roughness: 0.92, metalness: 0.05 });

  const addContactShadow = (x, z, w, d, opacity = 0.72) => {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, BENCH_Y + 0.003, z);
    pad.renderOrder = 2;
    pad.userData.noShadow = true;
    pad.castShadow = false;
    pad.receiveShadow = false;
    g.add(pad);
    return pad;
  };

  // Single soft front studio fill + dynamic radiation emission glow (keeps light count lean & fast!)
  const frontFill = new THREE.PointLight(0xfff9f0, 1.55, 14, 1.4);
  frontFill.position.set(0.2, 2.75, 3.6);
  g.add(frontFill);

  // Core fixed beam geometry (open bench beneath, no optical rail or scale).
  const sourceX = -1.72, sourceY = 0.90, beamZ = -0.10, absorberX = -0.26, detectorWindowX = 0.78;
  const sourceColours = [0x60747c, 0xe85844, 0x32a0df, 0xebb628];
  const sourceHexStrings = ['#60747c', '#c93c2b', '#1b7db8', '#b88308'];
  const sourceSymbols = ['—', 'α', 'β', 'γ'];
  const sourceNames = ['EMPTY', 'Am-241', 'Sr-90', 'Co-60'];

  const beamGlowLight = new THREE.PointLight(0xffcf3d, 0, 2.8, 1.7);
  beamGlowLight.position.set(sourceX + 0.56, sourceY, beamZ);
  g.add(beamGlowLight);

  // =========================================================================
  // 1. LEAD-LINED SHIELDED SOURCE STORE (Far left, completely unobstructed)
  // =========================================================================
  const storeX = -3.18, storeZ = -0.34;
  const store = new THREE.Group();
  store.name = 'lead-lined-shielded-store';
  store.position.set(storeX, BENCH_Y, storeZ);
  g.add(store);
  addContactShadow(storeX, storeZ, 1.38, 2.08, 0.84);

  addRubberFeet(store, [-0.42, 0.42], [-0.74, 0.74], 0.058, 0.034, rubberMat);
  const storeSkid = new THREE.Mesh(roundedBox(1.10, 0.06, 1.80, 0.018, 2), darkAnodizedMat);
  storeSkid.position.y = 0.064;
  store.add(storeSkid);

  // True hollow vault enclosure so the cast-lead rim & colour-ringed wells sit inside
  const storeBottom = new THREE.Mesh(roundedBox(1.06, 0.34, 1.76, 0.032, 3), slateEnamelMat);
  storeBottom.position.y = 0.26;
  store.add(storeBottom);
  const wallH = 0.44, wallY = 0.60;
  const leftWall = new THREE.Mesh(roundedBox(0.15, wallH, 1.76, 0.022, 2), slateEnamelMat);
  leftWall.position.set(-0.455, wallY, 0);
  store.add(leftWall);
  const rightWall = new THREE.Mesh(roundedBox(0.15, wallH, 1.76, 0.022, 2), slateEnamelMat);
  rightWall.position.set(0.455, wallY, 0);
  store.add(rightWall);
  const frontWall = new THREE.Mesh(roundedBox(0.78, wallH, 0.16, 0.022, 2), slateEnamelMat);
  frontWall.position.set(0, wallY, 0.80);
  store.add(frontWall);
  const backWall = new THREE.Mesh(roundedBox(0.78, wallH, 0.16, 0.022, 2), slateEnamelMat);
  backWall.position.set(0, wallY, -0.80);
  store.add(backWall);

  // Brushed-steel vertical corner edge guards
  for (const cx of [-0.52, 0.52]) {
    for (const cz of [-0.865, 0.865]) {
      const bumper = new THREE.Mesh(roundedBox(0.052, 0.72, 0.052, 0.012, 2), steelMat);
      bumper.position.set(cx, 0.455, cz);
      store.add(bumper);
    }
  }

  // Visible thick cast-lead inner rim & three colour-ringed storage wells
  const leadRimL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.48), castLeadMat);
  leadRimL.position.set(-0.35, 0.775, 0);
  store.add(leadRimL);
  const leadRimR = leadRimL.clone();
  leadRimR.position.x = 0.35;
  store.add(leadRimR);
  const leadRimF = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.08), castLeadMat);
  leadRimF.position.set(0, 0.775, 0.69);
  store.add(leadRimF);
  const leadRimB = leadRimF.clone();
  leadRimB.position.z = -0.69;
  store.add(leadRimB);

  const cavityFloor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 1.38), feltMat);
  cavityFloor.position.set(0, 0.44, 0);
  store.add(cavityFloor);

  const wellZs = [-0.46, 0, 0.46];
  for (let i = 0; i < 3; i++) {
    const wellCollar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 10, 28), new THREE.MeshStandardMaterial({
      color: sourceColours[i + 1], roughness: 0.42, metalness: 0.25
    }));
    wellCollar.rotation.x = Math.PI / 2;
    wellCollar.position.set(0, 0.465, wellZs[i]);
    store.add(wellCollar);
  }

  // Front toggle-clasp latch hardware
  const latchBase = new THREE.Mesh(roundedBox(0.18, 0.13, 0.045, 0.01, 2), steelMat);
  latchBase.position.set(0, 0.71, 0.895);
  store.add(latchBase);
  const latchLoop = new THREE.Group();
  latchLoop.position.set(0, 0.74, 0.915);
  const claspBar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 20, Math.PI), polishedSteelMat);
  claspBar.position.y = 0.05;
  latchLoop.add(claspBar);
  store.add(latchLoop);

  // Framed front hazard nameplate (100% unobstructed!)
  const plateFrame = new THREE.Mesh(roundedBox(0.92, 0.37, 0.024, 0.008, 2), darkAnodizedMat);
  plateFrame.position.set(0, 0.355, 0.888);
  store.add(plateFrame);
  const storeLabel = makeSpecPlaque('SHIELDED STORE', 'LEAD-LINED · SEALED SOURCES', 0.88, 0.33, {
    bg: '#23323a', border: '#f2c125', titleColor: '#f7cc38', subColor: '#ccdce2', trefoil: true, rivets: true
  }, maxAniso);
  storeLabel.position.set(0, 0.355, 0.904);
  store.add(storeLabel);

  // Hinged heavy lead-lined lid on right edge (+X)
  const storeLidHinge = new THREE.Group();
  storeLidHinge.position.set(0.53, 0.82, 0);
  store.add(storeLidHinge);

  for (const hz of [-0.54, 0.54]) {
    const knuckle = cyl(0.036, 0.036, 0.19, brassMat, 18);
    knuckle.rotation.x = Math.PI / 2;
    knuckle.position.set(0.01, 0.0, hz);
    storeLidHinge.add(knuckle);
  }
  const lidOuter = new THREE.Mesh(roundedBox(1.10, 0.13, 1.80, 0.028, 3), slateEnamelMat);
  lidOuter.position.set(-0.53, 0.065, 0);
  storeLidHinge.add(lidOuter);
  const lidLeadPlug = new THREE.Mesh(roundedBox(0.68, 0.046, 1.38, 0.012, 2), castLeadMat);
  lidLeadPlug.position.set(-0.53, -0.018, 0);
  storeLidHinge.add(lidLeadPlug);
  const lidCatch = new THREE.Mesh(roundedBox(0.14, 0.056, 0.044, 0.008, 2), steelMat);
  lidCatch.position.set(-0.53, 0.058, 0.91);
  storeLidHinge.add(lidCatch);

  // Brushed steel U-handle mounted cleanly on top of lid (top of lidOuter is y = 0.13!)
  for (const hz of [-0.30, 0.30]) {
    const foot = cyl(0.036, 0.042, 0.03, darkAnodizedMat, 16);
    foot.position.set(-0.53, 0.14, hz - 0.14);
    storeLidHinge.add(foot);
    const leg = cyl(0.019, 0.019, 0.095, polishedSteelMat, 14);
    leg.position.set(-0.53, 0.19, hz - 0.14);
    storeLidHinge.add(leg);
  }
  const handleGrip = cyl(0.022, 0.022, 0.64, polishedSteelMat, 18);
  handleGrip.rotation.x = Math.PI / 2;
  handleGrip.position.set(-0.53, 0.238, -0.14);
  storeLidHinge.add(handleGrip);

  // Crisp yellow-and-black radiation caution badge seated flush on top front of the lid!
  const lidTopBadge = makeSpecPlaque('IONISING RADIATION', 'KEEP CLOSED · USE TONGS', 0.84, 0.32, {
    bg: '#f2c328', border: '#1d262b', titleColor: '#182126', subColor: '#2c3940', trefoil: true, rivets: false
  }, maxAniso);
  lidTopBadge.rotation.x = -Math.PI / 2;
  lidTopBadge.position.set(-0.53, 0.135, 0.56);
  storeLidHinge.add(lidTopBadge);

  // =========================================================================
  // 2. THREE AUTHENTIC SEALED CUP-SOURCE CARRIERS
  // =========================================================================
  const storePositions = [
    null,
    new THREE.Vector3(storeX, BENCH_Y + 0.57, storeZ + wellZs[0]),
    new THREE.Vector3(storeX, BENCH_Y + 0.57, storeZ + wellZs[1]),
    new THREE.Vector3(storeX, BENCH_Y + 0.57, storeZ + wellZs[2])
  ];

  const sourceCarrier = type => {
    const carrier = new THREE.Group();
    const colourMat = new THREE.MeshStandardMaterial({
      color: sourceColours[type], metalness: 0.42, roughness: 0.26, envMap: envTex, envMapIntensity: 1.05
    });

    const body = cyl(0.155, 0.155, 0.26, steelMat, 32);
    body.rotation.z = Math.PI / 2;
    carrier.add(body);

    const band = cyl(0.163, 0.163, 0.135, colourMat, 32);
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.02;
    carrier.add(band);

    const rearCap = cyl(0.134, 0.155, 0.04, darkAnodizedMat, 28);
    rearCap.rotation.z = Math.PI / 2;
    rearCap.position.x = -0.15;
    carrier.add(rearCap);

    // Front recessed sealed-foil emission window (+X)
    const frontCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 10, 28), darkAnodizedMat);
    frontCollar.rotation.y = Math.PI / 2;
    frontCollar.position.x = 0.13;
    carrier.add(frontCollar);
    const activeFoil = cyl(0.118, 0.118, 0.015, new THREE.MeshStandardMaterial({
      color: sourceColours[type], emissive: sourceColours[type], emissiveIntensity: 0.24,
      metalness: 0.65, roughness: 0.35
    }), 28);
    activeFoil.rotation.z = Math.PI / 2;
    activeFoil.position.x = 0.124;
    carrier.add(activeFoil);

    // Top vertical brass handling peg + knurled collar + lifting loop (gripped by tongs)
    const pegBase = cyl(0.052, 0.062, 0.036, brassMat, 18);
    pegBase.position.y = 0.165;
    carrier.add(pegBase);
    const pegStem = cyl(0.026, 0.026, 0.085, brassMat, 16);
    pegStem.position.y = 0.22;
    carrier.add(pegStem);
    const liftingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.014, 10, 24), brassMat);
    liftingLoop.position.y = 0.286;
    carrier.add(liftingLoop);

    // Camera-facing (+Z) crisp isotope identification badge (sits cleanly above front saddle cutaway!)
    const badgeBack = new THREE.Mesh(roundedBox(0.27, 0.165, 0.02, 0.006, 2), darkAnodizedMat);
    badgeBack.position.set(-0.01, 0.025, 0.172);
    carrier.add(badgeBack);
    const badgeFace = makeSpecPlaque(`${sourceSymbols[type]} ${sourceNames[type]}`, 'SEALED', 0.255, 0.15, {
      bg: '#fffdf7', border: sourceHexStrings[type], titleColor: sourceHexStrings[type], subColor: '#3a4f59', rivets: false
    }, maxAniso);
    badgeFace.position.set(-0.01, 0.025, 0.185);
    carrier.add(badgeFace);

    Object.assign(carrier.userData, {
      sealedSourceCarrier: true,
      isotope: sourceNames[type],
      radiation: sourceSymbols[type]
    });
    return carrier;
  };

  const storedCarriers = [null];
  for (let type = 1; type <= 3; type++) {
    const carrier = sourceCarrier(type);
    carrier.position.copy(storePositions[type]);
    carrier.scale.setScalar(0.84);
    g.add(carrier);
    storedCarriers[type] = carrier;
  }
  const activeSource = state.nuclearSource > 0 ? sourceCarrier(state.nuclearSource) : null;
  if (activeSource) g.add(activeSource);
  const returningSource = state.nuclearPreviousSource > 0 && state.nuclearPreviousSource !== state.nuclearSource
    ? sourceCarrier(state.nuclearPreviousSource)
    : null;
  if (returningSource) g.add(returningSource);

  // =========================================================================
  // 3. LONG-HANDLED RADIOACTIVE HANDLING TONGS + BENCH REST CRADLE
  // =========================================================================
  const cradleX = -2.90, cradleZ = 1.15;
  const cradle = new THREE.Group();
  cradle.name = 'tongs-rest-cradle';
  cradle.position.set(cradleX, BENCH_Y, cradleZ);
  g.add(cradle);
  addContactShadow(cradleX, cradleZ, 1.62, 0.50, 0.65);

  const cradleBase = new THREE.Mesh(roundedBox(1.48, 0.048, 0.34, 0.014, 2), darkAnodizedMat);
  cradleBase.position.y = 0.024;
  cradle.add(cradleBase);
  for (const sx of [-0.46, 0.44]) {
    const pillar = new THREE.Mesh(roundedBox(0.068, 0.095, 0.22, 0.012, 2), slateEnamelMat);
    pillar.position.set(sx, 0.088, 0);
    cradle.add(pillar);
    for (const sz of [-0.075, 0.075]) {
      const horn = new THREE.Mesh(roundedBox(0.056, 0.072, 0.036, 0.008, 2), safetyYellowMat);
      horn.position.set(sx, 0.152, sz);
      cradle.add(horn);
    }
  }
  const tongsPlaque = makeSpecPlaque('HANDLING TONGS', null, 0.74, 0.135, {
    bg: '#23333b', border: '#efc028', titleColor: '#f6cb38', rivets: false
  }, maxAniso);
  tongsPlaque.position.set(0, 0.052, 0.18);
  tongsPlaque.rotation.x = -0.34;
  cradle.add(tongsPlaque);

  const tongs = new THREE.Group();
  tongs.name = 'long-handled-tongs';
  const tongGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e5361, roughness: 0.44, metalness: 0.1, envMap: envTex, envMapIntensity: 0.6
  });
  const tongJaws = [];
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, side * 0.026, 0),
      new THREE.Vector3(0.14, side * 0.044, 0),
      new THREE.Vector3(0.42, side * 0.062, 0),
      new THREE.Vector3(0.95, side * 0.094, 0),
      new THREE.Vector3(1.36, side * 0.068, 0),
      new THREE.Vector3(1.48, side * 0.024, 0)
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 32, 0.020, 10, false), polishedSteelMat);
    tongs.add(arm);

    const jawPad = new THREE.Mesh(roundedBox(0.115, 0.034, 0.066, 0.008, 2), rubberMat);
    jawPad.position.set(0.03, side * 0.028, 0);
    tongs.add(jawPad);
    tongJaws.push({ arm, jawPad, side });

    const sleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, side * 0.088, 0),
      new THREE.Vector3(1.06, side * 0.094, 0),
      new THREE.Vector3(1.28, side * 0.080, 0)
    ]);
    const sleeve = new THREE.Mesh(new THREE.TubeGeometry(sleeveCurve, 16, 0.035, 10, false), tongGripMat);
    tongs.add(sleeve);

    for (let k = 0; k < 4; k++) {
      const p = sleeveCurve.getPoint(0.16 + k * 0.22);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0055, 6, 14), darkAnodizedMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(p);
      tongs.add(ring);
    }
  }
  const tailLoop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.020, 10, 18, Math.PI), polishedSteelMat);
  tailLoop.position.set(1.47, 0, 0);
  tailLoop.rotation.z = -Math.PI / 2;
  tongs.add(tailLoop);

  const tongPark = new THREE.Vector3(cradleX - 0.68, BENCH_Y + 0.162, cradleZ);
  const tongParkRotation = new THREE.Euler(Math.PI / 2 - 0.12, 0.06, 0.02);
  tongs.position.copy(tongPark);
  tongs.rotation.copy(tongParkRotation);
  g.add(tongs);

  // =========================================================================
  // 4. FIXED SEALED-SOURCE HOLDER & CAST-LEAD COLLIMATOR (Grounded on bench!)
  // =========================================================================
  const sourceHolder = new THREE.Group();
  sourceHolder.name = 'fixed-source-holder';
  sourceHolder.position.set(sourceX, BENCH_Y, beamZ);
  g.add(sourceHolder);
  addContactShadow(sourceX + 0.06, beamZ, 1.32, 1.04, 0.80);

  addRubberFeet(sourceHolder, [-0.40, 0.48], [-0.32, 0.32], 0.050, 0.032, rubberMat);
  const shBase = new THREE.Mesh(roundedBox(1.06, 0.13, 0.82, 0.028, 3), slateEnamelMat);
  shBase.position.set(0.04, 0.095, 0);
  sourceHolder.add(shBase);
  const shBaseTop = new THREE.Mesh(roundedBox(0.92, 0.028, 0.68, 0.01, 2), darkAnodizedMat);
  shBaseTop.position.set(0.04, 0.172, 0);
  sourceHolder.add(shBaseTop);
  for (const bx of [-0.34, 0.42]) {
    for (const bz of [-0.26, 0.26]) addBoltHead(sourceHolder, bx, 0.188, bz, polishedSteelMat, 0.018, 'y');
  }

  const saddleCenterY = sourceY - BENCH_Y; // 0.80 above bench
  const rearPedestal = new THREE.Mesh(roundedBox(0.32, saddleCenterY - 0.30, 0.36, 0.024, 2), slateEnamelMat);
  rearPedestal.position.set(-0.04, 0.18 + (saddleCenterY - 0.30) / 2, 0);
  sourceHolder.add(rearPedestal);

  // Open cutaway U-cradle: full rear cheek + low front lip so the seated isotope badge stays 100% readable!
  const cradleFloor = new THREE.Mesh(roundedBox(0.34, 0.064, 0.40, 0.014, 2), darkAnodizedMat);
  cradleFloor.position.set(-0.04, saddleCenterY - 0.172, 0);
  sourceHolder.add(cradleFloor);
  const rearCheek = new THREE.Mesh(roundedBox(0.30, 0.24, 0.048, 0.01, 2), steelMat);
  rearCheek.position.set(-0.04, saddleCenterY - 0.06, -0.185);
  sourceHolder.add(rearCheek);
  const frontLip = new THREE.Mesh(roundedBox(0.30, 0.085, 0.044, 0.01, 2), steelMat);
  frontLip.position.set(-0.04, saddleCenterY - 0.135, 0.185);
  sourceHolder.add(frontLip);
  const rearStop = new THREE.Mesh(roundedBox(0.056, 0.30, 0.38, 0.012, 2), darkAnodizedMat);
  rearStop.position.set(-0.205, saddleCenterY - 0.02, 0);
  sourceHolder.add(rearStop);
  addKnurledThumbscrew(sourceHolder, -0.23, saddleCenterY + 0.02, 0, '-x', 0.13, brassMat, polishedSteelMat);

  // Forward pedestal & heavy cast-lead cylindrical collimator nozzle
  const colPedestal = new THREE.Mesh(roundedBox(0.28, saddleCenterY - 0.30, 0.34, 0.024, 2), slateEnamelMat);
  colPedestal.position.set(0.31, 0.18 + (saddleCenterY - 0.30) / 2, 0);
  sourceHolder.add(colPedestal);

  const collimatorBarrel = cyl(0.245, 0.245, 0.34, castLeadMat, 44);
  collimatorBarrel.rotation.z = Math.PI / 2;
  collimatorBarrel.position.set(0.33, saddleCenterY, 0);
  sourceHolder.add(collimatorBarrel);

  const colFrontRing = cyl(0.258, 0.258, 0.054, steelMat, 44);
  colFrontRing.rotation.z = Math.PI / 2;
  colFrontRing.position.set(0.475, saddleCenterY, 0);
  sourceHolder.add(colFrontRing);
  const colStripe = cyl(0.252, 0.252, 0.028, safetyYellowMat, 44);
  colStripe.rotation.z = Math.PI / 2;
  colStripe.position.set(0.39, saddleCenterY, 0);
  sourceHolder.add(colStripe);
  const colBezel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 10, 32), darkAnodizedMat);
  colBezel.rotation.y = Math.PI / 2;
  colBezel.position.set(0.50, saddleCenterY, 0);
  sourceHolder.add(colBezel);
  const colAperture = cyl(0.095, 0.095, 0.03, apertureVoidMat, 32);
  colAperture.rotation.z = Math.PI / 2;
  colAperture.position.set(0.494, saddleCenterY, 0);
  sourceHolder.add(colAperture);

  // Integrated angled base plaque
  const shPlaqueMount = new THREE.Mesh(roundedBox(0.72, 0.22, 0.028, 0.008, 2), darkAnodizedMat);
  shPlaqueMount.position.set(0.04, 0.132, 0.422);
  shPlaqueMount.rotation.x = -0.36;
  sourceHolder.add(shPlaqueMount);
  const sourceHolderLabel = makeSpecPlaque('SOURCE', 'fixed carrier slot', 0.68, 0.195, {
    bg: '#f8faf8', border: '#cf9710', titleColor: '#9c6f00', subColor: '#3f5660', rivets: false
  }, maxAniso);
  sourceHolderLabel.position.set(0.04, 0.140, 0.438);
  sourceHolderLabel.rotation.x = -0.36;
  sourceHolder.add(sourceHolderLabel);

  // =========================================================================
  // 5. OPEN-FRONT PRECISION ABSORBER HOLDER (ZERO floating parts, 100% visibility of absorber material!)
  // =========================================================================
  const absorberHolder = new THREE.Group();
  absorberHolder.name = 'fixed-absorber-holder';
  absorberHolder.position.set(absorberX, BENCH_Y, beamZ);
  g.add(absorberHolder);
  addContactShadow(absorberX, beamZ, 0.88, 1.38, 0.78);

  addRubberFeet(absorberHolder, [-0.20, 0.20], [-0.46, 0.46], 0.046, 0.03, rubberMat);
  const ahBase = new THREE.Mesh(roundedBox(0.58, 0.11, 1.14, 0.026, 3), slateEnamelMat);
  ahBase.position.y = 0.085;
  absorberHolder.add(ahBase);

  // Recessed satin-brass alignment channel bed along the entire base
  const ahChannelBed = new THREE.Mesh(roundedBox(0.32, 0.03, 0.86, 0.006, 2), brassMat);
  ahChannelBed.position.y = 0.148;
  absorberHolder.add(ahChannelBed);
  for (const sx of [-0.148, 0.148]) {
    const bedLip = new THREE.Mesh(roundedBox(0.042, 0.056, 0.86, 0.008, 2), darkAnodizedMat);
    bedLip.position.set(sx, 0.168, 0);
    absorberHolder.add(bedLip);
  }

  // REAR full-height slotted guide tower (z = -0.445) — holds back edge firmly
  const rearTowerH = 1.18;
  const rearTower = new THREE.Group();
  rearTower.position.set(0, 0.14, -0.445);
  const rearFoot = new THREE.Mesh(roundedBox(0.34, 0.06, 0.22, 0.012, 2), darkAnodizedMat);
  rearFoot.position.y = 0.03;
  rearTower.add(rearFoot);
  const rearSpine = new THREE.Mesh(roundedBox(0.28, rearTowerH, 0.066, 0.014, 2), slateEnamelMat);
  rearSpine.position.set(0, rearTowerH * 0.5, -0.045);
  rearTower.add(rearSpine);
  for (const gx of [-0.132, 0.132]) {
    const cheek = new THREE.Mesh(roundedBox(0.042, rearTowerH - 0.04, 0.135, 0.008, 2), steelMat);
    cheek.position.set(gx, rearTowerH * 0.5, 0.006);
    rearTower.add(cheek);
    const brassRail = new THREE.Mesh(new THREE.BoxGeometry(0.014, rearTowerH - 0.08, 0.11), brassMat);
    brassRail.position.set(gx - Math.sign(gx) * 0.022, rearTowerH * 0.5, 0.012);
    rearTower.add(brassRail);
  }
  const rearCap = new THREE.Mesh(roundedBox(0.32, 0.072, 0.18, 0.014, 2), brassMat);
  rearCap.position.set(0, rearTowerH + 0.03, -0.01);
  rearTower.add(rearCap);
  addKnurledThumbscrew(rearTower, 0, rearTowerH - 0.14, -0.085, '-z', 0.09, brassMat, polishedSteelMat, 0.9);
  absorberHolder.add(rearTower);

  // FRONT low-profile precision clamping saddle (z = +0.445, height 0.28 ONLY!)
  // Leaves the entire upper 80% of the paper, aluminium, and lead plates 100% visible!
  const frontClampH = 0.28;
  const frontClamp = new THREE.Group();
  frontClamp.position.set(0, 0.14, 0.445);
  const frontFoot = new THREE.Mesh(roundedBox(0.34, 0.06, 0.20, 0.012, 2), darkAnodizedMat);
  frontFoot.position.y = 0.03;
  frontClamp.add(frontFoot);
  const frontSpine = new THREE.Mesh(roundedBox(0.28, frontClampH, 0.06, 0.012, 2), slateEnamelMat);
  frontSpine.position.set(0, frontClampH * 0.5, 0.042);
  frontClamp.add(frontSpine);
  for (const gx of [-0.132, 0.132]) {
    const jaw = new THREE.Mesh(roundedBox(0.044, frontClampH - 0.02, 0.135, 0.008, 2), steelMat);
    jaw.position.set(gx, frontClampH * 0.5, -0.006);
    frontClamp.add(jaw);
    const jawBrass = new THREE.Mesh(new THREE.BoxGeometry(0.014, frontClampH - 0.05, 0.11), brassMat);
    jawBrass.position.set(gx - Math.sign(gx) * 0.022, frontClampH * 0.5, -0.012);
    frontClamp.add(jawBrass);
  }
  const frontCap = new THREE.Mesh(roundedBox(0.31, 0.052, 0.16, 0.012, 2), brassMat);
  frontCap.position.set(0, frontClampH + 0.022, 0.008);
  frontClamp.add(frontCap);
  addKnurledThumbscrew(frontClamp, 0, frontClampH * 0.62, 0.075, 'z', 0.065, brassMat, polishedSteelMat, 0.78);
  absorberHolder.add(frontClamp);

  // Integrated slanted plaque on the front foot of the absorber holder base
  const ahPlaqueMount = new THREE.Mesh(roundedBox(0.74, 0.21, 0.026, 0.008, 2), darkAnodizedMat);
  ahPlaqueMount.position.set(0, 0.115, 0.592);
  ahPlaqueMount.rotation.x = -0.40;
  absorberHolder.add(ahPlaqueMount);
  const holderLabel = makeSpecPlaque('ABSORBER', 'removable sample', 0.70, 0.185, {
    bg: '#f7fbfa', border: '#0f8c7e', titleColor: '#0b7368', subColor: '#3f5860', rivets: false
  }, maxAniso);
  holderLabel.position.set(0, 0.123, 0.608);
  holderLabel.rotation.x = -0.40;
  absorberHolder.add(holderLabel);

  // =========================================================================
  // 6. THREE DISTINCT ABSORBER SAMPLES & CRAFTED LOW-PROFILE OAK SPECIMEN TRAY
  // =========================================================================
  const absorberThickness = [0, 0.022, 0.088, 0.22];
  const absorberNames = [
    null,
    ['PAPER', '0.10 mm · stops α'],
    ['ALUMINIUM', '3 mm · stops β'],
    ['LEAD', '10 mm · reduces γ']
  ];
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xfefaf0, map: paperTex, bumpMap: paperTex, bumpScale: 0.006,
    roughness: 0.90, metalness: 0.0
  });
  const aluminiumMat = new THREE.MeshStandardMaterial({
    color: 0xe0e8ec, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.012,
    metalness: 0.88, roughness: 0.18, envMap: envTex, envMapIntensity: 1.35
  });

  const absorberPlate = type => {
    const plate = new THREE.Group();
    const t = absorberThickness[type];
    const plateH = 1.08, plateW = 0.79;

    if (type === 1) {
      // Paper 0.10 mm: crisp white cartridge paper mounted in a super-slim slide rim
      const sheet = new THREE.Mesh(roundedBox(0.016, plateH - 0.06, plateW - 0.06, 0.004, 2), paperMat);
      sheet.position.y = plateH * 0.5 + 0.02;
      plate.add(sheet);

      const frameT = 0.028;
      const topBar = new THREE.Mesh(roundedBox(frameT, 0.038, plateW + 0.01, 0.006, 2), slateEnamelMat);
      topBar.position.y = plateH + 0.01;
      plate.add(topBar);
      const botBar = new THREE.Mesh(roundedBox(frameT + 0.01, 0.062, plateW + 0.02, 0.008, 2), darkAnodizedMat);
      botBar.position.y = 0.034;
      plate.add(botBar);
      for (const sz of [-plateW / 2 + 0.016, plateW / 2 - 0.016]) {
        const rail = new THREE.Mesh(roundedBox(frameT, plateH, 0.032, 0.006, 2), slateEnamelMat);
        rail.position.set(0, plateH * 0.5 + 0.02, sz);
        plate.add(rail);
      }
      const tab = new THREE.Mesh(roundedBox(0.022, 0.06, 0.19, 0.006, 2), brassMat);
      tab.position.y = plateH + 0.052;
      plate.add(tab);
    } else if (type === 2) {
      // Aluminium 3 mm: gleaming brushed metallic plate with machined bevels
      const sheet = new THREE.Mesh(roundedBox(t, plateH, plateW, 0.014, 3), aluminiumMat);
      sheet.position.y = plateH * 0.5 + 0.02;
      plate.add(sheet);
      const shoe = new THREE.Mesh(roundedBox(t + 0.022, 0.064, plateW + 0.022, 0.01, 2), darkAnodizedMat);
      shoe.position.y = 0.035;
      plate.add(shoe);
      const tab = new THREE.Mesh(roundedBox(t * 0.72, 0.058, 0.21, 0.008, 2), steelMat);
      tab.position.y = plateH + 0.046;
      plate.add(tab);
    } else {
      // Lead 10 mm: unmistakable thick heavy cast-lead slab with yellow safety trim
      const block = new THREE.Mesh(roundedBox(t, plateH, plateW, 0.022, 3), darkLeadMat);
      block.position.y = plateH * 0.5 + 0.02;
      plate.add(block);
      const shoe = new THREE.Mesh(roundedBox(t + 0.02, 0.068, plateW + 0.02, 0.012, 2), darkAnodizedMat);
      shoe.position.y = 0.036;
      plate.add(shoe);
      const stripe = new THREE.Mesh(roundedBox(t + 0.008, 0.056, plateW + 0.008, 0.008, 2), safetyYellowMat);
      stripe.position.y = plateH - 0.03;
      plate.add(stripe);
      const tab = new THREE.Mesh(roundedBox(0.062, 0.064, 0.23, 0.01, 2), darkAnodizedMat);
      tab.position.y = plateH + 0.048;
      plate.add(tab);
    }

    // Crisp top header badge shown cleanly above the active plate when seated in the beam holder
    const edgeBadge = makeSpecPlaque(absorberNames[type][0], absorberNames[type][1], 0.62, 0.20, type === 1
      ? { bg: '#fffdf7', border: '#8a7452', titleColor: '#695638', subColor: '#5c5243', rivets: false }
      : type === 2
        ? { bg: '#f4f8fa', border: '#466a78', titleColor: '#284a57', subColor: '#486470', rivets: false }
        : { bg: '#27343b', border: '#efc028', titleColor: '#f5c938', subColor: '#cddae0', rivets: false }, maxAniso);
    edgeBadge.position.set(0, plateH + 0.18, 0.02);
    plate.add(edgeBadge);
    plate.userData.edgeBadge = edgeBadge;

    Object.assign(plate.userData, {
      absorberSample: absorberNames[type][0],
      thickness: absorberNames[type][1]
    });
    return plate;
  };

  // Crafted low-profile oak specimen tray positioned cleanly forward (z = 1.80)
  // so there is a wide, completely unobstructed gap below the ABSORBER plaque!
  const trayX = -0.14, trayZ = 1.80;
  const tray = new THREE.Group();
  tray.name = 'absorber-specimen-tray';
  tray.position.set(trayX, BENCH_Y, trayZ);
  g.add(tray);
  addContactShadow(trayX, trayZ, 2.74, 0.86, 0.72);

  addRubberFeet(tray, [-1.10, 1.10], [-0.21, 0.21], 0.044, 0.026, rubberMat);
  const trayBody = new THREE.Mesh(roundedBox(2.50, 0.10, 0.60, 0.022, 3), oakTrayMat);
  trayBody.position.y = 0.072;
  tray.add(trayBody);

  for (const ex of [-1.245, 1.245]) {
    const cap = new THREE.Mesh(roundedBox(0.032, 0.086, 0.54, 0.008, 2), brassMat);
    cap.position.set(ex, 0.072, 0);
    tray.add(cap);
  }

  const slotLocalXs = [null, -0.82, 0.0, 0.82];
  const absorberStorePositions = [
    null,
    new THREE.Vector3(trayX + slotLocalXs[1], BENCH_Y + 0.122, trayZ - 0.02),
    new THREE.Vector3(trayX + slotLocalXs[2], BENCH_Y + 0.122, trayZ - 0.02),
    new THREE.Vector3(trayX + slotLocalXs[3], BENCH_Y + 0.122, trayZ - 0.02)
  ];
  const slotWidths = [0, 0.09, 0.14, 0.24];
  for (let type = 1; type <= 3; type++) {
    const sx = slotLocalXs[type];
    const well = new THREE.Mesh(roundedBox(slotWidths[type], 0.024, 0.42, 0.006, 2), feltMat);
    well.position.set(sx, 0.118, -0.02);
    tray.add(well);

    for (const dx of [-slotWidths[type] / 2 - 0.018, slotWidths[type] / 2 + 0.018]) {
      const clip = new THREE.Mesh(roundedBox(0.026, 0.075, 0.34, 0.006, 2), darkAnodizedMat);
      clip.position.set(sx + dx, 0.142, -0.02);
      tray.add(clip);
    }

    const bezel = new THREE.Mesh(roundedBox(0.72, 0.195, 0.022, 0.006, 2), darkAnodizedMat);
    bezel.position.set(sx, 0.088, 0.312);
    bezel.rotation.x = -0.58;
    tray.add(bezel);

    const trayLabel = makeSpecPlaque(absorberNames[type][0], absorberNames[type][1], 0.68, 0.172, type === 1
      ? { bg: '#fffdf7', border: '#8c7450', titleColor: '#695436', subColor: '#564d40', rivets: false }
      : type === 2
        ? { bg: '#f4f8fa', border: '#4b707f', titleColor: '#274957', subColor: '#486470', rivets: false }
        : { bg: '#25333a', border: '#efc028', titleColor: '#f6cb38', subColor: '#cedce2', rivets: false }, maxAniso);
    trayLabel.position.set(sx, 0.097, 0.326);
    trayLabel.rotation.x = -0.58;
    tray.add(trayLabel);
  }

  // Compact stored proportions so specimens showcase their thickness/material while staying cleanly below ABSORBER plaque
  const TRAY_SCALE_XZ = 0.46, TRAY_SCALE_Y = 0.34;
  const storedAbsorbers = [null];
  for (let type = 1; type <= 3; type++) {
    const plate = absorberPlate(type);
    plate.position.copy(absorberStorePositions[type]);
    plate.scale.set(TRAY_SCALE_XZ, TRAY_SCALE_Y, TRAY_SCALE_XZ);
    plate.userData.edgeBadge.visible = false;
    g.add(plate);
    storedAbsorbers[type] = plate;
  }
  const currentAbsorber = state.nuclearAbsorber > 0 ? absorberPlate(state.nuclearAbsorber) : null;
  if (currentAbsorber) g.add(currentAbsorber);
  const outgoingAbsorber = state.nuclearAnimAbsorber > 0 && state.nuclearAnimAbsorber !== state.nuclearAbsorber
    ? absorberPlate(state.nuclearAnimAbsorber)
    : null;
  if (outgoingAbsorber) g.add(outgoingAbsorber);

  // =========================================================================
  // 7. GEIGER–MÜLLER TUBE + PROPERLY CONNECTED RETORT STAND & CLAMP
  // =========================================================================
  const gm = new THREE.Group();
  gm.name = 'geiger-muller-tube';
  gm.position.set(0, sourceY, beamZ);
  g.add(gm);

  const gmTubeMat = new THREE.MeshStandardMaterial({
    color: 0xdde6e9, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.009,
    metalness: 0.86, roughness: 0.18, envMap: envTex, envMapIntensity: 1.35
  });
  const gmBody = cyl(0.215, 0.215, 1.34, gmTubeMat, 56);
  gmBody.rotation.z = Math.PI / 2;
  gmBody.position.x = 1.49;
  gm.add(gmBody);

  for (const rx of [0.86, 2.02, 2.08, 2.14]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.0085, 8, 44), darkAnodizedMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = rx;
    gm.add(ring);
  }

  // Properly oriented wrap-around technical label sleeve reading cleanly along the horizontal barrel!
  const gmBandTex = makeTexture(makeGmSleeveCanvas(), { maxAniso });
  const gmBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.219, 0.219, 0.58, 40, 1, true, -0.58, 1.16),
    new THREE.MeshStandardMaterial({ map: gmBandTex, roughness: 0.36, metalness: 0.14 })
  );
  gmBand.rotation.z = Math.PI / 2;
  gmBand.rotation.x = -0.35; // Tilts the label gently upward toward the camera eye line
  gmBand.position.x = 1.20;
  gm.add(gmBand);

  // Front protective shroud collar + iridescent thin mica window + fine wire grille
  const shroudOuter = cyl(0.238, 0.228, 0.11, darkAnodizedMat, 48);
  shroudOuter.rotation.z = Math.PI / 2;
  shroudOuter.position.x = 0.815;
  gm.add(shroudOuter);
  const shroudRim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 10, 44), steelMat);
  shroudRim.rotation.y = Math.PI / 2;
  shroudRim.position.x = 0.765;
  gm.add(shroudRim);

  const micaMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8b56b, metalness: 0.20, roughness: 0.18,
    clearcoat: 0.85, clearcoatRoughness: 0.12, transparent: true, opacity: 0.92,
    envMap: envTex, envMapIntensity: 1.2
  });
  const micaWindow = cyl(0.198, 0.198, 0.016, micaMat, 48);
  micaWindow.rotation.z = Math.PI / 2;
  micaWindow.position.x = 0.778;
  gm.add(micaWindow);

  for (let i = 0; i < 4; i++) {
    const wireRing = new THREE.Mesh(new THREE.TorusGeometry(0.19 - i * 0.044, 0.0045, 8, 32), steelMat);
    wireRing.rotation.y = Math.PI / 2;
    wireRing.position.x = 0.762;
    gm.add(wireRing);
  }
  for (let i = 0; i < 6; i++) {
    const spoke = cyl(0.0038, 0.0038, 0.38, steelMat, 8);
    spoke.position.x = 0.762;
    spoke.rotation.x = (i / 6) * Math.PI;
    gm.add(spoke);
  }

  const detectorFlashMat = new THREE.MeshBasicMaterial({
    color: 0x7effe4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false
  });
  const detectorFlash = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.195, 32), detectorFlashMat);
  detectorFlash.rotation.y = -Math.PI / 2;
  detectorFlash.position.x = 0.758;
  detectorFlash.renderOrder = 19;
  detectorFlash.userData.noShadow = true;
  gm.add(detectorFlash);

  // Rear insulating end-cap, steel BNC bayonet connector & ribbed strain-relief boot
  const gmRearCap = cyl(0.232, 0.22, 0.19, darkAnodizedMat, 44);
  gmRearCap.rotation.z = Math.PI / 2;
  gmRearCap.position.x = 2.22;
  gm.add(gmRearCap);
  const bncSocketRear = cyl(0.070, 0.070, 0.088, polishedSteelMat, 20);
  bncSocketRear.rotation.z = Math.PI / 2;
  bncSocketRear.position.x = 2.345;
  gm.add(bncSocketRear);
  const bncBootRear = cyl(0.036, 0.054, 0.10, rubberMat, 18);
  bncBootRear.rotation.z = Math.PI / 2;
  bncBootRear.position.x = 2.43;
  gm.add(bncBootRear);
  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.047 - r * 0.004, 0.005, 6, 16), darkAnodizedMat);
    rib.rotation.y = Math.PI / 2;
    rib.position.x = 2.398 + r * 0.024;
    gm.add(rib);
  }

  // Properly connected Retort Stand, Bosshead & Cushioned Barrel Clamp
  const standX = 1.62, standRodZ = -0.48;
  const retortStand = new THREE.Group();
  retortStand.name = 'gm-retort-stand';
  retortStand.position.set(standX, BENCH_Y, 0);
  g.add(retortStand);
  addContactShadow(standX, -0.22, 1.42, 1.10, 0.80);

  addRubberFeet(retortStand, [-0.48, 0.48], [-0.56, 0.14], 0.05, 0.028, rubberMat);
  const standBase = new THREE.Mesh(roundedBox(1.18, 0.11, 0.86, 0.032, 3), slateEnamelMat);
  standBase.position.set(0, 0.082, -0.22);
  retortStand.add(standBase);
  const baseInset = new THREE.Mesh(roundedBox(0.98, 0.022, 0.68, 0.012, 2), darkAnodizedMat);
  baseInset.position.set(0, 0.142, -0.22);
  retortStand.add(baseInset);

  const rodCollar = cyl(0.095, 0.115, 0.09, steelMat, 24);
  rodCollar.position.set(0, 0.18, standRodZ);
  retortStand.add(rodCollar);
  const standRodH = 1.38;
  const standRod = cyl(0.044, 0.044, standRodH, polishedSteelMat, 24);
  standRod.position.set(0, 0.16 + standRodH * 0.5, standRodZ);
  retortStand.add(standRod);
  const rodCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 10), polishedSteelMat);
  rodCap.position.set(0, 0.16 + standRodH, standRodZ);
  retortStand.add(rodCap);

  const clampLocalY = sourceY - BENCH_Y;
  const bosshead = new THREE.Mesh(roundedBox(0.21, 0.20, 0.22, 0.022, 2), darkAnodizedMat);
  bosshead.position.set(0, clampLocalY, standRodZ);
  retortStand.add(bosshead);
  addKnurledThumbscrew(retortStand, -0.10, clampLocalY, standRodZ, '-x', 0.11, brassMat, polishedSteelMat);
  addKnurledThumbscrew(retortStand, 0, clampLocalY, standRodZ - 0.10, '-z', 0.10, brassMat, polishedSteelMat);

  const armLen = Math.abs(beamZ - standRodZ) - 0.22;
  const clampArm = cyl(0.032, 0.032, armLen + 0.08, polishedSteelMat, 20);
  clampArm.rotation.x = Math.PI / 2;
  clampArm.position.set(0, clampLocalY, standRodZ + (armLen + 0.06) * 0.5);
  retortStand.add(clampArm);

  const clampHub = new THREE.Mesh(roundedBox(0.16, 0.15, 0.09, 0.016, 2), darkAnodizedMat);
  clampHub.position.set(0, clampLocalY, beamZ - 0.245);
  retortStand.add(clampHub);
  const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.028, 10, 44), darkAnodizedMat);
  clampRing.rotation.y = Math.PI / 2;
  clampRing.position.set(0, clampLocalY, beamZ);
  retortStand.add(clampRing);
  const clampLiner = new THREE.Mesh(new THREE.TorusGeometry(0.220, 0.014, 8, 36), rubberMat);
  clampLiner.rotation.y = Math.PI / 2;
  clampLiner.position.set(0, clampLocalY, beamZ);
  retortStand.add(clampLiner);
  const clampEar = new THREE.Mesh(roundedBox(0.11, 0.095, 0.085, 0.012, 2), darkAnodizedMat);
  clampEar.position.set(0, clampLocalY + 0.255, beamZ);
  retortStand.add(clampEar);
  addKnurledThumbscrew(retortStand, 0, clampLocalY + 0.295, beamZ, 'y', 0.075, brassMat, polishedSteelMat);

  // =========================================================================
  // 8. COMPACT ANGLED DIGITAL SCALER–TIMER (Clear of GM tube & clear LCD sightline!)
  // =========================================================================
  const counterDisplayCanvas = document.createElement('canvas');
  counterDisplayCanvas.width = 1024;
  counterDisplayCanvas.height = 420;
  const counterDc = counterDisplayCanvas.getContext('2d');
  const counterTexture = new THREE.CanvasTexture(counterDisplayCanvas);
  counterTexture.colorSpace = THREE.SRGBColorSpace;
  counterTexture.anisotropy = Math.min(8, maxAniso);

  const counter = new THREE.Group();
  counter.name = 'compact-digital-scaler';
  counter.scale.setScalar(0.82);
  counter.position.set(3.38, BENCH_Y, -0.64);
  counter.rotation.y = -0.30; // ~ -17.2 deg angled clearly toward the viewer
  g.add(counter);
  addContactShadow(3.38, -0.64, 1.98, 0.96, 0.80);

  addRubberFeet(counter, [-0.72, 0.72], [-0.26, 0.26], 0.068, 0.044, rubberMat);

  const counterBody = new THREE.Mesh(roundedBox(1.94, 1.12, 0.74, 0.085, 4), navyInstrumentMat);
  counterBody.position.y = 0.60;
  counter.add(counterBody);
  for (const sx of [-0.975, 0.975]) {
    for (let v = 0; v < 6; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.34), darkAnodizedMat);
      vent.position.set(sx, 0.34 + v * 0.088, -0.06);
      counter.add(vent);
    }
  }

  // Crisp off-white recessed front faceplate + 4 miniature corner screws
  const faceplate = new THREE.Mesh(roundedBox(1.76, 0.96, 0.044, 0.042, 3), ivoryFaceMat);
  faceplate.position.set(0, 0.60, 0.365);
  counter.add(faceplate);
  for (const fx of [-0.79, 0.79]) {
    for (const fy of [0.21, 0.99]) addBoltHead(counter, fx, fy, 0.390, polishedSteelMat, 0.018, 'z');
  }

  // Smoked dark bezel & high-resolution digital LED screen
  const screenBezel = new THREE.Mesh(roundedBox(1.56, 0.62, 0.036, 0.026, 3), darkAnodizedMat);
  screenBezel.position.set(0, 0.72, 0.388);
  counter.add(screenBezel);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.46, 0.54),
    new THREE.MeshBasicMaterial({ map: counterTexture, toneMapped: false })
  );
  screen.position.set(0, 0.72, 0.410);
  screen.renderOrder = 22;
  screen.userData.noShadow = true;
  screen.castShadow = false;
  screen.receiveShadow = false;
  counter.add(screen);

  // Front-left metal BNC coaxial input jack
  const bncFrontX = -0.68, bncFrontY = 0.248;
  const bncJackNut = cyl(0.064, 0.064, 0.036, polishedSteelMat, 6);
  bncJackNut.rotation.x = Math.PI / 2;
  bncJackNut.position.set(bncFrontX, bncFrontY, 0.398);
  counter.add(bncJackNut);
  const bncPlugBody = cyl(0.045, 0.045, 0.08, steelMat, 20);
  bncPlugBody.rotation.x = Math.PI / 2;
  bncPlugBody.position.set(bncFrontX, bncFrontY, 0.442);
  counter.add(bncPlugBody);
  const bncFrontBoot = cyl(0.028, 0.040, 0.075, rubberMat, 18);
  bncFrontBoot.rotation.x = Math.PI / 2;
  bncFrontBoot.position.set(bncFrontX, bncFrontY, 0.51);
  counter.add(bncFrontBoot);

  // Louvered Geiger-click speaker grille
  for (let i = 0; i < 6; i++) {
    const slot = new THREE.Mesh(roundedBox(0.32, 0.017, 0.014, 0.004, 2), darkAnodizedMat);
    slot.position.set(-0.24, 0.175 + i * 0.031, 0.390);
    counter.add(slot);
  }

  // Tactile front control buttons (Count teal, Reset steel, green power LED)
  const countBtnCollar = cyl(0.068, 0.072, 0.022, darkAnodizedMat, 24);
  countBtnCollar.rotation.x = Math.PI / 2;
  countBtnCollar.position.set(0.18, 0.248, 0.392);
  counter.add(countBtnCollar);
  const countBtnCap = cyl(0.054, 0.054, 0.030, new THREE.MeshStandardMaterial({
    color: 0x109a8a, roughness: 0.28, metalness: 0.08
  }), 24);
  countBtnCap.rotation.x = Math.PI / 2;
  countBtnCap.position.set(0.18, 0.248, 0.405);
  counter.add(countBtnCap);

  const resetBtnCollar = cyl(0.064, 0.068, 0.022, darkAnodizedMat, 24);
  resetBtnCollar.rotation.x = Math.PI / 2;
  resetBtnCollar.position.set(0.41, 0.248, 0.392);
  counter.add(resetBtnCollar);
  const resetBtnCap = cyl(0.050, 0.050, 0.028, steelMat, 24);
  resetBtnCap.rotation.x = Math.PI / 2;
  resetBtnCap.position.set(0.41, 0.248, 0.403);
  counter.add(resetBtnCap);

  // Amber count pulse LED in chrome bezel collar + tiny green power LED
  const pulseLedBezel = cyl(0.066, 0.072, 0.024, polishedSteelMat, 22);
  pulseLedBezel.rotation.x = Math.PI / 2;
  pulseLedBezel.position.set(0.67, 0.248, 0.392);
  counter.add(pulseLedBezel);
  const pulseLedMat = new THREE.MeshStandardMaterial({
    color: 0x4b6268, emissive: 0xffcf3d, emissiveIntensity: 0.1, roughness: 0.22
  });
  const pulseLed = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 12), pulseLedMat);
  pulseLed.position.set(0.67, 0.248, 0.404);
  counter.add(pulseLed);

  const pulseHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd74a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false
  });
  const pulseHalo = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), pulseHaloMat);
  pulseHalo.position.set(0.67, 0.248, 0.460);
  pulseHalo.renderOrder = 23;
  pulseHalo.userData.noShadow = true;
  counter.add(pulseHalo);

  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x42f0a5, emissive: 0x2de896, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  powerLed.position.set(0.54, 0.248, 0.394);
  counter.add(powerLed);

  counter.userData.mainsAppliance = {
    id: 'radiation-counter',
    inlet: [0, 0.28, -0.37],
    direction: [0, 0, -1]
  };

  // Route screened coaxial cable cleanly DOWN below the GM rear cap and ALONG the
  // bench before curving smoothly up into the front-left BNC jack — NEVER crossing the LCD!
  counter.updateMatrixWorld(true);
  const bncEndWorld = new THREE.Vector3(bncFrontX, bncFrontY, 0.54).applyMatrix4(counter.matrixWorld);
  const bncOutDir = new THREE.Vector3(0, 0, 1).transformDirection(counter.matrixWorld);
  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.47, sourceY, beamZ),
    new THREE.Vector3(2.58, sourceY - 0.14, beamZ - 0.08),
    new THREE.Vector3(2.48, BENCH_Y + 0.16, beamZ + 0.06),
    new THREE.Vector3(2.45, BENCH_Y + 0.036, 0.28),
    new THREE.Vector3(bncEndWorld.x - 0.22, BENCH_Y + 0.042, bncEndWorld.z + 0.26),
    bncEndWorld.clone().addScaledVector(bncOutDir, 0.18),
    bncEndWorld
  ], false, 'centripetal');
  const coaxCable = new THREE.Mesh(new THREE.TubeGeometry(coaxCurve, 64, 0.023, 10, false), rubberMat);
  coaxCable.name = 'gm-screened-coaxial-cable';
  g.add(coaxCable);

  // =========================================================================
  // 9. EDUCATIONAL RADIATION TRACKS, VOLUMETRIC BEAM CONE & IMPACT EFFECTS
  // =========================================================================
  const beamStart = sourceX + 0.51;
  const sourceType = state.nuclearSource || 0;
  const currentAbsorberType = state.nuclearAbsorber || 0;
  const beamColourHex = sourceType === 3 ? 0x58ff74 : (sourceColours[sourceType] || 0xf0c238);

  const makeBeamCone = (x0, x1, r0, r1) => {
    const len = Math.max(0.05, x1 - x0);
    const geo = new THREE.CylinderGeometry(r1, r0, len, 24, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: beamColourHex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.z = -Math.PI / 2;
    mesh.position.set((x0 + x1) * 0.5, sourceY, beamZ);
    mesh.visible = false;
    mesh.renderOrder = 14;
    mesh.userData.noShadow = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    g.add(mesh);
    return mesh;
  };
  const halfT = absorberThickness[currentAbsorberType] * 0.5;
  const preBeamEnd = currentAbsorberType > 0 ? absorberX - halfT : detectorWindowX - 0.02;
  const preBeamCone = makeBeamCone(beamStart, preBeamEnd, 0.072, currentAbsorberType > 0 ? 0.135 : 0.175);
  const postBeamCone = makeBeamCone(absorberX + halfT, detectorWindowX - 0.02, 0.138, 0.185);

  const gammaWavePoints = [];
  for (let p = 0; p <= 44; p++) {
    const u = p / 44, env = Math.sin(Math.PI * u) ** 1.75;
    gammaWavePoints.push(new THREE.Vector3((u - 0.5) * 0.38, Math.sin(u * Math.PI * 8) * 0.056 * env, 0));
  }
  const gammaCurve = new THREE.CatmullRomCurve3(gammaWavePoints, false, 'centripetal');
  const gammaCoreGeo = new THREE.TubeGeometry(gammaCurve, 56, 0.0085, 7, false);
  const gammaHaloGeo = new THREE.TubeGeometry(gammaCurve, 56, 0.025, 7, false);
  const gammaCoreMat = new THREE.MeshBasicMaterial({
    color: 0xb6ffc3, transparent: true, opacity: 0.96,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const gammaHaloMat = new THREE.MeshBasicMaterial({
    color: 0x2eff66, transparent: true, opacity: 0.24,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });

  const protonMat = new THREE.MeshStandardMaterial({
    color: 0xf2553f, emissive: 0xd93520, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.12
  });
  const neutronMat = new THREE.MeshStandardMaterial({
    color: 0xf6c944, emissive: 0xd69610, emissiveIntensity: 0.55, roughness: 0.30, metalness: 0.12
  });
  const alphaAuraMat = new THREE.MeshBasicMaterial({
    color: 0xff8b42, transparent: true, opacity: 0.22,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const betaCoreMat = new THREE.MeshBasicMaterial({ color: 0xd8f8ff, toneMapped: false });
  const betaTailMat = new THREE.MeshBasicMaterial({
    color: 0x35b6ff, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });

  const transmissionTable = {
    0: 1,
    1: sourceType === 1 ? 0.01 : sourceType === 2 ? 0.90 : 0.94,
    2: sourceType === 1 ? 0.0 : sourceType === 2 ? 0.015 : 0.82,
    3: sourceType === 1 ? 0.0 : sourceType === 2 ? 0.005 : 0.18
  };
  const transmission = transmissionTable[currentAbsorberType] ?? 1;

  const particleCount = sourceType === 3 ? 16 : 36;
  const radiationParticles = [];
  const goldenAngle = 2.399963229728653;
  const tetraOffsets = [
    [0.019, 0.019, 0.019],
    [-0.019, -0.019, 0.019],
    [-0.019, 0.019, -0.019],
    [0.019, -0.019, -0.019]
  ];
  const nucleonGeo = new THREE.SphereGeometry(0.021, 12, 8);
  const alphaAuraGeo = new THREE.SphereGeometry(0.052, 10, 8);
  const betaCoreGeo = new THREE.SphereGeometry(0.019, 10, 8);
  const betaTailGeo = new THREE.ConeGeometry(0.022, 0.15, 10, 1, true);
  betaTailGeo.rotateZ(Math.PI / 2);
  betaTailGeo.translate(-0.075, 0, 0);

  for (let i = 0; i < particleCount; i++) {
    const grp = new THREE.Group();
    const frac = (i + 0.5) / particleCount;
    const radius = Math.sqrt(((i * 7) % particleCount + 0.5) / particleCount) * 0.115;
    const theta = i * goldenAngle;
    const laneY = Math.sin(theta) * radius;
    const laneZ = Math.cos(theta) * radius * 0.92;
    const spreadY = Math.sin(theta + 0.6) * 0.045;
    const spreadZ = Math.cos(theta + 0.6) * 0.045;

    if (sourceType === 1) {
      tetraOffsets.forEach(([ox, oy, oz], n) => {
        const s = new THREE.Mesh(nucleonGeo, n < 2 ? protonMat : neutronMat);
        s.position.set(ox, oy, oz);
        s.userData.noShadow = true;
        s.castShadow = false;
        grp.add(s);
      });
      const aura = new THREE.Mesh(alphaAuraGeo, alphaAuraMat);
      aura.userData.noShadow = true;
      aura.castShadow = false;
      aura.renderOrder = 16;
      grp.add(aura);
    } else if (sourceType === 2) {
      const core = new THREE.Mesh(betaCoreGeo, betaCoreMat);
      const tail = new THREE.Mesh(betaTailGeo, betaTailMat);
      core.userData.noShadow = tail.userData.noShadow = true;
      core.castShadow = tail.castShadow = false;
      tail.renderOrder = 16;
      core.renderOrder = 17;
      grp.add(tail, core);
    } else if (sourceType === 3) {
      const halo = new THREE.Mesh(gammaHaloGeo, gammaHaloMat);
      const core = new THREE.Mesh(gammaCoreGeo, gammaCoreMat);
      halo.userData.noShadow = core.userData.noShadow = true;
      halo.castShadow = core.castShadow = false;
      halo.renderOrder = 17;
      core.renderOrder = 18;
      grp.add(halo, core);
      grp.userData.gammaWavePacket = true;
    }

    grp.visible = false;
    g.add(grp);
    const survives = currentAbsorberType === 0 || ((i * 11 + 3) % particleCount) / particleCount < transmission;
    radiationParticles.push({ mesh: grp, phase: frac, laneY, laneZ, spreadY, spreadZ, survives });
  }

  const impactColour = sourceType === 3 ? 0x64ff7c : (sourceColours[sourceType] || 0xf0c238);
  const impactBursts = [];
  for (let i = 0; i < 8; i++) {
    const burstGrp = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: impactColour, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0085, 8, 24), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.userData.noShadow = true;
    ring.renderOrder = 18;
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    const flash = new THREE.Mesh(new THREE.CircleGeometry(0.036, 14), flashMat);
    flash.rotation.y = -Math.PI / 2;
    flash.userData.noShadow = true;
    flash.renderOrder = 19;
    burstGrp.add(ring, flash);
    burstGrp.visible = false;
    g.add(burstGrp);
    impactBursts.push({ group: burstGrp, ring, ringMat, flash, flashMat });
  }

  g.traverse(obj => {
    if (obj.isMesh && !obj.userData.noShadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // =========================================================================
  // 10. CONTINUOUS PER-FRAME ANIMATION & HIGH-RES SCALER DISPLAY UPDATE
  // =========================================================================
  let lastDisplayKey = '';
  const activePosition = new THREE.Vector3(sourceX - 0.04, sourceY, beamZ);
  const holderPosition = new THREE.Vector3(absorberX, BENCH_Y + 0.145, beamZ);
  const previousSourceType = state.nuclearPreviousSource || 0;
  const previousAbsorberType = state.nuclearAnimAbsorber || 0;

  const paintScalerDisplay = (count, timer, radiationOn, activeSrc, activeAbs) => {
    const countInt = Math.floor(count || 0);
    const timerStr = Math.min(10, timer || 0).toFixed(1);
    const displayKey = `${countInt}|${timerStr}|${radiationOn ? 1 : 0}|${activeSrc}|${activeAbs}`;
    if (displayKey === lastDisplayKey) return;
    lastDisplayKey = displayKey;

    const dc = counterDc, w = counterDisplayCanvas.width, h = counterDisplayCanvas.height;
    dc.clearRect(0, 0, w, h);

    const bgGrad = dc.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#06151c');
    bgGrad.addColorStop(0.55, '#0b222b');
    bgGrad.addColorStop(1, '#071a22');
    dc.fillStyle = bgGrad;
    dc.fillRect(0, 0, w, h);

    dc.strokeStyle = '#1d4552';
    dc.lineWidth = 6;
    dc.strokeRect(12, 12, w - 24, h - 24);

    const glare = dc.createLinearGradient(0, 0, w * 0.6, h * 0.7);
    glare.addColorStop(0, 'rgba(255,255,255,0.065)');
    glare.addColorStop(0.42, 'rgba(255,255,255,0.015)');
    glare.addColorStop(0.43, 'rgba(255,255,255,0.0)');
    dc.fillStyle = glare;
    dc.fillRect(14, 14, w - 28, h - 28);

    dc.fillStyle = 'rgba(255,255,255,0.05)';
    dc.fillRect(18, 18, w - 36, 52);
    dc.fillStyle = '#89b6c2';
    dc.font = '800 26px Inter, -apple-system, Arial, sans-serif';
    dc.textAlign = 'left';
    dc.textBaseline = 'middle';
    dc.fillText('DIGITAL SCALER–TIMER · GM INPUT', 40, 45);
    dc.fillStyle = radiationOn ? '#f5ca42' : '#58828d';
    dc.textAlign = 'right';
    dc.fillText(radiationOn ? '● EHT 420 V · LIVE' : 'EHT 420 V · READY', w - 40, 45);

    const countText = String(countInt).padStart(4, '0');
    dc.font = '800 164px ui-monospace, SFMono-Regular, Menlo, monospace';
    dc.textAlign = 'right';
    dc.textBaseline = 'middle';
    dc.fillStyle = 'rgba(110, 210, 198, 0.08)';
    dc.fillText('8888', w - 50, 168);

    dc.shadowColor = radiationOn ? '#6dffe0' : '#7ba6ad';
    dc.shadowBlur = radiationOn ? 26 : 8;
    dc.fillStyle = radiationOn ? '#92ffe6' : '#c6dada';
    dc.fillText(countText, w - 50, 168);
    dc.shadowBlur = 0;

    dc.textAlign = 'left';
    dc.fillStyle = '#99bac2';
    dc.font = '700 30px Inter, -apple-system, Arial, sans-serif';
    dc.fillText('COUNTS / 10 s', 44, 134);
    dc.fillStyle = radiationOn ? '#f5ca42' : '#89a7af';
    dc.font = '800 44px ui-monospace, SFMono-Regular, Menlo, monospace';
    dc.fillText(`${timerStr} s`, 44, 188);

    const barX = 44, barY = 232, barW = 330, barH = 16;
    dc.fillStyle = 'rgba(130, 175, 185, 0.18)';
    dc.beginPath();
    dc.roundRect(barX, barY, barW, barH, 8);
    dc.fill();
    const prog = Math.max(0, Math.min(1, (timer || 0) / 10));
    if (prog > 0.005) {
      dc.fillStyle = radiationOn ? '#5ff5d6' : '#7ea9b2';
      dc.beginPath();
      dc.roundRect(barX, barY, Math.max(12, barW * prog), barH, 8);
      dc.fill();
    }

    const sourceLabels = ['NO SOURCE', 'α · Am-241', 'β · Sr-90', 'γ · Co-60'];
    const absorberLabels = ['OPEN BEAM', 'PAPER · 0.1 mm', 'ALUMINIUM · 3 mm', 'LEAD · 10 mm'];
    const pillY = 304, pillH = 74;

    dc.fillStyle = activeSrc > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)';
    dc.beginPath();
    dc.roundRect(38, pillY, 420, pillH, 14);
    dc.fill();
    dc.strokeStyle = activeSrc > 0 ? sourceHexStrings[activeSrc] : '#2c4c57';
    dc.lineWidth = 4;
    dc.stroke();
    dc.fillStyle = activeSrc > 0 ? '#f4fbfb' : '#7b99a1';
    dc.font = '800 34px Inter, -apple-system, Arial, sans-serif';
    dc.textAlign = 'center';
    dc.fillText(sourceLabels[activeSrc] || sourceLabels[0], 38 + 210, pillY + pillH * 0.52);

    dc.fillStyle = activeAbs > 0 ? 'rgba(242,197,69,0.12)' : 'rgba(92,224,205,0.10)';
    dc.beginPath();
    dc.roundRect(486, pillY, 498, pillH, 14);
    dc.fill();
    dc.strokeStyle = activeAbs > 0 ? '#efc028' : '#35b8a8';
    dc.lineWidth = 4;
    dc.stroke();
    dc.fillStyle = activeAbs > 0 ? '#f7cf48' : '#7ee8da';
    dc.fillText(absorberLabels[activeAbs] || absorberLabels[0], 486 + 249, pillY + pillH * 0.52);

    counterTexture.needsUpdate = true;
  };

  const update = (nextState, time = 0) => {
    const clamp = q => Math.max(0, Math.min(1, q));
    const smooth = q => { q = clamp(q); return q * q * (3 - 2 * q); };

    const sourceRaw = clamp(nextState.nuclearSourceTransition ?? 1);
    const sourceQ = smooth((sourceRaw - 0.22) / 0.58);
    const tongApproachQ = smooth(sourceRaw / 0.22);
    const tongParkQ = smooth((sourceRaw - 0.80) / 0.20);
    const absorberRaw = clamp(nextState.nuclearAnimProgress ?? 1);
    const absorberQ = smooth(absorberRaw);

    const lidOpenQ = smooth(sourceRaw / 0.16) * (1 - smooth((sourceRaw - 0.72) / 0.24));
    storeLidHinge.rotation.z = THREE.MathUtils.lerp(0, -0.46, lidOpenQ);
    latchLoop.rotation.x = THREE.MathUtils.lerp(0, 0.55, lidOpenQ);

    const liftArc = q => Math.sin(Math.PI * q) * 0.78;
    if (activeSource && sourceType > 0) {
      const home = storePositions[sourceType];
      activeSource.position.lerpVectors(home, activePosition, sourceQ);
      activeSource.position.y += liftArc(sourceQ);
      activeSource.scale.setScalar(THREE.MathUtils.lerp(0.84, 1.0, sourceQ));
      activeSource.rotation.y = THREE.MathUtils.lerp(-0.28, 0, sourceQ);
      activeSource.visible = sourceQ > 0.015;
    }
    if (returningSource && previousSourceType > 0) {
      const home = storePositions[previousSourceType];
      returningSource.position.lerpVectors(activePosition, home, sourceQ);
      returningSource.position.y += liftArc(sourceQ);
      returningSource.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.84, sourceQ));
      returningSource.rotation.y = THREE.MathUtils.lerp(0, 0.28, sourceQ);
      returningSource.visible = sourceQ < 0.985;
    }
    for (let type = 1; type <= 3; type++) {
      const stored = storedCarriers[type];
      if (!stored) continue;
      const movingOut = type === sourceType && sourceType > 0;
      const movingHome = type === previousSourceType && previousSourceType !== sourceType;
      stored.visible = movingOut ? sourceQ < 0.018 : movingHome ? sourceQ > 0.982 : true;
    }

    const carriedSource = sourceType > 0 && activeSource ? activeSource : returningSource;
    const pickupBase = sourceType > 0
      ? storePositions[sourceType]
      : previousSourceType > 0
        ? activePosition
        : tongPark;
    const gripOffset = new THREE.Vector3(0.02, 0.28, 0.02);
    const tongPickup = pickupBase.clone().add(gripOffset);
    const tongCarry = carriedSource ? carriedSource.position.clone().add(gripOffset) : tongPickup;
    if (sourceRaw < 0.22) {
      tongs.position.lerpVectors(tongPark, tongPickup, tongApproachQ);
      tongs.position.y += Math.sin(Math.PI * tongApproachQ) * 0.42;
    } else if (sourceRaw < 0.80) {
      tongs.position.copy(tongCarry);
    } else {
      tongs.position.lerpVectors(tongCarry, tongPark, tongParkQ);
      tongs.position.y += Math.sin(Math.PI * tongParkQ) * 0.36;
    }
    const tongWork = tongApproachQ * (1 - tongParkQ);
    tongs.rotation.set(
      THREE.MathUtils.lerp(tongParkRotation.x, 0.14, tongWork),
      THREE.MathUtils.lerp(tongParkRotation.y, -0.22 + 0.14 * Math.sin(Math.PI * sourceQ), tongWork),
      THREE.MathUtils.lerp(tongParkRotation.z, 0.08 + 0.08 * Math.sin(Math.PI * sourceQ), tongWork)
    );
    const pinch = sourceRaw >= 0.18 && sourceRaw <= 0.82 ? 0.011 : 0;
    for (const j of tongJaws) {
      j.jawPad.position.y = j.side * (0.028 - pinch);
    }
    tongs.visible = true;

    const hoverPosition = new THREE.Vector3(absorberX, BENCH_Y + 1.44, beamZ);
    const positionAbsorberAlongPath = (mesh, home, q, entering) => {
      const p = entering ? q : 1 - q;
      if (p < 0.68) {
        const sub = smooth(p / 0.68);
        mesh.position.lerpVectors(home, hoverPosition, sub);
        mesh.position.y += Math.sin(Math.PI * sub) * 0.36;
        mesh.scale.set(
          THREE.MathUtils.lerp(TRAY_SCALE_XZ, 1.0, sub),
          THREE.MathUtils.lerp(TRAY_SCALE_Y, 1.0, sub),
          THREE.MathUtils.lerp(TRAY_SCALE_XZ, 1.0, sub)
        );
        mesh.rotation.y = THREE.MathUtils.lerp(-0.18, 0, sub);
      } else {
        const sub = smooth((p - 0.68) / 0.32);
        mesh.position.lerpVectors(hoverPosition, holderPosition, sub);
        mesh.scale.set(1.0, 1.0, 1.0);
        mesh.rotation.y = 0;
      }
      if (mesh.userData.edgeBadge) {
        mesh.userData.edgeBadge.visible = p > 0.55;
      }
    };

    if (currentAbsorber && currentAbsorberType > 0) {
      positionAbsorberAlongPath(currentAbsorber, absorberStorePositions[currentAbsorberType], absorberQ, true);
      currentAbsorber.visible = absorberQ > 0.012;
    }
    if (outgoingAbsorber && previousAbsorberType > 0) {
      positionAbsorberAlongPath(outgoingAbsorber, absorberStorePositions[previousAbsorberType], absorberQ, false);
      outgoingAbsorber.visible = absorberQ < 0.988;
    }
    for (let type = 1; type <= 3; type++) {
      const stored = storedAbsorbers[type];
      if (!stored) continue;
      const movingOut = type === currentAbsorberType && currentAbsorberType > 0;
      const movingHome = type === previousAbsorberType && previousAbsorberType !== currentAbsorberType;
      stored.visible = movingOut ? absorberQ < 0.014 : movingHome ? absorberQ > 0.986 : true;
    }

    const radiationOn = !!nextState.running && sourceType > 0;
    const pulseClock = nextState.nuclearPulseClock || 0;
    const speed = sourceType === 1 ? 0.50 : sourceType === 2 ? 0.78 : 0.98;
    const stopFaceX = absorberX - halfT - 0.012;

    preBeamCone.visible = radiationOn;
    postBeamCone.visible = radiationOn && currentAbsorberType > 0 && transmission > 0.04;
    if (radiationOn) {
      const shimmer = 0.88 + 0.12 * Math.sin(pulseClock * 14);
      preBeamCone.material.opacity = (sourceType === 3 ? 0.095 : 0.085) * shimmer;
      postBeamCone.material.opacity = preBeamCone.material.opacity * Math.min(1, transmission * 1.15);
    }

    for (let i = 0; i < radiationParticles.length; i++) {
      const p = radiationParticles[i];
      p.mesh.visible = radiationOn;
      if (!radiationOn) continue;

      const phase = (p.phase + pulseClock * speed) % 1;
      const passes = currentAbsorberType === 0 || p.survives;
      const endX = passes ? detectorWindowX - 0.025 : stopFaceX;
      const px = THREE.MathUtils.lerp(beamStart, endX, phase);

      let py = sourceY + p.laneY + p.spreadY * phase;
      let pz = beamZ + p.laneZ + p.spreadZ * phase;
      if (sourceType === 2) {
        const passedAbsorber = currentAbsorberType > 0 && px > absorberX;
        const wiggleAmp = passedAbsorber ? 0.045 : 0.022;
        py += Math.sin(phase * 22 + i * 1.7) * wiggleAmp;
        pz += Math.cos(phase * 17 + i * 2.3) * wiggleAmp * 0.8;
      }
      p.mesh.position.set(px, py, pz);

      const env = Math.sin(Math.PI * Math.min(0.999, phase));
      p.mesh.scale.setScalar(0.68 + env * 0.44);
      if (sourceType === 3) {
        p.mesh.rotation.set(i * 0.78 + pulseClock * 2.4, 0, 0);
      } else if (sourceType === 1) {
        p.mesh.rotation.set(phase * 4.2 + i, phase * 3.1 + i * 0.7, phase * 2.4);
      } else {
        p.mesh.rotation.set(0, 0, Math.cos(phase * 22 + i * 1.7) * 0.16);
      }
    }

    for (let i = 0; i < impactBursts.length; i++) {
      const b = impactBursts[i];
      const q = (pulseClock * 0.86 - i * 0.125 + 2) % 1;
      const visible = radiationOn && currentAbsorberType > 0 && transmission < 0.96 && q < 0.44;
      b.group.visible = visible;
      if (visible) {
        const bq = q / 0.44;
        const angle = i * goldenAngle;
        const r = 0.03 + (i % 3) * 0.04;
        b.group.position.set(
          absorberX - halfT - 0.016,
          sourceY + Math.sin(angle) * r,
          beamZ + Math.cos(angle) * r
        );
        b.ring.scale.setScalar(0.45 + bq * 2.0);
        b.ringMat.opacity = (1 - bq) * 0.85;
        b.flash.scale.setScalar(1.1 - bq * 0.7);
        b.flashMat.opacity = Math.max(0, (1 - bq * 1.8) * 0.75);
      }
    }

    const pulseWave = radiationOn ? Math.max(0, Math.sin(pulseClock * (16 + transmission * 24))) : 0;
    const effectivePulse = radiationOn ? (transmission > 0.05 ? 0.35 + 0.65 * pulseWave : 0.18 * pulseWave) : 0;
    beamGlowLight.color.setHex(beamColourHex);
    beamGlowLight.intensity = radiationOn ? 1.2 + 0.35 * Math.sin(pulseClock * 15) : 0;
    detectorFlashMat.opacity = radiationOn && transmission > 0.02 ? effectivePulse * 0.44 : 0;
    detectorFlash.scale.setScalar(0.85 + effectivePulse * 0.25);

    pulseLedMat.emissiveIntensity = radiationOn ? 1.3 + effectivePulse * 3.4 : 0.08;
    pulseLedMat.color.setHex(radiationOn ? 0xffd244 : 0x4b6268);
    pulseHaloMat.opacity = radiationOn ? 0.24 + effectivePulse * 0.42 : 0;
    pulseHalo.scale.setScalar(0.85 + effectivePulse * 0.35);

    paintScalerDisplay(nextState.nuclearCount, nextState.nuclearTimer, radiationOn, sourceType, currentAbsorberType);
  };

  update(state, 0);

  renderer.dynamic.push({
    kind: 'nuclearRadiation',
    update
  });

  Object.assign(g.userData, {
    nuclearRadiationRig: true,
    fixedSourceDetectorDistance: true,
    visibleOpticalRail: false,
    visibleDistanceScale: false,
    shieldedSourceStore: true,
    storeLidOpensBeforePickup: true,
    sealedSourceCarriers: 3,
    remoteTongs: true,
    tongsVisibleBeforePickup: true,
    gammaRayRepresentation: 'luminous green sinusoidal wave packets',
    gmTubeMicaWindowFacingSource: true,
    counterClearOfGmTube: true,
    counterScale: 0.82,
    counterYawDegrees: -17.2,
    distinctAbsorberSamples: ['paper 0.10 mm', 'aluminium 3 mm', 'lead 10 mm'],
    educationalRadiationTracksNotVisibleInReality: true
  });

  return g;
}
