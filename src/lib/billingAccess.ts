import { detectMapping, meaningful, normalizeVendorKey, supplierTins, type Input } from './rules'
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
let issue: IdentityError | undefined
class IdentityError extends Error {}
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
  if (issue) throw issue
  return project && sessionStorage.getItem(projectKey) === project ? project : ''
}

type Source = Sheet & Input & { sample?: boolean }

export function useAccess(files: Record<number, Source>, single: boolean) {
  const access = useSyncExternalStore(subscribe, getAccess, () => null)
  const directory = single ? undefined : files[0]
  const payments = files[single ? 2 : 1]
  useLayoutEffect(() => {
    return bindDataset(single ? [payments] : [directory, payments])
  }, [single, directory, payments])
  return access && { ...access, verify: () => verifyForExport(access) }
}

export async function businessKey(sheets: Source[]) {
  const ids = new Set<string>()
  const names = new Set<string>()
  const legacyIds = new Set<string>()
  const legacyNames = new Set<string>()
  const previousIds = new Set<string>()
  const previousNames = new Set<string>()
  const vendors = supplierTins(sheets[0])
  for (const [vendor, values] of vendors) {
    if (vendor && values.size > 1) throw new IdentityError('Conflicting TINs for the same supplier.')
  }
  const taxIds = new Set<string>()
  const internalIds = new Map<string, string>()
  const priorRoles = new Set<string>()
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
        priorRoles.add(JSON.stringify([role, id]))
        if (/(ein|tin|taxid)$/.test(role)) {
          taxIds.add(id)
          if (taxFormat) hasTaxId = true
          ids.add(JSON.stringify([role.replace(/(ein|tin|taxid)$/, 'ein'), id]))
        } else {
          if (internalIds.has(role) && internalIds.get(role) !== id)
            throw new IdentityError('Conflicting payer IDs.')
          internalIds.set(role, id)
          ids.add(JSON.stringify([role, id]))
        }
      }
    }
  }

  // Single permits only one payer tuple, including across both sheets.
  if (names.size > 1 || taxIds.size > 1) throw new IdentityError('Use one payer per business workspace.')

  // Internal numbers constrain a match but need a payer name or directory.
  let directory: Promise<string> | undefined
  const getDirectory = () => directory ??= directoryKey(sheets, vendors)
  const roles = Array.from(ids).sort()
  const anchor = names.size
    ? await datasetId(['payer-name', ...Array.from(names).sort()])
    : hasTaxId ? 'tax' : ''
  // Free text alone cannot authenticate a replacement directory, even if
  // an unfamiliar placeholder looks like a name. Keep the name as a constraint.
  let identity = hasTaxId ? anchor : await getDirectory()
  if (!hasTaxId && anchor) roles.push(anchor)
  if (roles.length) {
    const [digest, vendors, ...pins] = identity.split('.')
    identity = await datasetId(['business', digest, ...roles])
    if (vendors) {
      const scopedNames = await datasetId(['names', vendors, ...roles])
      identity = [identity, scopedNames, ...pins].join('.')
    }
  }

  // Reconstruct earlier algorithms for exact-file upgrades only.
  async function oldKey(numbers: Set<string>, labels: Set<string>) {
    if (numbers.size) return datasetId(['payer', ...Array.from(numbers).sort()])
    if (labels.size) return datasetId(['payer-name', ...Array.from(labels).sort()])
    return (await getDirectory()).split('.')[0]
  }
  const legacy = new Set(await Promise.all([
    oldKey(legacyIds, legacyNames), oldKey(previousIds, previousNames),
  ]))
  if (hasTaxId) legacy.add(await datasetId(['business', 'tax', ...Array.from(priorRoles).sort()]))
  // 82519158 retained some status labels in its name + normalized ID digest.
  // prepareWorkspace requires the original file digests for this candidate.
  const parentNames = Array.from(previousNames).filter(name => {
    const compact = name.replace(/[^\p{L}\p{N}]/gu, '')
    return compact && !/^(na|none|null|unknown|unspecified|not(applicable|available|provided|supplied|disclosed|known|given|specified|entered|reported|set)|missing|pending|tbd|0+)$/.test(compact)
  })
  if (hasTaxId && parentNames.length === 1) {
    const parentAnchor = await datasetId(['payer-name', ...parentNames])
    legacy.add(await datasetId(['business', parentAnchor, ...roles]))
  }
  if (!hasTaxId && anchor) legacy.add(ids.size
    ? await datasetId(['business', anchor, ...Array.from(ids).sort()]) : anchor)
  legacy.delete(identity.split('.')[0])
  // Before manual mappings were honored, failure to detect a vendor
  // produced an exact-table identity plus an unmapped file digest.
  const first = sheets[0]
  if (first.mapping?.name && !detectMapping(first.headers).name && first.rows.length) {
    const raw = sheets.map(s => [s.headers, s.rows])
    const exact = await datasetId(['exact', ...raw])
    const files = await Promise.all(raw.map(datasetId))
    legacy.add([exact, ...files].join(':'))
  }
  return [identity, ...legacy].join('~')
}

async function directoryKey(sheets: Source[], vendors: Map<string, Set<string>>) {
  if (vendors.has('')) return datasetId(['exact', ...sheets.map(s => [s.headers, s.rows])])
  const names = Array.from(vendors.keys()).sort()
  const { headers, rows, mapping } = sheets[0]
  const { name, tin } = mapping ?? detectMapping(headers)
  const keys = new Set(rows.map(row => JSON.stringify([
    normalizeVendorKey(row[name]), (row[tin] || '').replace(/[\s-]/g, ''),
  ])))
  // Preserve the original deterministic workspace digest. Local comparison
  // also needs the directory and each supplier's TIN commitment in name order.
  const digest = await datasetId(['directory', ...Array.from(keys).sort()])
  const directoryKey = await datasetId(['names', ...names])
  const pins = await Promise.all(names.map(n => {
    const values = vendors.get(n)!
    return !values.size ? '' : datasetId([n, ...Array.from(values).sort()])
  }))
  return [digest, directoryKey, ...pins].join('.')
}

export function bindDataset(sheets: (Source | undefined)[]) {
  let cancelled = false
  function clear() {
    issue = undefined
    changeProject('')
    try { sessionStorage.removeItem(projectKey) } catch { /* Storage unavailable */ }
  }
  clear()
  if (sheets.every((sheet): sheet is Source => !!sheet && !sheet.sample)) {
    Promise.all([businessKey(sheets), ...sheets.map(sheet => {
      const { headers, rows, mapping } = sheet
      const auto = detectMapping(headers)
      return datasetId(mapping && (mapping.name !== auto.name || mapping.tin !== auto.tin)
        ? [headers, rows, mapping.name, mapping.tin] : [headers, rows])
    })])
      .then(ids => {
        if (cancelled) return
        const next = ids[0] + '/' + ids.slice(1).join(':')
        sessionStorage.setItem(projectKey, next)
        changeProject(next)
      })
      .catch(error => {
        if (cancelled) return
        clear()
        if (error instanceof IdentityError) issue = error
      })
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
