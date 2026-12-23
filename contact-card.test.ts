import { test, expect } from 'bun:test'
import { parseCard, profilePath, webDID } from './src/contact-card'

test('profile links preserve their own host and port', () => {
  const base = 'http://127.0.0.1:8621/u/laura'
  expect(profilePath(base + '/profile.json')).toEqual({ handle: 'laura', origin: 'http://127.0.0.1:8621', path: base })
  expect(webDID(base + '/id/did.json')).toBe('did:web:127.0.0.1%3A8621:u:laura:id')
  expect(webDID('https://example.org/other.json')).toBe('')
  for (const url of ['https://x.test/app/?chainURL=y', 'http://x.test/u/bob', base + '#code=a', 'https://user:pass@x.test/u/bob'])
    expect(() => profilePath(url)).toThrow()
})

test('contact metadata supports notes and JSON and rejects unsafe URLs', () => {
  const details = { nickname: 'Sam', notes: 'School', extra: { tags: ['football'] } }
  expect(parseCard(JSON.stringify(details))).toEqual(details)
  for (const value of [{ extra: [] }, { pictureURL: 'javascript:alert(1)' }, { profileURL: 'https://example.org/app/#code=test' }])
    expect(() => parseCard(JSON.stringify(value))).toThrow()
})
