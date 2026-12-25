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
  if (/[\u2013\u2014]|\.pages\.dev/.test(content))
    throw Error('Disallowed text in ' + path)
}
const urls = [
  ...readFileSync('out/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
]
if (urls.length !== 6) throw Error('Expected six sitemap entries')
for (const [, url] of urls) {
  const html = readFileSync(
    join('out', new URL(url).pathname, 'index.html'),
    'utf8',
  )
  for (const tag of [
    'rel="canonical" href="' + url + '"',
    'property="og:url" content="' + url + '"',
    'name="twitter:url" content="' + url + '"',
    'name="twitter:card"',
    '<footer>',
  ]) {
    if (!html.includes(tag)) throw Error('Missing ' + tag + ' for ' + url)
  }
}
