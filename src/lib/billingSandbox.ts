import { billingOrigin, sandboxApi } from "./billingOrigin.mjs";
import { workspaceId } from "./workspaceId";
export function isBillingOrigin(api: string | undefined): api is string {
  return !!billingOrigin(api)
}

export function hubClient(api: string, product: string, reset: () => void) {
  let session = 0
  return async function call(path: string, args: Record<string, string>) {
    if (!isBillingOrigin(api)) throw Error('Invalid billing origin.')
    const started = session
    const r = await fetch(api + '/v1/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...args, product }), credentials: 'omit',
      referrerPolicy: 'no-referrer', redirect: 'error',
    })
    if (r.status === 401 && started === session) {
      session++
      reset()
    }
    if (!r.ok) throw Error(
      r.status === 404 && path === 'order-status' ? 'Unknown order' :
      r.status === 401 ? 'Please verify your email again.' :
      r.status === 403 ? 'Check your code or request a new one.' :
      'Unable to complete this request. Please try again later.'
    )
    const value = await r.json()
    if (started !== session || value.sandbox !== (api === sandboxApi)) throw Error('Invalid billing response.')
    return value
  }
}

function readWorkspace(storage: Storage, workspace: string, project: string) {
  if (!project) throw Error('Load a complete dataset before opening a workspace.')
  const key = 'w9ready:workspace:' + workspace
  const bound = storage.getItem(key)
  return { key, bound }
}

export function businessWorkspace(order: string, project: string) {
  return workspaceId(order, project.split(/[~./]/)[0])
}

function sameBusiness(previous: string, next: string) {
  const [digest, names, ...pins] = previous.split('~')[0].split('.')
  const [nextDigest, nextNames, ...nextPins] = next.split('.')
  // Existing digest-only bindings can upgrade on a matching original import.
  if (digest === nextDigest) return true
  return !!names && names === nextNames && pins.length === nextPins.length &&
    pins.every((pin, i) => !pin || pin === nextPins[i])
}

// Only a user-initiated activation may create or update a binding.
export function prepareWorkspace(storage: Storage, workspace: string, project: string, isNew: boolean, intended?: string) {
  const {key, bound} = readWorkspace(storage, workspace, project)
  if (isNew && bound !== null) throw Error('Workspace already used. Activate a new slot.')
  const [identity, dataset] = project.split('/')
  const [business, ...oldDigests] = identity.split('~')
  // Earlier payer rules are accepted only with the original dataset.
  const legacy = dataset && (bound === dataset || (bound?.split('/')[1] === dataset && oldDigests.includes(bound.split(/[.~\/]/)[0])))
  const exactUpgrade = oldDigests.some(candidate =>
    candidate.includes(':') && bound === candidate.replace(':', '/'))
  if (bound && !legacy && !exactUpgrade && !sameBusiness(bound.split('/')[0], business))
    throw Error('Different business. Activate a new workspace slot.')
  if (!isNew && !bound && workspace !== intended) throw Error('Business unknown on this browser. Activate a new workspace slot.')
  if (bound !== project && !confirm(!isNew && !bound
    ? 'Relink this browser to the matching business workspace?'
    : isNew
    ? 'Bind this slot to the current business? A different business requires a new slot.'
    : 'Confirm this is the same business with updated data. For a different business, cancel and activate a new slot.')) return null

  return () => {
    if (storage.getItem(key) !== bound) throw Error('Workspace changed. Choose a workspace again.')
    if (bound !== project) storage.setItem(key, project)
  }
}

export function checkWorkspace(storage: Storage, workspace: string, project: string) {
  const {key, bound} = readWorkspace(storage, workspace, project)
  if (!bound || bound !== project) {
    throw Error('This workspace belongs to another dataset. Choose another workspace or purchase a new slot.')
  }
  return { key, bound }
}

export function takeBillingReturn(url: URL, history: History) {
  if (url.searchParams.get('billing') !== 'return') return false
  url.searchParams.delete('billing')
  history.replaceState(history.state, '', url.href)
  return true
}

export async function pollOrder(
  status: () => Promise<string>,
  stopped: () => boolean,
  wait = () => new Promise<void>(resolve => setTimeout(resolve, 2000)),
) {
  for (let i = 0; i < 10 && !stopped(); i++) {
    if (i) await wait()
    if (stopped()) break
    const state = await status()
    if (state !== 'pending') return state
  }
  return 'pending'
}
