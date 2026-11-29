type Preferences = { analytics: boolean; marketing: boolean }
type EventData = Record<string, string | number | { item_id: string; item_name: string; quantity?: number }[]>
type TrackingWindow = Window & {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  fbq?: ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[][]; push?: unknown; loaded?: boolean; version?: string }
  _fbq?: TrackingWindow['fbq']
}
const keys = {
  ga: import.meta.env.VITE_GA4_ID || '',
  meta: import.meta.env.VITE_META_PIXEL_ID || '',
  clarity: import.meta.env.VITE_CLARITY_ID || '',
}
const consentKey = 'aura:privacy:v1'
let consent: Preferences | null = null
let google = false
let meta = false
let heatmap = false

export function savedPreferences(): Preferences | null {
  try {
    const data = JSON.parse(localStorage.getItem(consentKey) || 'null')
    return typeof data?.analytics === 'boolean' && typeof data?.marketing === 'boolean' ? data : null
  } catch { return null }
}

function script(id: string, src: string) {
  const element = document.createElement('script')
  element.id = id
  element.src = src
  element.async = true
  document.head.append(element)
}

export function setPreferences(value: Preferences, persist = true) {
  consent = value
  if (persist) {
    try { localStorage.setItem(consentKey, JSON.stringify(value)) } catch {}
  }
  const win = window as TrackingWindow
  if (google) {
    Object.assign(win, { [`ga-disable-${keys.ga}`]: !value.analytics })
    win.gtag?.('consent', 'update', { analytics_storage: value.analytics ? 'granted' : 'denied' })
  }
  if (meta) win.fbq?.('consent', value.marketing ? 'grant' : 'revoke')
  if (heatmap && !value.analytics && persist) {
    window.location.reload()
    return
  }
  if (value.analytics && /^G-[A-Z0-9]{5,}$/.test(keys.ga) && !google) {
    google = true
    win.dataLayer = win.dataLayer || []
    win.gtag = function () { win.dataLayer?.push(arguments) }
    win.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
    win.gtag('js', new Date())
    win.gtag('config', keys.ga)
    script('aura-ga', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(keys.ga)}`)
  }
  if (value.marketing && /^\d{8,24}$/.test(keys.meta) && !meta) {
    meta = true
    const pixel: NonNullable<TrackingWindow['fbq']> = (...args: unknown[]) => {
      if (pixel.callMethod) pixel.callMethod.apply(pixel, args)
      else pixel.queue?.push(args)
    }
    pixel.queue = []
    pixel.push = pixel
    pixel.loaded = true
    pixel.version = '2.0'
    win.fbq = win._fbq = pixel
    pixel('init', keys.meta)
    pixel('track', 'PageView')
    script('aura-meta', 'https://connect.facebook.net/en_US/fbevents.js')
  }
  if (value.analytics && /^[a-z0-9]{6,20}$/i.test(keys.clarity) && !heatmap) {
    heatmap = true
    script('aura-clarity', `https://www.clarity.ms/tag/${encodeURIComponent(keys.clarity)}`)
  }
}

export function track(event: string, values: EventData = {}) {
  if (typeof window === 'undefined') return
  if (!consent) {
    const saved = savedPreferences()
    if (saved) setPreferences(saved, false)
  }
  const win = window as TrackingWindow
  if (consent?.analytics) win.gtag?.('event', event, values)
  if (!consent?.marketing || !win.fbq) return
  const pixelNames: Record<string, string> = {
    view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout',
    generate_lead: 'Lead', purchase: 'Purchase', play_film: 'PlayFilm',
  }
  const name = pixelNames[event]
  if (name) win.fbq(event === 'play_film' ? 'trackCustom' : 'track', name, {
    value: values.value, currency: values.currency,
    content_ids: Array.isArray(values.items) ? values.items.map(item => item.item_id) : undefined,
  })
}
