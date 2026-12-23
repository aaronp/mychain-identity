import { expect, test } from 'bun:test'
import { invitation } from './src/invitation'

const chainURL = 'http://127.0.0.1:1234/c/test-chain/'
const params = new URLSearchParams({ chainURL, join: '1' })
const link = 'http://127.0.0.1:5194/app/?' + params

test('extract the destination and accept a code only from a magic link fragment', () => {
  expect(invitation(new URL(link))).toEqual({ chainURL, code: '' })
  expect(invitation(new URL(link + '&code=test&seed=test'))?.code).toBe('')
  expect(invitation(new URL(link + '#code=test'))?.code).toBe('test')
  expect(invitation(new URL(link + '#code=a+%2B%26b'))?.code).toBe('a +&b')
  expect(invitation(new URL(link + '#code=a&code=b'))?.code).toBe('')
  expect(invitation(new URL(link.replace('&join=1', '') + '#code=test'))?.code).toBe('')
})

test('reject ambiguous chains, insecure remote invitations and non-app paths', () => {
  expect(invitation(new URL(link + '&chainURL=other'))).toBeUndefined()
  expect(invitation(new URL('http://example.com/?' + params))).toBeUndefined()
  expect(invitation(new URL('https://example.com/c/abc?' + params))).toBeUndefined()
  expect(invitation(new URL('https://use.mychain.dev/?' + params))?.chainURL).toBe(chainURL)
})
