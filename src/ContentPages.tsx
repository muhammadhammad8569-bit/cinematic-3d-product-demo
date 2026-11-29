import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import journal from '../content/journal.json'
import { brand, editions, faq, shopRoutes, store } from './commerce'
import type { Edition } from './commerce'
import type { EnquiryKind } from './Enquiry'
import { api, formValues, requestMessage } from './service'
import { track } from './analytics'

export type InfoPageId = typeof shopRoutes[number][0]
export const articles = journal

type ContactAction = (id?: string, kind?: EnquiryKind) => void

function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return <header className="editorial-intro">
    <p className="eyebrow"><span />{eyebrow}</p>
    <h1>{title}</h1>
    {description && <p className="editorial-lede">{description}</p>}
  </header>
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="editorial-panel"><h2>{title}</h2>{children}</section>
}

function JournalIndex() {
  return <>
    <PageIntro eyebrow={brand.name} title="The journal" description="Notes on the detail, light and fit of a mechanical watch." />
    <div className="journal-grid">
      {articles.map(article => (
        <a className="journal-card" href={`/journal/${article.slug}/`} key={article.slug}>
          <img src={article.image} alt={article.alt} width="760" height="650" loading="lazy" />
          <h2>{article.title}</h2>
          <p>{article.description}</p>
        </a>
      ))}
    </div>
    <Newsletter />
  </>
}

export function JournalArticle({ slug }: { slug: string }) {
  const article = articles.find(item => item.slug === slug)
  if (!article) return null
  return <article className="frame editorial-page">
    <a className="breadcrumb" href="/journal/">The journal</a>
    <PageIntro eyebrow={brand.name} title={article.title} description={article.description} />
    <img className="journal-hero" src={article.image} alt={article.alt} width="1200" height="720" fetchPriority="high" />
    <div className="editorial-prose">{article.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
    <a className="text-link" href="/#craft">Explore the movement</a>
  </article>
}

export function Newsletter() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [request, setRequest] = useState<{ email: FormDataEntryValue | undefined; id: string }>()
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const { email, consent, website } = formValues(event.currentTarget)
    const id = request?.email === email && request?.id ? request.id : crypto.randomUUID()
    setRequest({ email, id })
    setPending(true)
    setError('')
    try {
      await api('/api/newsletter', { email, consent: consent === 'on', website, requestKey: id })
      track('generate_lead', { form_type: 'newsletter' })
      setDone(true)
    } catch (error) {
      setError(requestMessage(error))
    } finally {
      setPending(false)
    }
  }

  return <section className="newsletter" aria-labelledby="newsletter-title">
    <div>
      <p className="eyebrow"><span />{brand.name} journal</p>
      <h2 id="newsletter-title">A closer look</h2>
      <p>Subscribe for notes on craft and receive <em>The Watch Buyer’s Guide.</em></p>
    </div>
    {done ? <div className="newsletter-success" role="status"><p>Your subscription was recorded.</p>
      <a className="button button-dark" href="/downloads/watch-buyers-guide.pdf" download>Download the guide</a>
    </div> : <form className="enquiry-form newsletter-form" onSubmit={send} aria-busy={pending}>
      <label>Email<input name="email" required type="email" autoComplete="email" maxLength={254} /></label>
      <label className="check-line"><input type="checkbox" name="consent" required /> Send me the journal by email.</label>
      <label className="honey-field" aria-hidden="true">Website<input tabIndex={-1} name="website" autoComplete="off" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-dark" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Subscribe'}</button>
    </form>}
  </section>
}

export function ProductDetails({ edition }: { edition: Edition }) {
  const complement = editions.find(watch => watch.id === edition.complement)
  const reviews = edition.reviews as { author: string; quote: string; rating: number; approved?: boolean }[]
  return <section className="product-detail-section section-paper">
    <div className="frame product-detail-grid">
      <div>
        <p className="eyebrow"><span />{edition.name}</p>
        <h2>Details and fit</h2>
        <div className="product-folds">
          <details open>
            <summary>Specifications</summary>
            <dl className="detail-specs">
              {[
                ['Dial', edition.details[0]], ['Case finish', edition.details[1]], ['Bracelet', edition.strap],
                ['Concept diameter', edition.caseSize], ['Concept thickness', edition.thickness], ['Movement', edition.movement],
                ...(edition.water ? [['Water resistance', edition.water]] : []),
              ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {store.demo && <p>Dimensions are illustrative for this showroom.</p>}
          </details>
          <details>
            <summary>Wrist and size guide</summary>
            <p>Wrap a soft tape around your wrist, just above the wrist bone. Cut a paper circle the width of the case and hold it over your wrist to picture the fit.</p>
            <p>The bracelet should sit comfortably as you bend your wrist. Use a private viewing to compare finishes and fit.</p>
          </details>
          <details>
            <summary>Shipping and returns</summary>
            <p>See destination options, estimated shipping and return information. <a href="/shipping-returns/">Shipping and returns</a></p>
          </details>
          <details>
            <summary>Warranty and care</summary>
            <p>Clean the case and bracelet gently with a soft, dry cloth. <a href="/warranty/">Warranty and care</a></p>
          </details>
          {reviews.some(review => review.approved) && (
            <details><summary>Customer reviews</summary>{reviews.filter(review => review.approved).map(review => (
              <blockquote key={review.author}><p>{review.quote}</p><footer>{review.author} · {review.rating}/5</footer></blockquote>
            ))}</details>
          )}
        </div>
      </div>
      {complement && <aside className="companion-watch">
        <p className="eyebrow"><span />Complete the look</p>
        <a href={`/watch/${complement.id}/`}>
          <img src={complement.image} alt={complement.alt} width="760" height="950" loading="lazy" />
          <h3>{complement.name}</h3>
          <p>{complement.material}</p>
        </a>
      </aside>}
    </div>
  </section>
}

export function InfoPage({ id, openEnquiry }: { id: InfoPageId; openEnquiry: ContactAction }) {
  const contact = brand.contact as { email: string | null; address: string | null; hours: string[]; mapUrl: string | null }
  const policies = brand.policies as { shipping: string | null; returns: string | null; warranty: string | null }
  const press = brand.press as { name: string; logo: string; url: string; approved: boolean }[]
  const quotes = brand.quotes as { quote: string; name: string; approved: boolean }[]
  return <section className="frame editorial-page">
    {id === 'journal' && <JournalIndex />}
    {id === 'about' && <>
      <PageIntro eyebrow={brand.name} title="A study in time." description="Three finishes, one silhouette, and a closer look at the parts that give it life." />
      <div className="editorial-split">
        <img src="/assets/solstice-hero.webp" alt="Solstice in champagne against oxblood stone" width="1280" height="720" fetchPriority="high" />
        <div>
          <Panel title="Shaped by light"><p>{brand.name} began with a simple design question. How much can the character of a watch change when its shape stays the same and only the finish changes?</p></Panel>
          <Panel title="Open to inspection"><p>The three designs share the same round case and sculpted bracelet. The 3D studio and movement study let you look closely at the parts behind that familiar form.</p><a className="text-link" href="/#craft">Explore the movement</a></Panel>
        </div>
      </div>
      {!!press.filter(item => item.approved).length && <Panel title="In the press"><div className="press-logos">{press.filter(item => item.approved).map(item => <a key={item.name} href={item.url}><img src={item.logo} alt={item.name} loading="lazy" width="150" height="60" /></a>)}</div></Panel>}
      {!!quotes.filter(item => item.approved).length && <Panel title="From our clients">{quotes.filter(item => item.approved).map(item => <blockquote key={item.name}><p>{item.quote}</p><footer>{item.name}</footer></blockquote>)}</Panel>}
    </>}
    {id === 'faq' && <>
      <PageIntro eyebrow="Client services" title="Frequently asked questions" />
      <div className="product-folds policy-folds">{faq.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      <a className="text-link" href="/contact/">Contact the showroom</a>
    </>}
    {id === 'contact' && <>
      <PageIntro eyebrow="Client services" title="Contact the showroom" description="Tell us what you’d like to explore or request time to discuss a watch privately." />
      <div className="contact-grid">
        <Panel title="Enquiries"><p>Ask about a finish, the movement study, or the details of the showroom.</p>
          <button className="button button-dark" type="button" onClick={() => openEnquiry()}>Send an enquiry</button>
          {contact.email && <a className="text-link" href={`mailto:${contact.email}`}>{contact.email}</a>}
        </Panel>
        <Panel title="Private viewing"><p>Choose a preferred day and time. We record it as a request for confirmation.</p>
          <button className="button button-dark" type="button" onClick={() => openEnquiry(undefined, 'viewing')}>Request a private viewing</button>
        </Panel>
        {(contact.address || contact.hours.length || contact.mapUrl) && <Panel title="Visit">
          {contact.address && <p>{contact.address}</p>}
          {contact.hours.map(hours => <p key={hours}>{hours}</p>)}
          {contact.mapUrl && <a className="text-link" href={contact.mapUrl}>Open the map</a>}
        </Panel>}
      </div>
    </>}
    {id === 'shipping-returns' && <>
      <PageIntro eyebrow="Client services" title="Shipping and returns" />
      <div className="editorial-prose">
        <Panel title="Shipping">{policies.shipping ? <p>{policies.shipping}</p> : <p>The review checkout displays illustrative delivery rates and estimated tax for the selected destination. Demo orders are recorded for review and do not ship.</p>}</Panel>
        <Panel title="Returns">{policies.returns ? <p>{policies.returns}</p> : <p>The review storefront takes no real payments. The seller’s approved returns policy will apply when live sales open.</p>}</Panel>
      </div>
    </>}
    {id === 'warranty' && <>
      <PageIntro eyebrow="Client services" title="Warranty and care" />
      <div className="editorial-prose">
        <Panel title="Caring for the watch"><p>Use a clean, soft cloth on the case and bracelet. Avoid solvents and strong magnets. Confirm the seller’s water-resistance rating before exposing a watch to moisture.</p></Panel>
        <Panel title="Coverage">{policies.warranty ? <p>{policies.warranty}</p> : <p>Product warranty terms will be provided by the seller when live sales open. The watches in this showroom are design concepts.</p>}</Panel>
      </div>
    </>}
    {id === 'privacy' && <>
      <PageIntro eyebrow="Store information" title="Privacy" />
      <div className="editorial-prose">
        <Panel title="Requests and orders"><p>We store the details you submit to process enquiries, viewing requests, availability alerts, subscriptions and test orders. Configured service providers can receive the information needed to process those requests.</p></Panel>
        <Panel title="Device storage"><p>Your bag, saved watches and privacy preferences are stored on this device. Optional analytics and advertising tags run according to your preferences when configured.</p>
          <button type="button" className="button button-border" onClick={() => window.dispatchEvent(new Event('aura:privacy'))}>Privacy preferences</button>
        </Panel>
        <Panel title="Questions about your data"><p>Use <a href="/contact/">Contact</a> to ask about your submitted information.</p></Panel>
      </div>
    </>}
    {id === 'terms' && <>
      <PageIntro eyebrow="Store information" title="Terms" />
      <div className="editorial-prose">
        <Panel title="Showroom and test orders"><p>The showroom presents watch concepts and a test checkout. Prices, taxes and shipping shown during review are illustrative. Test orders carry no payment or fulfilment obligation.</p></Panel>
        <Panel title="Viewing requests"><p>Submitting a viewing preference records a request. A viewing is scheduled after confirmation from the showroom.</p></Panel>
        <Panel title="Where to ask questions"><p>Use <a href="/contact/">Contact</a> for enquiries about the site or the collection.</p></Panel>
      </div>
    </>}
  </section>
}
