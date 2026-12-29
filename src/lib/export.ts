import { displayText, statuses, type Vendor } from './rules'

export const FREE_EXPORT_LIMIT = 10
export function sanitizeCsvCell(value: string | number) {
  if (typeof value === 'number') return String(value)
  let s = displayText(value)
  if (/^[=+@-]/.test(s.trimStart()) || /^\s*[\r\n\t]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s
}
// Emit only integer-derived decimal literals in the amount field.
function usd(cents: number) {
  if (!Number.isSafeInteger(cents)) throw Error('Expected integer cents')
  const digits = String(Math.abs(cents)).padStart(3, '0')
  return (cents < 0 ? '-' : '') + digits.slice(0, -2) + '.' + digits.slice(-2)
}
const line = (values: (string | number)[]) =>
  values.map(sanitizeCsvCell).join(',')
type Options = { full?:boolean; maxRows?: number; senderName?: string; taxYear?: string }
export const followUp = (v: Vendor) => statuses.slice(1, 4).includes(v.status)
export function exportPlan(results: Vendor[], maxRows = FREE_EXPORT_LIMIT, full=false) {
  const limit = full?results.length:Math.min(FREE_EXPORT_LIMIT, Math.max(0, maxRows))
  // Stable partition keeps the original order within each group.
  const action: Vendor[] = []
  const other: Vendor[] = []
  for (const vendor of results) {
    if (followUp(vendor)) action.push(vendor)
    else other.push(vendor)
  }
  function plan(rows: Vendor[]) {
    const included = rows.slice(0, limit)
    return { included, total: rows.length, omitted: rows.length - included.length }
  }
  return { status: plan(action.concat(other)), mail: plan(action) }
}
export function buildStatusReportCsv(
  results: Vendor[],
  options: Pick<Options, 'maxRows'|'full'> = {},
) {
  return [
    'Vendor Name,Normalized Key,Email,Total Paid (USD),Payment Count,Status,Missing Items,Duplicate Warning,Masked TIN,TIN Status,Recommended Action',
    ...exportPlan(results, options.maxRows,options.full).status.included
      .map((v) =>
        [
          line([v.name, v.normalizedKey, v.email]),
          usd(v.totalPaidCents),
          line([
            v.paymentCount,
            v.status,
            v.missingItems.join('; '),
            v.duplicateWarning,
            v.maskedTin,
            v.tinStatus,
            v.recommendedAction,
          ]),
        ].join(','),
      ),
  ].join('\r\n')
}
export const templates = {
  'Initial Request': [
    'Request for a signed W-9',
    'Could you provide a completed, signed Form W-9 for our vendor records?',
  ],
  '7-Day Reminder': [
    'Reminder: Form W-9 requested',
    'I am following up on our W-9 request from last week. Please send the signed form when convenient. If you already submitted it, thank you and please disregard this reminder.',
  ],
  'Invalid TIN Follow-Up': [
    'Please review your W-9',
    'We could not confirm the nine-digit tax ID format in our records. Could you review your W-9 and provide a corrected, signed copy if needed?',
  ],
  'Unmatched Payee': [
    'Help us confirm your vendor details',
    'We could not match a payment to our vendor directory. Please confirm the business name we should look for and let us know whether a W-9 has already been submitted.',
  ],
}
export function emailText(
  kind: keyof typeof templates,
  name: string,
  sender: string,
  year: string,
) {
  const [title, message] = templates[kind]
  return {
    subject: displayText(title + (year ? ' for ' + year : '')),
    body: displayText(
      `Hello ${name.trim()},\n\n${message}\n\nPlease use our agreed secure channel for tax documents. If you need instructions, reply without including any tax ID or attachment.\n\nThank you,\n${sender}`,
    ),
  }
}
export function buildChaseEmail(v: Vendor, options: Options = {}) {
  return emailText(
    v.status === statuses[3]
      ? 'Unmatched Payee'
      : v.status === statuses[2]
        ? 'Invalid TIN Follow-Up'
        : 'Initial Request',
    v.name,
    options.senderName || 'Accounts Payable',
    options.taxYear || '',
  )
}
export function buildMailMergeCsv(results: Vendor[], options: Options = {}) {
  return [
    'Vendor Name,Email,Missing Items,Custom Subject,Personalized Body',
    ...exportPlan(results, options.maxRows,options.full).mail.included
      .map((v) => {
        const { subject, body } = buildChaseEmail(v, options)
        return line([v.name, v.email, v.missingItems.join('; '), subject, body])
      }),
  ].join('\r\n')
}
