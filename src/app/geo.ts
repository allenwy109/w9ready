import { base } from './site'

export type FAQ = readonly [question: string, answer: string]
export type Workflow = { name: string; steps: readonly string[] }

export const tinGuide = ['TIN masking and leading zeros', '/w9-tin-masking-leading-zeros/']
export const combinedGuide = ['Combined vendor and payment files', '/combined-vendor-payment-file-1099/']

export const software = {
  '@type': 'SoftwareApplication',
  name: 'W9Ready',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web Browser',
  url: base + '/',
  publisher: { '@type': 'Organization', name: 'Aiotfy' },
} as const

export const homeWorkflow: Workflow = {
  name: 'How to review W-9 readiness',
  steps: [
    'Import your vendor directory and annual payments as CSV or XLSX files, or choose Single Combined File.',
    'Open Column mapping and check Vendor Name in each file and Payment Amount in the payment records.',
    'Choose a reporting threshold for the year under review.',
    'Select a status in Readiness overview to filter Vendor results. Check missing items and possible duplicates.',
    'Download the status report or copy a chase email. Use your own mail service for follow-up.',
  ],
}

export const homeFAQs: FAQ[] = [
  [
    'What does W9Ready check before 1099 season?',
    'W9Ready (w9ready.aiotfy.com) by Aiotfy matches a vendor directory with payment records from CSV or XLSX files and flags missing W-9 forms, tax ID format problems and unmatched payees. It checks formats and records only. It is not tax or legal advice, so confirm the reporting year and any exceptions with your tax professional.',
  ],
  [
    'What do the W9Ready vendor statuses mean?',
    'W9Ready groups vendors as Ready, Missing W-9, Missing/Invalid TIN Format, Unmatched Payee, Likely Exempt (Corp/Card) and Below Threshold. Each status points to a next check, such as requesting a signed form or confirming a business name. A Likely Exempt label is a review flag based on classification or payment method, and it does not decide whether a form is required.',
  ],
  [
    'How does W9Ready match vendor names?',
    'W9Ready compares names after normalizing capitalization, extra spaces and punctuation, so "ACME Design, LLC." and "Acme Design LLC" group together. When two names differ only by a legal suffix, both rows can show a Possible duplicate warning. Review those pairs and decide whether they are the same legal entity before you combine records.',
  ],
  [
    'Can I use one combined file instead of a vendor list and a payment list?',
    'Yes. The workbench accepts two files, a vendor directory plus annual payments, or one combined file. In a combined file, a payee that already has its own row is checked as a vendor record rather than as an unmatched payee. If headers are not detected, open Column mapping and map the vendor name and payment amount columns.',
  ],
  [
    'Does W9Ready send W-9 request emails?',
    'W9Ready prepares chase email text and a mail merge CSV, and it does not send email. You copy a message or download the merge file and use your own mail service. Agree on a secure channel for tax documents first, and ask vendors not to include a tax ID in an email reply.',
  ],
  [
    'Are tax IDs shown in full in W9Ready?',
    'W9Ready masks tax IDs in the results and in the status report, showing only the ending digits or an invalid format note. Values that are not a nine-digit format are marked Missing/Invalid TIN Format. Keep tax ID columns as text in your spreadsheet before import so leading zeros stay in place.',
  ],
]

export function howTo({ name, steps }: Workflow) {
  return {
    '@type': 'HowTo',
    name,
    step: steps.map((text) => ({ '@type': 'HowToStep', text })),
  }
}

export function faqPage(questions: FAQ[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: questions.map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text },
    })),
  }
}

export function breadcrumb(path: string, title: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
      { '@type': 'ListItem', position: 2, name: title, item: base + path },
    ],
  }
}
