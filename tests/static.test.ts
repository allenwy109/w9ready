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
test('six static routes use production metadata', () => {
  expect(base).toBe('https://w9ready.aiotfy.com')
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')
  expect(sitemap.match(/<loc>/g)).toHaveLength(6)
  for (const path of routes) {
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
  for (const value of content)
    expect(value).not.toMatch(/[\u2013\u2014]|\.pages\.dev/)
})
test('privacy distinguishes cookieless analytics from private vendor data', () => {
  const policy = readFileSync('src/app/privacy/page.tsx', 'utf8').replace(/\s+/g, ' ')
  expect(policy).toContain(
    'uses only cookieless Cloudflare edge performance and aggregate pageview analytics',
  )
  expect(policy).toContain(
    'never collects, logs, or uploads user files, vendor lists, TINs, or form contents',
  )
  expect(policy).not.toMatch(/\bno (?:account,? (?:or )?)?(?:analytics|trackers?)/i)
})
