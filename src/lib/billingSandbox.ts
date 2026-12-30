export function isBillingOrigin(api: string | undefined): api is string {
  return api === 'https://billing-sandbox.aiotfy.com'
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
    if (started !== session || value.sandbox !== true) throw Error('Invalid billing response.')
    return value
  }
}

export function checkWorkspace(storage: Storage, workspace: string, project: string) {
  if (!project) throw Error('Load a complete dataset before opening a workspace.')
  const key = 'w9ready:workspace:' + workspace
  const bound = storage.getItem(key)
  if (bound && bound !== project) {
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
