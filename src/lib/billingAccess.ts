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

function meaningful(value: string) {
  const compact = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return compact && !/^(na|none|null|unknown|unspecified|notapplicable|notavailable|missing|tbd|0+)$/.test(compact)
}

export async function businessKey(sheets: Source[]) {
  const ids = new Set<string>()
  const names = new Set<string>()
  const legacyIds = new Set<string>()
  const legacyNames = new Set<string>()
  const previousIds = new Set<string>()
  const previousNames = new Set<string>()
  let hasTaxId = false
  for (const { headers, rows } of sheets) {
    for (const h of headers) {
      const role = h.replace(/[\s_-]/g, '').toLowerCase()
      if (/^(payer|business|enterprise)(legalname|name)?$/.test(role)) {
        for (const row of rows) {
          const name = normalizeVendorKey(row[h] || '')
          if (!name) continue
          previousNames.add(name)
          if (!role.endsWith('legalname')) legacyNames.add(name)
          if (meaningful(name)) names.add(name)
        }
      }
      if (!/^(payer|business|company|enterprise)(ein|tin|taxid|id)$/.test(role)) continue
      for (const row of rows) {
        const id = row[h]?.replace(/[\s-]/g, '').toLowerCase()
        if (!id) continue
        if (!role.startsWith('enterprise')) legacyIds.add(id)
        const taxFormat = /^\d{9}$/.test(id) && !/^(\d)\1{8}$/.test(id)
        if (taxFormat) previousIds.add(id)
        if (!meaningful(id) || /^(\d)\1{8}$/.test(id)) continue
        ids.add(JSON.stringify([role, id]))
        if (taxFormat && /(ein|tin|taxid)$/.test(role)) hasTaxId = true
      }
    }
  }

  // Internal numbers constrain a match but need a payer name or directory.
  let directory: Promise<string> | undefined
  const getDirectory = () => directory ??= directoryKey(sheets)
  const roles = Array.from(ids).sort()
  const anchor = hasTaxId ? 'tax' : names.size
    ? await datasetId(['payer-name', ...Array.from(names).sort()])
    : ''
  let identity = anchor || await getDirectory()
  if (roles.length) {
    const [digest, vendors, ...pins] = identity.split('.')
    identity = await datasetId(['business', digest, ...roles])
    if (vendors) {
      const scopedNames = await datasetId(['names', vendors, ...roles])
      identity = [identity, scopedNames, ...pins].join('.')
    }
  }

  // Reconstruct both earlier algorithms for exact-file upgrades only.
  async function oldKey(numbers: Set<string>, labels: Set<string>) {
    if (numbers.size) return datasetId(['payer', ...Array.from(numbers).sort()])
    if (labels.size) return datasetId(['payer-name', ...Array.from(labels).sort()])
    return (await getDirectory()).split('.')[0]
  }
  const legacy = new Set(await Promise.all([
    oldKey(legacyIds, legacyNames), oldKey(previousIds, previousNames),
  ]))
  legacy.delete(identity.split('.')[0])
  return [identity, ...legacy].join('~')
}

async function directoryKey(sheets: Source[]) {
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
    values.delete('')
    return !values.size ? '' : datasetId([n, ...Array.from(values).sort()])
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
