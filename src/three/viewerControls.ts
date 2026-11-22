import { createWatchScene } from './watchScene';
import type { WatchFinish } from './watchScene';

type CameraPose = { pitch: number; yaw: number; roll: number; distance: number; focusY: number };

const presets = {
  whole: { pitch: 0.12, yaw: -0.33, roll: -0.11, distance: 11.5, focusY: 0 },
  dial: { pitch: 0.05, yaw: -0.12, roll: 0, distance: 5.9, focusY: 0.06 },
  case: { pitch: 0.13, yaw: -1.12, roll: -0.09, distance: 6.5, focusY: 0.02 },
  bracelet: { pitch: -0.02, yaw: -1.30, roll: 0.15, distance: 7, focusY: 1.02 },
} satisfies Record<string, CameraPose>;

export type WatchView = keyof typeof presets;
export type ViewerStatus = 'loading' | 'ready' | 'unavailable';

type ViewerEvents = {
  onStatus: (status: ViewerStatus) => void;
  onDrag: (active: boolean) => void;
  onOrbit: () => void;
  onReset: () => void;
};

type PointerPosition = { x: number; y: number };

const fields = ['pitch', 'yaw', 'roll', 'distance', 'focusY'] as const;
const fullTurn = Math.PI * 2;
const limit = (number: number, min: number, max: number) => Math.max(min, Math.min(max, number));

export function mountWatchViewer(canvas: HTMLCanvasElement, stage: HTMLElement, initialFinish: WatchFinish, events: ViewerEvents) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Map<number, PointerPosition>();
  let model: ReturnType<typeof createWatchScene> | undefined;
  let finish = initialFinish;
  let visible = false;
  let contextLost = false;
  let loadFailed = false;
  let frame = 0;
  let lastTime = 0;
  let pinch = 0;
  let pose: CameraPose = { ...presets.whole };
  let target: CameraPose = { ...presets.whole };

  function renderPose() {
    if (!model) return;
    model.watch.rotation.set(pose.pitch, pose.yaw, pose.roll);
    model.camera.position.set(0, pose.focusY * 0.45, pose.distance);
    model.camera.lookAt(0, pose.focusY, 0);
    model.render();
  }

  function requestDraw() {
    if (!frame && model && visible && !contextLost) frame = window.requestAnimationFrame(draw);
  }

  function draw(time: number) {
    frame = 0;
    if (!visible || contextLost) return;
    const delay = limit(time - lastTime, 8, 36);
    lastTime = time;
    const factor = motion.matches ? 1 : 1 - Math.exp(-delay / 58);
    let changing = false;
    for (const property of fields) {
      const remaining = target[property] - pose[property];
      if (Math.abs(remaining) < 0.0015) {
        pose[property] = target[property];
      } else {
        pose[property] += remaining * factor;
        changing = true;
      }
    }
    renderPose();
    if (changing && !motion.matches) requestDraw();
  }

  function initialize() {
    if (model || loadFailed) return;
    try {
      model = createWatchScene(canvas, finish);
      renderPose();
      events.onStatus('ready');
    } catch {
      model?.dispose();
      model = undefined;
      loadFailed = true;
      events.onStatus('unavailable');
    }
  }

  function resize() {
    model?.resize();
    requestDraw();
  }

  function setVisible(value: boolean) {
    visible = value;
    if (visible) {
      initialize();
      resize();
    } else if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function setView(view: WatchView) {
    const next = presets[view];
    const turns = Math.round((pose.yaw - next.yaw) / fullTurn);
    target = { ...next, yaw: next.yaw + turns * fullTurn };
    requestDraw();
  }

  function orbit(pitch: number, yaw: number) {
    target.pitch = limit(target.pitch + pitch, -1.32, 1.32);
    target.yaw += yaw;
    events.onOrbit();
    requestDraw();
  }

  function zoom(factor: number) {
    target.distance = limit(target.distance * factor, 4.2, 18);
    requestDraw();
  }

  function pointerSpan() {
    const [first, second] = pointers.values();
    return second ? Math.hypot(second.x - first.x, second.y - first.y) : 0;
  }

  function pointerDown(event: PointerEvent) {
    if (!model || contextLost || (event.pointerType === 'mouse' && event.button !== 0)) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch = pointerSpan();
    events.onDrag(true);
  }

  function pointerMove(event: PointerEvent) {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      const span = pointerSpan();
      if (pinch > 0 && span > 0) zoom(pinch / span);
      pinch = span;
      return;
    }
    orbit((event.clientY - previous.y) * 0.009, (event.clientX - previous.x) * 0.0105);
  }

  function pointerEnd(event: PointerEvent) {
    pointers.delete(event.pointerId);
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    pinch = pointerSpan();
    if (pointers.size === 0) events.onDrag(false);
  }

  function keyDown(event: KeyboardEvent) {
    if (!model || contextLost || event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case 'ArrowRight': orbit(0, 0.22); break;
      case 'ArrowLeft': orbit(0, -0.22); break;
      case 'ArrowUp': orbit(-0.18, 0); break;
      case 'ArrowDown': orbit(0.18, 0); break;
      case '+':
      case '=': zoom(0.84); break;
      case '-': zoom(1.19); break;
      case 'Home':
        setView('whole');
        events.onReset();
        break;
      default: return;
    }
    event.preventDefault();
  }

  function handleContextLost(event: Event) {
    event.preventDefault();
    contextLost = true;
    events.onStatus('unavailable');
  }

  function handleContextRestored() {
    if (!model) return;
    contextLost = false;
    events.onStatus('ready');
    resize();
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);
  canvas.addEventListener('lostpointercapture', pointerEnd);
  canvas.addEventListener('keydown', keyDown);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);
  motion.addEventListener?.('change', requestDraw);

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(stage);
  else window.addEventListener('resize', resize);

  const intersectionObserver = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 })
    : null;
  if (intersectionObserver) intersectionObserver.observe(stage);
  else setVisible(true);

  function setFinish(value: WatchFinish) {
    finish = value;
    model?.setFinish(value);
    requestDraw();
  }

  function dispose() {
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    if (!resizeObserver) window.removeEventListener('resize', resize);
    if (frame) window.cancelAnimationFrame(frame);
    model?.dispose();
    canvas.removeEventListener('pointerdown', pointerDown);
    canvas.removeEventListener('pointermove', pointerMove);
    canvas.removeEventListener('pointerup', pointerEnd);
    canvas.removeEventListener('pointercancel', pointerEnd);
    canvas.removeEventListener('lostpointercapture', pointerEnd);
    canvas.removeEventListener('keydown', keyDown);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    motion.removeEventListener?.('change', requestDraw);
  }

  return { setView, setFinish, zoom, dispose };
}
