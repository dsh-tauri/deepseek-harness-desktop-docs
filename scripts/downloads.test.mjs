import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../snippets/downloads.jsx', import.meta.url), 'utf8')
// Exercise the shared component's grouping without a browser or JSX test dependency.
const start = source.indexOf('  const PLATFORM_ORDER')
const end = source.indexOf('  const releases =')
const { groupAssets, SNAPSHOT } = runInNewContext(
  `${source.slice(start, end)}; ({ groupAssets, SNAPSHOT })`,
  { lang: 'zh-CN' },
)

for (const release of SNAPSHOT) {
  const groups = groupAssets(release.assets)
  const items = groups.flatMap(group => group.items)
  assert.equal(items.length, release.assets.length)
  assert.equal(new Set(items.map(item => item.url)).size, release.assets.length)
  for (const group of groups) {
    assert.ok(group.items.every(item => item.tab === group.tab))
    for (const item of group.items) {
      assert.equal(group.tab, /_bundle_/i.test(item.name) ? 'bundle' : 'standard')
    }
  }
}
assert.equal(groupAssets([]).length, 0)
const groups = groupAssets([
  { name: 'Desktop_BUNDLE_1.exe', url: 'bundle' },
  { name: 'Desktop_1.exe', url: 'standard' },
  { name: 'Deepseek.Harness.Desktop_1_amd64-glibc228.deb', url: 'compat-deb' },
])
assert.equal(groups.find(group => group.tab === 'standard').items[0].url, 'standard')
assert.equal(groups.find(group => group.tab === 'bundle').items[0].url, 'bundle')
assert.equal(groups.find(group => group.label === 'Linux').items.find(item => item.url === 'compat-deb').label, 'Debian 10 / UOS 20（glibc 2.28，.deb）')
for (const lang of ['zh-CN', 'en']) {
  const { TAB_ORDER, copy, groupAssets: group } = runInNewContext(
    `${source.slice(start, end)}; ({ TAB_ORDER, copy, groupAssets })`,
    { lang },
  )
  assert.deepEqual(Array.from(TAB_ORDER), ['standard', 'bundle'])
  const tabs = source.slice(source.indexOf('<Tabs sync={false}>'), source.indexOf('</Tabs>'))
  assert.deepEqual([...tabs.matchAll(/<Tab title=\{copy\.(\w+)\}>/g)].map(match => match[1]), ['standard', 'bundle'])
  assert.doesNotMatch(tabs, /\.map\(/)
  assert.ok(copy.standard && copy.bundle)
  assert.equal(copy.mobile, undefined)
  const android = group([{ name: 'Deepseek.Harness.Android_1.apk', url: 'apk' }])
  assert.equal(android[0].tab, 'standard')
  assert.equal(android[0].label, copy.platforms.other)
}
console.log('Download grouping checks passed')
