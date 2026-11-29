import { mkdir, readFile, readdir } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import type { Statement } from './server/config'

function reviewApi(settings: Record<string, string>): Plugin {
  return {
    name: 'aura-review-api',
    async configureServer(server) {
      const { DatabaseSync } = await import('node:sqlite')
      await mkdir('work', { recursive: true })
      const database = new DatabaseSync('work/review.sqlite')
      database.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)')
      for (const file of (await readdir('drizzle')).filter(name => name.endsWith('.sql')).sort()) {
        if (database.prepare('SELECT 1 FROM local_migrations WHERE name = ?').get(file)) continue
        const sql = await readFile(`drizzle/${file}`, 'utf8')
        database.exec('BEGIN')
        try {
          database.exec(sql)
          database.prepare('INSERT INTO local_migrations VALUES (?)').run(file)
          database.exec('COMMIT')
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        }
      }
      const DB = {
        prepare(sql: string) {
          const statement = database.prepare(sql)
          function bind(...params: (string | number | null)[]): Statement {
            return {
              bind: (...values) => bind(...values as [string | number | null]),
              first: async <T>() => (statement.get(...params) ?? null) as T | null,
              run: async () => {
                statement.run(...params)
                return { success: true }
              },
            }
          }
          return bind()
        },
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        try {
          const headers = new Headers()
          Object.entries(req.headers).forEach(([key, value]) => {
            if (typeof value === 'string') headers.set(key, value)
            else value?.forEach(item => headers.append(key, item))
          })
          const method = req.method || 'GET'
          const url = new URL(req.url, settings.PUBLIC_ORIGIN || `http://${req.headers.host || '127.0.0.1'}`)
          const request = new Request(url, {
            method, headers,
            ...(method === 'GET' || method === 'HEAD' ? {} : { body: Readable.toWeb(req) as unknown as ReadableStream, duplex: 'half' }),
          })
          const runtime = await server.ssrLoadModule('/server/api.ts')
          const result: Response = await runtime.handleApi(request, { ...process.env, ...settings, DB }, {
            waitUntil: (job: Promise<unknown>) => { void job.catch(() => {}) },
          })
          res.statusCode = result.status
          result.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await result.arrayBuffer()))
        } catch {
          res.statusCode = 503
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'The review service is temporarily unavailable.' }))
        }
      })
      server.httpServer?.once('close', () => database.close())
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), reviewApi(loadEnv(mode, process.cwd(), ''))],
}))
