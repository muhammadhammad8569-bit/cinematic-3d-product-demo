import { useEffect, useRef, useState } from 'react'
import type { HeroNudge, mountHeroWatch } from './heroScene'

const directions = [
  { direction: 'left', label: 'Rotate left', mark: '↶' },
  { direction: 'right', label: 'Rotate right', mark: '↷' },
  { direction: 'up', label: 'Tilt up', mark: '↑' },
  { direction: 'down', label: 'Tilt down', mark: '↓' },
] satisfies { direction: HeroNudge; label: string; mark: string }[]

export default function HeroWatch() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const control = useRef<ReturnType<typeof mountHeroWatch> | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const node = canvas.current
    if (!node) return
    let alive = true
    let idle: number | undefined

    const poster = node.closest('.hero')?.querySelector<HTMLImageElement>('.hero-media img')

    async function load() {
      try {
        await poster?.decode?.().catch(() => {})
        if (!alive) return
        const { mountHeroWatch } = await import('./heroScene')
        if (!alive) return

        function mount() {
          if (!alive || !node) return
          try {
            control.current = mountHeroWatch(node, { onState: setState, onDrag: setDragging })
          } catch {
            setState('unavailable')
          }
        }

        if (typeof window.requestIdleCallback === 'function') {
          idle = window.requestIdleCallback(mount, { timeout: 180 })
        } else {
          mount()
        }
      } catch {
        if (alive) setState('unavailable')
      }
    }
    void load()

    return () => {
      alive = false
      if (idle !== undefined) window.cancelIdleCallback?.(idle)
      control.current?.dispose()
      control.current = null
    }
  }, [])

  function toggleMovement() {
    control.current?.setOpen(!open)
    setOpen(!open)
  }

  return (
    <div className="hero-watch" data-state={state} data-dragging={dragging || undefined} data-open={open || undefined}>
      <canvas
        ref={canvas}
        tabIndex={state === 'ready' ? 0 : -1}
        role="group"
        aria-label="Interactive Solstice watch"
        aria-describedby={state === 'ready' ? 'solstice-controls' : undefined}
        aria-hidden={state !== 'ready' || undefined}
      />
      {state === 'ready' && (
        <div className="hero-watch-controls">
          <span className="hero-watch-sr" id="solstice-controls">
            The hands show your local time. Turn or tilt the watch with the buttons, the arrow keys, or by dragging.
            Press Home to reset its position.
          </span>
          <button className="hero-watch-toggle" type="button" onClick={toggleMovement} aria-pressed={open}
            aria-label={open ? 'Close movement' : 'Open movement'}>
            <span className="movement-mark" aria-hidden="true" />
            <span className="hero-watch-toggle-label"><span className="hero-watch-wide-label">{open ? 'Close' : 'Open'}</span> movement</span>
          </button>
          <div className="hero-watch-directions" role="group" aria-label="Watch rotation">
            {directions.map(({ direction, label, mark }) => (
              <button className="hero-watch-nudge" key={direction} type="button" aria-label={label} title={label}
                onClick={() => control.current?.nudge(direction)}>
                <span aria-hidden="true">{mark}</span>
              </button>
            ))}
          </div>
          <button className="hero-watch-reset" type="button" aria-label="Reset view" onClick={() => control.current?.reset()}>
            <span>Reset<span className="hero-watch-wide-label"> view</span></span>
          </button>
        </div>
      )}
      {state === 'unavailable' && (
        <>
          {open && (
            <img className="hero-watch-fallback" src="/assets/solstice-movement.webp" width="800" height="800"
              alt="Close-up of the Solstice movement showing its gears, balance wheel and ruby bearings" />
          )}
          <div className="hero-watch-controls">
            <button className="hero-watch-toggle" type="button" onClick={toggleMovement} aria-pressed={open}>
              <span className="movement-mark" aria-hidden="true" />
              {open ? 'Back to watch' : 'View movement'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
