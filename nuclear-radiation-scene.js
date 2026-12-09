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
    grad.addColorStop(0.0, '#f7fcff');
    grad.addColorStop(0.24, '#e5f0f4');
    grad.addColorStop(0.47, '#c7d9e0');
    grad.addColorStop(0.51, '#6f97a8');
    grad.addColorStop(0.68, '#285a70');
    grad.addColorStop(1.0, '#123140');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Overhead lab strip light softboxes for crisp specular highlights on metals.
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(28, 12, 76, 16);
    ctx.fillRect(148, 14, 72, 14);
    ctx.fillStyle = 'rgba(255,250,240,0.65)';
    ctx.fillRect(10, 34, 48, 18);
    ctx.fillStyle = 'rgba(210,242,255,0.58)';
    ctx.fillRect(192, 30, 52, 20);
  });

  const brushedMetal = cachedCanvas('brushedMetal', 256, 256, (ctx, w, h) => {
    const rnd = seededRandom(19403);
    ctx.fillStyle = '#d3dbde';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const shade = 198 + Math.floor((rnd() - 0.5) * 34);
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
    ctx.fillStyle = '#68737b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const light = rnd() > 0.48;
      ctx.fillStyle = light ? `rgba(164,176,184,${0.06 + rnd() * 0.14})` : `rgba(42,50,56,${0.08 + rnd() * 0.16})`;
      const r = 1.2 + rnd() * 5.2;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, r * (0.8 + rnd() * 0.7), r * (0.7 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle machined/oxidized streaks typical of dense school lead shielding.
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = `rgba(182,192,198,${0.04 + rnd() * 0.08})`;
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
    ctx.fillStyle = '#fbf7ec';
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
  // Yellow warning disc / triangle plate backing
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.stroke();

  // Three standard 60-degree trefoil blades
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
  // Central dot
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundedBox(w, h, d, r = 0.035, smooth = 4) {
  const rad = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const shape = new THREE.Shape(), hw = w / 2 - rad, hh = h / 2 - rad;
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh);
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh);
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, d - rad * 2),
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

function cyl(rTop, rBot, h, mat, segs = 40) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
}

function addRubberFeet(parent, xs, zs, footR = 0.055, footH = 0.035, mat) {
  for (const x of xs) {
    for (const z of zs) {
      const foot = cyl(footR * 0.88, footR, footH, mat, 20);
      foot.position.set(x, footH / 2, z);
      parent.add(foot);
    }
  }
}

function addBoltHead(parent, x, y, z, mat, r = 0.016, axis = 'z') {
  const head = cyl(r, r, r * 0.7, mat, 12);
  if (axis === 'z') head.rotation.x = Math.PI / 2;
  else if (axis === 'x') head.rotation.z = Math.PI / 2;
  head.position.set(x, y, z);
  parent.add(head);
  return head;
}

function addKnurledThumbscrew(parent, x, y, z, axis, length, brassMat, steelMat) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  if (axis === 'x') grp.rotation.z = -Math.PI / 2;
  else if (axis === '-x') grp.rotation.z = Math.PI / 2;
  else if (axis === 'z') grp.rotation.x = Math.PI / 2;
  else if (axis === '-z') grp.rotation.x = -Math.PI / 2;
  const shaft = cyl(0.022, 0.022, length, steelMat, 18);
  shaft.position.y = length * 0.5;
  grp.add(shaft);
  const collar = cyl(0.036, 0.036, 0.024, brassMat, 20);
  collar.position.y = length * 0.72;
  grp.add(collar);
  const knob = cyl(0.056, 0.056, 0.052, brassMat, 24);
  knob.position.y = length + 0.015;
  grp.add(knob);
  // Subtle knurling ridges around the brass head
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.044, 0.012), brassMat);
    rib.position.set(Math.cos(a) * 0.054, length + 0.015, Math.sin(a) * 0.054);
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

function makeWrapLabelCanvas(title, subtitle, accent = '#f2c328') {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f333d';
  ctx.fillRect(0, 0, 768, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 768, 22);
  ctx.fillRect(0, 234, 768, 22);
  drawRadiationTrefoil(ctx, 118, 128, 62, '#182126', accent);
  ctx.fillStyle = '#f2f7f8';
  ctx.font = '800 54px Inter, -apple-system, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 212, 98);
  ctx.fillStyle = '#9ac6d0';
  ctx.font = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(subtitle, 212, 162);
  return canvas;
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

  // Calibrated PBR material library with studio reflections so dark lab housings
  // preserve crisp edge highlights and never crush to flat black.
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4dde1, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.008,
    metalness: 0.84, roughness: 0.22, clearcoat: 0.28, clearcoatRoughness: 0.2,
    envMap: envTex, envMapIntensity: 1.15
  });
  const polishedSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2eaed, metalness: 0.90, roughness: 0.14, clearcoat: 0.42,
    envMap: envTex, envMapIntensity: 1.25
  });
  const slateEnamelMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4d58, bumpMap: enamelTex, bumpScale: 0.012,
    metalness: 0.24, roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.35,
    envMap: envTex, envMapIntensity: 0.85
  });
  const darkAnodizedMat = new THREE.MeshPhysicalMaterial({
    color: 0x263740, metalness: 0.34, roughness: 0.34, clearcoat: 0.22,
    envMap: envTex, envMapIntensity: 0.8
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1e282d, roughness: 0.82, metalness: 0.04
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9ad4a, metalness: 0.86, roughness: 0.22, clearcoat: 0.34, clearcoatRoughness: 0.18,
    envMap: envTex, envMapIntensity: 1.2
  });
  const castLeadMat = new THREE.MeshPhysicalMaterial({
    color: 0x748088, map: leadTex, bumpMap: leadTex, bumpScale: 0.022,
    metalness: 0.56, roughness: 0.54, clearcoat: 0.06,
    envMap: envTex, envMapIntensity: 0.85
  });
  const darkLeadMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c676f, map: leadTex, bumpMap: leadTex, bumpScale: 0.024,
    metalness: 0.52, roughness: 0.58,
    envMap: envTex, envMapIntensity: 0.78
  });
  const navyInstrumentMat = new THREE.MeshPhysicalMaterial({
    color: 0x214156, metalness: 0.22, roughness: 0.28, clearcoat: 0.48, clearcoatRoughness: 0.18,
    envMap: envTex, envMapIntensity: 0.95
  });
  const ivoryFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xecf2f0, roughness: 0.30, metalness: 0.05, clearcoat: 0.28, clearcoatRoughness: 0.25,
    envMap: envTex, envMapIntensity: 0.5
  });
  const oakTrayMat = new THREE.MeshPhysicalMaterial({
    color: 0xdab281, map: oakTex, bumpMap: oakTex, bumpScale: 0.01,
    roughness: 0.44, metalness: 0.02, clearcoat: 0.24, clearcoatRoughness: 0.34,
    envMap: envTex, envMapIntensity: 0.45
  });
  const safetyYellowMat = new THREE.MeshPhysicalMaterial({
    color: 0xefc028, roughness: 0.34, metalness: 0.12, clearcoat: 0.3,
    envMap: envTex, envMapIntensity: 0.65
  });
  const feltMat = new THREE.MeshStandardMaterial({ color: 0x1a262c, roughness: 0.96, metalness: 0.02 });
  const apertureVoidMat = new THREE.MeshStandardMaterial({ color: 0x0c1418, roughness: 0.92, metalness: 0.05 });

  const addContactShadow = (x, z, w, d, opacity = 0.75) => {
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

  // Dedicated studio fill & catchlights local to the nuclear bench.
  const frontFill = new THREE.PointLight(0xfff7ea, 1.45, 12, 1.45);
  frontFill.position.set(-1.1, 2.55, 3.35);
  g.add(frontFill);
  const rightCatch = new THREE.PointLight(0xd9f4ff, 1.05, 11, 1.45);
  rightCatch.position.set(2.65, 2.35, 1.95);
  g.add(rightCatch);

  // Core fixed beam geometry (open bench beneath, no optical rail or scale).
  const sourceX = -1.72, sourceY = 0.90, beamZ = -0.10, absorberX = -0.26, detectorWindowX = 0.78;
  const sourceColours = [0x60747c, 0xe85844, 0x32a0df, 0xebb628];
  const sourceHexStrings = ['#60747c', '#c93c2b', '#1b7db8', '#b88308'];
  const sourceSymbols = ['—', 'α', 'β', 'γ'];
  const sourceNames = ['EMPTY', 'Am-241', 'Sr-90', 'Co-60'];

  const beamGlowLight = new THREE.PointLight(0xffcf3d, 0, 2.4, 1.8);
  beamGlowLight.position.set(sourceX + 0.56, sourceY, beamZ);
  g.add(beamGlowLight);
  const detectorGlowLight = new THREE.PointLight(0x78ffe2, 0, 1.6, 2.0);
  detectorGlowLight.position.set(detectorWindowX - 0.06, sourceY, beamZ);
  g.add(detectorGlowLight);

  // =========================================================================
  // 1. LEAD-LINED SHIELDED SOURCE STORE (Far left, completely unobstructed)
  // =========================================================================
  const storeX = -3.16, storeZ = -0.34;
  const store = new THREE.Group();
  store.name = 'lead-lined-shielded-store';
  store.position.set(storeX, BENCH_Y, storeZ);
  g.add(store);
  addContactShadow(storeX, storeZ, 1.42, 2.12, 0.85);

  addRubberFeet(store, [-0.42, 0.42], [-0.74, 0.74], 0.06, 0.036, rubberMat);
  const storeSkid = new THREE.Mesh(roundedBox(1.08, 0.055, 1.78, 0.022, 3), darkAnodizedMat);
  storeSkid.position.y = 0.062;
  store.add(storeSkid);

  // Outer hammered-enamel vault walls built as a true hollow enclosure so the
  // open lead-lined storage wells sit authentically inside the box.
  const storeBottom = new THREE.Mesh(roundedBox(1.04, 0.34, 1.74, 0.04, 4), slateEnamelMat);
  storeBottom.position.y = 0.25;
  store.add(storeBottom);
  const wallH = 0.46, wallY = 0.58;
  const leftWall = new THREE.Mesh(roundedBox(0.15, wallH, 1.74, 0.028, 3), slateEnamelMat);
  leftWall.position.set(-0.445, wallY, 0);
  store.add(leftWall);
  const rightWall = new THREE.Mesh(roundedBox(0.15, wallH, 1.74, 0.028, 3), slateEnamelMat);
  rightWall.position.set(0.445, wallY, 0);
  store.add(rightWall);
  const frontWall = new THREE.Mesh(roundedBox(0.78, wallH, 0.16, 0.025, 3), slateEnamelMat);
  frontWall.position.set(0, wallY, 0.79);
  store.add(frontWall);
  const backWall = new THREE.Mesh(roundedBox(0.78, wallH, 0.16, 0.025, 3), slateEnamelMat);
  backWall.position.set(0, wallY, -0.79);
  store.add(backWall);

  // Brushed-steel vertical corner edge bumper trims
  for (const cx of [-0.505, 0.505]) {
    for (const cz of [-0.855, 0.855]) {
      const bumper = new THREE.Mesh(roundedBox(0.052, 0.72, 0.052, 0.014, 2), steelMat);
      bumper.position.set(cx, 0.44, cz);
      store.add(bumper);
    }
  }

  // Visible heavy cast-lead inner rim & three recessed colour-ringed storage wells
  const leadRimL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.085, 1.48), castLeadMat);
  leadRimL.position.set(-0.34, 0.765, 0);
  store.add(leadRimL);
  const leadRimR = leadRimL.clone();
  leadRimR.position.x = 0.34;
  store.add(leadRimR);
  const leadRimF = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.085, 0.08), castLeadMat);
  leadRimF.position.set(0, 0.765, 0.68);
  store.add(leadRimF);
  const leadRimB = leadRimF.clone();
  leadRimB.position.z = -0.68;
  store.add(leadRimB);

  const cavityFloor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 1.38), feltMat);
  cavityFloor.position.set(0, 0.43, 0);
  store.add(cavityFloor);

  const wellZs = [-0.46, 0, 0.46];
  for (let i = 0; i < 3; i++) {
    const wellCollar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 10, 32), new THREE.MeshStandardMaterial({
      color: sourceColours[i + 1], roughness: 0.45, metalness: 0.25
    }));
    wellCollar.rotation.x = Math.PI / 2;
    wellCollar.position.set(0, 0.455, wellZs[i]);
    store.add(wellCollar);
  }

  // Front toggle-clasp latch hardware
  const latchBase = new THREE.Mesh(roundedBox(0.18, 0.13, 0.045, 0.01, 2), steelMat);
  latchBase.position.set(0, 0.69, 0.885);
  store.add(latchBase);
  const latchLoop = new THREE.Group();
  latchLoop.position.set(0, 0.72, 0.905);
  const claspBar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 20, Math.PI), polishedSteelMat);
  claspBar.position.y = 0.05;
  latchLoop.add(claspBar);
  store.add(latchLoop);

  // Framed front hazard nameplate (zero occlusion!)
  const plateFrame = new THREE.Mesh(roundedBox(0.90, 0.37, 0.026, 0.012, 2), darkAnodizedMat);
  plateFrame.position.set(0, 0.35, 0.878);
  store.add(plateFrame);
  const storeLabel = makeSpecPlaque('SHIELDED STORE', 'LEAD-LINED · SEALED SOURCES', 0.86, 0.33, {
    bg: '#24333b', border: '#f0be25', titleColor: '#f6cb38', subColor: '#c9d9df', trefoil: true, rivets: true
  }, maxAniso);
  storeLabel.position.set(0, 0.35, 0.896);
  store.add(storeLabel);

  // Hinged heavy lead-lined lid on right edge (+X)
  const storeLidHinge = new THREE.Group();
  storeLidHinge.position.set(0.52, 0.81, 0);
  store.add(storeLidHinge);

  for (const hz of [-0.52, 0.52]) {
    const knuckle = cyl(0.036, 0.036, 0.19, brassMat, 20);
    knuckle.rotation.x = Math.PI / 2;
    knuckle.position.set(0.01, 0.0, hz);
    storeLidHinge.add(knuckle);
  }
  const lidOuter = new THREE.Mesh(roundedBox(1.08, 0.125, 1.78, 0.036, 4), slateEnamelMat);
  lidOuter.position.set(-0.52, 0.065, 0);
  storeLidHinge.add(lidOuter);
  const lidLeadPlug = new THREE.Mesh(roundedBox(0.68, 0.045, 1.38, 0.014, 2), castLeadMat);
  lidLeadPlug.position.set(-0.52, -0.012, 0);
  storeLidHinge.add(lidLeadPlug);
  const lidCatch = new THREE.Mesh(roundedBox(0.14, 0.055, 0.045, 0.008, 2), steelMat);
  lidCatch.position.set(-0.52, 0.055, 0.895);
  storeLidHinge.add(lidCatch);

  // Brushed steel U-handle on top of lid
  for (const hz of [-0.30, 0.30]) {
    const foot = cyl(0.036, 0.042, 0.035, darkAnodizedMat, 18);
    foot.position.set(-0.52, 0.14, hz);
    storeLidHinge.add(foot);
    const leg = cyl(0.019, 0.019, 0.10, polishedSteelMat, 16);
    leg.position.set(-0.52, 0.19, hz);
    storeLidHinge.add(leg);
  }
  const handleGrip = cyl(0.022, 0.022, 0.64, polishedSteelMat, 20);
  handleGrip.rotation.x = Math.PI / 2;
  handleGrip.position.set(-0.52, 0.24, 0);
  storeLidHinge.add(handleGrip);

  // Caution emblem on top of lid
  const lidTopBadge = makeSpecPlaque('IONISING RADIATION', 'KEEP CLOSED · USE TONGS', 0.78, 0.28, {
    bg: '#f2c328', border: '#1d262b', titleColor: '#182126', subColor: '#2c3940', trefoil: true, rivets: false
  }, maxAniso);
  lidTopBadge.rotation.x = -Math.PI / 2;
  lidTopBadge.position.set(-0.52, 0.132, 0.56);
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
    const colourMat = new THREE.MeshPhysicalMaterial({
      color: sourceColours[type],
      metalness: 0.42,
      roughness: 0.28,
      clearcoat: 0.45,
      envMap: envTex,
      envMapIntensity: 0.95
    });

    // Cylindrical machined steel sealed cup aligned along +X (emission axis)
    const body = cyl(0.155, 0.155, 0.25, steelMat, 36);
    body.rotation.z = Math.PI / 2;
    carrier.add(body);

    // Anodized colour-coded isotope band around the cylinder
    const band = cyl(0.162, 0.162, 0.125, colourMat, 36);
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.02;
    carrier.add(band);

    // Rear chamfered cap
    const rearCap = cyl(0.132, 0.155, 0.04, darkAnodizedMat, 32);
    rearCap.rotation.z = Math.PI / 2;
    rearCap.position.x = -0.145;
    carrier.add(rearCap);

    // Front recessed sealed-foil emission window (+X)
    const frontCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 10, 32), darkAnodizedMat);
    frontCollar.rotation.y = Math.PI / 2;
    frontCollar.position.x = 0.125;
    carrier.add(frontCollar);
    const activeFoil = cyl(0.118, 0.118, 0.015, new THREE.MeshStandardMaterial({
      color: sourceColours[type], emissive: sourceColours[type], emissiveIntensity: 0.22,
      metalness: 0.65, roughness: 0.35
    }), 32);
    activeFoil.rotation.z = Math.PI / 2;
    activeFoil.position.x = 0.12;
    carrier.add(activeFoil);

    // Top vertical brass handling peg + knurled collar + lifting loop (gripped by tongs)
    const pegBase = cyl(0.052, 0.062, 0.038, brassMat, 20);
    pegBase.position.y = 0.165;
    carrier.add(pegBase);
    const pegStem = cyl(0.026, 0.026, 0.085, brassMat, 18);
    pegStem.position.y = 0.22;
    carrier.add(pegStem);
    const liftingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 10, 24), brassMat);
    liftingLoop.position.y = 0.285;
    carrier.add(liftingLoop);

    // Camera-facing (+Z) crisp isotope identification badge
    const badgeBack = new THREE.Mesh(roundedBox(0.24, 0.155, 0.018, 0.008, 2), darkAnodizedMat);
    badgeBack.position.set(-0.01, 0.0, 0.165);
    carrier.add(badgeBack);
    const badgeFace = makeSpecPlaque(`${sourceSymbols[type]} ${sourceNames[type]}`, 'SEALED', 0.225, 0.14, {
      bg: '#fffdf7', border: sourceHexStrings[type], titleColor: sourceHexStrings[type], subColor: '#3a4f59', rivets: false
    }, maxAniso);
    badgeFace.position.set(-0.01, 0.0, 0.178);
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
  //    Parked cleanly in front of the shielded store so store label is 100% clear!
  // =========================================================================
  const cradleX = -2.86, cradleZ = 1.12;
  const cradle = new THREE.Group();
  cradle.name = 'tongs-rest-cradle';
  cradle.position.set(cradleX, BENCH_Y, cradleZ);
  g.add(cradle);
  addContactShadow(cradleX, cradleZ, 1.62, 0.50, 0.65);

  const cradleBase = new THREE.Mesh(roundedBox(1.44, 0.044, 0.32, 0.016, 3), darkAnodizedMat);
  cradleBase.position.y = 0.022;
  cradle.add(cradleBase);
  for (const sx of [-0.46, 0.44]) {
    const pillar = new THREE.Mesh(roundedBox(0.065, 0.095, 0.22, 0.014, 2), slateEnamelMat);
    pillar.position.set(sx, 0.08, 0);
    cradle.add(pillar);
    // U-notch yellow safety rest horns
    for (const sz of [-0.072, 0.072]) {
      const horn = new THREE.Mesh(roundedBox(0.056, 0.072, 0.036, 0.01, 2), safetyYellowMat);
      horn.position.set(sx, 0.145, sz);
      cradle.add(horn);
    }
  }
  const tongsPlaque = makeSpecPlaque('HANDLING TONGS', null, 0.72, 0.13, {
    bg: '#24343c', border: '#efc028', titleColor: '#f6cb38', rivets: false
  }, maxAniso);
  tongsPlaque.position.set(0, 0.048, 0.168);
  tongsPlaque.rotation.x = -0.32;
  cradle.add(tongsPlaque);

  // Long-handled laboratory forceps (local origin = jaw gripping point)
  const tongs = new THREE.Group();
  tongs.name = 'long-handled-tongs';
  const tongGripMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4b57, roughness: 0.48, metalness: 0.08, clearcoat: 0.22,
    envMap: envTex, envMapIntensity: 0.5
  });
  const tongJaws = [];
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, side * 0.026, 0),
      new THREE.Vector3(0.14, side * 0.042, 0),
      new THREE.Vector3(0.42, side * 0.058, 0),
      new THREE.Vector3(0.95, side * 0.092, 0),
      new THREE.Vector3(1.36, side * 0.066, 0),
      new THREE.Vector3(1.48, side * 0.024, 0)
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 36, 0.018, 12, false), polishedSteelMat);
    tongs.add(arm);

    // Concave rubber-tipped gripping jaw pad at x = 0..0.12
    const jawPad = new THREE.Mesh(roundedBox(0.11, 0.032, 0.062, 0.01, 2), rubberMat);
    jawPad.position.set(0.03, side * 0.028, 0);
    tongs.add(jawPad);
    tongJaws.push({ arm, jawPad, side });

    // Ergonomic insulated grip sleeve along the handle rear
    const sleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, side * 0.086, 0),
      new THREE.Vector3(1.06, side * 0.092, 0),
      new THREE.Vector3(1.28, side * 0.078, 0)
    ]);
    const sleeve = new THREE.Mesh(new THREE.TubeGeometry(sleeveCurve, 18, 0.033, 12, false), tongGripMat);
    tongs.add(sleeve);

    // Finger-grip serration rings on handle sleeve
    for (let k = 0; k < 4; k++) {
      const t = 0.16 + k * 0.22;
      const p = sleeveCurve.getPoint(t);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0055, 6, 16), darkAnodizedMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(p);
      tongs.add(ring);
    }
  }
  // Curved spring-steel tail U-bend joining both arms
  const tailLoop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.018, 10, 20, Math.PI), polishedSteelMat);
  tailLoop.position.set(1.47, 0, 0);
  tailLoop.rotation.z = -Math.PI / 2;
  tongs.add(tailLoop);

  const tongPark = new THREE.Vector3(cradleX - 0.66, BENCH_Y + 0.155, cradleZ);
  const tongParkRotation = new THREE.Euler(Math.PI / 2 - 0.14, 0.08, 0.02);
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
  addContactShadow(sourceX + 0.06, beamZ, 1.32, 1.06, 0.80);

  addRubberFeet(sourceHolder, [-0.40, 0.48], [-0.32, 0.32], 0.052, 0.032, rubberMat);
  const shBase = new THREE.Mesh(roundedBox(1.04, 0.125, 0.82, 0.038, 4), slateEnamelMat);
  shBase.position.set(0.04, 0.095, 0);
  sourceHolder.add(shBase);
  const shBaseTop = new THREE.Mesh(roundedBox(0.92, 0.028, 0.70, 0.012, 2), darkAnodizedMat);
  shBaseTop.position.set(0.04, 0.168, 0);
  sourceHolder.add(shBaseTop);
  for (const bx of [-0.34, 0.42]) {
    for (const bz of [-0.27, 0.27]) addBoltHead(sourceHolder, bx, 0.184, bz, polishedSteelMat, 0.018, 'y');
  }

  // Rear vertical pedestal rising cleanly into the open U-saddle carrier cradle
  const saddleCenterY = sourceY - BENCH_Y; // 0.80 above bench
  const rearPedestal = new THREE.Mesh(roundedBox(0.32, saddleCenterY - 0.24, 0.36, 0.03, 3), slateEnamelMat);
  rearPedestal.position.set(-0.04, 0.18 + (saddleCenterY - 0.24) / 2, 0);
  sourceHolder.add(rearPedestal);

  // Open U-shaped carrier cradle (holds the cylindrical sealed source cleanly)
  const cradleFloor = new THREE.Mesh(roundedBox(0.34, 0.065, 0.40, 0.018, 3), darkAnodizedMat);
  cradleFloor.position.set(-0.04, saddleCenterY - 0.175, 0);
  sourceHolder.add(cradleFloor);
  for (const sz of [-0.185, 0.185]) {
    const cheek = new THREE.Mesh(roundedBox(0.30, 0.22, 0.048, 0.012, 2), steelMat);
    cheek.position.set(-0.04, saddleCenterY - 0.07, sz);
    sourceHolder.add(cheek);
  }
  const rearStop = new THREE.Mesh(roundedBox(0.055, 0.32, 0.38, 0.014, 2), darkAnodizedMat);
  rearStop.position.set(-0.20, saddleCenterY - 0.02, 0);
  sourceHolder.add(rearStop);
  // Brass clamping thumbscrew at the back of the carrier cradle
  addKnurledThumbscrew(sourceHolder, -0.22, saddleCenterY + 0.02, 0, '-x', 0.14, brassMat, polishedSteelMat);

  // Forward pedestal & heavy cast-lead cylindrical collimator nozzle
  const colPedestal = new THREE.Mesh(roundedBox(0.28, saddleCenterY - 0.28, 0.34, 0.028, 3), slateEnamelMat);
  colPedestal.position.set(0.31, 0.18 + (saddleCenterY - 0.28) / 2, 0);
  sourceHolder.add(colPedestal);

  const collimatorBarrel = cyl(0.245, 0.245, 0.34, castLeadMat, 48);
  collimatorBarrel.rotation.z = Math.PI / 2;
  collimatorBarrel.position.set(0.33, saddleCenterY, 0);
  sourceHolder.add(collimatorBarrel);

  // Machined steel front collar & safety accent ring on collimator
  const colFrontRing = cyl(0.258, 0.258, 0.055, steelMat, 48);
  colFrontRing.rotation.z = Math.PI / 2;
  colFrontRing.position.set(0.475, saddleCenterY, 0);
  sourceHolder.add(colFrontRing);
  const colStripe = cyl(0.251, 0.251, 0.028, safetyYellowMat, 48);
  colStripe.rotation.z = Math.PI / 2;
  colStripe.position.set(0.39, saddleCenterY, 0);
  sourceHolder.add(colStripe);
  const colBezel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 12, 36), darkAnodizedMat);
  colBezel.rotation.y = Math.PI / 2;
  colBezel.position.set(0.50, saddleCenterY, 0);
  sourceHolder.add(colBezel);
  const colAperture = cyl(0.095, 0.095, 0.03, apertureVoidMat, 36);
  colAperture.rotation.z = Math.PI / 2;
  colAperture.position.set(0.494, saddleCenterY, 0);
  sourceHolder.add(colAperture);

  // Integrated angled plaque on the front bevel of the source holder base
  const shPlaqueMount = new THREE.Mesh(roundedBox(0.72, 0.23, 0.03, 0.008, 2), darkAnodizedMat);
  shPlaqueMount.position.set(0.04, 0.135, 0.425);
  shPlaqueMount.rotation.x = -0.34;
  sourceHolder.add(shPlaqueMount);
  const sourceHolderLabel = makeSpecPlaque('SOURCE', 'fixed carrier slot', 0.68, 0.20, {
    bg: '#f8faf8', border: '#cf9710', titleColor: '#9c6f00', subColor: '#3f5660', rivets: false
  }, maxAniso);
  sourceHolderLabel.position.set(0.04, 0.142, 0.445);
  sourceHolderLabel.rotation.x = -0.34;
  sourceHolder.add(sourceHolderLabel);

  // =========================================================================
  // 5. CONTINUOUS GROUNDED ABSORBER HOLDER (ZERO floating blocks!)
  // =========================================================================
  const absorberHolder = new THREE.Group();
  absorberHolder.name = 'fixed-absorber-holder';
  absorberHolder.position.set(absorberX, BENCH_Y, beamZ);
  g.add(absorberHolder);
  addContactShadow(absorberX, beamZ, 0.86, 1.38, 0.78);

  addRubberFeet(absorberHolder, [-0.20, 0.20], [-0.46, 0.46], 0.048, 0.03, rubberMat);
  const ahBase = new THREE.Mesh(roundedBox(0.56, 0.11, 1.14, 0.032, 4), slateEnamelMat);
  ahBase.position.y = 0.085;
  absorberHolder.add(ahBase);

  // Recessed bottom satin-brass alignment channel bed between the two towers
  const ahChannelBed = new THREE.Mesh(roundedBox(0.32, 0.032, 0.86, 0.008, 2), brassMat);
  ahChannelBed.position.y = 0.148;
  absorberHolder.add(ahChannelBed);
  for (const sx of [-0.145, 0.145]) {
    const bedLip = new THREE.Mesh(roundedBox(0.042, 0.055, 0.86, 0.008, 2), darkAnodizedMat);
    bedLip.position.set(sx, 0.168, 0);
    absorberHolder.add(bedLip);
  }

  // Twin CONTINUOUS vertical slotted guide towers from base (y=0.14) to top (y=1.34)
  const towerHeight = 1.20;
  for (const side of [-1, 1]) {
    const tz = side * 0.445;
    const tower = new THREE.Group();
    tower.position.set(0, 0.14, tz);

    // Flanged steel foot collar bolted solidly into the base
    const footFlange = new THREE.Mesh(roundedBox(0.34, 0.06, 0.22, 0.014, 2), darkAnodizedMat);
    footFlange.position.y = 0.03;
    tower.add(footFlange);

    // Continuous back spine of the U-channel upright
    const spine = new THREE.Mesh(roundedBox(0.28, towerHeight, 0.068, 0.016, 3), slateEnamelMat);
    spine.position.set(0, towerHeight * 0.5, side * 0.045);
    tower.add(spine);

    // Twin continuous brushed-steel & satin-brass side guide cheeks forming the slide groove
    for (const gx of [-0.132, 0.132]) {
      const cheek = new THREE.Mesh(roundedBox(0.044, towerHeight - 0.04, 0.14, 0.01, 2), steelMat);
      cheek.position.set(gx, towerHeight * 0.5, -side * 0.006);
      tower.add(cheek);
      const brassRail = new THREE.Mesh(new THREE.BoxGeometry(0.014, towerHeight - 0.08, 0.115), brassMat);
      brassRail.position.set(gx - Math.sign(gx) * 0.022, towerHeight * 0.5, -side * 0.012);
      tower.add(brassRail);
    }

    // Beveled brass top cap with flared lead-in funnel
    const cap = new THREE.Mesh(roundedBox(0.32, 0.075, 0.18, 0.018, 3), brassMat);
    cap.position.set(0, towerHeight + 0.032, 0.01 * side);
    tower.add(cap);

    // Machined brass clamping thumbscrew near the top outer face
    addKnurledThumbscrew(tower, 0, towerHeight - 0.14, side * 0.085, side > 0 ? 'z' : '-z', 0.095, brassMat, polishedSteelMat);
    absorberHolder.add(tower);
  }

  // Integrated slanted plaque on the front foot of the absorber holder base
  const ahPlaqueMount = new THREE.Mesh(roundedBox(0.74, 0.22, 0.028, 0.008, 2), darkAnodizedMat);
  ahPlaqueMount.position.set(0, 0.118, 0.59);
  ahPlaqueMount.rotation.x = -0.38;
  absorberHolder.add(ahPlaqueMount);
  const holderLabel = makeSpecPlaque('ABSORBER', 'removable sample', 0.70, 0.19, {
    bg: '#f7fbfa', border: '#0f8c7e', titleColor: '#0b7368', subColor: '#3f5860', rivets: false
  }, maxAniso);
  holderLabel.position.set(0, 0.125, 0.61);
  holderLabel.rotation.x = -0.38;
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
  const paperMat = new THREE.MeshPhysicalMaterial({
    color: 0xfdf9ee, map: paperTex, bumpMap: paperTex, bumpScale: 0.006,
    roughness: 0.90, metalness: 0.0, clearcoat: 0.02
  });
  const aluminiumMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce4e8, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.012,
    metalness: 0.86, roughness: 0.20, clearcoat: 0.34, clearcoatRoughness: 0.16,
    envMap: envTex, envMapIntensity: 1.25
  });

  const absorberPlate = type => {
    const plate = new THREE.Group();
    const t = absorberThickness[type];
    const plateH = 1.08, plateW = 0.79;

    if (type === 1) {
      // Paper 0.10 mm: slim precision anodized slide frame around fibrous cartridge paper
      const sheet = new THREE.Mesh(roundedBox(0.016, plateH - 0.08, plateW - 0.08, 0.004, 2), paperMat);
      sheet.position.y = plateH * 0.5 + 0.02;
      plate.add(sheet);

      const frameT = 0.032, barW = 0.044;
      const topBar = new THREE.Mesh(roundedBox(frameT, barW, plateW + 0.02, 0.008, 2), slateEnamelMat);
      topBar.position.y = plateH + 0.01;
      plate.add(topBar);
      const botBar = new THREE.Mesh(roundedBox(frameT + 0.01, 0.065, plateW + 0.03, 0.01, 2), darkAnodizedMat);
      botBar.position.y = 0.035;
      plate.add(botBar);
      for (const sz of [-plateW / 2 + 0.018, plateW / 2 - 0.018]) {
        const rail = new THREE.Mesh(roundedBox(frameT, plateH, 0.038, 0.008, 2), slateEnamelMat);
        rail.position.set(0, plateH * 0.5 + 0.02, sz);
        plate.add(rail);
      }
      // Brass top lifting tab
      const tab = new THREE.Mesh(roundedBox(0.024, 0.065, 0.20, 0.008, 2), brassMat);
      tab.position.y = plateH + 0.055;
      plate.add(tab);
    } else if (type === 2) {
      // Aluminium 3 mm: brushed solid metallic plate with machined bevels & bottom shoe
      const sheet = new THREE.Mesh(roundedBox(t, plateH, plateW, 0.016, 4), aluminiumMat);
      sheet.position.y = plateH * 0.5 + 0.02;
      plate.add(sheet);
      const shoe = new THREE.Mesh(roundedBox(t + 0.026, 0.068, plateW + 0.026, 0.012, 2), darkAnodizedMat);
      shoe.position.y = 0.036;
      plate.add(shoe);
      const tab = new THREE.Mesh(roundedBox(t * 0.7, 0.062, 0.22, 0.01, 2), steelMat);
      tab.position.y = plateH + 0.048;
      plate.add(tab);
    } else {
      // Lead 10 mm: unmistakable thick heavy cast-lead block with safety top trim
      const block = new THREE.Mesh(roundedBox(t, plateH, plateW, 0.026, 4), darkLeadMat);
      block.position.y = plateH * 0.5 + 0.02;
      plate.add(block);
      const shoe = new THREE.Mesh(roundedBox(t + 0.024, 0.072, plateW + 0.024, 0.014, 2), darkAnodizedMat);
      shoe.position.y = 0.038;
      plate.add(shoe);
      // Hazard-gold safety edge stripe near top of heavy lead slab
      const stripe = new THREE.Mesh(roundedBox(t + 0.006, 0.055, plateW + 0.006, 0.008, 2), safetyYellowMat);
      stripe.position.y = plateH - 0.03;
      plate.add(stripe);
      // Top steel lifting handle bar
      const tab = new THREE.Mesh(roundedBox(0.06, 0.068, 0.24, 0.012, 2), darkAnodizedMat);
      tab.position.y = plateH + 0.05;
      plate.add(tab);
    }

    // Subtle compact top edge identification tag on +Z side (only shown cleanly at full size in beam holder)
    const edgeBadge = makeSpecPlaque(absorberNames[type][0], absorberNames[type][1], 0.58, 0.19, type === 1
      ? { bg: '#fffdf7', border: '#8a7452', titleColor: '#695638', subColor: '#5c5243', rivets: false }
      : type === 2
        ? { bg: '#f4f8fa', border: '#466a78', titleColor: '#284a57', subColor: '#486470', rivets: false }
        : { bg: '#27343b', border: '#efc028', titleColor: '#f5c938', subColor: '#cddae0', rivets: false }, maxAniso);
    edgeBadge.position.set(0, plateH + 0.16, 0.04);
    plate.add(edgeBadge);
    plate.userData.edgeBadge = edgeBadge;

    Object.assign(plate.userData, {
      absorberSample: absorberNames[type][0],
      thickness: absorberNames[type][1]
    });
    return plate;
  };

  // Crafted low-profile oak specimen tray in foreground (z = 1.54 -> ZERO occlusion of beam or holder!)
  const trayX = -0.14, trayZ = 1.56;
  const tray = new THREE.Group();
  tray.name = 'absorber-specimen-tray';
  tray.position.set(trayX, BENCH_Y, trayZ);
  g.add(tray);
  addContactShadow(trayX, trayZ, 2.74, 0.88, 0.72);

  addRubberFeet(tray, [-1.10, 1.10], [-0.22, 0.22], 0.045, 0.026, rubberMat);
  const trayBody = new THREE.Mesh(roundedBox(2.50, 0.105, 0.62, 0.028, 4), oakTrayMat);
  trayBody.position.y = 0.075;
  tray.add(trayBody);

  // Satin-brass corner end-caps on the wooden specimen tray
  for (const ex of [-1.245, 1.245]) {
    const cap = new THREE.Mesh(roundedBox(0.032, 0.088, 0.56, 0.01, 2), brassMat);
    cap.position.set(ex, 0.075, 0);
    tray.add(cap);
  }

  // Three recessed dark-felt slot wells + front beveled specimen plaques
  const slotLocalXs = [null, -0.82, 0.0, 0.82];
  const absorberStorePositions = [
    null,
    new THREE.Vector3(trayX + slotLocalXs[1], BENCH_Y + 0.125, trayZ - 0.02),
    new THREE.Vector3(trayX + slotLocalXs[2], BENCH_Y + 0.125, trayZ - 0.02),
    new THREE.Vector3(trayX + slotLocalXs[3], BENCH_Y + 0.125, trayZ - 0.02)
  ];
  const slotWidths = [0, 0.09, 0.14, 0.24];
  for (let type = 1; type <= 3; type++) {
    const sx = slotLocalXs[type];
    const well = new THREE.Mesh(roundedBox(slotWidths[type], 0.028, 0.44, 0.008, 2), feltMat);
    well.position.set(sx, 0.122, -0.02);
    tray.add(well);

    // Neat low side retaining clips in each tray slot
    for (const dx of [-slotWidths[type] / 2 - 0.018, slotWidths[type] / 2 + 0.018]) {
      const clip = new THREE.Mesh(roundedBox(0.026, 0.085, 0.36, 0.008, 2), darkAnodizedMat);
      clip.position.set(sx + dx, 0.145, -0.02);
      tray.add(clip);
    }

    // Sloped front bezel specimen label embedded along the front edge of the tray
    const bezel = new THREE.Mesh(roundedBox(0.72, 0.20, 0.024, 0.008, 2), darkAnodizedMat);
    bezel.position.set(sx, 0.092, 0.322);
    bezel.rotation.x = -0.56;
    tray.add(bezel);

    const trayLabel = makeSpecPlaque(absorberNames[type][0], absorberNames[type][1], 0.68, 0.175, type === 1
      ? { bg: '#fffdf7', border: '#8c7450', titleColor: '#695436', subColor: '#564d40', rivets: false }
      : type === 2
        ? { bg: '#f4f8fa', border: '#4b707f', titleColor: '#274957', subColor: '#486470', rivets: false }
        : { bg: '#25333a', border: '#efc028', titleColor: '#f6cb38', subColor: '#cedce2', rivets: false }, maxAniso);
    trayLabel.position.set(sx, 0.102, 0.338);
    trayLabel.rotation.x = -0.56;
    tray.add(trayLabel);
  }

  // Stored absorbers sit compactly in their tray slots (top at y ≈ 0.62, zero overlap with beam holder behind!)
  const TRAY_SCALE = 0.45;
  const storedAbsorbers = [null];
  for (let type = 1; type <= 3; type++) {
    const plate = absorberPlate(type);
    plate.position.copy(absorberStorePositions[type]);
    plate.scale.setScalar(TRAY_SCALE);
    plate.userData.edgeBadge.visible = false; // Tray front bezel already labels each specimen cleanly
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

  // Brushed aluminium cylindrical GM housing (x = 0.80..2.18)
  const gmTubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9e2e5, map: brushedTex, bumpMap: brushedTex, bumpScale: 0.009,
    metalness: 0.85, roughness: 0.20, clearcoat: 0.36, clearcoatRoughness: 0.16,
    envMap: envTex, envMapIntensity: 1.25
  });
  const gmBody = cyl(0.215, 0.215, 1.34, gmTubeMat, 64);
  gmBody.rotation.z = Math.PI / 2;
  gmBody.position.x = 1.49;
  gm.add(gmBody);

  // Precision machined transition rings along the barrel
  for (const rx of [0.85, 2.02, 2.08, 2.14]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.0085, 8, 48), darkAnodizedMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = rx;
    gm.add(ring);
  }

  // Wrap-around technical specification band on the GM tube cylinder
  const gmBandTex = makeTexture(makeWrapLabelCanvas('GM TUBE', 'ZP1481 · EHT 420 V', '#f2c328'), { maxAniso });
  const gmBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.219, 0.219, 0.56, 48, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshStandardMaterial({ map: gmBandTex, roughness: 0.38, metalness: 0.18 })
  );
  gmBand.rotation.z = Math.PI / 2;
  gmBand.rotation.x = Math.PI / 2;
  gmBand.position.x = 1.18;
  gm.add(gmBand);

  // Front protective shroud collar + thin amber-bronze mica window + fine wire grille
  const shroudOuter = cyl(0.238, 0.228, 0.11, darkAnodizedMat, 56);
  shroudOuter.rotation.z = Math.PI / 2;
  shroudOuter.position.x = 0.815;
  gm.add(shroudOuter);
  const shroudRim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 12, 48), steelMat);
  shroudRim.rotation.y = Math.PI / 2;
  shroudRim.position.x = 0.765;
  gm.add(shroudRim);

  const micaMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8b56b, metalness: 0.20, roughness: 0.18,
    clearcoat: 0.85, clearcoatRoughness: 0.12, transparent: true, opacity: 0.92,
    envMap: envTex, envMapIntensity: 1.15
  });
  const micaWindow = cyl(0.198, 0.198, 0.016, micaMat, 56);
  micaWindow.rotation.z = Math.PI / 2;
  micaWindow.position.x = 0.778;
  gm.add(micaWindow);

  // Fine protective metallic wire mesh grille over the fragile mica window
  for (let i = 0; i < 4; i++) {
    const wireRing = new THREE.Mesh(new THREE.TorusGeometry(0.19 - i * 0.044, 0.0045, 8, 36), steelMat);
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

  // Subtle ionization pulse flash ring right inside the mica window when particles are detected
  const detectorFlashMat = new THREE.MeshBasicMaterial({
    color: 0x7effe4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false
  });
  const detectorFlash = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.195, 36), detectorFlashMat);
  detectorFlash.rotation.y = -Math.PI / 2;
  detectorFlash.position.x = 0.758;
  detectorFlash.renderOrder = 19;
  detectorFlash.userData.noShadow = true;
  gm.add(detectorFlash);

  // Rear insulating end-cap, steel BNC bayonet connector & ribbed strain-relief boot
  const gmRearCap = cyl(0.232, 0.22, 0.19, darkAnodizedMat, 48);
  gmRearCap.rotation.z = Math.PI / 2;
  gmRearCap.position.x = 2.22;
  gm.add(gmRearCap);
  const bncSocketRear = cyl(0.072, 0.072, 0.09, polishedSteelMat, 24);
  bncSocketRear.rotation.z = Math.PI / 2;
  bncSocketRear.position.x = 2.345;
  gm.add(bncSocketRear);
  const bncBootRear = cyl(0.036, 0.056, 0.11, rubberMat, 20);
  bncBootRear.rotation.z = Math.PI / 2;
  bncBootRear.position.x = 2.435;
  gm.add(bncBootRear);
  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.048 - r * 0.004, 0.005, 6, 18), darkAnodizedMat);
    rib.rotation.y = Math.PI / 2;
    rib.position.x = 2.40 + r * 0.025;
    gm.add(rib);
  }

  // Properly connected Retort Stand, Bosshead & Cushioned Barrel Clamp (ZERO floating!)
  const standX = 1.62, standRodZ = -0.48;
  const retortStand = new THREE.Group();
  retortStand.name = 'gm-retort-stand';
  retortStand.position.set(standX, BENCH_Y, 0);
  g.add(retortStand);
  addContactShadow(standX, -0.22, 1.44, 1.12, 0.80);

  addRubberFeet(retortStand, [-0.48, 0.48], [-0.56, 0.14], 0.05, 0.028, rubberMat);
  const standBase = new THREE.Mesh(roundedBox(1.18, 0.11, 0.86, 0.038, 4), slateEnamelMat);
  standBase.position.set(0, 0.082, -0.22);
  retortStand.add(standBase);
  const baseInset = new THREE.Mesh(roundedBox(0.98, 0.022, 0.68, 0.015, 2), darkAnodizedMat);
  baseInset.position.set(0, 0.142, -0.22);
  retortStand.add(baseInset);

  // Threaded steel socket boss holding the vertical retort rod
  const rodCollar = cyl(0.095, 0.115, 0.09, steelMat, 28);
  rodCollar.position.set(0, 0.18, standRodZ);
  retortStand.add(rodCollar);
  const standRodH = 1.38;
  const standRod = cyl(0.044, 0.044, standRodH, polishedSteelMat, 28);
  standRod.position.set(0, 0.16 + standRodH * 0.5, standRodZ);
  retortStand.add(standRod);
  const rodCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 20, 12), polishedSteelMat);
  rodCap.position.set(0, 0.16 + standRodH, standRodZ);
  retortStand.add(rodCap);

  // Die-cast Bosshead block clamped solidly to the vertical rod at beam height
  const clampLocalY = sourceY - BENCH_Y;
  const bosshead = new THREE.Mesh(roundedBox(0.21, 0.20, 0.22, 0.026, 3), darkAnodizedMat);
  bosshead.position.set(0, clampLocalY, standRodZ);
  retortStand.add(bosshead);
  addKnurledThumbscrew(retortStand, -0.10, clampLocalY, standRodZ, '-x', 0.11, brassMat, polishedSteelMat);
  addKnurledThumbscrew(retortStand, 0, clampLocalY, standRodZ - 0.10, '-z', 0.10, brassMat, polishedSteelMat);

  // Horizontal steel clamp arm extending forward from bosshead to the GM barrel
  const armLen = Math.abs(beamZ - standRodZ) - 0.22;
  const clampArm = cyl(0.032, 0.032, armLen + 0.08, polishedSteelMat, 24);
  clampArm.rotation.x = Math.PI / 2;
  clampArm.position.set(0, clampLocalY, standRodZ + (armLen + 0.06) * 0.5);
  retortStand.add(clampArm);

  // Split-collar cushioned barrel clamp wrapping snugly around the GM tube!
  const clampHub = new THREE.Mesh(roundedBox(0.16, 0.15, 0.09, 0.018, 2), darkAnodizedMat);
  clampHub.position.set(0, clampLocalY, beamZ - 0.245);
  retortStand.add(clampHub);
  const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.028, 12, 48), darkAnodizedMat);
  clampRing.rotation.y = Math.PI / 2;
  clampRing.position.set(0, clampLocalY, beamZ);
  retortStand.add(clampRing);
  const clampLiner = new THREE.Mesh(new THREE.TorusGeometry(0.220, 0.014, 8, 40), rubberMat);
  clampLiner.rotation.y = Math.PI / 2;
  clampLiner.position.set(0, clampLocalY, beamZ);
  retortStand.add(clampLiner);
  // Top clamping ears & brass tightening thumbscrew on top of the GM clamp ring
  const clampEar = new THREE.Mesh(roundedBox(0.11, 0.095, 0.085, 0.014, 2), darkAnodizedMat);
  clampEar.position.set(0, clampLocalY + 0.255, beamZ);
  retortStand.add(clampEar);
  addKnurledThumbscrew(retortStand, 0, clampLocalY + 0.295, beamZ, 'y', 0.075, brassMat, polishedSteelMat);

  // =========================================================================
  // 8. COMPACT ANGLED DIGITAL SCALER–TIMER (Clear of GM tube, two-tone finish!)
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
  counter.position.set(3.26, BENCH_Y, -0.62);
  counter.rotation.y = -0.30; // ~ -17.2 deg angled clearly toward the viewer
  g.add(counter);
  addContactShadow(3.26, -0.62, 1.98, 0.96, 0.80);

  // Molded dark rubber feet grounded cleanly on bench
  addRubberFeet(counter, [-0.72, 0.72], [-0.26, 0.26], 0.068, 0.045, rubberMat);

  // Deep lab-navy satin enclosure with side cooling vents
  const counterBody = new THREE.Mesh(roundedBox(1.94, 1.12, 0.74, 0.10, 6), navyInstrumentMat);
  counterBody.position.y = 0.60;
  counter.add(counterBody);
  for (const sx of [-0.975, 0.975]) {
    for (let v = 0; v < 6; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.34), darkAnodizedMat);
      vent.position.set(sx, 0.34 + v * 0.088, -0.06);
      counter.add(vent);
    }
  }

  // Crisp off-white recessed lab control faceplate + 4 stainless bezel screws
  const faceplate = new THREE.Mesh(roundedBox(1.76, 0.96, 0.048, 0.055, 4), ivoryFaceMat);
  faceplate.position.set(0, 0.60, 0.365);
  counter.add(faceplate);
  for (const fx of [-0.79, 0.79]) {
    for (const fy of [0.21, 0.99]) addBoltHead(counter, fx, fy, 0.392, polishedSteelMat, 0.018, 'z');
  }

  // Smoked dark bezel & high-resolution digital LED screen
  const screenBezel = new THREE.Mesh(roundedBox(1.56, 0.62, 0.042, 0.036, 4), darkAnodizedMat);
  screenBezel.position.set(0, 0.72, 0.388);
  counter.add(screenBezel);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.46, 0.54),
    new THREE.MeshBasicMaterial({ map: counterTexture, toneMapped: false })
  );
  screen.position.set(0, 0.72, 0.415);
  screen.renderOrder = 22;
  screen.userData.noShadow = true;
  screen.castShadow = false;
  screen.receiveShadow = false;
  counter.add(screen);

  // Front-left metal BNC coaxial input jack (where GM tube cable actually plugs in!)
  const bncFrontX = -0.68, bncFrontY = 0.255;
  const bncJackNut = cyl(0.066, 0.066, 0.038, polishedSteelMat, 6);
  bncJackNut.rotation.x = Math.PI / 2;
  bncJackNut.position.set(bncFrontX, bncFrontY, 0.402);
  counter.add(bncJackNut);
  const bncPlugBody = cyl(0.046, 0.046, 0.085, steelMat, 24);
  bncPlugBody.rotation.x = Math.PI / 2;
  bncPlugBody.position.set(bncFrontX, bncFrontY, 0.45);
  counter.add(bncPlugBody);
  const bncFrontBoot = cyl(0.028, 0.042, 0.085, rubberMat, 20);
  bncFrontBoot.rotation.x = Math.PI / 2;
  bncFrontBoot.position.set(bncFrontX, bncFrontY, 0.525);
  counter.add(bncFrontBoot);

  // Louvered Geiger-click speaker grille
  for (let i = 0; i < 6; i++) {
    const slot = new THREE.Mesh(roundedBox(0.32, 0.017, 0.014, 0.004, 2), darkAnodizedMat);
    slot.position.set(-0.24, 0.18 + i * 0.031, 0.391);
    counter.add(slot);
  }

  // Tactile front control buttons (Count teal, Reset silver, Power rocker + green power LED)
  const countBtnCollar = cyl(0.068, 0.072, 0.022, darkAnodizedMat, 28);
  countBtnCollar.rotation.x = Math.PI / 2;
  countBtnCollar.position.set(0.18, 0.255, 0.394);
  counter.add(countBtnCollar);
  const countBtnCap = cyl(0.054, 0.054, 0.032, new THREE.MeshPhysicalMaterial({
    color: 0x0f9888, roughness: 0.3, metalness: 0.08, clearcoat: 0.35
  }), 28);
  countBtnCap.rotation.x = Math.PI / 2;
  countBtnCap.position.set(0.18, 0.255, 0.408);
  counter.add(countBtnCap);

  const resetBtnCollar = cyl(0.064, 0.068, 0.022, darkAnodizedMat, 28);
  resetBtnCollar.rotation.x = Math.PI / 2;
  resetBtnCollar.position.set(0.41, 0.255, 0.394);
  counter.add(resetBtnCollar);
  const resetBtnCap = cyl(0.050, 0.050, 0.030, steelMat, 28);
  resetBtnCap.rotation.x = Math.PI / 2;
  resetBtnCap.position.set(0.41, 0.255, 0.406);
  counter.add(resetBtnCap);

  // Amber count pulse LED in chrome bezel collar + tiny green power LED
  const pulseLedBezel = cyl(0.066, 0.072, 0.024, polishedSteelMat, 24);
  pulseLedBezel.rotation.x = Math.PI / 2;
  pulseLedBezel.position.set(0.67, 0.255, 0.394);
  counter.add(pulseLedBezel);
  const pulseLedMat = new THREE.MeshStandardMaterial({
    color: 0x4b6268, emissive: 0xffcf3d, emissiveIntensity: 0.1, roughness: 0.22
  });
  const pulseLed = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 14), pulseLedMat);
  pulseLed.position.set(0.67, 0.255, 0.406);
  counter.add(pulseLed);

  const pulseHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd74a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false
  });
  const pulseHalo = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), pulseHaloMat);
  pulseHalo.position.set(0.67, 0.255, 0.462);
  pulseHalo.renderOrder = 23;
  pulseHalo.userData.noShadow = true;
  counter.add(pulseHalo);

  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x42f0a5, emissive: 0x2de896, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  powerLed.position.set(0.54, 0.255, 0.396);
  counter.add(powerLed);

  // Rear mains IEC inlet for automatic UK wall socket lead routing
  counter.userData.mainsAppliance = {
    id: 'radiation-counter',
    inlet: [0, 0.28, -0.37],
    direction: [0, 0, -1]
  };

  // Compute exact world position of scaler's front-left BNC boot so coaxial cable plugs in seamlessly!
  counter.updateMatrixWorld(true);
  const bncEndWorld = new THREE.Vector3(bncFrontX, bncFrontY, 0.56).applyMatrix4(counter.matrixWorld);
  const bncOutDir = new THREE.Vector3(0, 0, 1).transformDirection(counter.matrixWorld);
  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.47, sourceY, beamZ),
    new THREE.Vector3(2.68, sourceY - 0.10, beamZ + 0.04),
    new THREE.Vector3(2.74, BENCH_Y + 0.24, 0.16),
    new THREE.Vector3(2.58, BENCH_Y + 0.08, 0.10),
    bncEndWorld.clone().addScaledVector(bncOutDir, 0.22),
    bncEndWorld
  ], false, 'centripetal');
  const coaxCable = new THREE.Mesh(new THREE.TubeGeometry(coaxCurve, 64, 0.024, 12, false), rubberMat);
  coaxCable.name = 'gm-screened-coaxial-cable';
  g.add(coaxCable);

  // =========================================================================
  // 9. EDUCATIONAL RADIATION TRACKS, VOLUMETRIC BEAM CONE & IMPACT EFFECTS
  //    (Explanatory model visible only while counting; never visible in reality)
  // =========================================================================
  const beamStart = sourceX + 0.51;
  const sourceType = state.nuclearSource || 0;
  const currentAbsorberType = state.nuclearAbsorber || 0;
  const beamColourHex = sourceType === 3 ? 0x58ff74 : (sourceColours[sourceType] || 0xf0c238);

  // Subtle volumetric collimation beam cones (pre-absorber and post-absorber)
  const makeBeamCone = (x0, x1, r0, r1) => {
    const len = Math.max(0.05, x1 - x0);
    const geo = new THREE.CylinderGeometry(r1, r0, len, 28, 1, true);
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

  // Smooth high-res luminous green sinusoidal gamma wave-packet geometry
  const gammaWavePoints = [];
  for (let p = 0; p <= 44; p++) {
    const u = p / 44, env = Math.sin(Math.PI * u) ** 1.75;
    gammaWavePoints.push(new THREE.Vector3((u - 0.5) * 0.38, Math.sin(u * Math.PI * 8) * 0.056 * env, 0));
  }
  const gammaCurve = new THREE.CatmullRomCurve3(gammaWavePoints, false, 'centripetal');
  const gammaCoreGeo = new THREE.TubeGeometry(gammaCurve, 64, 0.0085, 8, false);
  const gammaHaloGeo = new THREE.TubeGeometry(gammaCurve, 64, 0.025, 8, false);
  const gammaCoreMat = new THREE.MeshBasicMaterial({
    color: 0xb6ffc3, transparent: true, opacity: 0.96,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const gammaHaloMat = new THREE.MeshBasicMaterial({
    color: 0x2eff66, transparent: true, opacity: 0.24,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });

  // Shaded 3D nucleon materials for alpha particles (2 crimson protons + 2 gold neutrons)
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
  const betaCoreMat = new THREE.MeshBasicMaterial({
    color: 0xd8f8ff, toneMapped: false
  });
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

  // Organic golden-angle collimated lanes (replaces stiff parallel grid rows!)
  const particleCount = sourceType === 3 ? 16 : 36;
  const radiationParticles = [];
  const goldenAngle = 2.399963229728653;
  const tetraOffsets = [
    [0.019, 0.019, 0.019],
    [-0.019, -0.019, 0.019],
    [-0.019, 0.019, -0.019],
    [0.019, -0.019, -0.019]
  ];
  const nucleonGeo = new THREE.SphereGeometry(0.021, 14, 10);
  const alphaAuraGeo = new THREE.SphereGeometry(0.052, 12, 8);
  const betaCoreGeo = new THREE.SphereGeometry(0.019, 12, 8);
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
    // Distribute survivors evenly across phases so attenuated beams look continuous
    const survives = currentAbsorberType === 0 || ((i * 11 + 3) % particleCount) / particleCount < transmission;
    radiationParticles.push({ mesh: grp, phase: frac, laneY, laneZ, spreadY, spreadZ, survives });
  }

  // Front-surface absorption ripple rings & micro-flashes (flush outside actual absorber thickness!)
  const impactColour = sourceType === 3 ? 0x64ff7c : (sourceColours[sourceType] || 0xf0c238);
  const impactBursts = [];
  for (let i = 0; i < 8; i++) {
    const burstGrp = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: impactColour, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0085, 8, 28), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.userData.noShadow = true;
    ring.renderOrder = 18;
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    const flash = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), flashMat);
    flash.rotation.y = -Math.PI / 2;
    flash.userData.noShadow = true;
    flash.renderOrder = 19;
    burstGrp.add(ring, flash);
    burstGrp.visible = false;
    g.add(burstGrp);
    impactBursts.push({ group: burstGrp, ring, ringMat, flash, flashMat });
  }

  // Enable shadows cleanly on all physical apparatus meshes (skipping decals/FX)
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

  const paintScalerDisplay = (count, timer, radiationOn, activeSrc, activeAbs, pulseIntensity) => {
    const countInt = Math.floor(count || 0);
    const timerStr = Math.min(10, timer || 0).toFixed(1);
    const displayKey = `${countInt}|${timerStr}|${radiationOn ? 1 : 0}|${activeSrc}|${activeAbs}`;
    if (displayKey === lastDisplayKey) return;
    lastDisplayKey = displayKey;

    const dc = counterDc, w = counterDisplayCanvas.width, h = counterDisplayCanvas.height;
    dc.clearRect(0, 0, w, h);

    // Recessed smoked-glass gradient LCD background
    const bgGrad = dc.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#06151c');
    bgGrad.addColorStop(0.55, '#0b222b');
    bgGrad.addColorStop(1, '#071a22');
    dc.fillStyle = bgGrad;
    dc.fillRect(0, 0, w, h);

    // Inner recessed screen frame border
    dc.strokeStyle = '#1d4552';
    dc.lineWidth = 6;
    dc.strokeRect(12, 12, w - 24, h - 24);

    // Subtle diagonal glass glare sheen
    const glare = dc.createLinearGradient(0, 0, w * 0.6, h * 0.7);
    glare.addColorStop(0, 'rgba(255,255,255,0.065)');
    glare.addColorStop(0.42, 'rgba(255,255,255,0.015)');
    glare.addColorStop(0.43, 'rgba(255,255,255,0.0)');
    dc.fillStyle = glare;
    dc.fillRect(14, 14, w - 28, h - 28);

    // Top instrument header strip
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

    // Unlit ghost LED background digits ("8888") + bright luminous live digits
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

    // Left-hand count-window info + mini elapsed progress bar
    dc.textAlign = 'left';
    dc.fillStyle = '#99bac2';
    dc.font = '700 30px Inter, -apple-system, Arial, sans-serif';
    dc.fillText('COUNTS / 10 s', 44, 134);
    dc.fillStyle = radiationOn ? '#f5ca42' : '#89a7af';
    dc.font = '800 44px ui-monospace, SFMono-Regular, Menlo, monospace';
    dc.fillText(`${timerStr} s`, 44, 188);

    // Elapsed time progress bar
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

    // Bottom status pills: Active source & active absorber
    const sourceLabels = ['NO SOURCE', 'α · Am-241', 'β · Sr-90', 'γ · Co-60'];
    const absorberLabels = ['OPEN BEAM', 'PAPER · 0.1 mm', 'ALUMINIUM · 3 mm', 'LEAD · 10 mm'];
    const pillY = 304, pillH = 74;

    // Left pill (Source)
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

    // Right pill (Absorber)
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

    // 1. Shielded store lid opens cleanly before tongs arrive, then closes afterwards
    const lidOpenQ = smooth(sourceRaw / 0.16) * (1 - smooth((sourceRaw - 0.72) / 0.24));
    storeLidHinge.rotation.z = THREE.MathUtils.lerp(0, -0.46, lidOpenQ);
    latchLoop.rotation.x = THREE.MathUtils.lerp(0, 0.55, lidOpenQ);

    // 2. Sealed source carrier transfer arc (always kept clear & upright)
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

    // 3. Long-handled tongs lift off bench cradle, grip top brass ring of carrier, transfer, and return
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
    // Subtle jaw pinch when holding a source carrier
    const pinch = sourceRaw >= 0.18 && sourceRaw <= 0.82 ? 0.011 : 0;
    for (const j of tongJaws) {
      j.jawPad.position.y = j.side * (0.028 - pinch);
    }
    tongs.visible = true;

    // 4. Absorber two-phase motion: lift from oak tray -> arc over brass funnels -> drop straight down into slot!
    const hoverPosition = new THREE.Vector3(absorberX, BENCH_Y + 1.48, beamZ);
    const positionAbsorberAlongPath = (mesh, home, q, entering) => {
      const p = entering ? q : 1 - q;
      if (p < 0.68) {
        const sub = smooth(p / 0.68);
        mesh.position.lerpVectors(home, hoverPosition, sub);
        mesh.position.y += Math.sin(Math.PI * sub) * 0.36;
        mesh.scale.setScalar(THREE.MathUtils.lerp(TRAY_SCALE, 1.0, sub));
        mesh.rotation.y = THREE.MathUtils.lerp(-0.18, 0, sub);
      } else {
        const sub = smooth((p - 0.68) / 0.32);
        mesh.position.lerpVectors(hoverPosition, holderPosition, sub);
        mesh.scale.setScalar(1.0);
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

    // 5. Educational radiation tracks, volumetric beam & surface absorption bursts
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

      // Gentle collimation spread + beta multiple-scattering wiggle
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

    // Surface absorption bursts seated flush on front surface of the active absorber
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

    // Dynamic lights, mica window ionization flash & scaler LED pulse
    const pulseWave = radiationOn ? Math.max(0, Math.sin(pulseClock * (16 + transmission * 24))) : 0;
    const effectivePulse = radiationOn ? (transmission > 0.05 ? 0.35 + 0.65 * pulseWave : 0.18 * pulseWave) : 0;
    beamGlowLight.color.setHex(beamColourHex);
    beamGlowLight.intensity = radiationOn ? 1.15 + 0.35 * Math.sin(pulseClock * 15) : 0;
    detectorGlowLight.intensity = radiationOn && transmission > 0.02 ? effectivePulse * 1.4 : 0;
    detectorFlashMat.opacity = radiationOn && transmission > 0.02 ? effectivePulse * 0.42 : 0;
    detectorFlash.scale.setScalar(0.85 + effectivePulse * 0.25);

    pulseLedMat.emissiveIntensity = radiationOn ? 1.3 + effectivePulse * 3.4 : 0.08;
    pulseLedMat.color.setHex(radiationOn ? 0xffd244 : 0x4b6268);
    pulseHaloMat.opacity = radiationOn ? 0.24 + effectivePulse * 0.42 : 0;
    pulseHalo.scale.setScalar(0.85 + effectivePulse * 0.35);

    // High-resolution digital scaler display
    paintScalerDisplay(nextState.nuclearCount, nextState.nuclearTimer, radiationOn, sourceType, currentAbsorberType, effectivePulse);
  };

  // Run initial update immediately so first rendered frame is 100% populated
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
