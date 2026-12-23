import { expect, test } from 'bun:test'
import { identityURL } from './serve'

const base = new URL('http://127.0.0.1:5194/')

test('Identity startup selects only a supplied personal chain', () => {
  expect(identityURL(base).href).toBe(base.href)
  for (const chain of ['http://127.0.0.1:1234/c/laura-chain', 'https://example.org/chains/abc-123']) {
    const link = 'https://use.mychain.dev/app/?chainURL=' + encodeURIComponent(chain) + '&join=1#code=test'
    for (const value of [chain, link])
      expect(identityURL(base, value).href).toBe(base.href + '?chainURL=' + encodeURIComponent(chain))
  }
  for (const value of ['https://example.org/c/root', 'https://example.org/c/laura?seed=x', 'http://example.org/c/laura'])
    expect(() => identityURL(base, value)).toThrow('personal chain')
})
