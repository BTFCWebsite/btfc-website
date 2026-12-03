import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../app/SponsorTickerSync.tsx', import.meta.url), 'utf8')
function compile(text) {
  return ts.transpileModule(text, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX}}).outputText
}
async function mount(load, cancel = false) {
  let names = [], effect, cleanup, updates = 0
  const module = {exports: {}}
  const jsx = (type, props) => ({type, props})
  vm.runInNewContext(compile(source), {
    module, exports: module.exports, console: {error() {}},
    require(name) {
      if (name === 'react') return {useState: () => [names, value => {names = value; updates++}], useEffect: fn => {effect = fn}}
      if (name === 'react/jsx-runtime') return {jsx, jsxs: jsx}
      if (name === './lib/sanity.client') return {getSponsors: load}
      throw Error(name)
    },
  })
  assert.equal(module.exports.default(), null, 'no hard-coded sponsor names before loading')
  cleanup = effect()
  if (cancel) cleanup()
  await new Promise(setImmediate)
  return {tree: module.exports.default(), names: Array.from(names), updates}
}

test('published sponsor names keep their order, trim blanks and repeat only for scrolling', async () => {
  const r = await mount(async () => [{name: ' Beta & Co '}, {name: ''}, {name: 'Alpha'}, {name: 'Beta & Co'}, {name: null}])
  assert.deepEqual(r.names, ['Beta & Co', 'Alpha'])
  const spans = r.tree.props.children.props.children
  assert.deepEqual(Array.from(spans, s => s.props.children), ['Beta & Co', 'Alpha', 'Beta & Co', 'Alpha'])
  assert.equal(spans[2].props['aria-hidden'], true)
})
test('empty or malformed feeds and API failure hide the ticker without invented names', async () => {
  for (const value of [[], null, {}, [{name: 42}, {name: '  '}]]) assert.equal((await mount(async () => value)).tree, null)
  assert.equal((await mount(async () => {throw Error('offline')})).tree, null)
})
test('unmounting while the request is pending does not update state', async () => {
  const r = await mount(async () => [{name: 'Late sponsor'}], true)
  assert.equal(r.updates, 0)
})
test('sponsor names are rendered as text rather than HTML', async () => {
  const name = '<img src=x onerror=alert(1)>'
  const r = await mount(async () => [{name}])
  assert.equal(r.tree.props.children.props.children[0].props.children, name)
  assert.equal(r.tree.props.children.props.children[0].props.dangerouslySetInnerHTML, undefined)
})
test('the shared layout owns one ticker and settings cannot overwrite its text', () => {
  const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
  assert.match(read('../app/layout.tsx'), /return <SponsorTickerSync \/>/)
  assert.doesNotMatch(read('../app/template.tsx'), /SponsorTickerSync/)
  const branding = read('../app/SiteBrandingUpdates.tsx')
  assert.doesNotMatch(branding, /sponsorTicker|updateSponsorTicker/)
  assert.equal((branding.match(/closest\('\[data-sponsor-ticker\]'\)/g) || []).length, 3)
})
test('sponsor requests use fresh published records with no-store on client and API', async () => {
  const client = fs.readFileSync(new URL('../app/lib/sanity.client.ts', import.meta.url), 'utf8')
  assert.match(client, /'sponsors'\]\.includes\(type\)/)
  const route = fs.readFileSync(new URL('../app/api/content/route.ts', import.meta.url), 'utf8')
  let options
  const names = [{_id: 'one', name: 'Current sponsor'}]
  const module = {exports: {}}
  vm.runInNewContext(compile(route), {module, exports: module.exports, require(name) {
    if (name === 'next/server') return {NextResponse: {json: (data, init) => ({data, ...init})}}
    if (name === 'next-sanity') return {createClient: () => ({fetch: async (_query, _params, config) => {options = config; return names}})}
    if (name.endsWith('sanity.client')) return {client: {fetch() {throw Error('stale client')}}}
    if (name.endsWith('site-settings')) return {SITE_SETTINGS_QUERY: 'settings'}
    throw Error(name)
  }, console})
  const r = await module.exports.GET({nextUrl: new URL('https://club.test/api/content?type=sponsors')})
  assert.equal(options.cache, 'no-store')
  assert.equal(r.headers['Cache-Control'], 'no-store, max-age=0')
  assert.equal(r.data, names)
})
