import * as THREE from 'three';
import { buildWatch } from './watchMesh';
import type { WatchFinish } from './watchMesh';

export type { WatchFinish } from './watchMesh';

function createStudio(renderer: THREE.WebGLRenderer, heroLighting = false) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#302b31');

  function softbox(width: number, height: number, position: [number, number, number], color: string, exposure: number) {
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(exposure), side: THREE.DoubleSide }),
    );
    surface.position.set(...position);
    surface.lookAt(0, 0, 0);
    studio.add(surface);
    return surface;
  }

  const panels = [
    softbox(7.2, 6.8, [-4, 5.3, 5.1], '#fff1db', 3.4),
    softbox(2.1, 7.8, [4.4, 1.8, 3.3], '#fff6eb', 3.0),
    softbox(1.1, 7.9, [-4.3, -0.4, 1.3], '#fff7ee', 1.55),
    softbox(7.5, 3.2, [1, -5.4, 3.5], '#9a8ba2', 1.45),
    softbox(4.2, 5.1, [-3.1, 3.8, -5], '#ece8eb', 2.3),
    softbox(3.1, 5.3, [4.1, -2.4, -4.1], '#ffcc9e', 2.3),
  ];
  if (heroLighting) panels.push(softbox(5.4, 3.9, [0.5, 1.5, 7], '#fff0d9', 0.68));

  const generator = new THREE.PMREMGenerator(renderer);
  try {
    // The hero only reflects large, soft panels, so a smaller capture keeps the same broad highlights.
    return generator.fromScene(studio, 0.025, 0.1, 20, { size: heroLighting ? 128 : 256 });
  } finally {
    generator.dispose();
    panels.forEach((panel) => {
      panel.geometry.dispose();
      panel.material.dispose();
    });
  }
}

export function createWatchScene(
  canvas: HTMLCanvasElement,
  finish: WatchFinish,
  options: { showMovement?: boolean } = {},
) {
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true, powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  try {
    const environment = createStudio(renderer, options.showMovement);
    const scene = new THREE.Scene();
    scene.environment = environment.texture;
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 80);
    camera.position.set(0, 0, 12);
    camera.lookAt(0, 0, 0);

    const keyLight = new THREE.DirectionalLight('#fff2dd', 1.8);
    keyLight.position.set(-3.2, 5.4, 6.2);
    const fillLight = new THREE.DirectionalLight('#f8edf3', 0.9);
    fillLight.position.set(5.2, 0.8, 3.9);
    const rearLight = new THREE.DirectionalLight('#ffddc2', 0.7);
    rearLight.position.set(-3, 2, -5);
    const ambient = new THREE.HemisphereLight('#f7efe2', '#655e70', 0.55);
    scene.add(keyLight, fillLight, rearLight, ambient);

    const model = buildWatch(finish, options);
    const watch = model.group;
    watch.rotation.set(0.12, -0.24, 0);
    scene.add(watch);
    let renderWidth = 0;
    let renderHeight = 0;
    let renderRatio = 0;

    function resize() {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const desktop = width >= 730;
      const deviceRatio = window.devicePixelRatio || 1;
      const pixelBudget = options.showMovement ? 1_150_000 : 1_900_000;
      const ratio = Math.min(deviceRatio, desktop ? 1.65 : 1.5, Math.sqrt(pixelBudget / (width * height)));
      if (width === renderWidth && height === renderHeight && ratio === renderRatio) return;
      renderer.setDrawingBufferSize(width, height, ratio);
      renderWidth = width;
      renderHeight = height;
      renderRatio = ratio;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function render() {
      renderer.render(scene, camera);
    }

    function dispose() {
      scene.remove(watch);
      scene.environment = null;
      model.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }

    resize();
    return {
      scene, camera, renderer, watch, keyLight, fillLight, secondHand: model.secondHand,
      setFinish: model.setFinish, setTime: model.setTime, setMovement: model.setMovement, resize, render, dispose,
    };
  } catch (error) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}
