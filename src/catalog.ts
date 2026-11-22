export const editions = [
  {
    id: 'solstice',
    name: 'Solstice',
    finish: 'Champagne',
    material: 'Champagne dial · Gold tone',
    swatch: '#b98c53',
    theme: 'warm',
    image: '/assets/solstice-card.webp',
    alt: 'Aura Solstice with a champagne dial and gold-tone link bracelet',
    description: 'A softly brushed dial meets a bright, polished rim. Warm gold tones travel from the face of the watch into the tapered bracelet.',
    details: ['Champagne sunburst', 'Polished gold tone', 'Tapered three-link'],
  },
  {
    id: 'nocturne',
    name: 'Nocturne',
    finish: 'Onyx',
    material: 'Onyx dial · Silver tone',
    swatch: '#393638',
    theme: 'cool',
    image: '/assets/nocturne-card.webp',
    alt: 'Aura Nocturne with an onyx dial and silver-tone link bracelet',
    description: 'A deep onyx dial gives the applied markers a crisp outline. The cool, silver-tone bracelet catches the light at each polished centre link.',
    details: ['Onyx sunburst', 'Polished silver tone', 'Tapered three-link'],
  },
  {
    id: 'meridian',
    name: 'Meridian',
    finish: 'Oxblood',
    material: 'Oxblood dial · Rose-gold tone',
    swatch: '#6d303a',
    theme: 'rose',
    image: '/assets/meridian-card.webp',
    alt: 'Aura Meridian with an oxblood dial and rose-gold-tone link bracelet',
    description: 'Oxblood deepens towards the edge of the dial, framed by a warm rose-gold tone. Brushed surfaces soften the light between polished edges.',
    details: ['Oxblood sunburst', 'Polished rose-gold tone', 'Tapered three-link'],
  },
] as const

export type Edition = (typeof editions)[number]
export type EditionId = Edition['id']
export type Route =
  | { kind: 'home' }
  | { kind: 'watch'; edition: Edition }
  | { kind: 'film' }
  | { kind: 'not-found' }

export const origin = 'https://aura-horology.tenaciousmatch5.chatgpt.site'

export function watchPath(id: EditionId) {
  return `/watch/${id}/`
}

export function getRoute(path: string): Route {
  const cleanPath = path.replace(/\/+$/, '') || '/'
  if (cleanPath === '/') return { kind: 'home' }
  if (cleanPath === '/film') return { kind: 'film' }

  const edition = editions.find(({ id }) => cleanPath === `/watch/${id}`)
  return edition ? { kind: 'watch', edition } : { kind: 'not-found' }
}

export const paths = ['/', ...editions.map(({ id }) => watchPath(id)), '/film/']

export function pageMetadata(path: string) {
  const route = getRoute(path)
  if (route.kind === 'watch') {
    const { edition } = route
    return {
      title: `${edition.name} — Aura`,
      description: `Explore ${edition.name}, the ${edition.finish.toLowerCase()} finish in the Aura collection. Inspect the watch from every angle in 3D.`,
      image: edition.image,
      canonical: origin + watchPath(edition.id),
    }
  }

  return {
    title: route.kind === 'film' ? 'A Study in Time — Aura Film' : 'Aura — A Study in Time',
    description: route.kind === 'film'
      ? 'Watch A Study in Time, a short animated film about light, form and the Aura watch.'
      : 'Discover Aura, a watch design concept in three finishes. Explore the collection, inspect the details in 3D and watch the Aura film.',
    image: '/assets/solstice-hero.webp',
    canonical: origin + (route.kind === 'film' ? '/film/' : '/'),
  }
}
