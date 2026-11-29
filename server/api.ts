import { calculateQuote, editions, money, normalizeCart, store } from '../src/commerce'
import type { Quote } from '../src/commerce'
import type { Env, Execution } from './config'
import { sendCRM, sendEmail } from './delivery'

const kinds = ['enquiry', 'viewing', 'availability', 'newsletter'] as const
type Kind = (typeof kinds)[number]
type RecordValue = Record<string, unknown>
type OrderRow = {
  id: string
  status: 'pending' | 'test_complete' | 'test_paid'
  email: string
  quote: string
  checkout_id: string | null
  checkout_url: string | null
}

class Issue extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
}

const text = (value: unknown, max: number) => typeof value === 'string'
  ? value.trim().replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').slice(0, max)
  : ''

function emailOf(value: unknown) {
  const email = text(value, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Issue(422, 'Enter a valid email address.')
  return email
}

function requestKey(value: unknown) {
  const key = text(value, 52)
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(key)) {
    throw new Issue(422, 'Refresh and try again.')
  }
  return key
}

async function bodyOf(request: Request, max = 12000) {
  if (Number(request.headers.get('content-length')) > max) throw new Issue(413, 'This request is too large.')
  const reader = request.body?.getReader()
  if (!reader) return ''
  let length = 0
  let body = ''
  const decoder = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return body + decoder.decode()
    length += value.byteLength
    if (length > max) {
      await reader.cancel()
      throw new Issue(413, 'This request is too large.')
    }
    body += decoder.decode(value, { stream: true })
  }
}

async function input(request: Request, origin: string): Promise<RecordValue> {
  const source = request.headers.get('origin')
  if (source && source !== origin) throw new Issue(403, 'Use the form on the Aura website.')
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Issue(415, 'Submit this request as JSON.')
  try {
    const parsed = JSON.parse(await bodyOf(request))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch (error) {
    if (error instanceof Issue) throw error
  }
  throw new Issue(400, 'The request was incomplete.')
}

function database(env: Env) {
  if (!env.DB) throw new Issue(503, 'The service is temporarily unavailable. Please try again shortly.')
  return env.DB
}

const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('')

async function rateLimit(request: Request, env: Env, scope: string, limit: number) {
  const db = database(env)
  const ip = request.headers.get('cf-connecting-ip') || 'local'
  const now = Math.floor(Date.now() / 1000)
  const expires = (Math.floor(now / 600) + 1) * 600
  const key = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${scope}:${ip}:${expires}`)))
  const row = await db.prepare(`INSERT INTO rate_limits (bucket, count, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count`).bind(key, expires).first<{ count: number }>()
  if (!row || row.count > limit) throw new Issue(429, 'Too many requests. Please try again in a few minutes.')
  if (row.count === 1) await db.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(now - 86400).run()
}

async function recordSubmission(request: Request, env: Env, ctx: Execution, origin: string, kind: Kind) {
  const inputBody = await input(request, origin)
  if (inputBody.website) throw new Issue(422, 'The form could not be accepted. Please try again.')
  const key = requestKey(inputBody.requestKey)
  const email = emailOf(inputBody.email)
  const name = text(inputBody.name, 100)
  if (kind !== 'newsletter' && !name) throw new Issue(422, 'Enter your name.')
  const watch = text(inputBody.edition, 40)
  if ((watch || kind === 'availability') && !editions.some(item => item.id === watch)) {
    throw new Issue(422, 'Choose a watch from the collection.')
  }
  const message = text(inputBody.message, 1500)
  const date = text(inputBody.date, 10)
  const time = text(inputBody.time, 5)
  const timezone = text(inputBody.timezone, 80)
  if (kind === 'viewing') {
    const today = new Date().toISOString().slice(0, 10)
    const lastDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date ||
        date < today || date > lastDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !timezone) {
      throw new Issue(422, 'Choose a preferred date and time within the next year.')
    }
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }) } catch { throw new Issue(422, 'Choose a valid timezone.') }
  }
  if (kind === 'newsletter' && inputBody.consent !== true) throw new Issue(422, 'Confirm you would like to receive the journal.')
  const db = database(env)
  const prior = await db.prepare('SELECT id FROM submissions WHERE request_key = ? AND email = ? AND type = ?').bind(key, email, kind).first<{ id: string }>()
  if (prior) return reply({ reference: prior.id })
  await rateLimit(request, env, 'submissions', 12)

  const id = crypto.randomUUID()
  const payload = {
    watch, message,
    ...(kind === 'viewing' ? { date, time, timezone } : {}),
    ...(kind === 'newsletter' ? { consent: true } : {}),
  }
  const created = new Date().toISOString()
  const result = await db.prepare(`INSERT INTO submissions
    (id, request_key, type, name, email, payload, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING RETURNING id`)
    .bind(id, key, kind, name, email, JSON.stringify(payload), created).first<{ id: string }>()
  if (!result) {
    const existing = await db.prepare('SELECT id FROM submissions WHERE request_key = ? AND email = ? AND type = ?').bind(key, email, kind).first<{ id: string }>()
    if (!existing) throw new Issue(409, 'Refresh the form and try again.')
    return reply({ reference: existing.id })
  }
  ctx.waitUntil((async () => {
    const subject = { enquiry: 'New Aura enquiry', viewing: 'Aura private viewing request', availability: 'Aura availability request', newsletter: 'Aura journal subscription' }[kind]
    const details = [name, email, `Reference ${id}`, watch, date, time, timezone, message].filter(Boolean).join('\n')
    const [emailStatus, crmStatus] = await Promise.all([
      sendEmail(env, env.AURA_OWNER_EMAIL || '', subject, details),
      sendCRM(env, { id, kind, name, email, ...payload, created }),
    ])
    await db.prepare('UPDATE submissions SET email_status = ?, crm_status = ? WHERE id = ?').bind(emailStatus, crmStatus, id).run()
  })().catch(() => {}))
  return reply({ reference: id }, 201)
}

function testKey(env: Env) {
  return /^(sk|rk)_test_/.test(env.STRIPE_TEST_SECRET || '') ? env.STRIPE_TEST_SECRET : undefined
}

async function stripe<T>(env: Env, path: string, init?: RequestInit): Promise<T> {
  const key = testKey(env)
  if (!key) throw new Issue(503, 'Test payment is temporarily unavailable.')
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${key}`)
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    ...init, headers, signal: AbortSignal.timeout(10000), redirect: 'error',
  })
  if (!response.ok) throw new Issue(502, 'Test payment is temporarily unavailable. Please try again.')
  return response.json() as Promise<T>
}

async function checkout(request: Request, env: Env, origin: string) {
  const data = await input(request, origin)
  const email = emailOf(data.email)
  const key = requestKey(data.requestKey)
  const items = normalizeCart(data.items)
  const quote = calculateQuote(items, text(data.country, 2))
  if (!quote || !quote.lines.length) throw new Issue(422, 'Select a watch and a supported destination.')
  const db = database(env)
  const id = crypto.randomUUID()
  const isStripe = Boolean(testKey(env))

  if (!isStripe && (env.STRIPE_TEST_SECRET || env.AURA_STORE_MODE === 'stripe-test')) {
    throw new Issue(503, 'Test checkout is not configured.')
  }
  if (env.AURA_STORE_MODE === 'live' || !store.demo) throw new Issue(503, 'Live purchases are not enabled.')

  const prior = await db.prepare('SELECT * FROM orders WHERE request_key = ?').bind(key).first<OrderRow>()
  if (!prior) {
    await rateLimit(request, env, 'checkout', 8)
    await db.prepare(`INSERT INTO orders (id, request_key, status, email, quote, created_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING`)
      .bind(id, key, isStripe ? 'pending' : 'test_complete', email, JSON.stringify(quote), new Date().toISOString()).run()
  }
  const row = prior ?? await db.prepare('SELECT * FROM orders WHERE request_key = ?').bind(key).first<OrderRow>()
  if (!row || row.email !== email || row.quote !== JSON.stringify(quote)) throw new Issue(409, 'Review your order and try again.')

  if (row.status !== 'pending') return reply({ url: `/order/?id=${row.id}` })
  if (row.checkout_url) return reply({ url: row.checkout_url })
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: `${origin}/order/?id=${row.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/checkout/`,
    client_reference_id: row.id,
    customer_email: email,
    'metadata[order_id]': row.id,
    'shipping_address_collection[allowed_countries][0]': quote.country,
  })
  const lines = [
    ...quote.lines.map(line => ({ name: `${line.title} · ${line.finish}`, value: line.price, quantity: line.quantity })),
    ...[{ name: 'Shipping', value: quote.shipping }, { name: 'Demo tax', value: quote.tax }]
      .filter(line => line.value > 0).map(line => ({ ...line, quantity: 1 })),
  ]
  lines.forEach(({ name, value, quantity }, index) => {
    const prefix = `line_items[${index}]`
    form.set(`${prefix}[price_data][currency]`, quote.currency.toLowerCase())
    form.set(`${prefix}[price_data][unit_amount]`, String(value))
    form.set(`${prefix}[price_data][product_data][name]`, name)
    form.set(`${prefix}[quantity]`, String(quantity))
  })
  const session = await stripe<{ id: string; url: string; livemode: boolean }>(env, 'checkout/sessions', {
    method: 'POST', body: form, headers: { 'Idempotency-Key': `aura-${row.id}` },
  })
  if (session.livemode || !/^https:\/\/checkout\.stripe\.com\//.test(session.url)) throw new Issue(502, 'Test payment is unavailable.')
  await db.prepare('UPDATE orders SET checkout_id = ?, checkout_url = ? WHERE id = ?').bind(session.id, session.url, row.id).run()
  return reply({ url: session.url }, 201)
}

type StripeSession = { id: string; livemode: boolean; payment_status: string; amount_total: number; currency: string; metadata?: { order_id?: string } }

async function confirmStripe(session: StripeSession, row: OrderRow, env: Env, ctx: Execution) {
  const quote = JSON.parse(row.quote) as Quote
  if (session.livemode || session.payment_status !== 'paid' || session.metadata?.order_id !== row.id ||
      session.amount_total !== quote.total || session.currency.toUpperCase() !== quote.currency ||
      (row.checkout_id && row.checkout_id !== session.id)) return false
  const db = database(env)
  const result = await db.prepare(`UPDATE orders SET status = 'test_paid', checkout_id = ?
    WHERE id = ? AND status = 'pending' RETURNING id`).bind(session.id, row.id).first<{ id: string }>()
  if (result) {
    ctx.waitUntil((async () => {
      const summary = quote.lines.map(line => `${line.quantity} × ${line.title} · ${money(line.total)}`).join('\n')
      const status = env.SEND_TEST_ORDER_EMAILS === 'true'
        ? await sendEmail(env, row.email, 'Your Aura test order', `Thank you for exploring Aura.\n\n${summary}\nTotal ${money(quote.total)}\nReference ${row.id}\n\nThis was a test order. No watch will ship.`)
        : 'test_email_disabled'
      await db.prepare('UPDATE orders SET mail_status = ? WHERE id = ?').bind(status, row.id).run()
    })().catch(() => {}))
  }
  return true
}

async function order(url: URL, env: Env, ctx: Execution) {
  const id = requestKey(url.searchParams.get('id'))
  const row = await database(env).prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!row) throw new Issue(404, 'This order could not be found.')
  let status = row.status
  const sessionId = url.searchParams.get('session_id')
  if (status === 'pending' && sessionId && sessionId === row.checkout_id && /^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
    const session = await stripe<StripeSession>(env, `checkout/sessions/${encodeURIComponent(sessionId)}`)
    if (await confirmStripe(session, row, env, ctx)) status = 'test_paid'
  }
  return reply({ id: row.id, status, quote: JSON.parse(row.quote) })
}

async function stripeWebhook(request: Request, env: Env, ctx: Execution) {
  if (!env.STRIPE_WEBHOOK_SECRET || !testKey(env)) throw new Issue(404, 'Endpoint unavailable.')
  const raw = await bodyOf(request, 65536)
  const signature = request.headers.get('stripe-signature') || ''
  const fields = signature.split(',')
  const timestamp = fields.find(field => field.startsWith('t='))?.slice(2)
  const signatures = fields.filter(field => field.startsWith('v1=')).map(field => field.slice(3))
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) throw new Issue(400, 'Invalid signature.')
  const encoder = new TextEncoder()
  const secret = await crypto.subtle.importKey('raw', encoder.encode(env.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const valid = await Promise.all(signatures.slice(0, 8).map(async value => {
    if (!/^[a-f0-9]{64}$/.test(value)) return false
    const bytes = Uint8Array.from(value.match(/../g) ?? [], part => Number.parseInt(part, 16))
    return crypto.subtle.verify('HMAC', secret, bytes, encoder.encode(`${timestamp}.${raw}`))
  }))
  if (!valid.includes(true)) throw new Issue(400, 'Invalid signature.')
  let event: { type?: string; data?: { object?: StripeSession } }
  try { event = JSON.parse(raw) } catch { throw new Issue(400, 'Invalid event data.') }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data?.object
    const id = session?.metadata?.order_id
    if (id && session) {
      const row = await database(env).prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
      if (row?.status === 'pending') await confirmStripe(session, row, env, ctx)
    }
  }
  return reply({ received: true })
}

export async function handleApi(request: Request, env: Env, ctx: Execution) {
  try {
    const url = new URL(request.url)
    const origin = env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN).origin : url.origin
    const route = url.pathname.replace(/\/$/, '')
    if (route === '/api/store' && request.method === 'GET') {
      return reply({ checkout: testKey(env) ? 'stripe-test' : 'demo' })
    }
    if (route === '/api/order' && request.method === 'GET') return await order(url, env, ctx)
    if (request.method !== 'POST') return reply({ error: 'This endpoint could not be found.' }, 404)
    if (route === '/api/checkout') return await checkout(request, env, origin)
    if (route === '/api/stripe/webhook') return await stripeWebhook(request, env, ctx)
    const kind = kinds.find(item => route === `/api/${item}`)
    if (kind) return await recordSubmission(request, env, ctx, origin, kind)
    return reply({ error: 'This endpoint could not be found.' }, 404)
  } catch (error) {
    if (error instanceof Issue) return reply({ error: error.message }, error.status)
    return reply({ error: 'Something went wrong. Please try again shortly.' }, 503)
  }
}
