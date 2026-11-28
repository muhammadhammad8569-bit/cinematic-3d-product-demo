import { useEffect, useRef, useState } from 'react'
import type { mountHeroWatch } from './heroScene'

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

    import('./heroScene').then(({ mountHeroWatch }) => {
      if (alive) control.current = mountHeroWatch(node, { onState: setState, onDrag: setDragging })
    }).catch(() => {
      if (alive) setState('unavailable')
    })

    return () => {
      alive = false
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
          <span className="hero-watch-instructions" aria-hidden="true">Drag to rotate</span>
          <span className="hero-watch-sr" id="solstice-controls">
            The hands show your local time. Drag or use the arrow keys to turn the watch. Press Home to reset its position.
          </span>
          <button className="hero-watch-toggle" type="button" onClick={toggleMovement} aria-pressed={open}>
            <span className="movement-mark" aria-hidden="true" />
            {open ? 'Close movement' : 'Open movement'}
          </button>
          <button className="hero-watch-reset" type="button" onClick={() => control.current?.reset()}>Reset view</button>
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
