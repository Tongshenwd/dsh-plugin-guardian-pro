import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'lib')
await mkdir(outDir, { recursive: true })
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

// Host half: Node ESM. semver is bundled so an installed bundle does not depend
// on how the profile package manager resolved transitive dependencies.
await build({
  absWorkingDir: root,
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'bundle',
  legalComments: 'none',
  logLevel: 'info',
})

// Web Client half: CJS bundle wrapped in DSH's ModuleLoader envelope.
// React stays external because the running Web Client owns the React instance.
const clientResult = await build({
  absWorkingDir: root,
  entryPoints: ['client/index.tsx'],
  outfile: 'lib/client.js',
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2020',
  external: ['react'],
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  legalComments: 'none',
  logLevel: 'info',
  write: false,
})
const code = clientResult.outputFiles[0].text
const wrapped = `window.__ModuleLoader__.load({\n  id: '${manifest.name}',\n  factory(require) {\n    var module = { exports: {} };\n    var exports = module.exports;\n${code}\n    return module.exports;\n  },\n});\n`
await writeFile(path.join(outDir, 'client.js'), wrapped, 'utf8')
console.log('built lib/index.js and lib/client.js')
