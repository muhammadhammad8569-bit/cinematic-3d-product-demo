import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { editions, getRoute, watchPath } from './catalog'
import type { Edition, EditionId, Route } from './catalog'
import { Enquiry } from './Enquiry'
import type { EnquiryRequest } from './Enquiry'
import HeroWatch from './three/HeroWatch'

const WatchViewer = lazy(() => import('./three/WatchViewer'))
const Film = lazy(() => import('./film/Film'))

type OpenEnquiry = (edition?: EditionId) => void

function Wordmark() {
  return <a className="wordmark" href="/" aria-label="Aura home">AURA</a>
}

function PlayMark() {
  return <span className="play-mark" aria-hidden="true" />
}

function Header({ route, openEnquiry }: { route: Route; openEnquiry: OpenEnquiry }) {
  const [expanded, setExpanded] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const night = route.kind === 'home' || route.kind === 'film'

  return (
    <header className={`site-header ${night ? 'header-night' : 'header-paper'}`} onKeyDown={event => {
      if (expanded && event.key === 'Escape') {
        setExpanded(false)
        menuButton.current?.focus()
      }
    }}>
      <div className="header-inner">
        <Wordmark />
        <nav className="primary-nav" aria-label="Main navigation">
          <a href="/#collection">Collection</a>
          <a href="/#craft">Craft</a>
          <a href="/film/" aria-current={route.kind === 'film' ? 'page' : undefined}>Film</a>
        </nav>
        <div className="header-actions">
          <button type="button" className="header-enquiry"
            onClick={() => openEnquiry(route.kind === 'watch' ? route.edition.id : undefined)}>Enquire</button>
          <button ref={menuButton} type="button" className="menu-toggle" aria-label={expanded ? 'Close menu' : 'Open menu'}
            aria-controls="mobile-navigation" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
      <nav className="mobile-nav" id="mobile-navigation" aria-label="Mobile navigation" hidden={!expanded}>
        <a href="/#collection" onClick={() => setExpanded(false)}>Collection</a>
        <a href="/#craft" onClick={() => setExpanded(false)}>Craft</a>
        <a href="/film/" aria-current={route.kind === 'film' ? 'page' : undefined}>Film</a>
      </nav>
    </header>
  )
}

function SectionMark() {
  return <span className="section-mark" aria-hidden="true"><i /></span>
}

function Footer({ openEnquiry }: { openEnquiry: OpenEnquiry }) {
  return (
    <footer className="site-footer">
      <div className="frame footer-main">
        <div>
          <Wordmark />
          <p>A study in time.</p>
        </div>
        <nav aria-label="Footer navigation">
          <a href="/#collection">Collection</a>
          <a href="/#studio">3D studio</a>
          <a href="/#craft">Craft</a>
          <a href="/film/">Film</a>
          <button type="button" onClick={() => openEnquiry()}>Enquire</button>
        </nav>
      </div>
      <div className="frame footer-note">Aura Horology <span aria-hidden="true">·</span> Concept showroom</div>
    </footer>
  )
}

function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const target = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = target.current
    if (!node || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      node.classList.add('revealed')
      observer.disconnect()
    }, { threshold: 0.1 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return <div className={`reveal ${className}`} ref={target}>{children}</div>
}

function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <picture className="hero-plate" aria-hidden="true">
        <source media="(max-width: 700px)" srcSet="/assets/solstice-stage-mobile.webp" />
        <img src="/assets/solstice-stage.webp" width="1672" height="941" loading="lazy" decoding="async" alt="" />
      </picture>
      <picture className="hero-media">
        <source media="(max-width: 700px)" srcSet="/assets/solstice-hero-mobile.webp" />
        <img src="/assets/solstice-hero.webp" width="1672" height="941" fetchPriority="high" decoding="async" alt="" />
      </picture>
      <div className="hero-shade" />
      <HeroWatch />
      <div className="frame hero-content">
        <p className="eyebrow hero-eyebrow"><span />The Aura collection</p>
        <h1 id="hero-title">Time, in its<br /><em>element.</em></h1>
        <p className="hero-description">Three expressions of a single form, each shaped by the way it catches the light.</p>
        <div className="hero-actions">
          <a className="button button-ivory" href="#collection">Explore the collection</a>
          <a className="hero-film" href="/film/"><PlayMark />Watch the film</a>
        </div>
      </div>
      <span className="hero-caption">Solstice <i /> Champagne</span>
    </section>
  )
}

function EditionCard({ edition }: { edition: Edition }) {
  return (
    <a className="edition-card" href={watchPath(edition.id)}>
      <div className={`edition-photo photo-${edition.theme}`}>
        <img src={edition.image} width="760" height="950" loading="lazy" decoding="async" alt={edition.alt} />
      </div>
      <div className="edition-info">
        <div>
          <h3>{edition.name}</h3>
          <p>{edition.material}</p>
        </div>
        <span className="card-action">Details</span>
      </div>
    </a>
  )
}

function Collection() {
  return (
    <section className="collection section-paper" id="collection" aria-labelledby="collection-title">
      <div className="frame">
        <Reveal className="collection-intro">
          <SectionMark />
          <h2 id="collection-title">The collection</h2>
          <p>Three finishes, one silhouette.</p>
        </Reveal>
        <div className="edition-grid">
          {editions.map(edition => (
            <Reveal key={edition.id}><EditionCard edition={edition} /></Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function StudioPoster({ edition, loading = false }: { edition: Edition; loading?: boolean }) {
  return (
    <div className={`studio-poster photo-${edition.theme}`}>
      <img src={edition.image} width="760" height="950" alt={edition.alt} loading="lazy" decoding="async" />
      {loading && <p role="status">Loading the 3D viewer…</p>}
    </div>
  )
}

function Studio({ edition, fixedFinish = false }: { edition: Edition; fixedFinish?: boolean }) {
  const [active, setActive] = useState(false)
  const [finish, setFinish] = useState<EditionId>(edition.id)
  const viewerRegion = useRef<HTMLDivElement>(null)
  const finishEdition = editions.find(item => item.id === finish) ?? edition

  useEffect(() => {
    if (active) viewerRegion.current?.focus()
  }, [active])

  return (
    <section className="studio" id="studio" aria-labelledby="studio-title">
      <div className="frame studio-grid">
        <Reveal className="studio-copy">
          <p className="eyebrow"><span />The 3D studio</p>
          <h2 id="studio-title">See it from<br /><em>every angle.</em></h2>
          <p>Turn the watch in the light{fixedFinish ? '' : ', switch finishes'} and move in close to the dial, case and bracelet.</p>
          {!active && <button className="button button-outline" type="button" onClick={() => setActive(true)}>Explore in 3D</button>}
          {active && !fixedFinish && <a className="studio-detail-link" href={watchPath(finish)}>View {finishEdition.name}</a>}
        </Reveal>
        <div className="studio-visual" ref={viewerRegion} tabIndex={-1} role="region" aria-label="Watch viewer">
          {active ? (
            <Suspense fallback={<StudioPoster edition={finishEdition} loading />}>
              <WatchViewer finish={finish} onFinishChange={setFinish} poster={finishEdition.image} showFinishes={!fixedFinish} />
            </Suspense>
          ) : <StudioPoster edition={finishEdition} />}
        </div>
      </div>
    </section>
  )
}

function Craft() {
  return (
    <section className="craft section-paper" id="craft" aria-labelledby="craft-title">
      <div className="frame craft-grid">
        <div className="craft-image">
          <img src="/assets/craft.webp" width="1200" height="900" alt="A macro view of a watch movement with fine gears and polished bridges" loading="lazy" decoding="async" />
        </div>
        <Reveal className="craft-copy">
          <p className="eyebrow"><span />The design</p>
          <h2 id="craft-title">In the <em>details.</em></h2>
          <p>A fine radial brush draws the eye to the centre of the dial. A polished bevel catches the light at its edge. The bracelet tapers as it leaves the case, carrying the same rhythm onto the wrist.</p>
          <a className="text-link" href="#studio">Inspect the watch</a>
        </Reveal>
      </div>
    </section>
  )
}

function Close({ openEnquiry }: { openEnquiry: OpenEnquiry }) {
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="frame">
        <Reveal>
          <SectionMark />
          <h2 id="closing-title">Find your Aura.</h2>
          <p>Ask about a finish or tell us what you’d like to explore.</p>
          <button className="button button-ivory" type="button" onClick={() => openEnquiry()}>Make an enquiry</button>
        </Reveal>
      </div>
    </section>
  )
}

function Home({ openEnquiry }: { openEnquiry: OpenEnquiry }) {
  return (
    <>
      <Hero />
      <Collection />
      <Studio edition={editions[0]} />
      <Craft />
      <Close openEnquiry={openEnquiry} />
    </>
  )
}

function WatchPage({ edition, openEnquiry }: { edition: Edition; openEnquiry: OpenEnquiry }) {
  const labels = ['Dial', 'Case finish', 'Bracelet']

  return (
    <>
      <section className="watch-detail section-paper" aria-labelledby="watch-title">
        <div className="frame">
          <a className="breadcrumb" href="/#collection">The collection</a>
          <div className="detail-grid">
            <div className={`detail-photo photo-${edition.theme}`}>
              <img src={edition.image} width="760" height="950" fetchPriority="high" decoding="async" alt={edition.alt} />
            </div>
            <div className="detail-copy">
              <p className="eyebrow"><span />{edition.finish}</p>
              <h1 id="watch-title">{edition.name}</h1>
              <p className="detail-description">{edition.description}</p>
              <div className="detail-swatches">
                <p>Explore the finishes</p>
                <div>
                  {editions.map(item => (
                    <a key={item.id} href={watchPath(item.id)} aria-current={item.id === edition.id ? 'page' : undefined}>
                      <span style={{ backgroundColor: item.swatch }} />{item.finish}
                    </a>
                  ))}
                </div>
              </div>
              <dl className="detail-specs">
                {edition.details.map((detail, index) => (
                  <div key={detail}><dt>{labels[index]}</dt><dd>{detail}</dd></div>
                ))}
              </dl>
              <div className="detail-actions">
                <button className="button button-dark" type="button" onClick={() => openEnquiry(edition.id)}>Enquire about {edition.name}</button>
                <a className="text-link" href="#studio">Visit the 3D studio</a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Studio edition={edition} fixedFinish />
      <section className="related section-paper" aria-labelledby="related-title">
        <div className="frame">
          <h2 id="related-title">Other finishes</h2>
          <div className="edition-grid">
            {editions.filter(({ id }) => id !== edition.id).map(item => <EditionCard key={item.id} edition={item} />)}
          </div>
        </div>
      </section>
    </>
  )
}

function NotFound() {
  return <section className="frame not-found"><h1>Page unavailable</h1><a className="text-link" href="/">Return to Aura</a></section>
}

export default function App({ path }: { path: string }) {
  const route = getRoute(path)
  const [request, setRequest] = useState<EnquiryRequest | null>(null)
  const openEnquiry: OpenEnquiry = edition => setRequest({ edition })

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header route={route} openEnquiry={openEnquiry} />
      <main id="main-content">
        {route.kind === 'home' && <Home openEnquiry={openEnquiry} />}
        {route.kind === 'watch' && <WatchPage edition={route.edition} openEnquiry={openEnquiry} />}
        {route.kind === 'film' && (
          <Suspense fallback={<div className="film-loading" role="status">Loading the film…</div>}>
            <Film recordedFilm="/assets/aura-film.mp4" />
          </Suspense>
        )}
        {route.kind === 'not-found' && <NotFound />}
      </main>
      <Footer openEnquiry={openEnquiry} />
      <Enquiry request={request} onClose={() => setRequest(null)} />
    </>
  )
}
