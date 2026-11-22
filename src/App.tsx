import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AudioLines, ChevronDown, CircleDashed, Focus, Maximize, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import { chapters, FILM_LENGTH, finishes } from './experience'
import type { FinishIndex, Playback, ViewCommand } from './experience'

const ProductScene = lazy(() => import('./components/ProductScene'))

const specifications = [
  ['40 mm', 'Dynamic drivers'],
  ['42 hr', 'Listening time'],
  ['Bluetooth 5.4', 'Wireless connection'],
  ['Active + aware', 'Noise control modes'],
  ['USB-C', 'Charging and wired audio'],
  ['286 g', 'Headphone weight'],
]

function Brand() {
  return (
    <a href="#experience" className="brand" aria-label="AURA X1 home">
      <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
        <path fill="currentColor" d="M2 27 16 3l14 24h-7L16 15 9 27Zm14-3 3 5h-6Z" />
      </svg>
      <span>AURA<span className="brand-model"> X1</span></span>
    </a>
  )
}

function timecode(seconds: number) {
  return '0:' + String(Math.floor(seconds)).padStart(2, '0')
}

function ProductPoster({ unavailable = false }: { unavailable?: boolean }) {
  return (
    <div className="product-poster">
      <img src={import.meta.env.BASE_URL + 'aura-x1.webp'} alt="AURA X1 headphones in Obsidian" />
      {unavailable && <p>Live 3D requires WebGL 2.</p>}
    </div>
  )
}

class ViewerBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError()
  }

  render() {
    return this.state.failed ? <ProductPoster unavailable /> : this.props.children
  }
}

function App() {
  const reducedMotion = useReducedMotion() ?? false
  const [playback, setPlayback] = useState<Playback>('explore')
  const [finish, setFinish] = useState<FinishIndex>(0)
  const [time, setTime] = useState(0)
  const [unavailable, setUnavailable] = useState(false)
  const [command, setCommand] = useState<ViewCommand>({ kind: 'reset', count: 0 })
  const elapsed = useRef(0)
  const hero = useRef<HTMLElement>(null)

  useEffect(() => {
    if (playback !== 'playing') return
    const start = performance.now() - elapsed.current * 1000
    let frame = 0
    let lastUpdate = 0

    function tick(now: number) {
      elapsed.current = Math.min(FILM_LENGTH, Math.max(0, (now - start) / 1000))
      if (elapsed.current >= FILM_LENGTH) {
        setTime(FILM_LENGTH)
        setPlayback('complete')
        return
      }
      if (now - lastUpdate >= 42) {
        lastUpdate = now
        setTime(elapsed.current)
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playback])

  function seek(seconds: number) {
    elapsed.current = seconds
    setTime(seconds)
    setPlayback(seconds === FILM_LENGTH ? 'complete' : 'paused')
  }

  function toggleFilm() {
    if (playback === 'playing') {
      setTime(elapsed.current)
      setPlayback('paused')
      return
    }
    if (playback !== 'paused') {
      elapsed.current = 0
      setTime(0)
    }
    setPlayback('playing')
  }

  function inspect(kind?: ViewCommand['kind']) {
    setPlayback('explore')
    if (kind) setCommand((current) => ({ kind, count: current.count + 1 }))
  }

  function handleViewerKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    const shortcuts: Record<string, ViewCommand['kind']> = {
      ArrowLeft: 'left', ArrowRight: 'right', '+': 'in', '=': 'in', '-': 'out', '0': 'reset',
    }
    const action = shortcuts[event.key]
    if (action) {
      event.preventDefault()
      inspect(action)
    }
  }

  function chooseFinish(index: FinishIndex) {
    setFinish(index)
    inspect()
    hero.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' })
    document.getElementById('viewer')?.focus({ preventScroll: true })
  }

  const isExploring = playback === 'explore'
  const chapter = chapters.findLast((item) => time >= item.start) ?? chapters[0]
  const playbackLabel = {
    explore: 'Play cinematic',
    playing: 'Pause cinematic',
    paused: 'Resume cinematic',
    complete: 'Replay cinematic',
  }[playback]

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="site-header">
        <div className="site-header-inner page-shell">
          <Brand />
          <nav aria-label="Main navigation" className="main-nav">
            <a href="#experience">Experience</a>
            <a href="#design">Design</a>
            <a href="#specs">Specs</a>
          </nav>
          <a href="#specs" className="header-link">Discover X1 <ChevronDown size={14} aria-hidden="true" /></a>
        </div>
      </header>

      <main id="main">
        <section id="experience" aria-labelledby="hero-title" className="hero page-shell" ref={hero}>
          <motion.div
            className="hero-content"
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.62, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <p className="eyebrow"><span /> AURA X1 WIRELESS HEADPHONES</p>
            <h1 id="hero-title">Hear the<br /><em>unheard.</em></h1>
            <p className="hero-description">A quieter world. A closer connection to your music.</p>
            <div className="hero-actions">
              <button type="button" className="button-primary" onClick={toggleFilm} disabled={unavailable}>
                {playback === 'playing' ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                {playbackLabel}
              </button>
              <span className="film-duration">30 SEC FILM</span>
            </div>
          </motion.div>

          <div
            id="viewer"
            className="viewer"
            data-mode={playback}
            role="group"
            aria-label="Interactive AURA X1 headphone viewer"
            aria-describedby="viewer-help"
            tabIndex={unavailable ? -1 : 0}
            onKeyDown={handleViewerKeys}
          >
            <div className="viewer-atmosphere" aria-hidden="true" />
            <div className="viewer-orbit" aria-hidden="true"><span /><span /><span /></div>
            <div className="viewer-grid" aria-hidden="true" />
            <div className="viewer-shadow" aria-hidden="true" />
            <div className="viewer-top" aria-hidden="true">
              <div><span className="live-dot" /> {unavailable ? 'PRODUCT STILL' : isExploring ? 'LIVE 3D' : 'PRODUCT FILM'}</div>
              <Focus size={18} strokeWidth={1.4} />
            </div>
            <div className="viewer-canvas">
              <ViewerBoundary onError={() => setUnavailable(true)}>
                <Suspense fallback={<ProductPoster />}>
                  <ProductScene playback={playback} elapsed={elapsed} finish={finish} command={command} reducedMotion={reducedMotion} />
                </Suspense>
              </ViewerBoundary>
            </div>
            <AnimatePresence>
              {playback === 'complete' && (
                <motion.div
                  className="reveal-label"
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <span>THE REVEAL</span>
                  <strong>AURA X1</strong>
                </motion.div>
              )}
            </AnimatePresence>
            <p id="viewer-help" className="sr-only">Drag on the viewer or use the left and right arrow keys to rotate. Use the plus and minus keys to zoom, or zero to reset.</p>
            {!unavailable && (
              <div className="viewer-bottom">
                {isExploring ? (
                  <p className="viewer-hint"><CircleDashed size={16} /> Drag to rotate</p>
                ) : (
                  <button type="button" className="viewer-hint viewer-switch" onClick={() => inspect()}><Maximize size={15} /> Explore in 3D</button>
                )}
                <div className="viewer-tools" aria-label="View controls">
                  <button type="button" onClick={() => inspect('out')} aria-label="Zoom out" title="Zoom out"><Minus size={17} /></button>
                  <button type="button" onClick={() => inspect('in')} aria-label="Zoom in" title="Zoom in"><Plus size={17} /></button>
                  <button type="button" onClick={() => inspect('reset')} aria-label="Reset view" title="Reset view"><RotateCcw size={15} /></button>
                </div>
              </div>
            )}
          </div>

          <div className="film-console" aria-label="Cinematic timeline">
            <div className="film-chapter">
              <AudioLines size={18} aria-hidden="true" />
              <span>{isExploring ? 'AURA X1 FILM' : chapter.title}</span>
            </div>
            <input
              className="film-track"
              type="range"
              min="0"
              max={FILM_LENGTH}
              step="0.1"
              value={isExploring ? 0 : time}
              aria-label="Cinematic timeline position"
              aria-valuetext={timecode(isExploring ? 0 : time)}
              disabled={unavailable}
              onChange={(event) => seek(event.currentTarget.valueAsNumber)}
              style={{ '--film-progress': `${(isExploring ? 0 : time) / FILM_LENGTH * 100}%` } as CSSProperties}
            />
            <div className="film-clock"><span>{timecode(isExploring ? 0 : time)}</span> / 0:30</div>
          </div>
        </section>

        <section id="design" aria-labelledby="design-title" className="design-section page-shell">
          <div className="design-image">
            <div className="design-halo" aria-hidden="true" />
            <img src={import.meta.env.BASE_URL + 'aura-detail.webp'} alt="Detail of the AURA X1 earcup, cushion and metal yoke" loading="lazy" />
            <span className="design-caption">ANODIZED ALUMINUM · OBSIDIAN</span>
          </div>
          <div className="design-content">
            <p className="eyebrow"><span /> THE DESIGN</p>
            <h2 id="design-title">Refined by touch.</h2>
            <p>An anodized aluminum shell meets soft, contoured cushions that settle gently around your ears. A slim metal yoke lets each earcup pivot for a closer fit.</p>
            {!unavailable && (
              <div className="finish-selector">
                <div className="finish-label">Explore finishes <span>{finishes[finish].name}</span></div>
                <div className="finish-options" role="group" aria-label="Headphone finishes">
                  {finishes.map((option, index) => (
                    <button
                      key={option.name}
                      type="button"
                      title={option.name}
                      aria-label={option.name}
                      aria-pressed={finish === index}
                      onClick={() => chooseFinish(index as FinishIndex)}
                    >
                      <span style={{ backgroundColor: option.color }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="specs" aria-labelledby="specs-title" className="specs-section page-shell">
          <p className="eyebrow"><span /> X1 AT A GLANCE</p>
          <h2 id="specs-title">The specifications.</h2>
          <dl className="specs-grid grid grid-cols-2 md:grid-cols-3">
            {specifications.map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="site-footer">
        <div className="page-shell">
          <Brand />
          <p>A fictional headphone concept.</p>
        </div>
      </footer>
    </>
  )
}

export default App
