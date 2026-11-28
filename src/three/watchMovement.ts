import * as THREE from 'three';

const turn = Math.PI * 2;

function metal(color: string, roughness: number, envMapIntensity = 1.25) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.91, envMapIntensity });
}

function brushedTexture() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const stripe = Math.cos(x / size * turn * 7) * 10 + Math.sin(x / size * turn * 14) * 4;
      const brush = Math.sin(y / size * turn * 39) * 3 + Math.cos(y / size * turn * 53) * 4;
      const shade = 224 + stripe + brush;
      const index = (y * size + x) * 4;
      pixels[index] = shade;
      pixels[index + 1] = shade;
      pixels[index + 2] = shade;
      pixels[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function mesh(
  parent: THREE.Object3D, geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0,
) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function disk(radius: number, depth: number, sides = 72) {
  const shape = new THREE.CylinderGeometry(radius, radius, depth, sides);
  shape.rotateX(Math.PI / 2);
  return shape;
}

function ring(inner: number, outer: number, depth: number, segments = 96) {
  const bevel = Math.min(depth / 4, (outer - inner) / 4);
  const low = -depth / 2;
  const high = depth / 2;
  const profile = [
    [inner + bevel, low], [outer - bevel, low], [outer, low + bevel],
    [outer, high - bevel], [outer - bevel, high], [inner + bevel, high],
    [inner, high - bevel], [inner, low + bevel], [inner + bevel, low],
  ];
  const geometry = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function carved(shape: THREE.Shape, depth: number, bevel: number) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 16, steps: 1,
  });
}

function wheelShape(radius: number, teeth: number, spokes: number) {
  const shape = new THREE.Shape();
  if (teeth > 0) {
    const pitch = turn / teeth;
    const root = radius - Math.min(0.031, radius * 0.145);
    const tooth = [[0, root], [0.15, root], [0.34, radius], [0.66, radius], [0.85, root]];
    shape.moveTo(root, 0);
    for (let toothIndex = 0; toothIndex < teeth; toothIndex += 1) {
      for (const [offset, distance] of tooth) {
        const angle = (toothIndex + offset) * pitch;
        shape.lineTo(Math.cos(angle) * distance, Math.sin(angle) * distance);
      }
    }
    shape.closePath();
  } else {
    shape.absarc(0, 0, radius, 0, turn, false);
  }

  if (spokes === 0) return shape;
  const pitch = turn / spokes;
  const openingRadius = radius * (teeth > 0 ? 0.73 : 0.82);
  const hubRadius = radius * 0.23;
  for (let index = 0; index < spokes; index += 1) {
    const start = (index + 0.125) * pitch;
    const end = (index + 0.875) * pitch;
    const opening = new THREE.Path();
    opening.absarc(0, 0, openingRadius, start, end, false);
    opening.absarc(0, 0, hubRadius, end - 0.14, start + 0.14, true);
    opening.closePath();
    shape.holes.push(opening);
  }
  return shape;
}

const train = [
  { name: 'Mainspring barrel', x: -0.49, y: 0.47, radius: 0.447, teeth: 60, spokes: 6 },
  { name: 'Centre wheel', x: 0.245, y: 0.332, radius: 0.317, teeth: 42, spokes: 5 },
  { name: 'Third wheel', x: 0.672, y: -0.064, radius: 0.280, teeth: 38, spokes: 5 },
  { name: 'Fourth wheel', x: 0.492, y: -0.555, radius: 0.249, teeth: 33, spokes: 4 },
  { name: 'Escape wheel', x: 0.121, y: -0.558, radius: 0.140, teeth: 19, spokes: 4 },
] as const;

function toothPhases() {
  const phases = [0.031];
  for (let index = 1; index < train.length; index += 1) {
    const driver = train[index - 1];
    const driven = train[index];
    const angle = Math.atan2(driven.y - driver.y, driven.x - driver.x);
    const driverTooth = (angle - phases[index - 1]) * driver.teeth / turn;
    const drivenPitch = turn / driven.teeth;
    const drivenPhase = angle + Math.PI - (0.5 - driverTooth) * drivenPitch;
    phases.push(drivenPhase % drivenPitch);
  }
  return phases;
}

const balanceX = -0.515;
const balanceY = -0.481;

function bridgeShapes() {
  const upper = new THREE.Shape();
  upper.moveTo(-1.058, 0.368);
  upper.bezierCurveTo(-0.98, 0.69, -0.70, 0.996, -0.40, 1.062);
  upper.bezierCurveTo(-0.107, 1.163, 0.37, 1.118, 0.69, 0.899);
  upper.bezierCurveTo(0.867, 0.795, 0.950, 0.639, 0.884, 0.545);
  upper.quadraticCurveTo(0.839, 0.486, 0.744, 0.552);
  upper.bezierCurveTo(0.515, 0.713, 0.374, 0.676, 0.346, 0.402);
  upper.bezierCurveTo(0.323, 0.258, 0.244, 0.229, 0.182, 0.295);
  upper.bezierCurveTo(0.110, 0.376, 0.200, 0.632, 0.128, 0.744);
  upper.bezierCurveTo(0.049, 0.928, -0.252, 0.938, -0.479, 0.829);
  upper.bezierCurveTo(-0.741, 0.766, -0.828, 0.572, -0.898, 0.41);
  upper.quadraticCurveTo(-0.946, 0.306, -1.058, 0.368);

  const lower = new THREE.Shape();
  lower.moveTo(1.071, -0.286);
  lower.bezierCurveTo(0.969, -0.668, 0.718, -0.94, 0.258, -1.08);
  lower.quadraticCurveTo(0.054, -1.118, 0.041, -0.986);
  lower.bezierCurveTo(0.033, -0.872, 0.252, -0.853, 0.420, -0.752);
  lower.bezierCurveTo(0.472, -0.719, 0.397, -0.64, 0.416, -0.547);
  lower.quadraticCurveTo(0.434, -0.467, 0.505, -0.479);
  lower.bezierCurveTo(0.646, -0.501, 0.597, -0.672, 0.710, -0.589);
  lower.quadraticCurveTo(0.81, -0.510, 0.832, -0.414);
  lower.bezierCurveTo(0.866, -0.257, 0.968, -0.232, 1.071, -0.286);

  const cock = new THREE.Shape();
  cock.moveTo(-1.083, -0.28);
  cock.bezierCurveTo(-1.034, -0.444, -0.928, -0.532, -0.815, -0.548);
  cock.bezierCurveTo(-0.671, -0.570, -0.655, -0.426, -0.543, -0.409);
  cock.bezierCurveTo(-0.395, -0.384, -0.390, -0.534, -0.482, -0.577);
  cock.bezierCurveTo(-0.628, -0.653, -0.582, -0.73, -0.744, -0.739);
  cock.bezierCurveTo(-0.910, -0.744, -1.115, -0.473, -1.083, -0.28);

  return [upper, lower, cock];
}

type Mount = { x: number; y: number; z: number; scale: number; angle?: number };

function repeatMesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, mounts: Mount[]) {
  const instances = new THREE.InstancedMesh(geometry, material, mounts.length);
  const guide = new THREE.Object3D();
  mounts.forEach(({ x, y, z, scale, angle = 0 }, index) => {
    guide.position.set(x, y, z);
    guide.scale.setScalar(scale);
    guide.rotation.z = angle;
    guide.updateMatrix();
    instances.setMatrixAt(index, guide.matrix);
  });
  parent.add(instances);
  return instances;
}

class HairspringCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }

  getPoint(t: number, target = new THREE.Vector3()) {
    const radius = 0.052 + t * 0.150;
    const angle = t * turn * 4.2 + 0.46;
    return target.set(radius * Math.cos(angle), radius * Math.sin(angle), 0);
  }
}

export function buildWatchMovement() {
  const group = new THREE.Group();
  group.name = 'Mechanical movement';
  group.visible = false;
  const texture = brushedTexture();
  const plate = metal('#656c6d', 0.44, 0.81);
  const bridge = metal('#a5a6a0', 0.34);
  bridge.map = texture;
  const steel = metal('#bbc0c4', 0.16, 1.45);
  const screw = metal('#5c6a81', 0.26);
  const dark = metal('#24252a', 0.45, 0.68);
  const gold = metal('#c99b56', 0.34, 1.15);
  const goldBevel = metal('#dcbf84', 0.18, 1.4);
  const bronze = metal('#b47a52', 0.30, 1.28);
  const jewel = new THREE.MeshPhysicalMaterial({
    color: '#aa2551', emissive: '#4b1028', emissiveIntensity: 0.24,
    metalness: 0.35, roughness: 0.21, clearcoat: 1, envMapIntensity: 1.4,
  });

  mesh(group, disk(1.177, 0.075), plate, 0, 0, -0.206);
  mesh(group, ring(1.163, 1.227, 0.220), dark, 0, 0, -0.083);
  mesh(group, ring(1.160, 1.232, 0.055), goldBevel, 0, 0, 0.088);
  mesh(group, ring(1.173, 1.201, 0.019), steel, 0, 0, 0.115);

  const machining = [];
  for (let row = -3; row <= 3; row += 1) {
    for (let column = -3; column <= 3; column += 1) {
      const x = (column + (row % 2) * 0.5) * 0.29;
      const y = row * 0.27;
      if (Math.hypot(x, y) < 0.985) machining.push({ x, y, z: -0.167, scale: 1 });
    }
  }
  repeatMesh(group, new THREE.RingGeometry(0.124, 0.128, 28), bridge, machining);
  repeatMesh(group, new THREE.RingGeometry(0.100, 0.104, 28), plate, machining);

  const phases = toothPhases();
  const wheels = train.map((part, index) => {
    const rotor = new THREE.Group();
    rotor.name = part.name;
    rotor.position.set(part.x, part.y, -0.021);
    group.add(rotor);
    const depth = index === 0 ? 0.041 : 0.034;
    mesh(rotor, carved(wheelShape(part.radius, part.teeth, part.spokes), depth, 0.0045), [gold, goldBevel]);
    mesh(rotor, ring(part.radius * 0.79, part.radius * 0.85, 0.015, 64), index === 0 ? bronze : goldBevel, 0, 0, depth);
    mesh(rotor, disk(part.radius * 0.22, 0.063, 32), steel, 0, 0, depth * 0.53);
    return rotor;
  });

  mesh(wheels[0], disk(0.392, 0.082), bronze, 0, 0, -0.055);
  mesh(wheels[0], ring(0.327, 0.349, 0.024), steel, 0, 0, -0.010);
  mesh(wheels[0], carved(wheelShape(0.217, 28, 4), 0.023, 0.004), [steel, goldBevel], 0, 0, 0.056);

  const balance = new THREE.Group();
  balance.name = 'Balance wheel';
  balance.position.set(balanceX, balanceY, 0.031);
  group.add(balance);
  mesh(balance, carved(wheelShape(0.411, 0, 4), 0.049, 0.009), [bronze, goldBevel]);
  mesh(balance, ring(0.366, 0.414, 0.031, 96), goldBevel, 0, 0, 0.055);
  const weights = Array.from({ length: 8 }, (_, index) => {
    const angle = index * turn / 8;
    return { x: Math.cos(angle) * 0.385, y: Math.sin(angle) * 0.385, z: 0.08, scale: 1, angle };
  });
  repeatMesh(balance, disk(0.025, 0.026, 16), steel, weights);

  const spring = mesh(group, new THREE.TubeGeometry(new HairspringCurve(), 180, 0.006, 5, false), screw, balanceX, balanceY, 0.097);
  spring.name = 'Hairspring';

  const leverShape = new THREE.Shape();
  leverShape.moveTo(-0.227, -0.035);
  leverShape.quadraticCurveTo(-0.100, 0.054, 0.059, 0.039);
  leverShape.lineTo(0.104, 0.139);
  leverShape.lineTo(0.151, 0.120);
  leverShape.lineTo(0.124, 0.004);
  leverShape.lineTo(0.161, -0.063);
  leverShape.lineTo(0.123, -0.099);
  leverShape.lineTo(0.042, -0.039);
  leverShape.quadraticCurveTo(-0.067, -0.051, -0.221, -0.067);
  leverShape.closePath();
  const lever = mesh(group, carved(leverShape, 0.019, 0.004), [steel, dark], -0.142, -0.515, 0.070);
  lever.name = 'Pallet fork';
  mesh(lever, disk(0.031, 0.018, 16), jewel, 0.136, 0.114, 0.023);

  bridgeShapes().forEach((shape, index) => {
    const bridgeMesh = mesh(group, carved(shape, 0.047, 0.015), [bridge, steel], 0, 0, index === 2 ? 0.116 : 0.101);
    bridgeMesh.name = ['Train bridge', 'Lower bridge', 'Balance cock'][index];
  });

  const jewels = [
    { x: 0.245, y: 0.332, z: 0.172, scale: 1.06 },
    { x: 0.672, y: -0.064, z: 0.060, scale: 0.73 },
    { x: 0.492, y: -0.555, z: 0.171, scale: 0.99 },
    { x: 0.121, y: -0.558, z: 0.066, scale: 0.72 },
    { x: balanceX, y: balanceY, z: 0.183, scale: 1.25 },
    { x: -0.49, y: 0.47, z: 0.072, scale: 0.77 },
    { x: 0.015, y: 0.803, z: 0.167, scale: 0.76 },
  ];
  repeatMesh(group, ring(0.047, 0.084, 0.024, 32), goldBevel, jewels);
  repeatMesh(group, disk(0.054, 0.037, 32), jewel, jewels);
  repeatMesh(group, disk(0.015, 0.044, 16), steel, jewels);

  const screws = [
    { x: -0.955, y: 0.461, z: 0.163, scale: 1, angle: -0.27 },
    { x: -0.665, y: 0.874, z: 0.163, scale: 0.85, angle: 1.12 },
    { x: 0.525, y: 0.901, z: 0.163, scale: 1.05, angle: 0.83 },
    { x: 0.808, y: 0.588, z: 0.161, scale: 0.8, angle: 1.38 },
    { x: 0.953, y: -0.364, z: 0.163, scale: 0.94, angle: 0.39 },
    { x: 0.348, y: -0.972, z: 0.163, scale: 0.88, angle: 1.64 },
    { x: -0.945, y: -0.532, z: 0.181, scale: 0.98, angle: -0.72 },
    { x: -0.736, y: -0.649, z: 0.181, scale: 0.69, angle: 0.87 },
  ];
  repeatMesh(group, disk(0.057, 0.028, 28), screw, screws);
  repeatMesh(group, disk(0.043, 0.010, 28), steel, screws.map((item) => ({ ...item, z: item.z + 0.012 * item.scale })));
  repeatMesh(group, new THREE.BoxGeometry(0.071, 0.014, 0.006), dark, screws.map((item) => ({ ...item, z: item.z + 0.018 * item.scale })));

  const materials = [plate, bridge, steel, screw, dark, gold, goldBevel, bronze, jewel];

  function setTime(seconds: number, animate: boolean) {
    const time = animate ? Math.max(0, seconds) : 0;
    const cycle = time * 7;
    const tick = Math.floor(cycle);
    const step = THREE.MathUtils.smoothstep(cycle % 1, 0, 0.32);
    const tooth = (tick + step) * 0.5;
    wheels.forEach((wheel, index) => {
      const part = train[index];
      const direction = index % 2 === 0 ? 1 : -1;
      wheel.rotation.z = phases[index] + direction * (tooth % part.teeth) * turn / part.teeth;
    });
    const beat = Math.sin(cycle * Math.PI);
    balance.rotation.z = beat * 1.55;
    spring.scale.setScalar(1 + beat * 0.065);
    lever.rotation.z = Math.tanh(Math.cos(cycle * Math.PI) * 3) * 0.16;
  }

  function disposeMaterial() {
    texture.dispose();
    materials.forEach((material) => material.dispose());
  }

  setTime(0, false);
  return { group, setTime, disposeMaterial };
}
