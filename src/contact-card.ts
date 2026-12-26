export const kinds = ['person', 'group', 'device'] as const
export type Card = {
  handle?: string
  profileURL?: string
  pictureURL?: string
  didURL?: string
  nickname?: string
  notes?: string
  extra?: Record<string, unknown>
}

export function publicURL(value: string) {
  const url = URL.parse(value)
  if (!url || url.username || url.password ||
      !(url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))))
    throw Error('Use an HTTPS or local HTTP URL without credentials.')
  return url
}

export function parseCard(text: string): Card {
  const card = JSON.parse(text)
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw Error('Expected contact details.')
  for (const key of ['profileURL', 'pictureURL', 'didURL', 'handle', 'nickname', 'notes']) {
    if (card[key] !== undefined && typeof card[key] !== 'string') throw Error('Invalid contact field.')
    if (key.endsWith('URL') && card[key]) {
      const url = publicURL(card[key])
      if (url.searchParams.has('chainURL') || url.searchParams.has('seed') || url.searchParams.has('code') ||
          new URLSearchParams(url.hash.slice(1)).has('code')) throw Error('Use a public URL without sign-in details.')
    }
  }
  if (card.extra !== undefined && (!card.extra || typeof card.extra !== 'object' || Array.isArray(card.extra)))
    throw Error('Additional details must be a JSON object.')
  return card
}

export function profilePath(value: string) {
  const url = publicURL(value)
  const match = /^\/u\/([a-z0-9-]{1,32})(?:\/profile\.json)?\/?$/.exec(url.pathname)
  if (!match || url.search || url.hash) throw Error('Use a shared profile URL such as https://example.org/u/laura/profile.json.')
  return { handle: match[1]!, path: url.origin + '/u/' + match[1], origin: url.origin }
}

export function webDID(documentURL: string) {
  const url = publicURL(documentURL)
  const match = /^\/u\/([a-z0-9-]{1,32})\/id\/did\.json$/.exec(url.pathname)
  return match && !url.search && !url.hash ? 'did:web:' + encodeURIComponent(url.host) + ':u:' + match[1] + ':id' : ''
}

// Only request public resources from the profile host. Never store invitation secrets or key material.
function request(path: string, method = 'GET') {
  return fetch(path, {
    method, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000),
  })
}

// Cross-host imports are snapshots. Never send local credentials, follow a
// redirect to another directory, or combine replies from different owners.
export async function remoteSigningKeys(path: string) {
  const [profile, roster] = await Promise.all([request(path + '/profile.json'), request(path + '/keys')])
  if (!profile.ok || !roster.ok) throw Error('Remote signing keys unavailable.')
  const { owner } = await profile.json()
  const data = await roster.json()
  if (typeof owner !== 'string' || !/^0x[0-9a-f]{40}$/i.test(owner) ||
      data?.owner?.toLowerCase() !== owner.toLowerCase() || !Array.isArray(data.keys))
    throw Error('Remote profile and signing keys have different owners.')
  return data.keys as { address: string; publicKey: string }[]
}

export async function publicProfile(path: string) {
  const response = await request(path + '/profile.json')
  if (response.status === 404) return null
  if (!response.ok) throw Error('This profile is unavailable. Check the URL and publication settings.')
  const profile = await response.json()
  if (typeof profile?.name !== 'string' || !profile.name.trim()) throw Error('Missing public display name.')
  return { name: profile.name.trim() as string, avatar: profile.avatar }
}

export async function importCard(path: string, handle: string, requirePublished: boolean) {
  const profile = await publicProfile(path)
  const card: Card = { handle }
  const name = profile?.name ?? handle
  if (profile) {
    card.profileURL = path + '/profile.json'
    const photo = await request(path + '/avatar/pic.jpg', 'HEAD').catch(() => null)
    if (photo?.ok && photo.headers.get('content-type')?.startsWith('image/jpeg')) card.pictureURL = path + '/avatar/pic.jpg'
    else if (typeof profile.avatar === 'string' && profile.avatar.startsWith('https://')) card.pictureURL = publicURL(profile.avatar).href
  } else if (requirePublished) {
    throw Error('This profile is unavailable. Check the URL and publication settings.')
  }
  const didURL = path + '/id/did.json'
  const did = await request(path + '/id/did.json').catch(() => null)
  if (did?.ok && did.headers.get('content-type')?.includes('json')) {
    const document = await did.json().catch(() => null)
    if (document?.id === webDID(didURL)) card.didURL = didURL
  }
  return { name, card }
}
