import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { calculateQuote, editions, money, normalizeCart, store } from './commerce'
import type { CartItem, Edition, EditionId, Quote } from './commerce'
import { api, formValues, requestMessage } from './service'
import { track } from './analytics'

type ShopState = {
  cart: CartItem[]
  wishlist: string[]
  ready: boolean
  openBag: () => void
  add: (edition: Edition) => void
  update: (id: string, quantity: number) => void
  save: (id: string) => void
  complete: (items: CartItem[]) => void
}

const ShopContext = createContext<ShopState | null>(null)
const cartKey = 'aura:bag:v1'
const wishlistKey = 'aura:saved:v1'
const supportedDestination = store.shipping[0]?.code || ''
const totalQuantity = (cart: CartItem[]) => cart.reduce((total, item) => total + item.quantity, 0)
const cartSignature = (cart: CartItem[]) => JSON.stringify(cart.map(line => [line.id, line.quantity]).sort())

function storageRead(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return null }
}

function storageWrite(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([])
  const [wishlist, setWishlist] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [bagOpen, setBagOpen] = useState(false)

  useEffect(() => {
    const restore = () => {
      setCart(normalizeCart(storageRead(cartKey)))
      const saved = storageRead(wishlistKey)
      setWishlist(Array.isArray(saved) ? editions.filter(edition => saved.includes(edition.id)).map(edition => edition.id) : [])
    }
    restore()
    setReady(true)
    const synchronize = (event: StorageEvent) => {
      if (event.key === cartKey || event.key === wishlistKey || event.key === null) restore()
    }
    window.addEventListener('storage', synchronize)
    return () => window.removeEventListener('storage', synchronize)
  }, [])

  const openBag = () => setBagOpen(true)

  function add(edition: Edition) {
    if (!edition.available) return
    const stored = normalizeCart(storageRead(cartKey))
    const current = stored.length ? stored : cart
    const count = current.find(line => line.id === edition.id)?.quantity ?? 0
    const updated = normalizeCart([...current, { id: edition.id, quantity: 1 }])
    setCart(updated)
    storageWrite(cartKey, updated)
    setBagOpen(true)
    if (count < store.maxPerWatch) track('add_to_cart', {
      currency: store.currency, value: edition.price / 100,
      items: [{ item_id: edition.id, item_name: edition.name, quantity: 1 }],
    })
  }

  function update(id: string, quantity: number) {
    const items = normalizeCart(cart.map(line => line.id === id ? { ...line, quantity } : line))
    setCart(items)
    storageWrite(cartKey, items)
  }

  function save(id: string) {
    const ids = wishlist.includes(id) ? wishlist.filter(item => item !== id) : [...wishlist, id]
    setWishlist(ids)
    storageWrite(wishlistKey, ids)
  }

  function complete(items: CartItem[]) {
    const current = normalizeCart(storageRead(cartKey))
    if (cartSignature(current) !== cartSignature(items)) return
    setCart([])
    storageWrite(cartKey, [])
  }

  return (
    <ShopContext.Provider value={{ cart, wishlist, ready, openBag, add, update, save, complete }}>
      {children}
      <BagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </ShopContext.Provider>
  )
}

export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('The shop is unavailable.')
  return ctx
}

export function BagButton() {
  const { cart, openBag } = useShop()
  const count = totalQuantity(cart)
  return <button className="bag-trigger" type="button" onClick={openBag} aria-label={`Open bag, ${count} items`}>Bag{count > 0 && <span>{count}</span>}</button>
}

export function BuyButton({ edition, className = 'button button-dark' }: { edition: Edition; className?: string }) {
  const { add } = useShop()
  return <button className={className} type="button" onClick={() => add(edition)} disabled={!edition.available}>Add to bag</button>
}

export function SaveButton({ edition }: { edition: Edition }) {
  const { wishlist, save } = useShop()
  const saved = wishlist.includes(edition.id)
  return <button className="button button-border" type="button" aria-pressed={saved} onClick={() => save(edition.id)}>
    {saved ? 'Saved to wishlist' : 'Save to wishlist'}
  </button>
}

function BagDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cart, ready } = useShop()
  const dialog = useRef<HTMLDialogElement>(null)
  const quote = calculateQuote(cart, supportedDestination)

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])

  return (
    <dialog className="bag-drawer" ref={dialog} onClose={onClose} aria-labelledby="bag-heading">
      {open && (
        <div className="bag-inner">
          <button className="close-button" type="button" aria-label="Close bag" onClick={() => dialog.current?.close()}><span aria-hidden="true" /></button>
          <h2 id="bag-heading">Your bag</h2>
          {quote?.lines.length ? (
            <>
              <BagLines quote={quote} editable />
              <div className="bag-totals"><span>Subtotal</span><strong>{money(quote.subtotal)}</strong></div>
              <p className="form-detail">Shipping and estimated tax appear at checkout.</p>
              <a className="button button-dark" href="/checkout/">Go to checkout</a>
            </>
          ) : (
            <div className="shop-empty">
              <p>{ready ? 'Your bag is empty.' : 'Loading your bag…'}</p>
              <a className="button button-dark" href="/#collection" onClick={() => dialog.current?.close()}>Explore the collection</a>
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}

function BagLines({ quote, editable = false }: { quote: Quote; editable?: boolean }) {
  const { update } = useShop()
  return (
    <ul className="bag-lines">
      {quote.lines.map(item => (
        <li key={item.id}>
          <img src={item.image} alt="" width="760" height="950" loading="lazy" />
          <div className="bag-line-copy">
            <a href={`/watch/${item.id}/`}>{item.title}</a>
            <p>{item.finish}</p>
            {editable ? (
              <div className="quantity">
                <button type="button" aria-label={`Remove one ${item.title}`} onClick={() => update(item.id, item.quantity - 1)}>−</button>
                <span aria-label="Quantity">{item.quantity}</span>
                <button type="button" aria-label={`Add one ${item.title}`} disabled={item.quantity >= store.maxPerWatch} onClick={() => update(item.id, item.quantity + 1)}>+</button>
                <button type="button" className="remove-line" onClick={() => update(item.id, 0)}>Remove</button>
              </div>
            ) : <p>Quantity {item.quantity}</p>}
          </div>
          <strong>{money(item.total)}</strong>
        </li>
      ))}
    </ul>
  )
}

function Totals({ quote }: { quote: Quote }) {
  return (
    <dl className="checkout-totals">
      <div><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div>
      <div><dt>Shipping</dt><dd>{money(quote.shipping)}</dd></div>
      <div><dt>Estimated tax</dt><dd>{money(quote.tax)}</dd></div>
      <div><dt>Total</dt><dd>{money(quote.total)}</dd></div>
    </dl>
  )
}

export function Checkout() {
  const { cart, ready } = useShop()
  const [country, setCountry] = useState(supportedDestination)
  const [provider, setProvider] = useState('demo')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const attempt = useRef({ fingerprint: '', key: '' })
  const quote = calculateQuote(cart, country)
  useEffect(() => { void api<{ checkout: string }>('/api/store').then(value => setProvider(value.checkout)).catch(() => {}) }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !quote?.lines.length) return
    const { email } = formValues(event.currentTarget)
    const details = { email, country, items: cart }
    const fingerprint = JSON.stringify(details)
    if (attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    track('begin_checkout', {
      currency: quote.currency, value: quote.total / 100,
      items: quote.lines.map(line => ({ item_id: line.id, item_name: line.title, quantity: line.quantity })),
    })
    try {
      const { url } = await api<{ url: string }>('/api/checkout', { ...details, requestKey: attempt.current.key })
      if (!/^\/order\/\?id=|^https:\/\/checkout\.stripe\.com\//.test(url)) throw new Error('The checkout link is unavailable.')
      window.location.assign(url)
    } catch (error) {
      setError(requestMessage(error))
      setBusy(false)
    }
  }

  return (
    <section className="frame shop-page" aria-labelledby="checkout-title">
      <p className="eyebrow"><span />{store.demo ? 'Review storefront' : 'Aura boutique'}</p>
      <h1 id="checkout-title">Checkout</h1>
      {!ready && <p role="status">Loading your bag…</p>}
      {ready && !quote?.lines.length && <div className="shop-empty"><p>Your bag is empty.</p><a className="button button-dark" href="/#collection">Explore the collection</a></div>}
      {quote && quote.lines.length > 0 && (
        <div className="checkout-grid">
          <form className="enquiry-form checkout-form" onSubmit={submit} aria-busy={busy}>
            <h2>Delivery and payment</h2>
            <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Destination<select value={country} onChange={event => setCountry(event.target.value)}>
              {store.shipping.map(destination => <option key={destination.code} value={destination.code}>{destination.name}</option>)}
            </select></label>
            <p className="form-detail">{provider === 'stripe-test'
              ? 'Continue to Stripe’s secure test checkout to enter a test shipping address and payment method.'
              : 'Demo checkout records a test order. No real payment or delivery takes place.'}</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Preparing order…' : provider === 'stripe-test' ? 'Continue to Stripe test checkout' : 'Place demo order'}</button>
          </form>
          <aside className="checkout-summary">
            <h2>Order summary</h2>
            <BagLines quote={quote} editable />
            <Totals quote={quote} />
            {store.demo && <p className="form-detail">Demo pricing, delivery, and tax are illustrative.</p>}
          </aside>
        </div>
      )}
    </section>
  )
}

export function OrderPage() {
  const { complete } = useShop()
  const [order, setOrder] = useState<{ id: string; status: string; quote: Quote } | null>(null)
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const done = useRef(complete)
  done.current = complete

  useEffect(() => {
    let active = true
    setState('loading')
    const params = new URLSearchParams(location.search)
    if (!params.has('id')) {
      setState('error')
      setError('Open an order confirmation from checkout to review its status.')
      return
    }
    api<{ id: string; status: string; quote: Quote }>(`/api/order?${params}`).then(data => {
      if (!active) return
      setOrder(data)
      setState('ready')
      if (data.status !== 'pending') done.current(data.quote.lines)
    }).catch(reason => {
      if (!active) return
      setError(requestMessage(reason))
      setState('error')
    })
    return () => { active = false }
  }, [attempt])

  return (
    <section className="frame shop-page order-page" aria-labelledby="order-title">
      <p className="eyebrow"><span />Review storefront</p>
      <h1 id="order-title">{order && order.status !== 'pending' ? 'Test order complete' : 'Order status'}</h1>
      {state === 'loading' && <p role="status">Checking your order…</p>}
      {state === 'error' && <p className="form-error" role="alert">{error}</p>}
      {state === 'ready' && order && (
        <>
          <p>{order.status === 'pending' ? 'Payment confirmation is pending.' : 'Thank you for exploring Aura. This is a test order.'}</p>
          <p className="request-reference">Reference {order.id.slice(0, 8).toUpperCase()}</p>
          <div className="checkout-summary"><BagLines quote={order.quote} /><Totals quote={order.quote} /></div>
          {order.status === 'pending' && <button type="button" className="button button-border" onClick={() => setAttempt(value => value + 1)}>Refresh order status</button>}
        </>
      )}
      <a className="text-link" href="/#collection">Return to the collection</a>
    </section>
  )
}

export function Wishlist() {
  const { wishlist, ready } = useShop()
  const saved = editions.filter(item => wishlist.includes(item.id))
  return (
    <section className="frame shop-page" aria-labelledby="wishlist-title">
      <h1 id="wishlist-title">Saved watches</h1>
      {!ready && <p role="status">Loading your saved watches…</p>}
      {ready && !saved.length && (
        <div className="shop-empty"><p>Save a finish to return to it here.</p><a className="button button-dark" href="/#collection">Explore the collection</a></div>
      )}
      <div className="saved-grid">
        {saved.map(watch => (
          <article key={watch.id}>
            <a href={`/watch/${watch.id}/`}><img src={watch.image} width="760" height="950" alt={watch.alt} loading="lazy" /><h2>{watch.name}</h2></a>
            <p>{watch.finish}</p>
            <SaveButton edition={watch} />
          </article>
        ))}
      </div>
    </section>
  )
}

export function TrackProduct({ edition }: { edition: Edition }) {
  useEffect(() => {
    track('view_item', { currency: store.currency, value: edition.price / 100, items: [{ item_id: edition.id, item_name: edition.name }] })
  }, [edition])
  return null
}
