import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { EditionId } from '../catalog';
import { buildWatchMovement } from './watchMovement';

export type WatchFinish = EditionId;

const finishes = {
  solstice: { metal: '#c2a16a', polish: '#e2c189', dial: '#b49661', print: '#2d2118', inlay: '#e1cba1' },
  nocturne: { metal: '#93979a', polish: '#d9dfe5', dial: '#292a2b', print: '#e7e0d7', inlay: '#ddd6c7' },
  meridian: { metal: '#bc8d7c', polish: '#e8ad98', dial: '#762a3b', print: '#f5d4b5', inlay: '#efc5ab' },
} satisfies Record<WatchFinish, Record<string, string>>;

function paintTexture(size: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');
  paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeSunburstTexture() {
  const size = 512;
  return paintTexture(size, (context) => {
    const pixels = context.createImageData(size, size);
    const sectors = Array.from({ length: 2048 }, (_, index) => {
      const value = Math.sin(index * 127.1 + 69.5) * 43758.5453;
      return value - Math.floor(value);
    });

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x - size / 2;
        const dy = y - size / 2;
        const angle = Math.atan2(dy, dx);
        const distance = Math.min(1, Math.hypot(dx, dy) / (size / 2));
        const sector = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * sectors.length) % sectors.length;
        const grain = sectors[sector] * (10 + 25 * distance);
        const sunburst = Math.cos(angle + 1.6) * 12 + Math.cos(angle * 2 - 0.65) * 12;
        const shade = 218 + sunburst + grain - distance * 18;
        const index = (y * size + x) * 4;
        pixels.data[index] = shade;
        pixels.data[index + 1] = shade;
        pixels.data[index + 2] = shade;
        pixels.data[index + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  });
}

function makeWordmarkTexture() {
  return paintTexture(512, (context) => {
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '142px Georgia, serif';
    const letters = ['A', 'U', 'R', 'A'];
    letters.forEach((letter, index) => context.fillText(letter, 83 + index * 115, 256));
  });
}

function createMaterials() {
  const sunburst = makeSunburstTexture();
  const wordmark = makeWordmarkTexture();
  return {
    brushed: new THREE.MeshPhysicalMaterial({ metalness: 0.96, roughness: 0.29, anisotropy: 0.65, envMapIntensity: 1.5 }),
    polished: new THREE.MeshStandardMaterial({ metalness: 0.98, roughness: 0.13, envMapIntensity: 1.65 }),
    chamfer: new THREE.MeshStandardMaterial({ metalness: 0.84, roughness: 0.25, envMapIntensity: 1.3 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: '#393037', metalness: 0.8, roughness: 0.36 }),
    gasket: new THREE.MeshStandardMaterial({ color: '#151215', metalness: 0.15, roughness: 0.5 }),
    dial: new THREE.MeshPhysicalMaterial({ map: sunburst, metalness: 0.52, roughness: 0.48, anisotropy: 0.7, envMapIntensity: 1.18 }),
    print: new THREE.MeshBasicMaterial(),
    logo: new THREE.MeshBasicMaterial({ map: wordmark, transparent: true, depthWrite: false }),
    engraving: new THREE.MeshBasicMaterial({ color: '#44362b', map: wordmark, transparent: true, depthWrite: false }),
    inlay: new THREE.MeshStandardMaterial({ metalness: 0.39, roughness: 0.41 }),
    crystal: new THREE.MeshPhysicalMaterial({
      color: '#e2e7f8', roughness: 0.17, metalness: 0.1, clearcoat: 1,
      transparent: true, opacity: 0.10, depthWrite: false, envMapIntensity: 0.9,
    }),
  };
}

type WatchMaterials = ReturnType<typeof createMaterials>;

function addMesh<T extends THREE.BufferGeometry>(
  group: THREE.Group, geometry: T, material: THREE.Material, x = 0, y = 0, z = 0,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function revolved(profile: [number, number][], segments = 128) {
  const geometry = new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function disk(radius: number, thickness: number, sides = 128) {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, sides);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function makeLugGeometry() {
  const lug = new THREE.Shape();
  lug.moveTo(-1.04, 0.83);
  lug.bezierCurveTo(-1.03, 1.18, -0.94, 1.48, -0.80, 1.56);
  lug.quadraticCurveTo(-0.69, 1.62, -0.59, 1.59);
  lug.lineTo(0.59, 1.59);
  lug.quadraticCurveTo(0.69, 1.62, 0.80, 1.56);
  lug.bezierCurveTo(0.94, 1.48, 1.03, 1.18, 1.04, 0.83);
  lug.closePath();
  return new THREE.ExtrudeGeometry(lug, {
    depth: 0.23, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06,
    bevelSegments: 3, curveSegments: 12, steps: 1,
  });
}

function makeCrown(group: THREE.Group, material: WatchMaterials) {
  const stem = new THREE.CylinderGeometry(0.125, 0.125, 0.29, 32);
  stem.rotateZ(-Math.PI / 2);
  addMesh(group, stem, material.darkMetal, 1.42, 0, -0.035);

  const outer = new THREE.LatheGeometry([
    new THREE.Vector2(0.08, 0), new THREE.Vector2(0.19, 0), new THREE.Vector2(0.218, 0.045),
    new THREE.Vector2(0.218, 0.205), new THREE.Vector2(0.185, 0.24), new THREE.Vector2(0, 0.24),
  ], 64);
  outer.rotateZ(-Math.PI / 2);
  addMesh(group, outer, material.polished, 1.47, 0, -0.035);

  const gripGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.18);
  const grip = new THREE.InstancedMesh(gripGeometry, material.brushed, 32);
  const guide = new THREE.Object3D();
  for (let index = 0; index < grip.count; index += 1) {
    const angle = index * 2 * Math.PI / grip.count;
    guide.position.set(1.585, Math.cos(angle) * 0.216, -0.035 + Math.sin(angle) * 0.216);
    guide.rotation.set(angle, 0, 0);
    guide.scale.set(0.156, 0.028, 0.018);
    guide.updateMatrix();
    grip.setMatrixAt(index, guide.matrix);
  }
  group.add(grip);

  const inset = new THREE.CylinderGeometry(0.128, 0.128, 0.012, 32);
  inset.rotateZ(-Math.PI / 2);
  addMesh(group, inset, material.brushed, 1.713, 0, -0.035);

  const crest = addMesh(group, new THREE.PlaneGeometry(0.235, 0.235), material.engraving, 1.721, 0, -0.035);
  crest.rotation.y = Math.PI / 2;
}

function makeCase(group: THREE.Group, dial: THREE.Group, material: WatchMaterials) {
  const upperLug = addMesh(group, makeLugGeometry(), material.brushed, 0, 0, -0.25);
  const lowerLug = upperLug.clone();
  lowerLug.rotation.z = Math.PI;
  group.add(lowerLug);

  addMesh(group, revolved([
    [1.24, -0.28], [1.33, -0.24], [1.39, -0.195], [1.425, -0.14], [1.43, -0.11],
    [1.43, 0.12], [1.41, 0.17], [1.365, 0.20], [1.25, 0.20],
  ]), material.brushed);
  addMesh(group, revolved([
    [1.34, -0.23], [1.392, -0.191], [1.43, -0.131], [1.434, -0.108], [1.431, -0.086],
  ]), material.polished);
  addMesh(group, revolved([[1.417, 0.087], [1.435, 0.108], [1.437, 0.125], [1.421, 0.143]]), material.gasket);
  addMesh(dial, revolved([
    [1.41, 0.129], [1.443, 0.147], [1.443, 0.17], [1.435, 0.19], [1.37, 0.259],
    [1.322, 0.288], [1.239, 0.288], [1.205, 0.265], [1.201, 0.208],
  ]), material.polished);
  addMesh(dial, revolved([[1.205, 0.209], [1.207, 0.247], [1.223, 0.273], [1.237, 0.278]]), material.chamfer);
  addMesh(dial, disk(1.233, 0.064), material.dial, 0, 0, 0.197);

  // The outer crystal and bezel edge remain legible from a shallow viewing angle.
  addMesh(dial, revolved([[1.225, 0.279], [1.22, 0.318], [1.204, 0.339], [1.183, 0.351]]), material.crystal);

  const caseback = addMesh(group, revolved([
    [0, -0.338], [0.97, -0.338], [1.025, -0.335], [1.055, -0.319],
    [1.15, -0.314], [1.21, -0.306], [1.262, -0.284], [1.28, -0.25],
  ]), material.brushed);
  caseback.name = 'Caseback';

  const engraving = addMesh(group, new THREE.PlaneGeometry(0.88, 0.88), material.engraving, 0, 0, -0.345);
  engraving.rotation.y = Math.PI;
  for (const radius of [0.83, 0.95, 1.11]) {
    addMesh(group, new THREE.TorusGeometry(radius, 0.005, 6, 120), material.darkMetal, 0, 0, -0.338);
  }

  const screwGeometry = disk(0.048, 0.021, 16);
  const grooveGeometry = new THREE.BoxGeometry(0.062, 0.013, 0.006);
  for (let index = 0; index < 8; index += 1) {
    const angle = index * Math.PI / 4 + Math.PI / 8;
    const x = Math.sin(angle) * 1.16;
    const y = Math.cos(angle) * 1.16;
    addMesh(group, screwGeometry, material.polished, x, y, -0.337);
    const groove = addMesh(group, grooveGeometry, material.darkMetal, x, y, -0.35);
    groove.rotation.z = angle;
  }

  makeCrown(group, material);
}

function makeDial(group: THREE.Group, material: WatchMaterials) {
  const hourGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
  const hours = new THREE.InstancedMesh(hourGeometry, material.polished, 13);
  const inlays = new THREE.InstancedMesh(hourGeometry, material.inlay, 13);
  const minutes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material.print, 60);
  const guide = new THREE.Object3D();
  const indexRadius = 1.016;

  for (let index = 0; index < 13; index += 1) {
    const angle = index * Math.PI / 6;
    const doubled = index % 12 === 0;
    const length = index % 3 === 0 ? 0.183 : 0.149;
    const x = doubled ? (index === 0 ? -0.047 : 0.047) : Math.sin(angle) * indexRadius;
    const y = doubled ? indexRadius : Math.cos(angle) * indexRadius;
    guide.position.set(x, y, 0.258);
    guide.rotation.z = -angle;
    guide.scale.set(0.056, length, 0.062);
    guide.updateMatrix();
    hours.setMatrixAt(index, guide.matrix);
    guide.position.z = 0.29;
    guide.scale.set(0.021, length * 0.76, 0.008);
    guide.updateMatrix();
    inlays.setMatrixAt(index, guide.matrix);
  }

  for (let index = 0; index < minutes.count; index += 1) {
    const angle = index * Math.PI / 30;
    const length = index % 5 === 0 ? 0.045 : 0.03;
    guide.position.set(Math.sin(angle) * 1.156, Math.cos(angle) * 1.156, 0.231);
    guide.rotation.z = -angle;
    guide.scale.set(0.012, length, 1);
    guide.updateMatrix();
    minutes.setMatrixAt(index, guide.matrix);
  }

  group.add(hours, inlays, minutes);
  addMesh(group, new THREE.PlaneGeometry(0.58, 0.58), material.logo, 0, 0.602, 0.235);
}

function makeFacetedHand(length: number, width: number, tail: number) {
  const vertices = [
    0, length, 0.015, -width, 0.145, 0.006, 0, 0.14, 0.044,
    0, 0.14, 0.044, -width, 0.145, 0.006, 0, -tail, 0.016,
    0, length, 0.015, 0, 0.14, 0.044, width, 0.145, 0.006,
    width, 0.145, 0.006, 0, 0.14, 0.044, 0, -tail, 0.016,
    0, length, 0.015, 0, -tail, 0.016, -width, 0.145, 0.006,
    0, length, 0.015, width, 0.145, 0.006, 0, -tail, 0.016,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  geometry.addGroup(0, 6, 0);
  geometry.addGroup(6, 6, 1);
  geometry.addGroup(12, 6, 1);
  return geometry;
}

function makeHands(group: THREE.Group, material: WatchMaterials) {
  const hour = new THREE.Mesh(makeFacetedHand(0.69, 0.073, 0.14), [material.polished, material.chamfer]);
  hour.name = 'Hour hand';
  hour.rotation.z = -((10 + 8 / 60) / 12) * 2 * Math.PI;
  hour.position.z = 0.294;
  const minute = new THREE.Mesh(makeFacetedHand(0.923, 0.052, 0.17), [material.polished, material.chamfer]);
  minute.name = 'Minute hand';
  minute.rotation.z = -(8 / 60) * 2 * Math.PI;
  minute.position.z = 0.339;

  const second = new THREE.Group();
  second.name = 'Seconds hand';
  second.rotation.z = -(37 / 60) * 2 * Math.PI;
  addMesh(second, new THREE.BoxGeometry(0.014, 0.951, 0.014), material.polished, 0, 0.454, 0.385);
  addMesh(second, new THREE.BoxGeometry(0.022, 0.21, 0.021), material.chamfer, 0, -0.093, 0.385);

  group.add(hour, minute, second);
  addMesh(group, disk(0.094, 0.036, 32), material.chamfer, 0, 0, 0.333);
  addMesh(group, disk(0.066, 0.034, 32), material.polished, 0, 0, 0.382);
  addMesh(group, disk(0.033, 0.013, 32), material.chamfer, 0, 0, 0.404);
  return { hour, minute, second };
}

const braceletRadiusY = 3.43;
const braceletRadiusZ = 1.63;
const braceletCenterZ = -1.46;

function braceletPoint(angle: number) {
  return new THREE.Vector3(0, braceletRadiusY * Math.sin(angle), braceletCenterZ + braceletRadiusZ * Math.cos(angle));
}

function makeBracelet(group: THREE.Group, material: WatchMaterials) {
  const start = 0.441;
  const end = Math.PI - 0.13;
  const count = 18;
  const path = new THREE.CatmullRomCurve3(Array.from({ length: 82 }, (_, index) => braceletPoint(start + index * (end - start) / 81)));
  const outer = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.13), material.brushed, count * 4);
  const inner = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.105), material.polished, count * 2);
  const pinsGeometry = new THREE.CylinderGeometry(0.038, 0.038, 0.016, 14);
  pinsGeometry.rotateZ(Math.PI / 2);
  const pins = new THREE.InstancedMesh(pinsGeometry, material.chamfer, count * 4);
  const guide = new THREE.Object3D();
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const linkLength = path.getLength() / count;
  const axis = new THREE.Vector3(1, 0, 0);

  for (let arm = 0; arm < 2; arm += 1) {
    const direction = arm === 0 ? 1 : -1;
    for (let row = 0; row < count; row += 1) {
      const fraction = (row + 0.5) / count;
      path.getPointAt(fraction, point);
      path.getTangentAt(fraction, tangent);
      const angle = Math.atan2(tangent.z, tangent.y) * direction;
      guide.rotation.set(angle, 0, 0);

      const strapWidth = 1.28 + 0.397 * Math.exp(-row * 0.28);
      const midWidth = strapWidth * 0.39;
      const sideWidth = (strapWidth - midWidth) / 2;
      const y = point.y * direction;
      const z = point.z;
      for (let side = 0; side < 2; side += 1) {
        const sign = side === 0 ? 1 : -1;
        const instance = (arm * count + row) * 2 + side;
        guide.position.set(sign * (midWidth + sideWidth) / 2, y, z);
        guide.scale.set(sideWidth - 0.004, linkLength * 0.941, 0.222);
        guide.updateMatrix();
        outer.setMatrixAt(instance, guide.matrix);

        guide.position.set(sign * strapWidth / 2, y, z);
        guide.scale.setScalar(1);
        guide.updateMatrix();
        pins.setMatrixAt(instance, guide.matrix);
      }

      offset.set(0, linkLength * 0.22 * direction, -0.012).applyAxisAngle(axis, angle);
      guide.position.set(0, y + offset.y, z + offset.z);
      guide.scale.set(midWidth - 0.015, linkLength * 0.95, 0.208);
      guide.updateMatrix();
      inner.setMatrixAt(arm * count + row, guide.matrix);
    }
  }

  group.add(outer, inner, pins);
  const claspZ = braceletCenterZ - braceletRadiusZ;
  const clasp = addMesh(group, new RoundedBoxGeometry(1.30, 0.91, 0.236, 4, 0.085), material.brushed, 0, 0, claspZ);
  clasp.name = 'Folding clasp';
  const claspEdge = addMesh(group, new RoundedBoxGeometry(1.05, 0.075, 0.038, 3, 0.017), material.polished, 0, -0.27, claspZ - 0.113);
  claspEdge.rotation.x = Math.PI;
  const engraving = addMesh(group, new THREE.PlaneGeometry(0.51, 0.51), material.engraving, 0, 0.015, claspZ - 0.125);
  engraving.rotation.y = Math.PI;
}

export function buildWatch(initialFinish: WatchFinish, options: { showMovement?: boolean } = {}) {
  const group = new THREE.Group();
  group.name = 'Aura watch';
  const material = createMaterials();
  const dial = options.showMovement ? new THREE.Group() : group;
  let movement: ReturnType<typeof buildWatchMovement> | undefined;
  if (options.showMovement) {
    dial.name = 'Dial assembly';
    group.add(dial);
    addMesh(dial, disk(1.227, 0.041), material.brushed, 0, 0, 0.152);
  }
  makeBracelet(group, material);
  makeCase(group, dial, material);
  makeDial(dial, material);
  const hands = makeHands(dial, material);
  const crystal = addMesh(dial, revolved([[1.22, 0.348], [1.115, 0.384], [0.76, 0.411], [0.38, 0.422], [0, 0.427]]), material.crystal);
  crystal.renderOrder = 2;

  function setTime(date: Date, smooth: boolean) {
    const seconds = date.getSeconds() + (smooth ? date.getMilliseconds() / 1000 : 0);
    const minutes = date.getMinutes() + seconds / 60;
    const hours = date.getHours() % 12 + minutes / 60;
    hands.hour.rotation.z = -hours * Math.PI / 6;
    hands.minute.rotation.z = -minutes * Math.PI / 30;
    hands.second.rotation.z = -seconds * Math.PI / 30;
  }

  function setMovement(open: number, time: number, animate: boolean) {
    if (!options.showMovement) return;
    const amount = THREE.MathUtils.clamp(open, 0, 1);
    const lift = THREE.MathUtils.smoothstep(amount, 0, 0.37);
    const slide = THREE.MathUtils.smoothstep(amount, 0.12, 1);
    dial.position.set(-1.78 * slide, 0.42 * slide, 0.59 * lift + 0.75 * slide);
    dial.rotation.set(0.12 * slide, -0.83 * slide, -0.09 * slide);
    const visible = amount > 0.012;
    if (visible && !movement) {
      movement = buildWatchMovement();
      group.add(movement.group);
    }
    if (!movement) return;
    movement.group.visible = visible;
    if (visible) movement.setTime(time, animate);
  }

  function setFinish(finish: WatchFinish) {
    const colors = finishes[finish as keyof typeof finishes] ?? finishes.solstice;
    material.brushed.color.set(colors.metal);
    material.polished.color.set(colors.polish);
    material.chamfer.color.set(colors.metal);
    material.dial.color.set(colors.dial);
    material.print.color.set(colors.print);
    material.logo.color.set(colors.print);
    material.inlay.color.set(colors.inlay);
  }

  function dispose() {
    const geometry = new Set<THREE.BufferGeometry>();
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) geometry.add(object.geometry);
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    geometry.forEach((item) => item.dispose());
    material.dial.map?.dispose();
    material.logo.map?.dispose();
    Object.values(material).forEach((item) => item.dispose());
    movement?.disposeMaterial();
  }

  setFinish(initialFinish);
  return { group, secondHand: hands.second, setFinish, setTime, setMovement, dispose };
}
