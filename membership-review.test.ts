import { expect, test } from 'bun:test'
import { reviewMembership } from './src/membership-review'

const address = (n: number): `0x${string}` => `0x${String(n).padStart(40, '0')}`
const admins = address(1), signer = address(2), team = address(3), entity = address(4)
function inventory(manager = admins, active = true): Parameters<typeof reviewMembership>[0] {
  return {
    blockNumber: 7n, admins, defaults: [admins, admins, admins], entries: [],
    groups: [
      { address: admins, members: [signer], everyone: false, roles: ['Deploy'],
        origin: { kind: 'direct', manager: address(0) } },
      { address: team, members: [signer], everyone: false, roles: ['Write invoices'],
        origin: { kind: 'resolved', manager, sources: [{ entity, group: address(5), active }] } },
    ],
  }
}

test('review pins the manager and active sources even when the addresses have not changed', () => {
  const review = reviewMembership(inventory(), admins)
  expect(review.message).toContain('fixed address')
  expect(review.message).toContain('Write invoices')
  expect(review.message).toContain(entity)
  expect(review.message).toContain(address(5))
  review.check({ ...inventory(), blockNumber: 8n })
  expect(() => review.check(inventory(address(6)))).toThrow('changed')
  expect(() => review.check(inventory(admins, false))).toThrow('changed')
  expect(() => reviewMembership(inventory(), team)).toThrow('Direct membership')
})
