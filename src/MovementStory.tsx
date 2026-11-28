import { useState } from 'react'

const parts = [
  {
    name: 'Gear train',
    description: 'A series of interlocking wheels carries power from the mainspring. The ratios between the wheels determine how quickly each hand turns.',
    x: '35%',
    y: '32%',
    size: '33%',
  },
  {
    name: 'Balance wheel',
    description: 'The balance wheel swings back and forth with its hairspring. That steady rhythm regulates the rate of a mechanical watch.',
    x: '33%',
    y: '63%',
    size: '29%',
  },
  {
    name: 'Ruby bearings',
    description: 'The red jewels support the tiny pivots of the moving wheels. Their hard, polished surfaces reduce friction at the points where the wheels turn.',
    x: '58.5%',
    y: '40.5%',
    size: '14%',
  },
] as const

export default function MovementStory() {
  const [selected, setSelected] = useState(0)
  const part = parts[selected]

  return (
    <section className="movement-story section-paper" id="craft" aria-labelledby="movement-title">
      <div className="frame movement-layout">
        <div className="movement-intro">
          <p className="eyebrow"><span />Inside Solstice</p>
          <h2 id="movement-title">The rhythm<br /><em>within.</em></h2>
          <p>Look beneath the dial to see how the parts of a mechanical watch work together.</p>
        </div>
        <figure className="movement-figure" aria-labelledby="movement-caption">
          <div className="movement-image">
            <img src="/assets/solstice-movement.webp" width="800" height="800" loading="lazy" decoding="async"
              alt="Solstice concept movement with brass gears, a sprung balance wheel and red jewel bearings" />
            <span className="movement-highlight" aria-hidden="true"
              style={{ left: part.x, top: part.y, width: part.size }} />
          </div>
          <figcaption id="movement-caption">Solstice movement study</figcaption>
        </figure>
        <div className="movement-notes">
          <div className="movement-select" role="group" aria-label="Inspect a movement component">
            {parts.map(({ name }, index) => (
              <button key={name} type="button" aria-pressed={index === selected}
                aria-controls="movement-description" onClick={() => setSelected(index)}>
                {name}
              </button>
            ))}
          </div>
          <p id="movement-description" aria-live="polite" aria-atomic="true">{part.description}</p>
          <a className="text-link" href="#live-watch">See the watch in motion</a>
        </div>
      </div>
    </section>
  )
}
