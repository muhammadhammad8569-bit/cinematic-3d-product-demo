import journal from '../content/journal.json'
import { brand, editions, faq, shopRoutes, store } from './commerce'
import type { Edition } from './commerce'

export { editions }
export type { Edition, EditionId } from './commerce'
export type InfoPage = typeof shopRoutes[number][0]
export type Route =
  | { kind: 'home' }
  | { kind: 'watch'; edition: Edition }
  | { kind: 'film' }
  | { kind: 'info'; page: InfoPage }
  | { kind: 'article'; slug: string }
  | { kind: 'not-found' }

export const origin = brand.origin

export function watchPath(id: string) {
  return `/watch/${id}/`
}

export function getRoute(path: string): Route {
  const cleanPath = path.replace(/\/+$/, '') || '/'
  if (cleanPath === '/') return { kind: 'home' }
  if (cleanPath === '/film') return { kind: 'film' }

  const edition = editions.find(({ id }) => cleanPath === `/watch/${id}`)
  if (edition) return { kind: 'watch', edition }
  const article = journal.find(item => cleanPath === `/journal/${item.slug}`)
  if (article) return { kind: 'article', slug: article.slug }
  const page = shopRoutes.find(([slug]) => cleanPath === `/${slug}`)
  return page ? { kind: 'info', page: page[0] } : { kind: 'not-found' }
}

export const paths = [
  '/', ...editions.map(({ id }) => watchPath(id)), '/film/',
  ...shopRoutes.map(([id]) => `/${id}/`), ...journal.map(item => `/journal/${item.slug}/`), '/404.html',
]

export function pageMetadata(path: string) {
  const route = getRoute(path)
  const title = (value: string) => `${value} — ${brand.name}`
  const fallbackImage = '/assets/solstice-hero.webp'
  if (route.kind === 'watch') {
    const { edition } = route
    return {
      title: title(edition.name),
      description: `Explore ${edition.name}, the ${edition.finish.toLowerCase()} finish in the ${brand.name} collection. Inspect the watch from every angle in 3D.`,
      image: edition.image, canonical: origin + watchPath(edition.id), indexable: true,
    }
  }
  if (route.kind === 'article') {
    const entry = journal.find(item => item.slug === route.slug)!
    return { title: title(entry.title), description: entry.description, image: entry.image, canonical: origin + `/journal/${entry.slug}/`, indexable: true }
  }
  if (route.kind === 'info') {
    const entry = shopRoutes.find(([id]) => id === route.page)!
    return { title: title(entry[1]), description: entry[2], image: fallbackImage, canonical: origin + `/${entry[0]}/`, indexable: !['checkout', 'order', 'wishlist'].includes(route.page) }
  }

  return {
    title: route.kind === 'film' ? title('A Study in Time') : route.kind === 'not-found' ? title('Page unavailable') : brand.title,
    description: route.kind === 'film' ? 'Watch A Study in Time, a short animated film about light, form and the Aura watch.' : brand.description,
    image: fallbackImage, canonical: origin + (route.kind === 'film' ? '/film/' : route.kind === 'not-found' ? '/404.html' : '/'),
    indexable: route.kind !== 'not-found',
  }
}

export function structuredData(path: string, siteOrigin: string) {
  const route = getRoute(path)
  const canonical = siteOrigin + new URL(pageMetadata(path).canonical).pathname
  const home = { '@type': 'ListItem', position: 1, name: brand.name, item: siteOrigin + '/' }
  const graph: Record<string, unknown>[] = [{
    '@type': 'Organization', '@id': siteOrigin + '/#organization', name: brand.name, url: siteOrigin,
    logo: new URL(brand.logo, siteOrigin).href,
    ...(brand.contact.email ? { email: brand.contact.email } : {}),
  }]
  if (route.kind === 'watch') {
    const { edition } = route
    const reviews = (edition.reviews as { author: string; rating: number; quote: string; approved?: boolean }[]).filter(review => review.approved)
    graph.push({
      '@type': 'Product', name: `${edition.name} ${edition.finish}`, sku: edition.id,
      description: edition.description, image: new URL(edition.image, siteOrigin).href,
      brand: { '@id': siteOrigin + '/#organization' },
      ...(!store.demo ? {
        offers: { '@type': 'Offer', price: (edition.price / 100).toFixed(2), priceCurrency: store.currency,
          availability: edition.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: canonical },
        ...(reviews.length ? { review: reviews.map(review => ({
          '@type': 'Review', author: { '@type': 'Person', name: review.author },
          reviewBody: review.quote, reviewRating: { '@type': 'Rating', ratingValue: review.rating },
        })) } : {}),
      } : {}),
    })
  }
  if (route.kind === 'info' && route.page === 'faq') {
    graph.push({ '@type': 'FAQPage', mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
    })) })
  }
  if (route.kind !== 'home' && route.kind !== 'not-found') {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      home, { '@type': 'ListItem', position: 2, name: pageMetadata(path).title, item: canonical },
    ] })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}
