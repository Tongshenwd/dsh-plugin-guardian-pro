import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import semver from 'semver'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const requireFromRoot = createRequire(import.meta.url)
const packageJson = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'))
const host = await import(pathToFileURL(path.join(ROOT, 'lib', 'index.js')).href)

const testTmpParent = path.join(ROOT, '.test-tmp')
await mkdir(testTmpParent, { recursive: true })
const tempRoot = await mkdtemp(path.join(testTmpParent, 'run-'))
const savedProfileDir = process.env.DSH_PROFILE_DIR
const savedProfile = process.env.DSH_PROFILE
const savedHome = process.env.DSH_HOME
const savedSponsors = process.env.DSH_GUARDIAN_SPONSORS
const originalWarn = console.warn
const warnings = []
console.warn = (...args) => {
  warnings.push(args.map((value) => String(value)).join(' '))
}

const servers = []
let passed = 0

async function test(title, fn) {
  warnings.length = 0
  try {
    await fn()
    passed += 1
    console.log(`ok ${passed} - ${title}`)
  } catch (error) {
    console.error(`not ok - ${title}`)
    if (warnings.length > 0) {
      console.error('warnings captured during failing test:')
      for (const warning of warnings) console.error(`  ${warning}`)
    }
    throw error
  }
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

async function makePackage(dir, manifest, extraFiles = {}) {
  await writeJson(path.join(dir, 'package.json'), manifest)
  for (const [relative, contents] of Object.entries(extraFiles)) {
    const target = path.join(dir, relative)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, contents, 'utf8')
  }
}

function validManifest(name, version = '1.5.0') {
  return {
    name,
    version,
    dsh: { bundle: { patch: './cordis.patch.yml' } },
    dependencies: { '@deepseek-ai/dsh-base': '^0.2.0' },
  }
}

async function makeProfile(name, bundles, packages = {}) {
  const dir = path.join(tempRoot, 'profiles', name)
  await writeJson(path.join(dir, 'package.json'), {
    name: 'test-profile',
    private: true,
    dsh: { profile: { bundles } },
    dependencies: Object.fromEntries(bundles.map((bundle) => [bundle, '1.0.0'])),
  })
  for (const [packageName, [manifest, files]] of Object.entries(packages)) {
    await makePackage(path.join(dir, 'node_modules', ...packageName.split('/')), manifest, files)
  }
  return dir
}

function makeContext(options = {}) {
  const state = {
    tool: null,
    routes: new Map(),
    effects: [],
    warnings: [],
  }
  const webServer = options.webServer === false
    ? undefined
    : {
        register(route) {
          state.routes.set(route.path, route)
          return () => {
            state.routes.delete(route.path)
          }
        },
      }
  const ctx = {
    tools: {
      register(definition) {
        state.tool = definition
        return () => {
          if (state.tool === definition) state.tool = null
        }
      },
    },
    effect(execute) {
      const disposer = execute()
      if (typeof disposer === 'function') state.effects.push(disposer)
    },
    inject(dependencies, callback) {
      if (dependencies.includes('webServer')) callback(ctx)
    },
    get(name) {
      if (name === 'profileContext') return options.profile ?? undefined
      if (name === 'webServer') return webServer
      if (name === 'connection') return options.connection
      return undefined
    },
  }
  if (webServer) ctx.webServer = webServer
  return { ctx, state, dispose() {
    for (const disposer of state.effects.splice(0).reverse()) disposer()
  } }
}

function fakeResponse() {
  const chunks = []
  let settle
  const done = new Promise((resolve) => {
    settle = resolve
  })
  const response = {
    headersSent: false,
    statusCode: 200,
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
      return this
    },
    end(chunk) {
      if (chunk !== undefined) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
      this.headersSent = true
      settle({
        status: this.statusCode,
        headers: this.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      })
      return this
    },
  }
  return { response, done }
}

async function callRoute(route, method) {
  const { response, done } = fakeResponse()
  await route.handler({ method, headers: {}, url: route.path }, response)
  // Some handlers intentionally send and return; the promise is already settled.
  return await done
}

async function readHealth(state) {
  const route = state.routes.get('/plugin-guardian/state')
  assert.ok(route, 'health route should be registered')
  const response = await callRoute(route, 'GET')
  assert.equal(response.status, 200)
  return JSON.parse(response.body)
}

async function waitForState(state, predicate, timeoutMs = 5000) {
  const started = Date.now()
  let last
  while (Date.now() - started < timeoutMs) {
    last = await readHealth(state)
    if (predicate(last)) return last
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  throw new Error(`timed out waiting for health state; last=${JSON.stringify(last?.registry)}`)
}

async function startRegistryServer(payload) {
  const instance = createServer((request, response) => {
    if (request.url?.startsWith('/registry.json')) {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify(payload))
      return
    }
    response.writeHead(404, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ error: 'not found' }))
  })
  await new Promise((resolve) => instance.listen(0, '127.0.0.1', resolve))
  servers.push(instance)
  const address = instance.address()
  return `http://127.0.0.1:${address.port}/registry.json`
}

try {
  await test('package metadata and host export shape', async () => {
    assert.equal(packageJson.name, 'dsh-plugin-guardian-pro')
    assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml')
    assert.equal(packageJson.exports['./icon'], './icon.svg')
    assert.equal(packageJson.exports['./locale/*.json'], './locale/*.json')
    assert.equal(packageJson.files.includes('locale'), true)
    assert.equal(packageJson.files.includes('LICENSE'), true)
    assert.equal(packageJson.repository.url, 'git+https://github.com/Tongshenwd/dsh-plugin-guardian-pro.git')
    for (const locale of ['zh', 'en']) {
      const data = JSON.parse(await readFile(path.join(ROOT, 'locale', `${locale}.json`), 'utf8'))
      assert.equal(typeof data.meta.title, 'string')
      assert.equal(typeof data.meta.description, 'string')
      assert.ok(data.meta.title.length > 0)
      assert.ok(data.meta.description.length > 0)
    }
    assert.equal(host.name, 'dsh-plugin-guardian-pro')
    assert.equal(host.inject.includes('tools'), true)
    assert.equal(typeof host.apply, 'function')

    // Compatibility floor: 0.1.6-alpha.2 is the first release shipping the
    // official plugin manager. Also assert versions on both sides of known
    // DSH extension-API changes in the 0.1.6..0.3.x line are admitted.
    assert.equal(packageJson.engines.dsh, '>=0.1.6-alpha.2')
    for (const version of ['0.1.6-alpha.2', '0.2.2-rc.5', '0.3.0-rc.4']) {
      assert.equal(semver.satisfies(version, packageJson.engines.dsh, { includePrerelease: true }), true, `${version} should satisfy engines.dsh`)
    }
    assert.equal(semver.satisfies('0.1.5', packageJson.engines.dsh, { includePrerelease: true }), false)
    for (const [peer, range] of Object.entries(packageJson.peerDependencies)) {
      assert.equal(range, '>=0.1.6-alpha.2', `${peer} should share the DSH compatibility floor`)
    }
    assert.equal(packageJson.dsh.client.platform, 'web')
    assert.deepEqual(
      [...packageJson.dsh.client.inject].sort(),
      [
        '@deepseek-ai/dsh-client-ui-conversation',
        '@deepseek-ai/dsh-client-ui-sidebar-right',
        '@deepseek-ai/dsh-client-ui-slots',
      ].sort(),
    )
  })

  await test('empty registry, profile listing, empty-safe UI payload, methods', async () => {
    const profile = await makeProfile('empty-registry', [
      '@deepseek-ai/dsh-base',
      '@deepseek-ai/dsh-web-app',
      'dsh-good-plugin',
      'dsh-old-plugin',
      'dsh-missing-plugin',
    ], {
      'dsh-good-plugin': [validManifest('dsh-good-plugin', '1.5.0'), { 'cordis.patch.yml': '- insert: []\n' }],
      'dsh-old-plugin': [validManifest('dsh-old-plugin', '1.5.0'), { 'cordis.patch.yml': '- insert: []\n' }],
    })
    const { ctx, state, dispose } = makeContext({ profile: { name: 'test-profile', dir: profile } })
    host.apply(ctx, {})
    try {
      assert.ok(state.tool)
      assert.equal(state.tool.name, 'plugin_doctor')
      assert.match(state.tool.description, /安装前结构校验/)
      assert.match(state.tool.description, /不安装/)
      assert.equal(typeof state.tool.execute, 'function')
      assert.equal(typeof state.tool.output.render, 'function')
      assert.ok(state.routes.has('/plugin-guardian/state'))
      assert.ok(state.routes.has('/plugin-guardian/state/refresh'))

      const view = await readHealth(state)
      assert.equal(view.plugin.version, packageJson.version)
      assert.equal(view.registry.configured, false)
      assert.equal(view.registry.state, 'unconfigured')
      assert.equal(view.profile.name, 'test-profile')
      assert.equal(view.profile.source, 'ctx')
      assert.deepEqual(view.plugins.map((plugin) => plugin.packageName), [
        'dsh-good-plugin',
        'dsh-old-plugin',
        'dsh-missing-plugin',
      ])
      assert.equal(view.plugins.every((plugin) => plugin.status === 'unknown'), true)
      assert.equal(view.plugins.find((plugin) => plugin.packageName === 'dsh-missing-plugin').source, 'name-only')
      assert.equal(view.empty.plugins, false)
      assert.equal(view.empty.registry, true)

      const statePost = await callRoute(state.routes.get('/plugin-guardian/state'), 'POST')
      assert.equal(statePost.status, 405)
      assert.equal(statePost.headers.allow, 'GET')
      const refreshGet = await callRoute(state.routes.get('/plugin-guardian/state/refresh'), 'GET')
      assert.equal(refreshGet.status, 405)
      assert.equal(refreshGet.headers.allow, 'POST')
      const refreshPost = await callRoute(state.routes.get('/plugin-guardian/state/refresh'), 'POST')
      assert.equal(refreshPost.status, 200)
      assert.equal(JSON.parse(refreshPost.body).registry.state, 'unconfigured')
    } finally {
      dispose()
    }
  })

  await test('valid/invalid doctor checks against local packages', async () => {
    const profile = await makeProfile('doctor-local', [], {})
    const validDir = path.join(tempRoot, 'packages', 'valid')
    await makePackage(validDir, validManifest('dsh-valid-local', '1.2.3'), {
      'cordis.patch.yml': '- insert: []\n',
    })
    const invalidDir = path.join(tempRoot, 'packages', 'invalid')
    await makePackage(invalidDir, { name: 'dsh-invalid-local', version: '0.1.0' })

    const { ctx, state, dispose } = makeContext({ profile: { name: 'doctor-profile', dir: profile } })
    host.apply(ctx, {})
    try {
      const valid = await state.tool.execute({ path: validDir })
      assert.equal(valid.passed, true)
      // DSH calls output.render(args, value). This guards against rendering the
      // argument object instead of the diagnostic value.
      const rendered = state.tool.output.render({ path: validDir }, valid)
      assert.match(rendered[0].text, /插件安装前诊断：通过/)
      assert.match(rendered[0].text, /逐项检查/)
      assert.equal(valid.checks.find((item) => item.id === 'dsh_bundle').status, 'pass')
      assert.equal(valid.checks.find((item) => item.id === 'dsh_dependency').status, 'pass')
      assert.equal(valid.checks.find((item) => item.id === 'registry_compatibility').status, 'skip')
      assert.equal(valid.checks.find((item) => item.id === 'signature_fingerprint').status, 'skip')

      const invalid = await state.tool.execute({ path: invalidDir })
      assert.equal(invalid.passed, false)
      assert.equal(invalid.checks.find((item) => item.id === 'dsh_bundle').status, 'fail')
      assert.equal(invalid.checks.find((item) => item.id === 'dsh_dependency').status, 'fail')
      assert.match(invalid.summary, /不通过/)

      const missing = await state.tool.execute({ path: path.join(tempRoot, 'does-not-exist') })
      assert.equal(missing.passed, false)
      assert.match(missing.summary, /未执行体检/)
    } finally {
      dispose()
    }
  })

  await test('registry compatibility, update hint, fingerprint check, failure degradation', async () => {
    const registryPayload = {
      schemaVersion: 1,
      entries: [
        {
          packageName: 'dsh-good-plugin',
          versionRange: '>=1.0.0 <2.0.0',
          dshBundleValid: true,
          hasDshDependency: true,
          signatureFingerprint: 'good-fp',
          lastVerifiedAt: '2026-02-01T00:00:00.000Z',
        },
        {
          packageName: 'dsh-old-plugin',
          versionRange: '>=2.0.0 <3.0.0',
          dshBundleValid: true,
          hasDshDependency: true,
          lastVerifiedAt: '2026-02-01T00:00:00.000Z',
        },
        {
          packageName: 'dsh-fp-plugin',
          versionRange: '>=1.0.0 <2.0.0',
          dshBundleValid: true,
          hasDshDependency: true,
          signatureFingerprint: 'expected-fp',
          lastVerifiedAt: '2026-02-01T00:00:00.000Z',
        },
        { packageName: 'broken-entry', versionRange: '>=1.0.0', dshBundleValid: true },
      ],
    }
    const registryUrl = await startRegistryServer(registryPayload)
    const profile = await makeProfile('registry-profile', [
      'dsh-good-plugin',
      'dsh-old-plugin',
      'dsh-unknown-plugin',
    ], {
      'dsh-good-plugin': [
        { ...validManifest('dsh-good-plugin', '1.5.0'), signatureFingerprint: 'good-fp' },
        { 'cordis.patch.yml': '- insert: []\n' },
      ],
      'dsh-old-plugin': [validManifest('dsh-old-plugin', '1.5.0'), { 'cordis.patch.yml': '- insert: []\n' }],
    })
    const fpDir = path.join(tempRoot, 'packages', 'fingerprint-mismatch')
    await makePackage(
      fpDir,
      {
        ...validManifest('dsh-fp-plugin', '1.2.0'),
        signatureFingerprint: 'actual-fp',
      },
      { 'cordis.patch.yml': '- insert: []\n' },
    )

    const { ctx, state, dispose } = makeContext({ profile: { name: 'registry-profile', dir: profile } })
    host.apply(ctx, {
      registryUrls: [registryUrl],
      fetchTimeoutMs: 3000,
      refreshIntervalMs: 60000,
    })
    try {
      const view = await waitForState(state, (payload) => payload.registry.state === 'ready')
      assert.equal(view.registry.entryCount, 3)
      assert.equal(view.registry.sources.length, 1)
      assert.equal(view.registry.sources[0].ok, true)
      assert.match(view.registry.sources[0].warning, /1 条格式无效/)

      const good = view.plugins.find((plugin) => plugin.packageName === 'dsh-good-plugin')
      const old = view.plugins.find((plugin) => plugin.packageName === 'dsh-old-plugin')
      const unknown = view.plugins.find((plugin) => plugin.packageName === 'dsh-unknown-plugin')
      assert.equal(good.status, 'compatible')
      assert.equal(good.updateAvailable, false)
      assert.equal(good.lastVerifiedAt, '2026-02-01T00:00:00.000Z')
      assert.equal(old.status, 'incompatible')
      assert.equal(old.updateAvailable, true)
      assert.equal(unknown.status, 'unknown')
      assert.equal(view.empty.registry, false)

      const goodDoctor = await state.tool.execute({ packageName: 'dsh-good-plugin' })
      assert.equal(goodDoctor.passed, true)
      assert.equal(goodDoctor.checks.find((item) => item.id === 'registry_compatibility').status, 'pass')
      assert.equal(goodDoctor.checks.find((item) => item.id === 'signature_fingerprint').status, 'pass')
      assert.equal(goodDoctor.registry.matched, true)

      const oldDoctor = await state.tool.execute({ packageName: 'dsh-old-plugin' })
      assert.equal(oldDoctor.passed, false)
      assert.equal(oldDoctor.checks.find((item) => item.id === 'registry_compatibility').status, 'fail')

      const fpDoctor = await state.tool.execute({ path: fpDir })
      assert.equal(fpDoctor.passed, false)
      assert.equal(fpDoctor.checks.find((item) => item.id === 'signature_fingerprint').status, 'fail')
      assert.match(fpDoctor.checks.find((item) => item.id === 'signature_fingerprint').reason, /指纹不一致/)

      const refreshed = await callRoute(state.routes.get('/plugin-guardian/state/refresh'), 'POST')
      assert.equal(refreshed.status, 200)
      assert.equal(JSON.parse(refreshed.body).registry.state, 'ready')
    } finally {
      dispose()
    }
  })

  await test('unreachable registry degrades without breaking apply or doctor', async () => {
    const profile = await makeProfile('unreachable', [], {})
    const { ctx, state, dispose } = makeContext({ profile: { name: 'unreachable', dir: profile } })
    host.apply(ctx, { registryUrls: ['http://127.0.0.1:1/registry.json'], fetchTimeoutMs: 1000 })
    try {
      const view = await waitForState(state, (payload) => payload.registry.state === 'error')
      assert.equal(view.registry.configured, true)
      assert.equal(view.registry.sources[0].ok, false)
      assert.equal(view.plugins.length, 0)
      assert.match(warnings.join('\n'), /registry 拉取失败/)
      const validDir = path.join(tempRoot, 'packages', 'unreachable-valid')
      await makePackage(validDir, validManifest('dsh-unreachable-valid'), {
        'cordis.patch.yml': '- insert: []\n',
      })
      const result = await state.tool.execute({ path: validDir })
      assert.equal(result.passed, true)
      assert.equal(result.checks.find((item) => item.id === 'registry_compatibility').status, 'skip')
      assert.match(result.checks.find((item) => item.id === 'registry_compatibility').reason, /不可用/)
    } finally {
      dispose()
    }
  })

  await test('missing webServer logs degradation but still registers doctor', async () => {
    const profile = await makeProfile('no-web', [], {})
    const { ctx, state, dispose } = makeContext({
      profile: { name: 'no-web', dir: profile },
      webServer: false,
    })
    host.apply(ctx, {})
    try {
      assert.ok(state.tool)
      assert.equal(state.routes.size, 0)
      assert.match(warnings.join('\n'), /webServer 服务不可用/)
    } finally {
      dispose()
    }
  })

  await test('no profile produces a safe empty state', async () => {
    process.env.DSH_HOME = path.join(tempRoot, 'home-without-profiles')
    delete process.env.DSH_PROFILE_DIR
    delete process.env.DSH_PROFILE
    const { ctx, state, dispose } = makeContext({})
    host.apply(ctx, {})
    try {
      const view = await readHealth(state)
      assert.equal(view.profile.source, 'none')
      assert.equal(view.profile.dir, null)
      assert.equal(view.plugins.length, 0)
      assert.equal(view.empty.plugins, true)
      assert.ok(view.profile.error)
    } finally {
      dispose()
    }
  })

  await test('env profile fallback resolves bundles', async () => {
    const profile = await makeProfile('env-profile', ['dsh-env-plugin'], {
      'dsh-env-plugin': [validManifest('dsh-env-plugin', '1.5.0'), { 'cordis.patch.yml': '- insert: []\n' }],
    })
    process.env.DSH_PROFILE_DIR = profile
    process.env.DSH_PROFILE = 'env-profile'
    const { ctx, state, dispose } = makeContext({})
    host.apply(ctx, {})
    try {
      const view = await readHealth(state)
      assert.equal(view.profile.source, 'env')
      assert.equal(view.profile.name, 'env-profile')
      assert.deepEqual(view.plugins.map((plugin) => plugin.packageName), ['dsh-env-plugin'])
    } finally {
      dispose()
    }
  })

  await test('host routes honor the connection request fence and degrade safely', async () => {
    const profile = await makeProfile('fence-profile', [], {})
    const rejected = makeContext({
      profile: { name: 'fence-profile', dir: profile },
      connection: { requestRejection: () => 403 },
    })
    host.apply(rejected.ctx, {})
    try {
      for (const pathName of [
        '/plugin-guardian/state',
        '/plugin-guardian/state/refresh',
        '/plugin-guardian/support',
      ]) {
        const route = rejected.state.routes.get(pathName)
        assert.ok(route, `${pathName} should be registered`)
        const response = await callRoute(route, pathName.endsWith('refresh') ? 'POST' : 'GET')
        assert.equal(response.status, 403)
        assert.equal(JSON.parse(response.body).ok, false)
      }
    } finally {
      rejected.dispose()
    }

    const broken = makeContext({
      profile: { name: 'fence-profile', dir: profile },
      connection: {
        requestRejection: () => {
          throw new Error('fence exploded')
        },
      },
    })
    host.apply(broken.ctx, {})
    try {
      const response = await callRoute(broken.state.routes.get('/plugin-guardian/state'), 'GET')
      assert.equal(response.status, 503)
      assert.equal(JSON.parse(response.body).ok, false)
    } finally {
      broken.dispose()
    }
  })

  await test('support endpoint returns the live sponsor projection', async () => {
    const profile = await makeProfile('support-profile', [], {})
    const sponsorFile = path.join(tempRoot, 'support-live-sponsors.json')
    await writeJson(sponsorFile, {
      schemaVersion: 1,
      contributors: [
        {
          id: 'dsh-plugin-guardian-pro',
          alias: '测试作者',
          bio: '测试简介',
          tips: {
            fiat: [
              { label: '爱发电', url: 'https://afdian.com/a/test-author' },
              { label: '非法链接', url: 'javascript:alert(1)' },
            ],
            qrCodes: [],
          },
        },
      ],
      plugins: [
        {
          pluginId: 'dsh-plugin-guardian-pro',
          name: 'DSH Plugin Guardian Pro',
          contributorId: 'dsh-plugin-guardian-pro',
        },
      ],
    })
    process.env.DSH_GUARDIAN_SPONSORS = sponsorFile
    const { ctx, state, dispose } = makeContext({ profile: { name: 'support-profile', dir: profile } })
    host.apply(ctx, {})
    try {
      const route = state.routes.get('/plugin-guardian/support')
      assert.ok(route)
      const response = await callRoute(route, 'GET')
      assert.equal(response.status, 200)
      const view = JSON.parse(response.body)
      assert.equal(view.source, 'env')
      assert.equal(view.alias, '测试作者')
      assert.equal(view.configured, true)
      assert.deepEqual(view.fiat.map((item) => item.label), ['爱发电'])
      assert.deepEqual(view.qrCodes, [])
      assert.equal(view.error, null)

      const post = await callRoute(route, 'POST')
      assert.equal(post.status, 405)
      assert.equal(post.headers.allow, 'GET')
    } finally {
      dispose()
      delete process.env.DSH_GUARDIAN_SPONSORS
    }
  })

  await test('client bundle loads with DSH ModuleLoader and registers UI surfaces', async () => {
    const clientCode = await readFile(path.join(ROOT, 'lib', 'client.js'), 'utf8')
    assert.match(clientCode, /window\.__ModuleLoader__\.load\(/)
    assert.match(clientCode, /id: 'dsh-plugin-guardian-pro'/)
    assert.equal(clientCode.includes('require("dsh-tip-jar/embed")'), false)
    assert.equal(clientCode.includes('require("dsh-tip-jar/client")'), false)

    let definition
    const window = {
      __ModuleLoader__: {
        load(value) {
          definition = value
        },
      },
    }
    new Function('window', clientCode)(window)
    assert.ok(definition)
    assert.equal(definition.id, 'dsh-plugin-guardian-pro')
    const clientExports = definition.factory(requireFromRoot)
    assert.equal(typeof clientExports.apply, 'function')
    assert.deepEqual(clientExports.inject, ['slots'])
    assert.equal(clientExports.name, 'dsh-plugin-guardian-pro')

    const tabDefinitions = []
    const bodyRegistrations = []
    const clientCtx = {
      slots: {
        inject(_name, callback) {
          return callback()
        },
        register(meta) {
          bodyRegistrations.push(meta)
          return () => undefined
        },
      },
      get(name) {
        if (name === 'sidebarRightTabs') {
          return {
            register(definitionValue) {
              tabDefinitions.push(definitionValue)
              return () => undefined
            },
          }
        }
        if (name === 'sidebarRight') {
          return { openTab() {} }
        }
        return undefined
      },
      effect(execute) {
        return execute()
      },
    }
    clientExports.apply(clientCtx)
    assert.equal(tabDefinitions.length, 1)
    assert.equal(tabDefinitions[0].id, 'dsh-plugin-guardian-pro/health')
    assert.equal(tabDefinitions[0].kind, 'plugin-guardian')
    assert.equal(tabDefinitions[0].keepMounted, true)
    assert.equal(tabDefinitions[0].title(), '插件健康')
    assert.equal(typeof tabDefinitions[0].guide[0].icon, 'function')
    assert.ok(bodyRegistrations.some((meta) => meta.name === 'sidebar.right.pane.tab' && meta.key === 'dsh-plugin-guardian-pro/health'))
    const headerRegistrations = bodyRegistrations.filter(
      (meta) => meta.name === 'conversation.session.header.utilities',
    )
    assert.equal(headerRegistrations.length, 2)
    assert.ok(headerRegistrations.some((meta) => meta.id === 'dsh-plugin-guardian-pro/health'))
    assert.ok(headerRegistrations.some((meta) => meta.id === 'dsh-plugin-guardian-pro/support'))
    assert.ok(clientCode.includes('plugin-guardian/support'))

    const degradedWarnings = []
    const saved = warnings.slice()
    console.warn = (...args) => degradedWarnings.push(args.map(String).join(' '))
    try {
      clientExports.apply({})
    } finally {
      console.warn = (...args) => warnings.push(args.map(String).join(' '))
    }
    assert.equal(degradedWarnings.length, 2)
    assert.match(degradedWarnings[0], /slots/)
    assert.match(degradedWarnings[1], /slots/)
    const _ = saved
  })

  await test('sponsors files keep the fiat and qrCodes structure', async () => {
    for (const file of [path.join(ROOT, 'sponsors.json'), path.join(ROOT, '..', 'sponsors.json')]) {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      const contributor = parsed.contributors.find((item) => item.id === 'dsh-plugin-guardian-pro')
      assert.ok(contributor)
      assert.ok(Array.isArray(contributor.tips.fiat))
      assert.ok(Array.isArray(contributor.tips.qrCodes))
      assert.equal(
        contributor.tips.fiat.every((item) => /^https?:\/\//i.test(item.url)),
        true,
      )
      assert.equal(
        contributor.tips.qrCodes.every((item) => Boolean(item.label && item.image)),
        true,
      )
      assert.equal(parsed.plugins[0].pluginId, 'dsh-plugin-guardian-pro')
    }
  })

  console.log(`\n${passed} tests passed`)
} finally {
  console.warn = originalWarn
  for (const instance of servers) {
    await new Promise((resolve) => instance.close(resolve))
  }
  if (savedProfileDir === undefined) delete process.env.DSH_PROFILE_DIR
  else process.env.DSH_PROFILE_DIR = savedProfileDir
  if (savedProfile === undefined) delete process.env.DSH_PROFILE
  else process.env.DSH_PROFILE = savedProfile
  if (savedHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = savedHome
  if (savedSponsors === undefined) delete process.env.DSH_GUARDIAN_SPONSORS
  else process.env.DSH_GUARDIAN_SPONSORS = savedSponsors
  await rm(tempRoot, { recursive: true, force: true })
}
