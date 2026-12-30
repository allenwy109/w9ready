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

export function bindDataset(sheets: (Source | undefined)[]) {
  let cancelled = false
  function clear() {
    changeProject('')
    try { sessionStorage.removeItem(projectKey) } catch { /* Storage unavailable */ }
  }
  clear()
  if (sheets.every((sheet): sheet is Source => !!sheet && !sheet.sample)) {
    // Preserve existing workspace IDs, including directory/payment ordering.
    Promise.all(sheets.map(sheet => datasetId([sheet.headers, sheet.rows])))
      .then(ids => {
        if (cancelled) return
        const next = ids.join(':')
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
