import { THREE, disposeTree, clamp } from './scene-kit.js';
import * as hair from './scene-hair.js';
import * as beautyA from './scene-beauty-a.js';
import * as beautyB from './scene-beauty-b.js';

const BUILDERS = {
  consult: hair.buildConsult, shampoo: hair.buildShampoo, cut: hair.buildCut, style: hair.buildStyle, colour: hair.buildColour, lighten: hair.buildLighten, perm: hair.buildPerm,
  facial: beautyA.buildFacial, wax: beautyA.buildWax, tint: beautyA.buildTint, nails: beautyA.buildNails, makeup: beautyA.buildMakeup, hygiene: beautyA.buildHygiene,
  massage: beautyB.buildMassage, galvanic: beautyB.buildGalvanic, faradic: beautyB.buildFaradic, vacuum: beautyB.buildVacuum, aroma: beautyB.buildAroma, stone: beautyB.buildStone,
};
const VIEWS = {
  consult: { target: [0.1, 1.8, 0], dist: 11.4 }, shampoo: { target: [0, 2.3, 0], dist: 11.5 }, cut: { target: [0.4, 2.4, 0], dist: 11.2 }, style: { target: [0, 2.2, 0], dist: 11 }, makeup: { target: [0, 2.4, 0], dist: 12.2 },
  wax: { target: [-0.2, 1.7, 0], dist: 11.8 }, massage: { target: [-0.2, 1.7, 0], dist: 11.8 },
  faradic: { target: [-0.4, 2.5, 0], dist: 12.5 }, galvanic: { target: [0.4, 2.3, 0], dist: 11.2 }, tint: { target: [0.3, 2.2, 0], dist: 11.2 }, aroma: { target: [0, 1.6, 0.4], dist: 10.8 },
  stone: { target: [0.2, 1.6, 0], dist: 10.5 }, colour: { target: [0, 2.0, 0.4], dist: 11.8 }, lighten: { target: [0, 2.0, 0.4], dist: 11.8 }, vacuum: { target: [0.5, 1.9, -0.2], dist: 11 },
};
const STEP_TARGET = [0, 0.45, 1, 1];


// Soft studio gradient used as the scene background.
function backdropTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#f8f2ea'); g.addColorStop(0.55, '#ece1d4'); g.addColorStop(1, '#d9cbbb');
  x.fillStyle = g; x.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Procedural photo-studio lighting (softboxes in a neutral room) baked to an environment map for PBR reflections.
function studioEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(34, 18, 34), new THREE.MeshBasicMaterial({ color: 0x8a7f74, side: THREE.BackSide })));
  const panel = (w, h, pos, intensity, color = 0xffffff) => {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }); m.color.multiplyScalar(intensity);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(...pos); p.lookAt(0, 0, 0); env.add(p);
  };
  panel(16, 9, [0, 8.5, 1], 3.8);                  // overhead softbox
  panel(9, 7, [9, 5, 10], 5.2);                    // key
  panel(8, 6, [-11, 3, 7], 2.2, 0xffe3c8);         // warm fill
  panel(14, 4, [0, 5, -13], 3.4, 0xdce8ff);        // cool rim
  panel(22, 22, [0, -8.4, 0], 0.85, 0xe8d9c6);     // floor bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.03);
  pmrem.dispose();
  return target.texture;
}

export function createStage(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (error) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.94;
  const scene = new THREE.Scene();
  scene.background = backdropTexture();
  scene.environment = studioEnvironment(renderer); scene.environmentIntensity = 0.62;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff3e6, 0x9c8974, 0.3));
  const sun = new THREE.DirectionalLight(0xfff1e0, 1.85); sun.position.set(5, 9, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.42); fill.position.set(-6, 4, 3); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe0c4, 0.65); rim.position.set(-3, 5, -8); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.31; floor.receiveShadow = true; scene.add(floor);

  let current = null, sceneId = null, view = { yaw: 0, pitch: 0.2, dist: 10, target: new THREE.Vector3(0, 1.9, 0) };
  let desired = { yaw: 0, pitch: 0.2 }, defaults = { ...view };
  let state = { x: 0, r: {}, step: 0 }, s = 0, last = performance.now(), running = true, raf = 0, time = 0, width = 1, height = 1;

  const applyCamera = () => {
    const aspect = width / Math.max(1, height), fit = Math.max(1, 1.45 / Math.max(0.4, aspect));
    const d = view.dist * fit;
    camera.position.set(view.target.x + Math.sin(view.yaw) * Math.cos(view.pitch) * d, view.target.y + Math.sin(view.pitch) * d, view.target.z + Math.cos(view.yaw) * Math.cos(view.pitch) * d);
    camera.lookAt(view.target);
  };
  const resize = () => {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width)); height = Math.max(1, Math.floor(rect.height));
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); applyCamera();
  };
  const observer = new ResizeObserver(resize); observer.observe(canvas.parentElement);

  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: desired.yaw, pitch: desired.pitch }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; desired.yaw = clamp(drag.yaw - (e.clientX - drag.x) * 0.006, -1.2, 1.2); desired.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, -0.05, 0.9); });
  const end = () => { drag = null; canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('dblclick', () => { desired.yaw = 0; desired.pitch = 0.2; });
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
    if (k) { e.preventDefault(); desired.yaw = clamp(desired.yaw + k[0], -1.2, 1.2); desired.pitch = clamp(desired.pitch + k[1], -0.05, 0.9); }
    if (e.key === 'Home') { desired.yaw = 0; desired.pitch = 0.2; }
  });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running || document.hidden) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    s += (STEP_TARGET[state.step] - s) * (1 - Math.exp(-dt * 3.5));
    view.yaw += (desired.yaw - view.yaw) * (1 - Math.exp(-dt * 10)); view.pitch += (desired.pitch - view.pitch) * (1 - Math.exp(-dt * 10));
    applyCamera();
    try { current?.apply(state, s, time); } catch (error) { console.error('Scene update failed', sceneId, error); }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    load(id) {
      if (current) { scene.remove(current.group); disposeTree(current.group); current = null; }
      sceneId = id;
      const v = VIEWS[id] || { target: [0, 1.9, 0], dist: 10 };
      view.target.set(...v.target); view.dist = v.dist; defaults = { target: view.target.clone(), dist: v.dist };
      current = BUILDERS[id]();
      scene.add(current.group);
      s = STEP_TARGET[state.step];
      resize();
    },
    set(next) { state = { ...state, ...next }; },
    snap() { s = STEP_TARGET[state.step]; },
    get sceneId() { return sceneId; },
    pause(value) { running = !value; },
    renderOnce() { current?.apply(state, s, time); renderer.render(scene, camera); },
    dispose() { cancelAnimationFrame(raf); observer.disconnect(); if (current) disposeTree(current.group); renderer.dispose(); },
  };
}
