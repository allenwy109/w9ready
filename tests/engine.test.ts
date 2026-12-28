import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { parseSpreadsheetFile, parseCsv } from '../src/lib/spreadsheet'
import {
  analyze,
  normalizeVendorKey,
  normalizeVendorStem,
  parseAmountToCents,
  validateTin,
  maskTin,
  statuses,
  detectMapping,
} from '../src/lib/rules'
import { directoryCsv, paymentsCsv } from '../src/lib/sampleData'
import {
  buildStatusReportCsv,
  buildMailMergeCsv,
  buildChaseEmail,
  exportPlan,
  sanitizeCsvCell,
  followUp,
} from '../src/lib/export'
const csv = (s: string) => parseSpreadsheetFile('input.csv', s)
const review = (threshold?: number) =>
  analyze(csv(paymentsCsv), csv(directoryCsv), threshold)
const vendors = review()
describe('Local imports', () => {
  it('handles BOM, quoted commas, quotes, CRLF, line breaks and empty cells', () => {
    const content =
      '\ufeffName,Details,Notes\r\n"Smith, Joan","one ""two""\r\nthree",\r\nBob,,last\n'
    expect(
      parseSpreadsheetFile('a.CSV', new TextEncoder().encode(content)).rows,
    ).toEqual([
      { Name: 'Smith, Joan', Details: 'one "two"\r\nthree', Notes: '' },
      { Name: 'Bob', Details: '', Notes: 'last' },
    ])
    expect(() => csv('x\n"unfinished')).toThrow()
  })
  it('parses real workbooks with an empty first sheet', () => {
    const wb = XLSX.utils.book_new()
    for (const rows of [
      [],
      [
        ['Payee', 'Amount'],
        ['Kim', 123.45],
      ],
      [['Ignore']],
    ])
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows))
    const bytes = new Uint8Array(
      XLSX.write(wb, { type: 'array', bookType: 'xlsx' }),
    )
    for (const data of [bytes, bytes.buffer])
      expect(parseSpreadsheetFile('test.xlsx', data)).toEqual({
        headers: ['Payee', 'Amount'],
        rows: [{ Payee: 'Kim', Amount: '123.45' }],
        format: 'xlsx',
      })
  })
  it('combines manual and automatic mappings and keeps mixed payments in scope', () => {
    const input = csv(
      'ContactName,EmailAddress,Total Paid,Payment Method,W-9 On File,ID,Tax Classification\nJane,j@example.org,600,PayPal,Yes,123456789,Individual\nJane,,10,ACH,,,',
    )
    const mapping = { ...detectMapping(input.headers), tin: 'ID' }
    expect(analyze({ ...input, mapping })[0]).toMatchObject({
      status: 'Ready',
      paymentCount: 2,
      email: 'j@example.org',
    })
  })
})
describe('Rules', () => {
  it.each([
    ['$1,250.50', 125050],
    ['(250.00)', -25000],
    ['-$100.00', -10000],
    ['1250', 125000],
    ['', 0],
    ['.09', 9],
  ])('converts %s', (s, n) => expect(parseAmountToCents(s)).toBe(n))
  it('merges punctuation variants and flags both legal suffix variants', () => {
    for (const name of [
      'Acme Design LLC',
      'acme design  llc',
      'ACME Design, LLC.',
    ])
      expect(normalizeVendorKey(name)).toBe('acme design llc')
    expect(normalizeVendorStem('Acme Design Co., Ltd.')).toBe('acme design')
    expect(vendors[0]).toMatchObject({
      name: 'Acme Design LLC',
      totalPaidCents: 95000,
      paymentCount: 3,
    })
    expect(
      vendors.filter((v) => v.duplicateWarning).map((v) => v.name),
    ).toEqual(['Acme Design LLC', 'Acme Design'])
  })
  it('classifies ten vendors including card and corporation, missing forms, bad IDs and unmatched', () => {
    expect(vendors.map((v) => v.status)).toEqual(
      [0, 1, 2, 2, 4, 4, 5, 0, 0, 3].map((i) => statuses[i]),
    )
    expect(vendors[1].missingItems).toEqual(['W-9 form', 'Valid 9-digit TIN'])
    expect(vendors.every((v) => v.recommendedAction)).toBe(true)
  })
  it('respects inclusive thresholds', () => {
    expect(review(200000)[7].status).toBe('Below Threshold')
    expect(review(40000)[6].status).toBe('Missing W-9')
    expect(review(125000)[7].status).toBe('Ready')
  })
  it.each([
    'credit card',
    'debit card',
    'PayPal',
    'Stripe card',
    'third-party network',
  ])('recognizes %s payments', (method) => {
    expect(
      analyze(csv('Name,Amount,Method\nJoe,600,' + method))[0].status,
    ).toBe(statuses[4])
  })
  it.each([
    ['123-45-1234', '***-**-1234'],
    ['12-3452014', '**-***2014'],
    ['123451234', '*****1234'],
    ['123 45 1234', '***-**-1234'],
  ])('masks %s', (raw, masked) => {
    expect(validateTin(raw)).toBe(true)
    expect(maskTin(raw)).toBe(masked)
  })
  it.each([
    '12345678',
    '000-00-0000',
    '111111111',
    '999999999',
    '123456789a',
    '123.45.6789',
    '1234567890',
    '',
  ])('rejects %s', (s) => {
    expect(validateTin(s)).toBe(false)
    expect(maskTin(s)).toBe(s ? 'Invalid format' : 'Missing')
  })
})
describe('Exports', () => {
  it('prioritizes late follow-ups before truncating and preserves group order', () => {
    const other = Array.from({ length: 12 }, (_, i) => ({
      ...vendors[0],
      name: 'Other ' + i,
      status: statuses[[4, 0, 5][i % 3]],
    }))
    const action = [3, 1, 2].map((i) => ({
      ...vendors[0],
      name: 'Action ' + i,
      status: statuses[i],
    }))
    const input = [...other, ...action]
    const rows = parseCsv(buildStatusReportCsv(input)).slice(1)
    expect(rows).toHaveLength(10)
    expect(rows.slice(0, 3).map((row) => row[5])).toEqual([
      'Unmatched Payee',
      'Missing W-9',
      'Missing/Invalid TIN Format',
    ])
    expect(rows.map((row) => row[0])).toEqual(
      [...action, ...other.slice(0, 7)].map((v) => v.name),
    )
    expect(exportPlan(input)).toMatchObject({
      status: { total: 15, omitted: 5 },
      mail: { total: 3, omitted: 0 },
    })
    expect(exportPlan([...action, ...action, ...action, ...action]).mail)
      .toMatchObject({ total: 12, omitted: 2 })
  })
  it('protects both CSVs against formula injection', () => {
    for (const name of [
      "=CMD|' /C calc'!A0",
      '+SUM(1,2)',
      '-2+3',
      '@SUM(A1)',
      '\t=1+1',
      '\rabc',
      ' =HYPERLINK(...)',
    ]) {
      const rows = [{ ...vendors[1], name }]
      for (const build of [buildStatusReportCsv, buildMailMergeCsv])
        expect(parseCsv(build(rows))[1][0]).toBe("'" + name)
    }
    expect(sanitizeCsvCell(-25)).toBe('-25')
    expect(sanitizeCsvCell('a,"b"')).toBe('"a,""b"""')
  })
  it('limits after selecting follow-ups, escapes multiline bodies and personalizes', () => {
    const list = [...vendors, ...vendors, ...vendors]
    expect(parseCsv(buildStatusReportCsv(list))).toHaveLength(11)
    expect(parseCsv(buildMailMergeCsv(list))).toHaveLength(11)
    expect(parseCsv(buildStatusReportCsv(list, { maxRows: 2 }))).toHaveLength(3)
    const mail = parseCsv(
      buildMailMergeCsv(vendors, { senderName: 'Sam', taxYear: '2025' }),
    )
    expect(mail.slice(1).map((row) => row[0])).toEqual(
      vendors.filter(followUp).map((v) => v.name),
    )
    expect(mail[1][3]).toContain('2025')
    expect(mail[1][4]).toContain('Sam')
    expect(buildChaseEmail(vendors[9]).body).toContain('Delta Research')
  })
  it('keeps tax IDs out of results, including accidental name mapping', () => {
    const rows = [...vendors, ...analyze(csv('Name,Amount\n123456789,600'))]
    for (const output of [
      JSON.stringify(rows),
      buildStatusReportCsv(rows),
      buildMailMergeCsv(rows),
    ])
      expect(output).not.toMatch(/123-45-1234|12-3452014|234567890|123456789/)
  })
})
it('preserves exact USD decimals including refunds and rejects malformed amounts', () => {
  const results = analyze(csv('Vendor,Amount\nA,0.10\nA,0.20\nB,(250.00)'))
  expect(
    parseCsv(buildStatusReportCsv(results))
      .slice(1)
      .map((r) => r[3]),
  ).toEqual(['0.30', '-250.00'])
  for (const bad of ['$', '0.005', '1,25', 'abc'])
    expect(() => parseAmountToCents(bad)).toThrow()
})

it('reproduces the guide examples in separate and combined imports', () => {
  expect(vendors.find((v) => v.name === 'Acme Design LLC')?.maskedTin).toBe('**-***2014')
  expect(vendors.find((v) => v.name === 'Harbor Studio')?.maskedTin).toBe('Invalid format')
  const delta = (v: { name: string }) => v.name === 'Delta Research'
  expect(vendors.find(delta)?.status).toBe('Unmatched Payee')
  expect(analyze(csv(paymentsCsv)).find(delta)?.status).toBe('Missing W-9')
  const input = csv('Vendor Name,Payment Amount,TIN\nA,600,012345678')
  expect(analyze(input)[0].maskedTin).toBe('*****5678')
  expect(buildStatusReportCsv(analyze(input))).toContain('*****5678,Valid format')
})
