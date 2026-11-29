import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { brand, pageMetadata, paths, render, structuredData } from '../work/prerender/entry-server.js'

const directory = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('index.html', directory), 'utf8')
const artifacts = await readdir(new URL('assets/', directory))
const regular = artifacts.find(file => /^instrument-serif-latin-400-normal-.*\.woff2$/.test(file))
const theme = Object.entries(brand.colors).filter(([key, value]) => /^[a-z]+$/.test(key) && /^#[0-9a-f]{3,8}$/i.test(value))
const font = name => /^[\w -]+$/.test(name) ? "'" + name + "'" : 'inherit'
const tokens = '<style>:root{' + [...theme.map(([key, val]) => `--${key}:${val}`),
  `--font-display:${font(brand.fonts.display)},Georgia,serif`, `--font-body:${font(brand.fonts.body)},sans-serif`,
  'font-family:var(--font-body)', 'background:var(--paper)', 'color:var(--ink)'].join(';') + '}</style>'
const publicOrigin = new URL(process.env.AURA_PUBLIC_ORIGIN || brand.origin).origin
const indexing = process.env.AURA_INDEXABLE === 'true'
const pagesToIndex = []
const escape = value => String(value).replace(/[&<>"']/g, character => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]
))

await Promise.all(paths.map(async path => {
  const { title, description, image, canonical, indexable } = pageMetadata(path)
  const canonicalUrl = new URL(new URL(canonical).pathname, publicOrigin).href
  const imageUrl = new URL(image, publicOrigin).href
  const heroBreakpoint = path === '/' ? 700 : path === '/film/' ? 719 : null
  const heroPreloads = heroBreakpoint ? [
    `<link rel="preload" as="image" href="/assets/solstice-hero-mobile.webp" media="(max-width: ${heroBreakpoint}px)" fetchpriority="high">`,
    `<link rel="preload" as="image" href="/assets/solstice-hero.webp" media="(width > ${heroBreakpoint}px)" fetchpriority="high">`,
  ] : []
  if (indexable) pagesToIndex.push(canonicalUrl)
  const schema = JSON.stringify(structuredData(path, publicOrigin)).replaceAll('<', '\\u003c')
  const meta = [
    ...heroPreloads,
    ...(regular ? [`<link rel="preload" href="/assets/${escape(regular)}" as="font" type="font/woff2" crossorigin>`] : []),
    `<link rel="icon" href="${escape(brand.logo)}">`,
    `<meta name="robots" content="${indexing && indexable ? 'index, follow' : 'noindex, nofollow'}">`,
    `<meta name="description" content="${escape(description)}">`,
    `<link rel="canonical" href="${escape(canonicalUrl)}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${escape(brand.name)}">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${escape(canonicalUrl)}">`,
    `<meta property="og:image" content="${escape(imageUrl)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escape(title)}">`,
    `<meta name="twitter:description" content="${escape(description)}">`,
    `<meta name="twitter:image" content="${escape(imageUrl)}">`,
    `<script type="application/ld+json">${schema}</script>`,
  ].join('\n    ')
  const body = await render(path)
  const html = template
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('<!--page-meta-->', () => meta)
    .replace('<!--app-html-->', () => body)
    .replace('</head>', () => `  ${tokens}\n  </head>`)
  if (path === '/404.html') {
    await writeFile(new URL('404.html', directory), html)
  } else {
    const folder = new URL('.' + path, directory)
    await mkdir(folder, { recursive: true })
    await writeFile(new URL('index.html', folder), html)
  }
  console.log(`Prerendered ${path}`)
}))

await Promise.all([
  writeFile(new URL('robots.txt', directory), indexing
    ? `User-agent: *\nAllow: /\nSitemap: ${publicOrigin}/sitemap.xml\n`
    : 'User-agent: *\nAllow: /\n'),
  writeFile(new URL('sitemap.xml', directory), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (indexing ? pagesToIndex.sort().map(url => `\n  <url><loc>${escape(url)}</loc></url>`).join('') : '') + '\n</urlset>\n'),
])
