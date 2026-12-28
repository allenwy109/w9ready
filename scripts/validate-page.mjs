import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { parse } = createRequire(import.meta.url)(
  'next/dist/compiled/node-html-parser',
)

export const origin = 'https://w9ready.aiotfy.com'
export const newGuides = [
  '/w9-tin-masking-leading-zeros/',
  '/combined-vendor-payment-file-1099/',
]
const workflows = [
  ...newGuides,
  '/',
  '/w9-readiness-status-guide/',
  '/vendor-name-matching-1099/',
  '/1099-payment-method-card-vs-check/',

  '/quickbooks-1099-w9-checklist/',
  '/xero-1099-w9-tracker/',
  '/w9-chase-email-templates/',
]
export const routes = [
  ...workflows,
  '/pricing/',
  '/privacy/',
]
const sites = [
  'localledger',
  'tonefolio',
  'kitpick',
  'memorialcard',
  'stocklabel',
  'depositproof',
  'redact',
  'visatimeline',
  'bundleindex',
  'briefdeck',
  'seatpatch',
]
  .map((host) => 'https://' + host + '.aiotfy.com')
  .concat('https://sutravedic.com')

export const disallowed =
  /[\u2013\u2014]|\.pages\.dev|\/\/(?:solo\.)?aiotfy\.com\b/i

export const guideRestrictions =
  /[\u2013\u2014!$]|\b(?:prices?|offers?|trial|aggregateRating|reviews|HIPAA|SOC\s?2|GDPR|ROI)\b|\.pages\.dev|\.vercel\.app|\.github\/workflows/i

export function validatePage(html, path) {
  assert.doesNotMatch(html, disallowed)
  const page = parse(html)
  const footer = page.querySelector('footer')
  assert.equal(footer.querySelector('span').text, 'W9Ready by Aiotfy')
  assert.deepEqual(
    footer
      .querySelectorAll('a')
      .map((a) => a.getAttribute('href'))
      .sort(),
    ['mailto:w9ready@aiotfy.com', ...sites].sort(),
  )
  const schemas = page
    .querySelectorAll('script[type="application/ld+json"]')
    .map((script) =>
      JSON.parse(script.rawText, (key, value) => {
        assert(!['aggregateRating', 'review'].includes(key))
        if (path !== '/pricing/') assert(!['offers', 'price'].includes(key))
        if (typeof value === 'string') assert.doesNotMatch(value, disallowed)
        return value
      }),
    )
  page
    .querySelectorAll('script,style,[hidden],template')
    .forEach((node) => node.remove())
  const main = page.querySelector('main')
  assert.match(main.text, /Not tax or legal advice\./)
  if (newGuides.includes(path)) {
    // Check the document content, excluding Next.js runtime scripts and markup.
    assert.doesNotMatch(page.querySelector('html').toString(), guideRestrictions)
    assert.doesNotMatch(page.querySelector('html').text, guideRestrictions)
    assert.doesNotMatch(JSON.stringify(schemas), guideRestrictions)
    assert.equal(page.querySelectorAll('h1').length, 1)
    const lead = main.querySelector('h1').nextElementSibling
    assert.equal(lead.rawTagName, 'p')
    const words = lead.text.trim().split(/\s+/).length
    assert(words >= 40 && words <= 60)
    assert(main.text.indexOf('Not tax or legal advice') > main.text.indexOf(lead.text))
    const count = main.querySelectorAll('.faq > div').length
    assert(count === 4 || count === 5)
    assert.deepEqual(
      main.querySelectorAll('.table-scroll > table th').map((th) => th.text),
      ['Symptom', 'Likely cause', 'What to check or fix'],
    )
    const links = main.querySelectorAll('.related a').map((a) => a.getAttribute('href'))
    assert(links.length >= 2 && links.length <= 3)
    assert(links.every((url) => workflows.includes(url) && url !== '/' && !newGuides.includes(url)))
    const cta = main.querySelector('article > a.primary:last-child')
    assert.equal(cta.getAttribute('href'), '/')
    assert.match(cta.text, /W9Ready readiness checker.*try sample data/)
    assert.equal(main.querySelector('a[href="/pricing/"]'), null)
  }
  const expected = []
  if (path === '/') {
    expected.push({
      '@type': 'SoftwareApplication',
      name: 'W9Ready',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web Browser',
      url: origin + '/',
      publisher: { '@type': 'Organization', name: 'Aiotfy' },
    })
  } else {
    expected.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
        {
          '@type': 'ListItem',
          position: 2,
          name: main.querySelector('h1').text,
          item: origin + path,
        },
      ],
    })
  }
  if (workflows.includes(path)) {
    const lists = main.querySelectorAll('ol')
    assert.equal(lists.length, path === '/w9-chase-email-templates/' ? 4 : 1)
    for (const list of lists) {
      const step = list.querySelectorAll('li').map((li) => ({
        '@type': 'HowToStep',
        text: li.text,
      }))
      assert(step.length > 0)
      expected.push({
        '@type': 'HowTo',
        name: list.previousElementSibling.text,
        step,
      })
    }
  }
  if (path === '/') {
    const walkthrough = main.querySelector('.walkthrough')
    expected.push({
      '@type': 'VideoObject',
      name: walkthrough.querySelector('h2').text,
      description: walkthrough.querySelector('p').text,
      thumbnailUrl: origin + '/yt-walkthrough-poster.webp',
      uploadDate: '2026-12-27',
      duration: 'PT38S',
      embedUrl: 'https://www.youtube-nocookie.com/embed/1QLUVn5-oHw',
    })
  }
  if (path !== '/privacy/' && path !== '/pricing/') {
    const mainEntity = main.querySelectorAll('.faq > div').map((pair) => ({
      '@type': 'Question',
      name: pair.querySelector('h3').text,
      acceptedAnswer: { '@type': 'Answer', text: pair.querySelector('p').text },
    }))
    assert(path === '/' ? mainEntity.length === 6 : mainEntity.length > 0)
    expected.push({ '@type': 'FAQPage', mainEntity })
  }
  assert.deepEqual(
    schemas,
    expected.map((data) => ({ '@context': 'https://schema.org', ...data })),
  )
  const tables = main.querySelectorAll('article table')
  assert.equal(
    main.querySelectorAll('.table-scroll > table').length,
    tables.length,
  )
  assert.equal(main.querySelectorAll('.table-hint').length, tables.length)
  return page
}
