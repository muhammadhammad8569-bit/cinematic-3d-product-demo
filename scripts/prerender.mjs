import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pageMetadata, paths, render } from '../work/prerender/entry-server.js'

const outputDirectory = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('index.html', outputDirectory), 'utf8')

const escape = value => value.replace(/[&<>"']/g, character => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]
))

await Promise.all(paths.map(async path => {
  const { title, description, image, canonical } = pageMetadata(path)
  const imageUrl = new URL(image, canonical).href
  const metadata = [
    `<meta name="description" content="${escape(description)}">`,
    `<link rel="canonical" href="${escape(canonical)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Aura">',
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${escape(canonical)}">`,
    `<meta property="og:image" content="${escape(imageUrl)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n    ')
  const appHtml = await render(path)
  const html = template
    .replace(/<title>.*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace('<!--page-meta-->', metadata)
    .replace('<!--app-html-->', () => appHtml)
  const folder = new URL('.' + path, outputDirectory)
  await mkdir(folder, { recursive: true })
  await writeFile(new URL('index.html', folder), html)
  console.log(`Prerendered ${join('dist', path, 'index.html')}`)
}))
