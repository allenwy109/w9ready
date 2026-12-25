import assert from 'node:assert/strict'
import { disallowed, origin, routes, validatePage } from './validate-page.mjs'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// SheetJS contains literal punctuation in a Windows code page lookup.
// Use equivalent JS escapes in shipped chunks, including regex character classes.
for (const relative of readdirSync('out', { recursive: true })) {
  if (!/\.(js|css|html|xml|txt|svg|json)$/.test(relative)) continue
  const path = join('out', relative)
  let content = readFileSync(path, 'utf8')
  if (path.endsWith('.js') && /[\u2013\u2014]/.test(content)) {
    content = content
      .replaceAll('\u2013', '\\u2013')
      .replaceAll('\u2014', '\\u2014')
    writeFileSync(path, content)
  }
  if (disallowed.test(content)) throw Error('Disallowed text in ' + path)
}
const urls = [
  ...readFileSync('out/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
]
assert.deepEqual(
  urls.map((match) => match[1]).sort(),
  routes.map((path) => origin + path).sort(),
)
const index = readFileSync('out/llms.txt', 'utf8')
for (const path of routes) {
  const url = origin + path
  assert(index.includes('(' + url + ')'), url)
  const html = readFileSync(join('out', path, 'index.html'), 'utf8')
  const page = validatePage(html, path)
  for (const [selector, content] of [
    ['link[rel="canonical"]', url],
    ['meta[property="og:url"]', url],
    ['meta[name="twitter:url"]', url],
    ['meta[name="twitter:card"]', 'summary_large_image'],
    ['meta[property="og:image"]', origin + '/og-w9ready.png'],
    ['meta[name="twitter:image"]', origin + '/og-w9ready.png'],
  ]) {
    assert.equal(
      page
        .querySelector(selector)
        ?.getAttribute(selector.startsWith('link') ? 'href' : 'content'),
      content,
      url + ' ' + selector,
    )
  }
}
