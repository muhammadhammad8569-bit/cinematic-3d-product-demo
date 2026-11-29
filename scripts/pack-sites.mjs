import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { build } from 'esbuild'

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
}
const assets = {}
for (const file of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name === 'aura-film.mp4' || file.parentPath.includes('/server')) continue
  const path = join(file.parentPath, file.name)
  const attachment = await readFile(path)
  const entry = path.slice('dist'.length).replace(/\/index\.html$/, '/')
  const etag = '"' + createHash('sha256').update(attachment).digest('hex').slice(0, 20) + '"'
  assets[entry] = [mime[extname(path)] || 'application/octet-stream', attachment.toString('base64'), etag]
}
await mkdir('dist/server', { recursive: true })
await build({
  entryPoints: ['server/worker.ts'], outfile: 'dist/server/index.js', bundle: true,
  format: 'esm', platform: 'browser', target: 'es2022', minify: true, legalComments: 'none',
  plugins: [{
    name: 'pack-aura-assets',
    setup(builder) {
      builder.onResolve({ filter: /^aura:static$/ }, () => ({ path: 'bundle', namespace: 'assets' }))
      builder.onLoad({ filter: /.*/, namespace: 'assets' }, () => ({ contents: 'export default ' + JSON.stringify(assets), loader: 'js' }))
    },
  }],
})
const manifest = JSON.parse(await readFile('.openai/hosting.json', 'utf8'))
await mkdir('dist/.openai', { recursive: true })
await writeFile('dist/.openai/hosting.json', JSON.stringify(manifest) + '\n')
console.log(`Packaged ${Object.keys(assets).length} routes and assets for Sites.`)
