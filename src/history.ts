import { workerJson, type verifyInvitation } from '../platform/host'
import type { HistoryReader } from './pods'

export function historyReader({ account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>, receipt: () => string): HistoryReader {
  const { id, uri, alias } = welcome
  const base = new URL(uri).origin
  const get = <T>(path: string) => workerJson<T>(base, 'GET', '/chains/' + id + path, undefined, { account })
  return async after => {
    const { head } = await get<{ head: { number: number } }>('')
    const height = head.number
    let cursor = Math.max(after > height ? 0 : after, height - 100)
    const records = []
    while (cursor < height) {
      const { blocks } = await get<{ blocks: { header: { number: number } }[] }>('/blocks?after=' + cursor)
      if (!blocks.length) throw Error('Incomplete block history')
      for (const block of blocks) {
        if (block.header.number !== ++cursor) throw Error('Unexpected block number')
        records.push(block)
        if (cursor === height) break
      }
    }
    return { id, name: alias || id, height, records, profileTx: receipt() }
  }
}
