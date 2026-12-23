import { cp, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

export async function buildIdentity(site: string) {
  const outdir = join(site, 'app')
  await mkdir(outdir, { recursive: true })
  await workspaceAssets(outdir)
  for (const asset of ['explorer.html', 'explorer.js', 'explorer.css'])
    await cp(join(import.meta.dir, 'vendor/explorer', asset), join(site, asset))
  for (const icon of ['favicon.ico', 'apple-touch-icon.png'])
    await cp(join(import.meta.dir, icon), join(site, icon))
  const html = join(import.meta.dir, 'index.html')
  for (const dir of [site, outdir]) await cp(html, join(dir, 'index.html'))
  await cp(Bun.resolveSync('revm-wasm/revm.wasm', import.meta.dir), join(outdir, 'revm.wasm'))
  await Bun.write(join(site, 'CNAME'), 'use.mychain.dev\n')
  await Bun.write(join(site, '.nojekyll'), '')
  for (const entry of ['identity-main', 'identity-views']) {
    const views = entry === 'identity-views'
    const result = await Bun.build({
      entrypoints: [join(import.meta.dir, 'src', entry + '.ts')], outdir,
      target: 'browser', conditions: ['bun'], minify: true,
      define: { CREDENTIALS_URL: JSON.stringify(process.env.CREDENTIALS_URL || '') },
      naming: views ? 'views.js' : 'identity-main.js',
      external: views ? ['@pritzlaff/nano-core', 'typebox'] : [],
      plugins: [{
        name: 'platform-snapshot',
        setup(build) {
          build.onResolve({ filter: /^\.\.\/platform\/(host|views)$/ }, ({ path }) => {
            const module = views ? 'views' : 'host'
            if (!path.endsWith('/' + module)) throw Error('Unexpected platform import in ' + entry)
            return { path: join(import.meta.dir, 'vendor', module + '.js') }
          })
        },
      }],
    })
    if (!result.success) throw new AggregateError(result.logs, 'Building ' + entry)
  }
}

async function workspaceAssets(outdir: string) {
  const nano = join(dirname(fileURLToPath(import.meta.resolve('@pritzlaff/nano-app/package.json'))), 'app')
  await cp(nano, join(outdir, 'nano'), { recursive: true })
  // WebKit 26.0 hangs before the first statement of Nano 0.7.1's large module
  // with top-level await. Keep static imports in the frame's import map and run
  // the same body in an async function until Nano ships this startup shape.
  const entryPath = join(outdir, 'nano/main.js')
  const entry = ts.createSourceFile(entryPath, await Bun.file(entryPath).text(), ts.ScriptTarget.Latest)
  const imports: string[] = [], body: string[] = []
  for (const statement of entry.statements) {
    if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement))
      throw Error('Nano workspace entry now exports values. Review the WebKit startup workaround.')
    const target = ts.isImportDeclaration(statement) ? imports : body
    target.push(statement.getFullText(entry))
  }
  await Bun.write(entryPath, `${imports.join('\n')}
  async function startWorkspace() {
  ${body.join('\n')}
  }
  startWorkspace().catch(error => {
    window.frameElement?.nanoWorkspace?.fail(error)
    throw error
  })
  `)
  // nano-app 0.7.1 packaged the 0.7.0 browser runtime. Use the same core as the
  // app pods until the published workspace includes the subscription fix.
  const shared = join(outdir, 'nano/shared')
  const versionsPath = join(shared, 'versions.json')
  const versions = await Bun.file(versionsPath).json()
  const core = Bun.resolveSync('@pritzlaff/nano-core', import.meta.dir)
  const { version } = await Bun.file(join(dirname(core), 'package.json')).json()
  if (versions['@pritzlaff/nano-core'] === '0.7.0' && version === '0.7.1') {
    const result = await Bun.build({ entrypoints: [core], target: 'browser', minify: true })
    if (!result.success) throw new AggregateError(result.logs, 'Building Nano browser runtime')
    await Bun.write(join(shared, 'nano-core.js'), result.outputs[0]!)
    versions['@pritzlaff/nano-core'] = version
    await Bun.write(versionsPath, JSON.stringify(versions, null, 2))
  }
}

if (import.meta.main) await buildIdentity(process.argv[2] ?? join(import.meta.dir, 'dist'))
