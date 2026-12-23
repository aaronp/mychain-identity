import { join } from 'node:path'

export function serveIdentity(port: number, dir = join(import.meta.dir, 'dist')) {
  return Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
    const path = new URL(request.url).pathname
    const file = Bun.file(join(dir, path.endsWith('/') ? path + 'index.html' : path))
    if (await file.exists()) return new Response(file)
    return new Response('Not found', { status: 404 })
  } })
}
if (import.meta.main) console.log('Identity at ' + serveIdentity(5194).url)
