import { useSyncExternalStore } from 'react'

export type Access = {
  sku: string
  id: string
  project: string | null
  verify: () => Promise<void>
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
export const getProject = () => project
export function useAccess() {
  return useSyncExternalStore(subscribe, getAccess, () => null)
}

export async function datasetId(sheets: unknown[]) {
  const bytes = new TextEncoder().encode(JSON.stringify(sheets))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

export function changeProject(next: string) {
  project = next
  if (current?.project && current.project !== next) {
    publish(null)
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
