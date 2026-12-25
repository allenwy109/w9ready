import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Layout from '../src/app/layout'
import {
  validatePage,
  routes as expectedRoutes,
  disallowed,
} from '../scripts/validate-page.mjs'

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { test, expect } from 'vitest'
import { seo, guides, base } from '../src/app/site'
import { directoryCsv, paymentsCsv } from '../src/lib/sampleData'
import { analyze } from '../src/lib/rules'
import { parseSpreadsheetFile } from '../src/lib/spreadsheet'
import {
  buildStatusReportCsv,
  buildMailMergeCsv,
  buildChaseEmail,
  templates,
} from '../src/lib/export'

const routes = ['/', ...guides.map((g) => g[1]), '/pricing/', '/privacy/']
test('nine static routes use production metadata', () => {
  expect(base).toBe('https://w9ready.aiotfy.com')
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')
  expect(sitemap.match(/<loc>/g)).toHaveLength(9)
  expect([...routes].sort()).toEqual([...expectedRoutes].sort())
  const index = readFileSync('public/llms.txt', 'utf8')
  for (const path of routes) {
    expect(index).toContain('(' + base + path + ')')
    expect(sitemap).toContain('<loc>' + base + path + '</loc>')
    const source = readFileSync('src/app' + path + 'page.tsx', 'utf8')
    expect(source).toMatch(/metadata\s*=\s*seo\(/)
    const result = seo(path, 'Title', 'Description')
    expect(result.metadataBase?.origin).toBe(base)
    expect(result.alternates?.canonical).toBe(base + path)
    expect(result.openGraph).toMatchObject({ url: base + path })
    expect(result.twitter).toMatchObject({ card: 'summary_large_image' })
  }
})
test('public assets, templates and exports follow copy restrictions', () => {
  expect(existsSync('.github')).toBe(false)
  const parse = (s: string) => parseSpreadsheetFile('sample.csv', s)
  const vendors = analyze(parse(paymentsCsv), parse(directoryCsv))
  const content = [
    directoryCsv,
    paymentsCsv,
    JSON.stringify(templates),
    buildStatusReportCsv(vendors),
    buildMailMergeCsv(vendors),
    ...vendors.map((v) => JSON.stringify(buildChaseEmail(v))),
  ]
  for (const file of readdirSync('public'))
    content.push(readFileSync('public/' + file, 'utf8'))
  for (const value of content) expect(value).not.toMatch(disallowed)
})
test('privacy distinguishes cookieless analytics from private vendor data', () => {
  const policy = readFileSync('src/app/privacy/page.tsx', 'utf8').replace(
    /\s+/g,
    ' ',
  )
  expect(policy).toContain(
    'uses only cookieless Cloudflare edge performance and aggregate pageview analytics',
  )
  expect(policy).toContain(
    'never collects, logs, or uploads user files, vendor lists, TINs, or form contents',
  )
  expect(policy).not.toMatch(
    /\bno (?:account,? (?:or )?)?(?:analytics|trackers?)/i,
  )
})

test.each(routes)(
  '%s renders matching structured data, disclaimer and footer',
  async (path) => {
    const { default: Page, metadata } =
      path === '/'
        ? await import('../src/app/page')
        : await import(`../src/app/${path.slice(1, -1)}/page.tsx`)
    expect(metadata.alternates.canonical).toBe(base + path)
    const html = renderToStaticMarkup(
      createElement(Layout, { children: createElement(Page) }),
    )
    const page = validatePage(html, path)
    const main = page.querySelector('main')
    if (path === '/') {
      expect(main.text).toContain(
        'For vendor onboarding and AP workflow preparation only. Not tax or legal advice.',
      )
    }
    if (path === '/' || guides.some(([, url]) => url === path)) {
      for (const [, url] of guides) {
        if (url !== path)
          expect(main.querySelector('a[href="' + url + '"]')).toBeTruthy()
      }
      if (path !== '/') expect(main.querySelector('a[href="/"]')).toBeTruthy()
    }
    if (!['/', '/privacy/', '/w9-chase-email-templates/'].includes(path)) {
      expect(main.querySelector('.table-hint').text).toBe(
        'Swipe horizontally to view all columns',
      )
      expect(main.querySelector('.table-scroll > table')).toBeTruthy()
    }
  },
)

test.runIf(existsSync('out')).each(routes)(
  'exported %s has matching JSON-LD and visible content',
  (path) => {
    validatePage(readFileSync('out' + path + 'index.html', 'utf8'), path)
  },
)
