import { createWatchScene } from './watchScene'

type Events = {
  onState: (state: 'ready' | 'unavailable') => void
  onDrag: (dragging: boolean) => void
}

const front = { pitch: .2, yaw: -.41, roll: -.37 }
const inside = { pitch: .06, yaw: -.17, roll: -.09 }
const fullTurn = Math.PI * 2
const nudges = {
  left: { yaw: -Math.PI / 9, pitch: 0 },
  right: { yaw: Math.PI / 9, pitch: 0 },
  up: { yaw: 0, pitch: -.22 },
  down: { yaw: 0, pitch: .22 },
}

export type HeroNudge = keyof typeof nudges

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function mountHeroWatch(canvas: HTMLCanvasElement, events: Events) {
  const studio = createWatchScene(canvas, 'solstice', { showMovement: true })
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const pose = { ...front, yaw: motion.matches ? front.yaw : front.yaw - .22 }
  let target = { ...front }
  let open = 0
  let openTarget = 0
  let dragging: { id: number; x: number; y: number } | undefined
  let visible = true
  let lost = false
  let frameId = 0
  let lastPaint = 0
  let lastSecond = -1
  let needsPaint = true

  function draw(timestamp: number) {
    frameId = 0
    if (lost || !visible || document.hidden) return

    const closeEnough = Math.abs(pose.yaw - target.yaw) < .001 &&
      Math.abs(pose.pitch - target.pitch) < .001 &&
      Math.abs(pose.roll - target.roll) < .001 && Math.abs(open - openTarget) < .001
    const settling = !closeEnough
    const step = motion.matches ? 1000 : settling || dragging || open > .001 ? 1000 / 30 - 1 : 125
    const date = new Date()
    const second = date.getSeconds()
    const tick = motion.matches ? lastSecond !== second : timestamp - lastPaint >= step

    if (needsPaint || tick) {
      const elapsed = clamp(timestamp - lastPaint, 0, 48)
      const easing = motion.matches || closeEnough ? 1 : 1 - Math.exp(-elapsed / 108)
      pose.pitch += (target.pitch - pose.pitch) * easing
      pose.yaw += (target.yaw - pose.yaw) * easing
      pose.roll += (target.roll - pose.roll) * easing
      open += (openTarget - open) * easing
      studio.watch.rotation.set(pose.pitch, pose.yaw, pose.roll)

      const aspect = studio.camera.aspect
      const distance = Math.max(8.85 + .8 * open, (5.4 + 2.6 * open) / aspect)
      const offset = -.16 - .48 * open
      studio.camera.position.set(offset, .02 + .28 * open, distance)
      studio.camera.lookAt(offset, .02 + .28 * open, 0)
      studio.setTime(date, !motion.matches)
      studio.setMovement(open, timestamp / 1000, !motion.matches)
      studio.render()

      lastSecond = second
      lastPaint = timestamp
      needsPaint = false
    }
    schedule()
  }

  function schedule() {
    if (!frameId && visible && !document.hidden && !lost) frameId = window.requestAnimationFrame(draw)
  }

  function pause() {
    if (frameId) window.cancelAnimationFrame(frameId)
    frameId = 0
  }

  function requestPaint() {
    needsPaint = true
    schedule()
  }

  function resize() {
    studio.resize()
    requestPaint()
  }

  function reset() {
    const next = openTarget ? inside : front
    const turns = Math.round((pose.yaw - next.yaw) / fullTurn)
    target = { ...next, yaw: next.yaw + turns * fullTurn }
    requestPaint()
  }

  function setOpen(value: boolean) {
    openTarget = value ? 1 : 0
    reset()
  }

  function rotate(dx: number, dy: number) {
    target.yaw += dx
    target.pitch = clamp(target.pitch + dy, -1.2, 1.2)
    requestPaint()
  }

  function nudge(direction: HeroNudge) {
    if (lost) return
    const { yaw, pitch } = nudges[direction]
    rotate(yaw, pitch)
  }

  function pointerDown(event: PointerEvent) {
    if (lost || dragging || (event.pointerType === 'mouse' && event.button !== 0)) return
    canvas.setPointerCapture?.(event.pointerId)
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY }
    events.onDrag(true)
  }

  function pointerMove(event: PointerEvent) {
    if (!dragging || dragging.id !== event.pointerId) return
    rotate((event.clientX - dragging.x) * .0105, (event.clientY - dragging.y) * .009)
    dragging.x = event.clientX
    dragging.y = event.clientY
  }

  function pointerEnd(event: PointerEvent) {
    if (dragging?.id !== event.pointerId) return
    dragging = undefined
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
    events.onDrag(false)
  }

  function keyDown(event: KeyboardEvent) {
    if (lost || event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft': nudge('left'); break
      case 'ArrowRight': nudge('right'); break
      case 'ArrowUp': nudge('up'); break
      case 'ArrowDown': nudge('down'); break
      case 'Home': reset(); break
      default: return
    }
    event.preventDefault()
  }

  function visibilityChange() {
    if (!visible || document.hidden) pause()
    else requestPaint()
  }

  function contextLost(event: Event) {
    event.preventDefault()
    lost = true
    dragging = undefined
    pause()
    events.onDrag(false)
    events.onState('unavailable')
  }

  function contextRestored() {
    lost = false
    requestPaint()
    events.onState('ready')
  }

  // Paint the first frame before revealing the canvas.
  try {
    draw(performance.now())
  } catch (error) {
    pause()
    studio.dispose()
    throw error
  }

  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerup', pointerEnd)
  canvas.addEventListener('pointercancel', pointerEnd)
  canvas.addEventListener('lostpointercapture', pointerEnd)
  canvas.addEventListener('keydown', keyDown)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  document.addEventListener('visibilitychange', visibilityChange)
  motion.addEventListener?.('change', requestPaint)

  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      visibilityChange()
    }, { threshold: .01 })
    : null
  observer?.observe(canvas)

  const sizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  if (sizeObserver) sizeObserver.observe(canvas)
  else window.addEventListener('resize', resize)

  events.onState('ready')

  function dispose() {
    pause()
    observer?.disconnect()
    sizeObserver?.disconnect()
    if (!sizeObserver) window.removeEventListener('resize', resize)
    canvas.removeEventListener('pointerdown', pointerDown)
    canvas.removeEventListener('pointermove', pointerMove)
    canvas.removeEventListener('pointerup', pointerEnd)
    canvas.removeEventListener('pointercancel', pointerEnd)
    canvas.removeEventListener('lostpointercapture', pointerEnd)
    canvas.removeEventListener('keydown', keyDown)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', contextRestored)
    document.removeEventListener('visibilitychange', visibilityChange)
    motion.removeEventListener?.('change', requestPaint)
    studio.dispose()
  }

  return { setOpen, reset, nudge, dispose }
}
