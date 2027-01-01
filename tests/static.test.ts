import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Layout from '../src/app/layout'
import {
  validatePage,
  guideRestrictions,
  newGuides,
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

const routes = ['/', ...guides.map((g) => g[1]), ...newGuides, '/pricing/', '/privacy/']
test('eleven static routes use production metadata', () => {
  expect(base).toBe('https://w9ready.aiotfy.com')
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')
  expect(sitemap.match(/<loc>/g)).toHaveLength(11)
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
test('new guide sources and discovery copy meet publication restrictions', () => {
  for (const path of newGuides) {
    expect(readFileSync('src/app' + path + 'page.tsx', 'utf8')).not.toMatch(guideRestrictions)
  }
  const index = readFileSync('public/llms.txt', 'utf8')
  expect(index).not.toMatch(guideRestrictions)
  expect(index).toContain('### How do I keep leading zeros in a TIN?')
  expect(index).toContain('### How can I check for payees missing from my directory?')
})

test('public assets, templates and exports follow copy restrictions', () => {
  checkWorkflows()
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
    'uses cookieless Cloudflare edge performance and aggregate pageview analytics',
  )
  expect(policy).toContain(
    'never collects, logs, or uploads user files, vendor lists, TINs, or workbench form contents',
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
    expect(metadata.openGraph.url).toBe(base + path)
    expect(metadata.alternates.canonical).toBe(base + path)
    const html = renderToStaticMarkup(
      createElement(Layout, { children: createElement(Page) }),
    )
    const page = validatePage(html, path)
    const main = page.querySelector('main')
    if (path === '/') {
      for (const url of newGuides) {
        expect(page.querySelector('a[href="' + url + '"]')).toBeNull()
      }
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

test('YouTube paths rewrite to the homepage and stay out of discovery files', () => {
  const rewrites = `/yt/profile / 200
/yt/profile/ / 200
/yt/yt-005 / 200
/yt/yt-005/ / 200
`
  for (const dir of existsSync('out') ? ['public', 'out'] : ['public']) {
    expect(readFileSync(dir + '/_redirects', 'utf8')).toBe(rewrites)
    for (const file of ['sitemap.xml', 'llms.txt'])
      expect(readFileSync(dir + '/' + file, 'utf8')).not.toContain('/yt/')
  }
})

test('walkthrough exposes only local media before Play', async () => {
  const { default: Home } = await import('../src/app/page')
  const pages = [
    renderToStaticMarkup(
      createElement(Layout, { children: createElement(Home) }),
    ),
  ]
  if (existsSync('out')) pages.push(readFileSync('out/index.html', 'utf8'))

  const poster = '/yt-walkthrough-poster.webp'
  expect(existsSync('public' + poster)).toBe(true)
  for (const html of pages) {
    const page = validatePage(html, '/')
    const scripts = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
    const schemas = Array.from(html.matchAll(scripts), ([, json]) =>
      JSON.parse(json),
    )
    const video = schemas.find((schema) => schema['@type'] === 'VideoObject')
    expect(video).toEqual({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'Check vendor W-9 readiness and 1099 blockers in your browser',
      description:
        'A 38-second walkthrough showing how W9Ready flags missing W-9 forms, invalid TIN entries, and possible duplicate vendors locally in your browser.',
      thumbnailUrl: base + poster,
      uploadDate: '2026-12-27',
      duration: 'PT38S',
      embedUrl: 'https://www.youtube-nocookie.com/embed/1QLUVn5-oHw',
    })
    expect(video).not.toHaveProperty('contentUrl')
    expect(JSON.stringify(schemas)).not.toMatch(/[\u2013\u2014!]/)
    expect(html.replace(scripts, '')).not.toMatch(
      /(?:youtube(?:-nocookie)?|ytimg)\.com/i,
    )
    expect(page.querySelector('iframe')).toBeNull()
    const button = page.querySelector('.walkthrough button[type="button"]')
    expect(button.getAttribute('aria-label')).toBe('Play ' + video.name)
    expect(button.querySelector('img').attributes).toMatchObject({
      src: poster,
      width: '540',
      height: '960',
      loading: 'lazy',
    })
  }
})

import * as ciFs from "node:fs";
import {createHash as ciHash} from "node:crypto";
function checkWorkflows(){
  const reviewed: Record<string,string> = {
    "hq-client.yml":"61a9d7853c59f4dbea5528dd80837d94cbf85406b962fd19cbb7bd8a8b70ca9e",
    "billing-check.yml":"839cc2be99db17ce14ae897a231394bcf1b8ae5cfc06bcf18b90f5de6356f450"
  };
  for(const dir of ["public","out"]) expect(ciFs.existsSync(dir+"/.github")).toBe(false);
  expect(ciFs.readdirSync(".github")).toEqual(["workflows"]);
  const files=ciFs.readdirSync(".github/workflows");
  expect(files).toContain("hq-client.yml");
  for(const file of files){
    const path=".github/workflows/"+file;
    expect(ciFs.lstatSync(path).isFile()).toBe(true);
    expect(ciHash("sha256").update(ciFs.readFileSync(path)).digest("hex")).toBe(reviewed[file]);
  }
}
