import content from '../content/storefront.json'

export const { brand, store } = content
export const editions = content.editions
export type Edition = (typeof editions)[number]
export type EditionId = Edition['id']
export type CartItem = { id: EditionId; quantity: number }

export function money(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: store.currency }).format(cents / 100)
}

export function normalizeCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return []
  const quantities = new Map<string, number>()
  for (const line of value.slice(0, 30)) {
    if (!line || typeof line.id !== 'string' || !Number.isInteger(line.quantity) || line.quantity < 1) continue
    if (!editions.some(edition => edition.id === line.id && edition.available)) continue
    quantities.set(line.id, Math.min(store.maxPerWatch, (quantities.get(line.id) ?? 0) + line.quantity))
  }
  return Array.from(quantities, ([id, quantity]) => ({ id, quantity }))
}

export function calculateQuote(cart: CartItem[], country: string) {
  const destination = store.shipping.find(option => option.code === country)
  if (!destination) return null
  const lines = normalizeCart(cart).flatMap(item => {
    const edition = editions.find(product => product.id === item.id)
    return edition ? [{ ...item, title: edition.name, finish: edition.finish, price: edition.price, image: edition.image, total: edition.price * item.quantity }] : []
  })
  const subtotal = lines.reduce((total, line) => total + line.total, 0)
  const shipping = lines.length ? destination.amount : 0
  const tax = Math.round(subtotal * destination.taxBasisPoints / 10000)
  return { lines, subtotal, shipping, tax, total: subtotal + shipping + tax, country: destination.code, currency: store.currency }
}

export type Quote = NonNullable<ReturnType<typeof calculateQuote>>

export const shopRoutes = [
  ['about', 'The Aura story', 'Discover the design principles and movement studies behind Aura.'],
  ['journal', 'The Aura journal', 'Explore three essays on watchmaking, light and the art of fit.'],
  ['faq', 'Frequently asked questions', 'Find answers about the showroom, test checkout, sizing, and private viewings.'],
  ['contact', 'Contact Aura', 'Ask about a watch or request a private viewing.'],
  ['shipping-returns', 'Shipping and returns', 'Review delivery estimates and return information for the Aura showroom.'],
  ['warranty', 'Warranty and care', 'Learn how to care for a watch and review the warranty information.'],
  ['privacy', 'Privacy', 'Learn how the Aura showroom handles submissions and measurement preferences.'],
  ['terms', 'Terms', 'Read the terms of use for the Aura review storefront.'],
  ['checkout', 'Checkout', 'Review your selection, delivery, and estimated tax.'],
  ['order', 'Order confirmation', 'Review the status of your Aura order.'],
  ['wishlist', 'Saved watches', 'Return to the watches you have saved.'],
] as const

export const faq = [
  { q: 'Can I purchase a watch in this showroom?', a: 'This is an Aura concept storefront. Checkout demonstrates the order flow using test or simulated payment. No funds are collected and no watches ship.' },
  { q: 'How do I request a private viewing?', a: 'Use Contact and choose Private viewing. Include your preferred date and time. A request is pending until the showroom confirms availability.' },
  { q: 'How can I check watch fit?', a: 'Measure your wrist where you normally wear a watch. Then use the fit guide on each watch page to compare the case with your wrist width.' },
  { q: 'Can I inspect the movement without 3D?', a: 'Yes. Open Movement from the navigation to explore the gears, balance wheel and bearings in a close-up.' },
] as const
