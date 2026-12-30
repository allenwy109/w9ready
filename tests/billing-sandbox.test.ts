import { afterEach, expect, test, vi } from 'vitest'
import {
  bindDataset, changeProject, datasetId, getAccess, getProject, publish, verifyForExport,
} from '../src/lib/billingAccess'
import {
  checkWorkspace, hubClient, isBillingOrigin, pollOrder, prepareWorkspace, takeBillingReturn,
} from '../src/lib/billingSandbox'

const origin = 'https://billing-sandbox.aiotfy.com'
afterEach(() => {
  vi.unstubAllGlobals()
  publish(null)
  changeProject('')
})

test('only the exact Hub origin can receive billing requests', async () => {
  expect(isBillingOrigin(origin)).toBe(true)
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  for (const api of ['https://other.aiotfy.com', origin + '.example.org', origin + '/', origin + ':443', origin.replace('https', 'http')]) {
    await expect(hubClient(api, 'w9ready', vi.fn())('account/history', {})).rejects.toThrow('origin')
  }
  expect(fetch).not.toHaveBeenCalled()
})

test('each paid export waits for a fresh check and fails closed on revocation', async () => {
  let allow!: () => void
  const verify = vi.fn(() => new Promise<void>(resolve => { allow = resolve }))
  const access = { id: 'order', sku: 'accountant', project: null, verify }
  publish(access)
  const download = vi.fn()
  const run = async () => { if (await verifyForExport(access)) download() }
  const first = run()
  expect(download).not.toHaveBeenCalled()
  allow()
  await first
  verify.mockRejectedValueOnce(Error('revoked'))
  await run()
  expect(verify).toHaveBeenCalledTimes(2)
  expect(download).toHaveBeenCalledTimes(1)
  expect(getAccess()).toBeNull()
})

test('a changed dataset cancels a pending export and fails automatic verification', async () => {
  const project = await datasetId(['vendor', 'payments'])
  const changed = await datasetId(['vendor', 'new payments'])
  expect(project).toEqual(await datasetId(['vendor', 'payments']))
  expect(project).not.toContain('vendor')
  const storage = { getItem: vi.fn().mockReturnValue(project) } as unknown as Storage
  expect(checkWorkspace(storage, 'slot', project).bound).toBe(project)
  expect(() => checkWorkspace(storage, 'slot', changed)).toThrow('another dataset')
  expect(() => checkWorkspace(storage, 'slot', '')).toThrow('complete dataset')
  changeProject(project)
  const access = { id: 'order', sku: 'single', project, verify: async () => {} }
  publish(access)
  expect(changeProject(project)).toBe(false)
  const pending = verifyForExport(access)
  expect(changeProject(changed)).toBe(true)
  expect(await pending).toBe(false)
  expect(getAccess()).toBeNull()
  publish({ ...access, project: null, sku: 'accountant' })
  expect(changeProject(project)).toBe(false)
  expect(getAccess()?.sku).toBe('accountant')
})

test('return removes only billing and polls until paid or capped', async () => {
  const history = { state: {}, replaceState: vi.fn() } as unknown as History
  const url = new URL('https://example.org/?billing=return&keep=yes#export')
  expect(takeBillingReturn(url, history)).toBe(true)
  expect(history.replaceState).toHaveBeenCalledWith({}, '', 'https://example.org/?keep=yes#export')
  expect(takeBillingReturn(url, history)).toBe(false)
  const wait = async () => {}
  const status = vi.fn().mockResolvedValueOnce('pending').mockResolvedValue('paid')
  expect(await pollOrder(status, () => false, wait)).toBe('paid')
  expect(status).toHaveBeenCalledTimes(2)
  status.mockReset().mockResolvedValue('pending')
  expect(await pollOrder(status, () => false, wait)).toBe('pending')
  expect(status).toHaveBeenCalledTimes(10)
})

test('401 resets the session and discards stale purchase history', async () => {
  let finish!: (response: Response) => void
  vi.stubGlobal('fetch', vi.fn()
    .mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve }))
    .mockResolvedValueOnce(new Response(null, {status: 401})))
  const reset = vi.fn()
  const call = hubClient(origin, 'w9ready', reset)
  const history = call('account/history', { token: 'old' })
  await expect(call('account/activate', { token: 'old' })).rejects.toThrow('verify your email')
  expect(reset).toHaveBeenCalledOnce()
  finish(Response.json({ sandbox: true, orders: [] }))
  await expect(history).rejects.toThrow('Invalid billing response')
})

test('only the latest complete dataset can provide a session workspace key', async () => {
  const key = 'aiotfy-billing-project'
  const store = new Map([[key, 'previous session']])
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k),
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  })
  const directory = { format: 'csv' as const, headers: ['name'], rows: [{ name: 'vendor' }] }
  const payments = { format: 'csv' as const, headers: ['amount'], rows: [{ amount: '600' }] }
  const incomplete = bindDataset([directory, undefined])
  expect(store.has(key)).toBe(false)
  incomplete()
  const stale = bindDataset([payments])
  stale()
  const clear = bindDataset([directory, payments])
  const expected = (await datasetId([directory.headers, directory.rows])) + ':' +
    (await datasetId([payments.headers, payments.rows]))
  await vi.waitFor(() => expect(getProject()).toBe(expected))
  expect(store.get(key)).toBe(expected)
  store.delete(key)
  expect(getProject()).toBe('')
  clear()
  expect(store.has(key)).toBe(false)
})

test('only new slots can create bindings and only explicit same-business updates can replace them', () => {
  const records = new Map<string, string>()
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  } as unknown as Storage
  const confirm = vi.fn(() => true)
  vi.stubGlobal('confirm', confirm)
  const open = (project: string) => prepareWorkspace(storage, 'slot', project, false)
  expect(() => open('first')).toThrow('new workspace slot')
  expect(() => checkWorkspace(storage, 'slot', 'first')).toThrow()
  expect(confirm).not.toHaveBeenCalled()

  const activate = prepareWorkspace(storage, 'slot', 'first', true)
  expect(records.size).toBe(0)
  activate!()
  expect(records.get('w9ready:workspace:slot')).toBe('first')
  confirm.mockClear()
  open('first')!()
  expect(() => checkWorkspace(storage, 'slot', 'edited')).toThrow()
  expect(confirm).not.toHaveBeenCalled()

  confirm.mockReturnValueOnce(false)
  expect(open('edited')).toBeNull()
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('same business'))
  const update = open('edited')
  expect(checkWorkspace(storage, 'slot', 'first').bound).toBe('first')
  update!()
  expect(checkWorkspace(storage, 'slot', 'edited').bound).toBe('edited')

  const pending = open('latest')
  records.clear()
  expect(() => pending!()).toThrow('Workspace changed')
  expect(records.size).toBe(0)
})
