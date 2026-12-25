import { invitation } from './src/invitation'
import { join } from 'node:path'

export function serveIdentity(port: number, dir = join(import.meta.dir, 'dist')) {
  return Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
    const path = new URL(request.url).pathname
    const file = Bun.file(join(dir, path.endsWith('/') ? path + 'index.html' : path))
    if (await file.exists()) return new Response(file)
    return new Response('Not found', { status: 404 })
  } })
}
export function identityURL(base: URL, destination?: string) {
  const url = new URL(base)
  if (!destination) return url
  const input = URL.parse(destination)
  const chain = input && URL.parse(invitation(input)?.chainURL ?? input.href)
  if (!chain || chain.username || chain.password || chain.href !== chain.origin + chain.pathname ||
      !(chain.protocol === 'https:' || (chain.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(chain.hostname))) ||
      !/^\/(c\/[a-z0-9.-]{1,64}|chains\/[\w-]{1,64})\/?$/.test(chain.pathname) ||
      /^\/(c|chains)\/root\/?$/.test(chain.pathname))
    throw Error('Set CHAIN_URL to a personal chain URL or Identity invitation link.')
  url.searchParams.set('chainURL', chain.href)
  return url
}

if (import.meta.main) {
  const site = serveIdentity(5194)
  const url = new URL('http://localhost:' + site.port)
  console.log('Identity at ' + identityURL(url, process.env.CHAIN_URL))
}
