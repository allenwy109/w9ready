import type { Sheet } from './spreadsheet'

export const statuses = [
  'Ready',
  'Missing W-9',
  'Missing/Invalid TIN Format',
  'Unmatched Payee',
  'Likely Exempt (Corp/Card)',
  'Below Threshold',
] as const
export type Status = (typeof statuses)[number]
export const labels = {
  name: 'Vendor Name',
  email: 'Email',
  amount: 'Payment Amount',
  method: 'Payment Method',
  w9: 'W-9 On File',
  tin: 'TIN / EIN / SSN',
  entity: 'Tax Classification',
}
export type Field = keyof typeof labels
export type Mapping = Record<Field, string>
const aliases: Record<Field, string[]> = {
  name: [
    'vendorname',
    'vendor',
    'payee',
    'payeename',
    'suppliername',
    'supplier',
    'contactname',
    'contact',
    'displayname',
    'name',
    'companyname',
    'contractor',
  ],
  email: ['email', 'emailaddress', 'primaryemail', 'vendoremail', 'mainemail'],
  amount: [
    'totalpaid',
    'totalpaidusd',
    'paymentamount',
    'amountpaid',
    'amount',
    'paid',
    'debit',
    'spent',
    'payment',
    'netamount',
  ],
  method: [
    'paymentmethod',
    'paymenttype',
    'method',
    'paidvia',
    'source',
    'type',
  ],
  w9: ['w9onfile', 'w9', 'w9received', 'w9status', 'hasw9'],
  tin: [
    'tin',
    'ein',
    'ssn',
    'tineinssn',
    'ssnein',
    'taxid',
    'taxidnumber',
    'taxnumber',
    'taxpayeridentificationnumber',
    'einssn',
  ],
  entity: [
    'taxclassification',
    'entitytype',
    'entity',
    'classification',
    'federaltaxclassification',
    'businesstype',
  ],
}
const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
export function detectMapping(headers: string[]): Mapping {
  return Object.fromEntries(
    (Object.keys(labels) as Field[]).map((k) => [
      k,
      aliases[k]
        .map((a) => headers.find((h) => compact(h) === a))
        .find(Boolean) || '',
    ]),
  ) as Mapping
}
export function parseAmountToCents(raw: string) {
  if (!raw.trim()) return 0
  const formatted = raw.trim().replace(/^\(\s*(.+?)\s*\)$/, '-$1')
  if (
    !/^(?:[+-]?\s*\$?|\$[+-]?)\s*(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(
      formatted,
    )
  )
    throw Error('Invalid USD amount')
  const s = formatted.replace(/[$,\s]/g, '')
  const negative = s.startsWith('-')
  const unsigned = s.replace(/^[+-]/, '')
  const [whole, fraction = ''] = unsigned.split('.')
  const cents = Number(whole + fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) throw Error('Amount too large')
  return negative ? -cents : cents
}
export const normalizeVendorKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[,.'"\u2019]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
export const normalizeVendorStem = (name: string) =>
  normalizeVendorKey(name).replace(
    /(?:\s+(?:llc|inc|incorporated|corp|corporation|ltd|limited|lp|llp|pllc|co|company))+$/,
    '',
  )
export function validateTin(raw: string) {
  const digits = raw.replace(/[ -]/g, '')
  return /^\d{9}$/.test(digits) && !/^(\d)\1{8}$/.test(digits)
}
export function maskTin(raw: string) {
  if (!raw.trim()) return 'Missing'
  if (!validateTin(raw)) return 'Invalid format'
  const s = raw.trim()
  return (
    (/^\d{3}[ -]\d{2}[ -]/.test(s)
      ? '***-**-'
      : /^\d{2}[ -]/.test(s)
        ? '**-***'
        : '*****') + s.replace(/\D/g, '').slice(-4)
  )
}
export function displayText(raw: string) {
  return raw
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\d(?:[ -]*\d){8,}/g, '[redacted]')
}
const actions: Record<Status, string> = {
  Ready: 'Review before filing.',
  'Missing W-9': 'Request a signed W-9.',
  'Missing/Invalid TIN Format': 'Confirm the TIN on a corrected W-9.',
  'Unmatched Payee': 'Match to a vendor and verify W-9 details.',
  'Likely Exempt (Corp/Card)':
    'Confirm with your CPA. Legal or medical exceptions may apply.',
  'Below Threshold': 'Monitor further payments.',
}
export type Input = Pick<Sheet, 'rows' | 'headers'> & { mapping?: Mapping }
export function meaningful(value: string) {
  const words = value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const compact = words.replaceAll(' ', '')
  if (!compact || /^(na|none|null|unknown|unspecified|missing|pending|tbd|0+|x+)$/.test(compact)) return false
  // Status phrases may include a subject, timing, or an explanation.
  if (/\b(awaiting|pending|missing|unknown|unavailable|requested|withheld|redacted|masked|unconfirmed|tbd|n a)\b/.test(words)) return false
  return !/^(not(yet)?(onfile|applicable|available|provided|supplied|disclosed|known|given|specified|entered|reported|set)|awaiting.*)$/.test(compact)
}

function hasTin(value: string) {
  // A masked display (including a visible suffix) is not a TIN commitment.
  if (!meaningful(value)) return false
  const text = value.normalize('NFKC').trim()
  if (/^(applied|waiting)\s+for(?:\s+(?:w[\s\p{Pd}]*9|tin|ssn|ein))?$/iu.test(text)) return false
  const number = text.replace(/\s*\((?:ssn|ein|tin|itin)\)$/i, '').replace(/[\s\p{Pd}]/gu, '')
  return !(/^[\dx*#•●]+$/i.test(number) && /[x*#•●]/i.test(number))
}

// Use the same supplier keys and effective mapping as payment analysis.
export function supplierTins(input: Input) {
  const { name, tin } = input.mapping ?? detectMapping(input.headers)
  const vendors = new Map<string, Set<string>>()
  for (const row of input.rows) {
    const vendor = normalizeVendorKey(name && row[name] || '')
    const values = vendors.get(vendor) ?? new Set<string>()
    const value = tin && row[tin] || ''
    if (hasTin(value)) values.add(value.replace(/[\s-]/g, ''))
    vendors.set(vendor, values)
  }
  return vendors
}

export function analyze(
  payments: Input,
  directory?: Input,
  thresholdCents = 60000,
) {
  if (!Number.isSafeInteger(thresholdCents) || thresholdCents <= 0)
    throw Error('Invalid threshold')
  const tins = supplierTins(directory ?? payments)
  const groups = new Map<
    string,
    {
      name: string
      email: string
      w9: boolean
      maskedTin: string
      entity: string
      matched: boolean
      allCard: boolean
      totalPaidCents: number
      paymentCount: number
    }
  >()
  function ingest(input: Input, isPayment: boolean) {
    const map = input.mapping ?? detectMapping(input.headers)
    for (const row of input.rows) {
      const get = (key: Field) => (map[key] ? (row[map[key]] ?? '') : '')
      const key = normalizeVendorKey(get('name'))
      if (!key) continue
      const v = groups.get(key) ?? {
        name: displayText(get('name')),
        email: '',
        w9: false,
        maskedTin: 'Missing',
        entity: '',
        matched: !directory,
        allCard: true,
        totalPaidCents: 0,
        paymentCount: 0,
      }
      if (!isPayment || !directory) {
        v.matched = true
        v.email ||= displayText(get('email').trim())
        v.w9 ||= /^(true|yes|y|1|on file|received)$/i.test(get('w9').trim())
        if (tins.get(key)!.size > 1) v.maskedTin = 'Conflicting TINs'
        else if (v.maskedTin === 'Missing' && hasTin(get('tin'))) v.maskedTin = maskTin(get('tin'))
        v.entity ||= compact(get('entity'))
      }
      if (isPayment) {
        v.totalPaidCents += parseAmountToCents(get('amount'))
        if (!Number.isSafeInteger(v.totalPaidCents))
          throw Error('Total too large')
        v.paymentCount++
        v.allCard &&=
          /^(creditcard|debitcard|paypal|stripecard|thirdpartynetwork|thirdpartypaymentnetwork)$/.test(
            compact(get('method')),
          )
      }
      groups.set(key, v)
    }
  }
  if (directory) ingest(directory, false)
  ingest(payments, true)
  const stems = new Map<string, number>()
  for (const key of groups.keys()) {
    const stem = normalizeVendorStem(key)
    stems.set(stem, (stems.get(stem) || 0) + 1)
  }
  return Array.from(groups, ([key, v]) => {
    const { name, email, maskedTin, totalPaidCents, paymentCount } = v
    const valid = maskedTin.includes('*')
    const exempt = /^(?:[cs]?corp(?:oration)?)$/.test(v.entity) || v.allCard
    const status: Status =
      totalPaidCents < thresholdCents
        ? statuses[5]
        : exempt
          ? statuses[4]
          : !v.matched
            ? statuses[3]
            : !v.w9
              ? statuses[1]
              : !valid
                ? statuses[2]
                : statuses[0]
    const missingItems: string[] = []
    if (!v.matched) missingItems.push('Vendor directory record')
    if (!v.w9) missingItems.push('W-9 form')
    if (!valid) missingItems.push('Valid 9-digit TIN')
    return {
      name,
      normalizedKey: displayText(key),
      email,
      totalPaidCents,
      paymentCount,
      status,
      missingItems,
      maskedTin,
      tinStatus: valid ? 'Valid format' : maskedTin,
      duplicateWarning:
        (stems.get(normalizeVendorStem(key)) || 0) > 1
          ? 'Possible duplicate: check legal suffix.'
          : '',
      recommendedAction: actions[status],
    }
  })
}
export type Vendor = ReturnType<typeof analyze>[number]
