import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Readable } from 'node:stream'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const envPath = resolve(process.cwd(), '.env')
if (existsSync(envPath)) {
  const content = readFileSync(envPath, 'utf-8')
  console.log('[ViteConfig] Loading .env file. Length:', content.length)
  const lines = content.split(/\r?\n/)
  let loadedCount = 0
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx <= 0) continue
    const key = trimmed.slice(0, idx).trim()
    const value = trimmed.slice(idx + 1).trim()
    if (!(key in process.env)) {
      process.env[key] = value
      if (key.startsWith('VITE_')) loadedCount++
    }
  }
  console.log('[ViteConfig] Custom .env load complete. VITE_ keys loaded:', loadedCount)
} else {
  console.warn('[ViteConfig] .env file not found at:', envPath)
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-ai-proxy',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url?.startsWith('/api/ai-proxy')) {
            return next()
          }

          try {
            const chunks: Buffer[] = []
            for await (const chunk of req) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
            }
            const rawBody = Buffer.concat(chunks).toString('utf-8')

            const apiProxyPath = resolve(process.cwd(), 'api/ai-proxy.ts')
            const { default: handler } = await import(pathToFileURL(apiProxyPath).href)
            const request = new Request(`http://localhost:5173${req.url}`, {
              method: req.method,
              headers: new Headers(req.headers as Record<string, string>),
              body: req.method === 'GET' || req.method === 'HEAD' ? undefined : rawBody,
            })

            const response = await handler(request)
            res.statusCode = response.status;
            (response.headers as Headers).forEach((value: string, key: string) => {
              res.setHeader(key, value)
            });

            if (!response.body) {
              res.end()
              return
            }

            Readable.fromWeb(response.body as unknown as ReadableStream<Uint8Array>).pipe(res)
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            res.statusCode = 500
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: message }))
          }
        })
      },
    },
  ],
})
