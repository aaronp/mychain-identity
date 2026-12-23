import { test, expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildIdentity } from './build'

test('the standalone build serves invitations at both entry paths', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mychain-identity-'))
  try {
    await buildIdentity(dir)
    const read = (file: string) => Bun.file(join(dir, file))
    const html = await read('index.html').text()
    expect(html).toContain('/app/identity-main.js')
    expect(await read('app/index.html').text()).toBe(html)
    for (const icon of ['favicon.ico', 'apple-touch-icon.png']) {
      expect(await read('index.html').text()).toContain('href="/' + icon + '"')
      expect(await read(icon).bytes()).toEqual(await Bun.file(join(import.meta.dir, icon)).bytes())
    }
    for (const file of ['explorer.html', 'explorer.css', 'explorer.js'])
      expect(read(file).size).toBeGreaterThan(0)
    expect(await read('CNAME').text()).toBe('use.mychain.dev\n')
    expect(await read('.nojekyll').exists()).toBe(true)
    for (const file of ['identity-main.js', 'views.js', 'nano/main.js', 'nano/workspace.js', 'revm.wasm'])
      expect(read('app/' + file).size).toBeGreaterThan(0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
