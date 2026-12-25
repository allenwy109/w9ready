import type { Metadata } from 'next'
export const base = 'https://w9ready.aiotfy.com'
export const contact = 'w9ready@aiotfy.com'
export const guides = [
  ['QuickBooks checklist', '/quickbooks-1099-w9-checklist/'],
  ['Xero tracker', '/xero-1099-w9-tracker/'],
  ['W-9 email templates', '/w9-chase-email-templates/'],
]
export function seo(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = base + path
  const images = [
    {
      url: base + '/og-w9ready.png',
      width: 1200,
      height: 630,
      type: 'image/png',
      alt: 'W9Ready vendor readiness workbench',
    },
  ]
  return {
    metadataBase: new URL(base),
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'W9Ready',
      type: 'website',
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
    other: { 'twitter:url': url },
  }
}
