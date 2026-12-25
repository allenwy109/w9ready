import * as XLSX from 'xlsx'

export type Sheet = {
  headers: string[]
  rows: Record<string, string>[]
  format: 'csv' | 'xlsx'
}

export function parseCsv(text: string) {
  const records: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === ',') {
      row.push(cell)
      cell = ''
    } else if (c === '\r' || c === '\n') {
      records.push([...row, cell])
      row = []
      cell = ''
      if (c === '\r' && text[i + 1] === '\n') i++
    } else cell += c
  }
  if (quoted) throw Error('Unclosed quoted field')
  if (row.length || cell) records.push([...row, cell])
  return records
}

const nonEmpty = (row: string[]) => row.some((v) => v.trim())
export function parseXlsx(bytes: ArrayBuffer | Uint8Array) {
  const book = XLSX.read(bytes, { type: 'array', cellHTML: false })
  for (const name of book.SheetNames) {
    const records = XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    })
    if (records.some(nonEmpty)) return records
  }
  return []
}

export function parseSpreadsheetFile(
  fileName: string,
  data: ArrayBuffer | string | Uint8Array,
): Sheet {
  const format = fileName.toLowerCase().split('.').pop()
  if (format !== 'csv' && format !== 'xlsx') throw Error('Choose CSV or XLSX')
  if (format === 'xlsx' && typeof data === 'string')
    throw Error('Expected binary workbook')
  const matrix = (
    format === 'xlsx' && typeof data !== 'string'
      ? parseXlsx(data)
      : parseCsv(
          typeof data === 'string' ? data : new TextDecoder().decode(data),
        )
  ).filter(nonEmpty)
  if (!matrix.length) throw Error('Empty sheet')
  const used = new Set<string>()
  const headers = matrix[0].map((v, i) => {
    const base = v.trim() || 'Column ' + (i + 1)
    let key = base,
      n = 2
    while (used.has(key)) key = base + ' ' + n++
    used.add(key)
    return key
  })
  const rows = matrix
    .slice(1)
    .map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ''])))
  return { headers, rows, format }
}
