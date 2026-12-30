import { detectMapping, normalizeVendorKey } from './rules'
import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { Sheet } from './spreadsheet'

const projectKey = 'aiotfy-billing-project'

export type Access = {
  sku: string
  id: string
  project: string | null
  verify: () => Promise<void>
  onDatasetChange?: () => void
}

let current: Access | null = null
let project = ''
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export function publish(access: Access | null) {
  current = access
  listeners.forEach(fn => fn())
}
export const getAccess = () => current
export function getProject() {
  return project && sessionStorage.getItem(projectKey) === project ? project : ''
}

type Source = Sheet & { sample?: boolean }

export function useAccess(files: Record<number, Source>, single: boolean) {
  const access = useSyncExternalStore(subscribe, getAccess, () => null)
  const directory = single ? undefined : files[0]
  const payments = files[single ? 2 : 1]
  // Mapping edits keep the original headers and rows.
  useLayoutEffect(() => {
    return bindDataset(single ? [payments] : [directory, payments])
  }, [single, directory?.headers, directory?.rows, payments?.headers, payments?.rows])
  return access && { ...access, verify: () => verifyForExport(access) }
}

// Prefer an explicit payer identity. Vendor exports often omit it, so lock
// the complete canonical directory in that case, ignoring amounts/status.
export async function businessKey(sheets: Source[]) {
  const payerIds = new Set<string>()
  const oldIds = new Set<string>()
  const payerNames = new Set<string>()
  for (const { headers, rows } of sheets) {
    for (const h of headers.filter(h => /^(payer|business|enterprise)(legalname|name)?$/i.test(h.replace(/[\s_-]/g, '')))) {
      for (const row of rows) {
        const name = normalizeVendorKey(row[h] || '')
        if (name) payerNames.add(name)
      }
    }
    for (const h of headers.filter(h => /^(payer|business|company|enterprise)(ein|tin|taxid|id)$/i.test(h.replace(/[\s_-]/g, '')))) {
      for (const row of rows) {
        const id = row[h]?.replace(/[\s-]/g, '').toLowerCase()
        if (id) oldIds.add(id)
        // Only a formatted tax identifier can supersede the payer name.
        if (id && /^\d{9}$/.test(id) && !/^(\d)\1{8}$/.test(id)) payerIds.add(id)
      }
    }
  }
  const key = await enterpriseKey(sheets, payerIds, payerNames)
  if (oldIds.size === payerIds.size) return key
  // Keep the superseded ID digest only for exact local file migration.
  return key + '~' + await datasetId(['payer', ...Array.from(oldIds).sort()])
}

async function enterpriseKey(sheets: Source[], payerIds: Set<string>, payerNames: Set<string>) {
  if (payerIds.size) return datasetId(['payer', ...Array.from(payerIds).sort()])
  if (payerNames.size) return datasetId(['payer-name', ...Array.from(payerNames).sort()])
  const directory = sheets[0]
  const { name, tin } = detectMapping(directory.headers)
  const vendors = new Map<string, Set<string>>()
  for (const row of directory.rows) {
    const vendor = normalizeVendorKey(row[name] || '')
    if (!name || !vendor) return datasetId(['exact', ...sheets.map(s => [s.headers, s.rows])])
    const values = vendors.get(vendor) ?? new Set<string>()
    values.add((row[tin] || '').replace(/[\s-]/g, ''))
    vendors.set(vendor, values)
  }
  const names = Array.from(vendors.keys()).sort()
  const keys = names.flatMap(n => Array.from(vendors.get(n)!, t => JSON.stringify([n, t])))
  // Preserve the original deterministic workspace digest. Local comparison
  // also needs the directory and each supplier's TIN commitment in name order.
  const digest = await datasetId(['directory', ...keys.sort()])
  const directoryKey = await datasetId(['names', ...names])
  const pins = await Promise.all(names.map(n => {
    const values = vendors.get(n)!
    return values.size === 1 && values.has('') ? '' : datasetId([n, ...Array.from(values).sort()])
  }))
  return [digest, directoryKey, ...pins].join('.')
}

export function bindDataset(sheets: (Source | undefined)[]) {
  let cancelled = false
  function clear() {
    changeProject('')
    try { sessionStorage.removeItem(projectKey) } catch { /* Storage unavailable */ }
  }
  clear()
  if (sheets.every((sheet): sheet is Source => !!sheet && !sheet.sample)) {
    Promise.all([businessKey(sheets), ...sheets.map(sheet => datasetId([sheet.headers, sheet.rows]))])
      .then(ids => {
        if (cancelled) return
        const next = ids[0] + '/' + ids.slice(1).join(':')
        sessionStorage.setItem(projectKey, next)
        changeProject(next)
      })
      .catch(() => { if (!cancelled) clear() })
  }
  return () => {
    cancelled = true
    clear()
  }
}

export async function datasetId(sheets: unknown[]) {
  const bytes = new TextEncoder().encode(JSON.stringify(sheets))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

export function changeProject(next: string) {
  project = next
  if (current?.project && current.project !== next) {
    const previous = current
    publish(null)
    previous.onDatasetChange?.()
    return true
  }
  return false
}

export async function verifyForExport(access: Access) {
  try {
    await access.verify()
    return current === access
  } catch {
    if (current === access) publish(null)
    return false
  }
}
