import { PassThrough } from 'node:stream'
import { renderToPipeableStream } from 'react-dom/server'
import App from './App'

export { paths, pageMetadata, structuredData } from './catalog'
export { brand } from './commerce'

export function render(path: string) {
  return new Promise<string>((resolve, reject) => {
    const output = new PassThrough()
    let html = ''
    output.setEncoding('utf8')
      .on('data', (chunk: string) => { html += chunk })
      .on('end', () => resolve(html))
      .on('error', reject)
    const stream = renderToPipeableStream(<App path={path} />, {
      onAllReady() { stream.pipe(output) },
      onShellError: reject,
      onError: reject,
    })
  })
}
