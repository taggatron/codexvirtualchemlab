import * as THREE from './vendor/three.module.js?v=20260823-1';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const material = (color, metalness = .05, roughness = .4) => new THREE.MeshStandardMaterial({ color, metalness, roughness });

function roundedBody(width, height, depth, radius = .05) {
  const shape = new THREE.Shape(), x = width / 2, y = height / 2;
  shape.moveTo(-x + radius, -y); shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius); shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y); shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius); shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: depth - radius * 2, steps: 1, bevelEnabled: true, bevelSize: radius, bevelThickness: radius, bevelSegments: 3, curveSegments: 6 });
  geometry.center(); return geometry;
}

function box(parent, width, height, depth, paint, position, rounded = .035) {
  const mesh = new THREE.Mesh(rounded ? roundedBody(width, height, depth, Math.min(rounded, depth / 3, height / 3)) : new THREE.BoxGeometry(width, height, depth), paint);
  mesh.position.copy(position); parent.add(mesh); return mesh;
}

function screen(parent, width, height, position, heading, color = '#94f6df') {
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 256;
  const context = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  mesh.position.copy(position); parent.add(mesh);
  let lastKey = '';
  const paint = (value, subtitle, active = true) => {
    const key = `${value}|${subtitle}|${active}`; if (key === lastKey) return; lastKey = key;
    const gradient = context.createLinearGradient(0, 0, 640, 256); gradient.addColorStop(0, '#071924'); gradient.addColorStop(1, '#10343b');
    context.fillStyle = gradient; context.fillRect(0, 0, 640, 256);
    context.strokeStyle = '#345b63'; context.lineWidth = 4; context.strokeRect(8, 8, 624, 240);
    context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#a6c7ca'; context.font = '800 27px Inter, sans-serif'; context.fillText(heading, 320, 44);
    context.fillStyle = active ? color : '#8ba3a9'; context.shadowColor = color; context.shadowBlur = active ? 16 : 0;
    context.font = '800 83px ui-monospace, Menlo, monospace'; context.fillText(value, 320, 128);
    context.shadowBlur = 0; context.fillStyle = active ? '#c7e2df' : '#829da4'; context.font = '750 23px Inter, sans-serif'; context.fillText(subtitle, 320, 211);
    texture.needsUpdate = true;
  };
  return { mesh, paint };
}

function label(text, width, height, color = '#173a4a', background = '#f4f7ed') {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = Math.round(768 * height / width);
  const context = canvas.getContext('2d'); context.fillStyle = background; context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color; context.font = `800 ${Math.round(canvas.height * .51)}px Inter, sans-serif`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, canvas.width / 2, canvas.height * .52, canvas.width * .92);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
}

function cable(parent, points, color, radius = .028) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, radius, 8, false), material(color, .03, .58));
  parent.add(mesh); return { mesh, points, radius };
}

function roundedWinding(z) {
  const path = new THREE.CurvePath(), left = -.92, right = .92, top = 2.08, bottom = .93, r = .1;
  const line = (a, b) => path.add(new THREE.LineCurve3(V(...a, z), V(...b, z)));
  const corner = (a, b, c) => path.add(new THREE.QuadraticBezierCurve3(V(...a, z), V(...b, z), V(...c, z)));
  // The small top-left gap is bridged to the following winding, forming a
  // series coil; its upper return segments remain above the pole faces.
  line([left + r + .05, top], [right - r, top]); corner([right - r, top], [right, top], [right, top - r]);
  line([right, top - r], [right, bottom + r]); corner([right, bottom + r], [right, bottom], [right - r, bottom]);
  line([right - r, bottom], [left + r, bottom]); corner([left + r, bottom], [left, bottom], [left, bottom + r]);
  line([left, bottom + r], [left, top - r]); corner([left, top - r], [left, top], [left + r, top]);
  return path;
}

/** A force-balance demonstration with only the lower coil sides in the field. */
export function createMotorEffectRig(renderer, state) {
  const rig = new THREE.Group(); rig.name = 'motor-effect-force-investigation';
  const navy = material(0x173d57, .18, .28), dark = material(0x203138, .3, .4), white = material(0xe5eeeb, .12, .32), steel = material(0xacbec3, .85, .21);
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xc56f36, metalness: .74, roughness: .23, clearcoat: .52, emissive: 0x6f2909, emissiveIntensity: 0 });
  const cx = .65, turnMeshes = [], turnBridges = [], coil = new THREE.Group(); coil.position.x = cx; coil.name = 'suspended-multi-turn-coil'; rig.add(coil);
  const tube = (parent, a, b, radius, paint) => { const mesh = renderer.tubeBetween(V(...a), V(...b), radius, paint); parent.add(mesh); return mesh; };
  const screw = (parent, x, y, z) => { const head = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .015, 16), steel); head.rotation.x = Math.PI / 2; head.position.set(x, y, z); parent.add(head); box(parent, .031, .004, .003, dark, V(x, y, z + .009), 0); };

  // Retort stand and a bidirectional load cell, tared with the unpowered coil.
  box(rig, 1.03, .16, 1.05, dark, V(2.23, .14, -.62), .06);
  tube(rig, [2.23, .19, -.74], [2.23, 3.21, -.74], .057, steel);
  box(rig, .28, .27, .28, navy, V(2.23, 3.01, -.74), .025);
  tube(rig, [2.23, 3.01, -.74], [cx, 3.01, -.04], .052, steel);
  tube(rig, [cx, 3.01, -.04], [cx, 2.89, -.04], .035, steel);
  box(rig, 1.13, .55, .48, white, V(cx, 2.63, -.04), .055);
  box(rig, .98, .42, .038, dark, V(cx, 2.63, .212), .026);
  const forceDisplay = screen(rig, .92, .36, V(cx, 2.63, .235), 'TARED FORCE SENSOR');
  for (const dx of [-.49, .49]) screw(rig, cx + dx, 2.84, .208);
  const sensorStem = tube(rig, [cx, 2.35, -.04], [cx, 2.22, -.04], .028, steel);
  const hanger = new THREE.Group(); rig.add(hanger);
  tube(hanger, [cx, 2.23, -.04], [cx - .55, 2.11, -.04], .015, steel);
  tube(hanger, [cx, 2.23, -.04], [cx + .55, 2.11, -.04], .015, steel);
  for (const dx of [-.55, .55]) box(coil, .09, .12, .37, white, V(dx, 2.08, 0), .02);

  for (let index = 0; index < 10; index++) {
    const z = (index - 4.5) * .031;
    const winding = new THREE.Mesh(new THREE.TubeGeometry(roundedWinding(z), 88, .012, 8, false), copper);
    winding.name = `motor-coil-turn-${index + 1}`; winding.userData.activeLengthMetres = .05; coil.add(winding); turnMeshes.push(winding);
    if (index > 0) turnBridges.push(tube(coil, [-.82, 2.08, z - .031], [-.77, 2.08, z], .012, copper));
  }

  // Short opposed pole faces cover the lower 5 cm of each turn only. The
  // vertical legs sit outside their width, so the upper return force cannot
  // cancel the measured vertical motor force.
  box(rig, 2.04, .2, 1.7, navy, V(cx, .24, 0), .07);
  box(rig, 1.65, .24, 1.35, steel, V(cx, .43, 0), .035);
  const north = material(0xc8484b, .22, .3), south = material(0x3973bd, .24, .28);
  box(rig, 1.44, .49, .36, north, V(cx, .815, -.54), .035);
  box(rig, 1.44, .49, .36, south, V(cx, .815, .54), .035);
  for (const [pole, z, paint] of [['N', -.54, '#b62c3a'], ['S', .54, '#225aa6']]) {
    const badge = label(pole, .29, .25, paint); badge.rotation.x = -Math.PI / 2; badge.position.set(cx + .47, 1.066, z); rig.add(badge);
    const front = label(pole, .31, .28, '#ffffff', paint); front.position.set(cx - .48, pole === 'N' ? 1.24 : .815, z + .189); rig.add(front);
    if (pole === 'N') tube(rig, [cx - .48, 1.06, z + .18], [cx - .48, 1.14, z + .18], .014, steel);
  }
  const poleLabel = label('5 cm ACTIVE LENGTH / TURN', 1.75, .18); poleLabel.position.set(cx, .24, .862); rig.add(poleLabel);
  const fieldArrows = new THREE.Group(); fieldArrows.name = 'field-north-to-south'; rig.add(fieldArrows);
  for (const x of [-.47, 0, .47]) {
    const arrow = new THREE.ArrowHelper(V(0, 0, 1), V(cx + x, 1.075, -.32), .64, 0x61d8db, .11, .07);
    arrow.line.material.transparent = true; arrow.line.material.opacity = .65; arrow.cone.material.transparent = true; arrow.cone.material.opacity = .85; fieldArrows.add(arrow);
  }
  const currentArrow = new THREE.ArrowHelper(V(-1, 0, 0), V(cx + .4, 1.16, .07), .8, 0xf9bd52, .13, .075); rig.add(currentArrow);
  const currentBadge = label('I', .19, .19, '#72510c', '#ffe5a5'); currentBadge.position.set(cx, 1.34, .08); rig.add(currentBadge);
  const forceArrow = new THREE.ArrowHelper(V(0, 1, 0), V(cx + 1.13, 1.03, .17), .62, 0x5df0c1, .15, .10); rig.add(forceArrow);
  const forceBadge = label('F', .23, .23, '#085844', '#b8f5de'); forceBadge.position.set(cx + 1.13, 1.86, .18); rig.add(forceBadge);

  // Regulated DC supply with banana plugs, strain relief and a wall lead.
  const supply = new THREE.Group(); supply.name = 'motor-regulated-current-supply'; supply.position.set(-2.05, .04, .1); rig.add(supply);
  box(supply, 1.55, .95, 1.13, navy, V(0, .52, 0), .075);
  box(supply, 1.39, .79, .055, white, V(0, .52, .598), .045);
  box(supply, 1.14, .44, .038, dark, V(-.055, .68, .632), .025);
  const supplyDisplay = screen(supply, 1.07, .38, V(-.055, .68, .655), 'REGULATED CURRENT', '#95dbff');
  for (const x of [-.55, .55]) for (const z of [-.38, .38]) box(supply, .15, .11, .18, dark, V(x, .055, z), .02);
  for (let index = 0; index < 7; index++) box(supply, .52, .018, .015, dark, V(.78, .26 + index * .065, -.15), 0).rotation.y = Math.PI / 2;
  const powerLamp = new THREE.Mesh(new THREE.SphereGeometry(.034, 16, 12), new THREE.MeshStandardMaterial({ color: 0x72ebbd, emissive: 0x42f1ad, emissiveIntensity: 0 })); powerLamp.position.set(.52, .29, .65); supply.add(powerLamp);
  const powerButton = box(supply, .16, .105, .055, dark, V(-.5, .26, .649), .025);
  const terminalPositions = [[-.07, 0xbf343e], [.25, 0x162326]];
  for (const [x, color] of terminalPositions) {
    const insulator = new THREE.Mesh(new THREE.CylinderGeometry(.073, .073, .10, 28), material(color, .05, .35)); insulator.rotation.x = Math.PI / 2; insulator.position.set(x, .25, .68); supply.add(insulator);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .16, 24), material(color, .1, .33)); plug.rotation.x = Math.PI / 2; plug.position.set(x, .25, .78); supply.add(plug);
    for (let rib = 0; rib < 3; rib++) { const relief = new THREE.Mesh(new THREE.TorusGeometry(.043, .008, 7, 20), material(color, .04, .58)); relief.position.set(x, .25, .845 + rib * .025); supply.add(relief); }
  }
  supply.userData.mainsAppliance = { id: 'motor-effect-power-supply', inlet: [0, .24, -.59], direction: [0, 0, -1] };
  const redLead = cable(rig, [V(-2.12, .29, 1.02), V(-2.16, .16, 1.39), V(-1.12, .16, 1.42), V(-.64, .75, .7), V(cx - .77, 2.08, -.1395)], 0xc13743);
  const blackLead = cable(rig, [V(-1.8, .29, 1.02), V(-1.74, .16, 1.18), V(-.94, .16, .99), V(-.57, .8, .47), V(cx - .82, 2.08, -.0465)], 0x18292e);
  const supplyLabel = label('LOW-VOLTAGE DC', 1.26, .17); supplyLabel.rotation.x = -.35; supplyLabel.position.set(-2.05, .2, 1.62); rig.add(supplyLabel);

  // A separate field readout identifies flux density, rather than treating
  // the coil's own electromagnetism as the source of the external field.
  const fieldMeter = new THREE.Group(); fieldMeter.position.set(2.33, .14, .96); fieldMeter.rotation.x = -.22; rig.add(fieldMeter);
  box(fieldMeter, 1.02, .5, .4, white, V(0, .25, 0), .06);
  box(fieldMeter, .9, .37, .035, dark, V(0, .26, .217), .025);
  const fieldDisplay = screen(fieldMeter, .82, .31, V(0, .26, .24), 'MAGNETIC FLUX DENSITY', '#a9e6ff');
  const probeLead = cable(rig, [V(2.31, .31, .74), V(2.38, .18, .37), V(1.76, .17, -.15), V(1.55, .74, -.13), V(1.37, .95, -.08)], 0x253a43, .018);
  tube(rig, [1.37, .95, -.08], [1.27, .95, -.08], .026, dark);
  fieldMeter.userData.batteryPowered = true;

  let leadKey = '';
  const update = nextState => {
    const m = nextState.motor || {}, turns = Math.max(1, Math.min(10, Math.round(m.turns || 1))), force = Number(m.force) || 0, current = Number(m.current) || 0, field = Number(m.field) || 0, on = !!m.powered;
    const displacement = THREE.MathUtils.clamp(force / 1.25, -1, 1) * .105;
    coil.position.y = displacement; hanger.position.y = displacement;
    sensorStem.scale.y = 1 - displacement / .13; sensorStem.position.y = 2.285 + displacement / 2;
    turnMeshes.forEach((mesh, index) => { mesh.visible = index < turns; }); turnBridges.forEach((mesh, index) => { mesh.visible = index + 1 < turns; });
    copper.emissiveIntensity = on ? .035 + current / 5 * .13 : 0;
    fieldArrows.visible = field > 0; fieldArrows.children.forEach(arrow => { arrow.line.material.opacity = .16 + field * 1.05; arrow.cone.material.opacity = .3 + field * 1.2; });
    currentArrow.visible = currentBadge.visible = on && current > 0;
    currentArrow.setDirection(V(m.direction === -1 ? 1 : -1, 0, 0)); currentArrow.position.set(cx + (m.direction === -1 ? -.4 : .4), 1.16 + displacement, .07); currentBadge.position.y = 1.34 + displacement;
    forceArrow.visible = forceBadge.visible = Math.abs(force) > .0002;
    forceArrow.setDirection(V(0, force < 0 ? -1 : 1, 0)); forceArrow.position.y = force < 0 ? 1.56 : 1.03;
    const arrowLength = .3 + Math.min(1, Math.abs(force) / 1.25) * .5; forceArrow.setLength(arrowLength, .13, .085); forceBadge.position.y = force < 0 ? .49 : 1.2 + arrowLength;
    forceDisplay.paint(`${force < -.00005 ? '−' : '+'}${Math.abs(force).toFixed(3)} N`, m.settling > 0 ? 'SETTLING' : 'TARED · UPWARD IS POSITIVE');
    supplyDisplay.paint(`${on ? current.toFixed(2) : '0.00'} A`, on ? m.direction === -1 ? 'OUTPUT ON · REVERSED' : 'OUTPUT ON' : 'OUTPUT OFF', on);
    fieldDisplay.paint(`${field.toFixed(2)} T`, 'FIELD ACROSS THE GAP');
    powerLamp.material.emissiveIntensity = on ? 2 : 0; powerButton.position.z = on ? .631 : .649;
    const nextLeadKey = `${displacement.toFixed(4)}|${turns}`;
    if (nextLeadKey !== leadKey) {
      leadKey = nextLeadKey; redLead.points.at(-1).y = 2.08 + displacement; blackLead.points.at(-1).y = 2.08 + displacement; blackLead.points.at(-1).z = (turns - 1 - 4.5) * .031;
      for (const lead of [redLead, blackLead]) { lead.mesh.geometry.dispose(); lead.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lead.points), 56, lead.radius, 8, false); }
    }
    Object.assign(rig.userData.motorEffect, { visibleTurns: turns, activeLengthMetres: turns * .05, currentAmps: on ? current : 0, fluxDensityTesla: field, displayedForceNewtons: Number(force.toFixed(3)), deflectionSceneUnits: displacement, forceArrowDirection: force < 0 ? 'down' : force > 0 ? 'up' : 'none', powered: on });
  };
  rig.userData.motorEffect = { perTurnActiveLengthMetres: .05, forceLaw: 'F = B × I × (N × 0.05 m)', upperReturnOutsideField: true, fieldDirection: 'rear north pole to front south pole (+z)', positiveLowerCurrentDirection: 'right to left (−x)', poleFaceTopSceneY: 1.06, upperReturnSceneY: 2.08, lowerActiveWireSceneY: .93, maximumDeflectionSceneUnits: .105, taredForceSensor: true, mainsPowerSupply: true };
  rig.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
  for (const display of [forceDisplay, supplyDisplay, fieldDisplay]) { display.mesh.castShadow = false; display.mesh.receiveShadow = false; }
  update(state); renderer.dynamic.push({ kind: 'motorEffect', update, getState: () => ({ ...rig.userData.motorEffect }) });
  return rig;
}
