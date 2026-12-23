// Rebuild the two browser libraries from a local mychain.dev development checkout.
// Keep the wallet and signer in the host. The view runs in Nano's frame.
import { join, resolve } from 'node:path'
const root = resolve(import.meta.dir, '../..')
const contacts = join(root, 'workspace/.active/contacts')
const styles = Bun.spawn(['bun', 'run', 'styles'], { cwd: contacts, stderr: 'inherit' })
if (await styles.exited !== 0) throw Error('Building Contacts styles failed')
for (const entry of ['host', 'views']) {
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, 'platform', entry + '.ts')],
    target: 'browser', minify: true, conditions: ['bun'], loader: { '.sol': 'text' },
    external: ['@pritzlaff/nano-core', 'typebox'], tsconfig: join(root, 'tsconfig.json'),
    plugins: [{
      name: 'shared-dependencies',
      setup(build) {
        build.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, ({ path }) => ({ path: Bun.resolveSync(path, contacts) }))
        build.onResolve({ filter: /^@mychain\// }, ({ path, importer }) => {
          if (importer.includes('/workspace/')) return { path: Bun.resolveSync(path, join(root, 'packages/site')) }
        })
      },
    }],
  })
  if (!result.success || result.outputs.length !== 1) throw new AggregateError(result.logs, 'Cannot bundle ' + entry)
  await Bun.write(join(import.meta.dir, 'vendor', entry + '.js'), result.outputs[0]!)
}
await Bun.write(join(import.meta.dir, 'vendor/chain-list.ts'), Bun.file(join(root, 'packages/site/src/chain-list.ts')))

// Snapshot the same sandboxed, read-only viewer as Local for standalone builds.
const { buildExplorer } = await import(join(root, 'workspace/local/build.ts'))
await buildExplorer(join(import.meta.dir, 'vendor/explorer'))
