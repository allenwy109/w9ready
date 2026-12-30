import { analyze, detectMapping } from '../src/lib/rules'
import { afterEach, expect, test, vi } from 'vitest'
import {
  businessKey, bindDataset, changeProject, datasetId, getAccess, getProject, publish, verifyForExport,
} from '../src/lib/billingAccess'
import {
  businessWorkspace, checkWorkspace, hubClient, isBillingOrigin, pollOrder, prepareWorkspace, takeBillingReturn,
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
  const expected = await businessKey([directory, payments]) + '/' + (await datasetId([directory.headers, directory.rows])) + ':' +
    (await datasetId([payments.headers, payments.rows]))
  await vi.waitFor(() => expect(getProject()).toBe(expected))
  expect(store.get(key)).toBe(expected)
  store.delete(key)
  expect(getProject()).toBe('')
  clear()
  expect(store.has(key)).toBe(false)
})

test('only new slots can create bindings and only explicit same-business updates can replace them', async () => {
  const records = new Map<string, string>()
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  } as unknown as Storage
  const confirm = vi.fn(() => true)
  vi.stubGlobal('confirm', confirm)
  const open = (project: string) => prepareWorkspace(storage, 'slot', project, false)
  expect(() => open('company/first')).toThrow('new workspace slot')
  expect(() => checkWorkspace(storage, 'slot', 'company/first')).toThrow()
  expect(confirm).not.toHaveBeenCalled()

  const activate = prepareWorkspace(storage, 'slot', 'company/first', true)
  expect(records.size).toBe(0)
  activate!()
  expect(records.get('w9ready:workspace:slot')).toBe('company/first')
  confirm.mockClear()
  open('company/first')!()
  expect(() => checkWorkspace(storage, 'slot', 'company/edited')).toThrow()
  expect(confirm).not.toHaveBeenCalled()

  confirm.mockReturnValueOnce(false)
  expect(open('company/edited')).toBeNull()
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('same business'))
  const update = open('company/edited')
  expect(checkWorkspace(storage, 'slot', 'company/first').bound).toBe('company/first')
  update!()
  expect(checkWorkspace(storage, 'slot', 'company/edited').bound).toBe('company/edited')

  expect(() => open('another/edited')).toThrow('Different business')
  const pending = open('company/latest')
  records.clear()
  expect(() => pending!()).toThrow('Workspace changed')
  const id = await businessWorkspace('order', 'company/first')
  const reclaim = async (data: string) => prepareWorkspace(storage, id, data, false, await businessWorkspace('order', data))
  await expect(reclaim('other/first')).rejects.toThrow()
  const commit = await reclaim('company/latest')
  commit!()
  checkWorkspace(storage, id, 'company/latest')
  records.clear()
  expect(records.size).toBe(0)
})

test('payer identity survives payment edits but changes with the payer EIN', async () => {
  const key = (ein: string, amount: string) => businessKey([{
    format: 'csv', headers: ['Payer EIN', 'amount'], rows: [{ 'Payer EIN': ein, amount }],
  }])
  expect(await key('12-3456789', '1')).toBe(await key('123456789', '2'))
  expect(await key('12-3456789', '1')).not.toBe(await key('223456789', '1'))
})

function singleSlot() {
  const records = new Map<string, string>()
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  } as unknown as Storage
  const confirm = vi.fn(() => true)
  vi.stubGlobal('confirm', confirm)
  return {
    confirm,
    open: (project: string) => prepareWorkspace(storage, 'single', project, !records.size),
    check: (project: string) => checkWorkspace(storage, 'single', project),
  }
}

async function csvProject(row: Record<string, string>) {
  const headers = Object.keys(row)
  return await businessKey([{ format: 'csv', headers, rows: [row] }]) + '/' + await datasetId([headers, [row]])
}

test.each(['N/A', ' ', 'unknown', '000000000', '---'])('payer ID %s cannot mask a different payer', async id => {
  const slot = singleSlot()
  const first = await csvProject({ 'Payer ID': id, 'Payer Name': 'Alpha', 'Vendor Name': 'A', TIN: '123456789' })
  const next = await csvProject({ 'Payer ID': id, 'Payer Name': 'Beta', 'Vendor Name': 'B', TIN: '223456789' })
  slot.open(first)!()
  slot.confirm.mockClear()
  expect(() => slot.open(next)).toThrow('Different business')
  expect(slot.confirm).not.toHaveBeenCalled()
  slot.check(first)
})

test('Single confirms a missing TIN fill and verifies the updated standard file for paid export', async () => {
  const slot = singleSlot()
  const file = (TIN: string, name = 'Acme LLC') => csvProject({
    'Vendor Name': name, Email: '', 'W-9 On File': 'Yes', TIN, 'Entity Type': 'LLC', 'Payment Amount': '700',
  })
  const first = await file('')
  const updated = await file('12-3456789')
  slot.open(first)!()
  slot.confirm.mockReturnValueOnce(false)
  expect(slot.open(updated)).toBeNull()
  slot.check(first)
  slot.open(updated)!()
  const access = { sku: 'single', id: 'order', project: updated, verify: vi.fn(async () => { slot.check(updated) }) }
  publish(access)
  expect(await verifyForExport(access)).toBe(true)
  expect(access.verify).toHaveBeenCalledOnce()
  for (const other of [await file('223456789'), await file('123456789', 'Beta'), first])
    expect(() => slot.open(other)).toThrow('Different business')
})

test('original directory digest upgrades and TINs stay pinned to each canonical supplier', async () => {
  const slot = singleSlot()
  const headers = ['Vendor Name', 'TIN']
  const project = async (a: string, b: string) => {
    const rows = [{ 'Vendor Name': 'Beta', TIN: b }, { 'Vendor Name': ' Alpha ', TIN: a }]
    return await businessKey([{ format: 'csv', headers, rows }]) + '/' + await datasetId([headers, rows])
  }
  const digest = await datasetId(['directory', '["alpha",""]', '["beta","223456789"]'])
  const original = await project('', '223456789')
  expect(await businessWorkspace('order', original)).toBe(await businessWorkspace('order', digest + '/old'))
  slot.open(digest + '/old')!()
  slot.open(original)!()
  slot.open(await project('123456789', '223456789'))!()
  const swapped = await project('223456789', '123456789')
  expect(() => slot.open(swapped)).toThrow('Different business')
})

test('a locally retained placeholder binding can migrate only with its original file', async () => {
  const slot = singleSlot()
  const row = { 'Payer ID': 'N/A', 'Payer Name': 'Alpha', 'Vendor Name': 'A', TIN: '123456789' }
  const original = await csvProject(row)
  slot.open(await datasetId(['payer', 'n/a']) + '/' + original.split('/')[1])!()
  const other = await csvProject({ ...row, 'Payer Name': 'Beta' })
  expect(() => slot.open(other)).toThrow('Different business')
  slot.open(original)!()
  slot.check(original)
  expect(() => slot.open(other)).toThrow('Different business')
})

test.each([
  ['column swap', { 'Payer ID': '123456789', 'Payer EIN': '987654321' }, { 'Payer ID': '987654321', 'Payer EIN': '123456789' }],
  ['shared Enterprise ID', { 'Enterprise ID': '123456789' }, { 'Enterprise ID': '123456789' }],
  ['placeholder name and ID', { 'Payer Name': 'N/A', 'Payer ID': 'N/A' }, { 'Payer Name': 'N/A', 'Payer ID': 'N/A' }],
  ['changed internal ID', { 'Payer ID': 'abc' }, { 'Payer ID': 'def', 'Payer Name': 'Alpha' }],
] as const)('rejects %s before confirmation', async (_, a, b) => {
  const slot = singleSlot()
  const first = await csvProject({ 'Payer Name': 'Alpha', ...a, 'Vendor Name': 'Acme', TIN: '234567890' })
  const next = await csvProject({ 'Payer Name': 'Beta', ...b, 'Vendor Name': 'Other', TIN: '345678901' })
  slot.open(first)!()
  slot.confirm.mockClear()
  expect(() => slot.open(next)).toThrow('Different business')
  expect(slot.confirm).not.toHaveBeenCalled()
  slot.check(first)
})

test('Single accepts the same TIN filled across repeated Acme payments', async () => {
  const slot = singleSlot()
  const file = async (a: string, b: string) => {
    const headers = ['Vendor Name', 'TIN', 'Payment Amount']
    const rows = [a, b].map(TIN => ({ 'Vendor Name': 'Acme', TIN, 'Payment Amount': '700' }))
    return await businessKey([{ format: 'csv', headers, rows }]) + '/' + await datasetId([headers, rows])
  }
  await expect(file('123456789', '223456789')).rejects.toThrow('Conflicting TINs')
  const first = await file('123456789', '')
  const filled = await file('123456789', '12-3456789')
  slot.open(first)!()
  slot.confirm.mockReturnValueOnce(false)
  expect(slot.open(filled)).toBeNull()
  slot.check(first)
  slot.open(filled)!()
  slot.check(filled)
  for (const next of [await file('', ''), await file('223456789', '223456789')])
    expect(() => slot.open(next)).toThrow('Different business')
})

test.each(['Payer Legal Name', 'Enterprise EIN'])('migrates pre-recognition %s only with original files', async header => {
  const slot = singleSlot()
  const row = { [header]: header.includes('EIN') ? '123456789' : 'Alpha', 'Vendor Name': 'Acme', TIN: '234567890' }
  const first = await csvProject(row)
  const changed = await csvProject({ ...row, TIN: '345678901' })
  slot.open(await datasetId(['directory', '["acme","234567890"]']) + '/' + first.split('/')[1])!()
  expect(() => slot.open(changed)).toThrow('Different business')
  slot.open(first)!()
  slot.check(first)
})

test.each(['Not Provided', 'Not supplied', 'Not disclosed', 'Not on file', 'Not yet provided',
  'Awaiting response', 'N/A', 'Unknown', '---', 'Details to follow'])('ignores placeholder payer %s', async payer => {
  const slot = singleSlot()
  const file = (vendor: string, TIN: string) => csvProject({
    'Payer Name': payer, 'Payer ID': 'N/A', 'Vendor Name': vendor, TIN, 'Payment Amount': '123',
  })
  slot.open(await file('A', '123456789'))!()
  slot.confirm.mockClear()
  const replacement = await file('B', '223456789')
  expect(() => slot.open(replacement)).toThrow('Different business')
  expect(slot.confirm).not.toHaveBeenCalled()
})

test('Single rejects multiple subjects and conflicting IDs before activation', async () => {
  const headers = ['Payer Name', 'Payer EIN', 'Vendor Name', 'TIN']
  for (const [second, a, b] of [
    ['Beta','123456789','223456789'], ['Beta','223456789','123456789'],
    ['Alpha','123456789','223456789'], ['Beta','123456789','123456789'],
  ]) {
    const rows = [
      { 'Payer Name': 'Alpha', 'Payer EIN': a, 'Vendor Name': 'A', TIN: '323456789' },
      { 'Payer Name': second, 'Payer EIN': b, 'Vendor Name': 'B', TIN: '423456789' },
    ]
    await expect(businessKey([{ format: 'csv', headers, rows }])).rejects.toThrow(/payer/)
  }
})

test('equivalent tax headers match, but changing the payer or using an internal ID fails', async () => {
  const slot = singleSlot()
  const file = (header: string, name = 'Alpha') => csvProject({
    'Payer Name': name, [header]: '123456789', 'Vendor Name': 'Acme', TIN: '234567890', 'Payment Amount': '700',
  })
  slot.open(await file('Payer EIN'))!()
  const renamed = await file('Payer Tax ID')
  slot.open(renamed)!()
  slot.check(renamed)
  for (const other of [await file('Payer ID'), await file('Payer EIN', 'Beta')])
    expect(() => slot.open(other)).toThrow('Different business')
})

test.each([['Recipient', ''], ...['N/A', '000000000', 'Not on file', 'Awaiting W-9', 'XXX-XX-XXXX',
  '***-**-1234', 'Pending verification'].map(value => ['Vendor Name', value])])('confirms a mapped %s TIN fill and pins it', async (name, initial) => {
  const headers = [name, 'TIN', 'Payment Amount']
  const mapping = { ...detectMapping(headers), name }
  const slot = singleSlot()
  const file = async (TIN: string) => {
    const rows = [{ [name]: 'Acme', TIN, 'Payment Amount': '700' }]
    const sheet = { format: 'csv' as const, headers, mapping, rows }
    if (TIN === '123456789') expect(analyze(sheet)[0].tinStatus).toBe('Valid format')
    return await businessKey([sheet]) + '/' + await datasetId([headers, rows])
  }
  const first = await file(initial)
  slot.open(first)!()
  const next = await file('123456789')
  slot.confirm.mockReturnValueOnce(false)
  expect(slot.open(next)).toBeNull()
  slot.open(next)!()
  slot.check(next)
  expect(() => slot.open(first)).toThrow('Different business')
})

test('first fill cannot introduce two different TINs for one vendor', async () => {
  const sheet = (...values: string[]) => ({
    format: 'csv' as const, headers: ['Vendor Name', 'TIN', 'Payment Amount'],
    rows: values.map(TIN => ({ 'Vendor Name': 'Acme', TIN, 'Payment Amount': '700' })),
  })
  const slot = singleSlot()
  slot.open(await businessKey([sheet('', '')]) + '/original')!()
  const conflict = sheet('123456789', '223456789')
  expect(analyze(conflict)[0].tinStatus).toBe('Conflicting TINs')
  await expect(businessKey([conflict])).rejects.toThrow('Conflicting TINs')
})

test('d69aa5f Recipient fallback upgrades only the raw original, then pins the mapped TIN', async () => {
  const headers = ['Recipient', 'TIN', 'Payment Amount']
  const mapping = { ...detectMapping(headers), name: 'Recipient' }
  const rows = [{ Recipient: 'Acme', TIN: '', 'Payment Amount': '700' }]
  const raw = [headers, rows]
  const parent = await datasetId(['exact', raw]) + '/' + await datasetId(raw)
  const slot = singleSlot()
  slot.open(parent)!()
  slot.confirm.mockClear()
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k),
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  })
  async function load(TIN: string) {
    const clear = bindDataset([{ format: 'csv', headers, mapping, rows: [{ ...rows[0], TIN }] }])
    await vi.waitFor(() => expect(getProject()).toBeTruthy())
    const project = getProject()
    clear()
    return project
  }
  const filled = await load('123456789')
  expect(() => slot.open(filled)).toThrow('Different business')
  expect(slot.confirm).not.toHaveBeenCalled()
  const original = await load('')
  slot.open(original)!()
  expect(slot.confirm).toHaveBeenCalledOnce()
  slot.check(original)
  slot.open(filled)!()
  expect(() => slot.open(original)).toThrow('Different business')
})

test('Single distinguishes Not Just Coffee LLC from Not Just Tea LLC before confirmation', async () => {
  const slot = singleSlot()
  const file = (name: string) => csvProject({
    'Payer Name': name, 'Payer ID': 'N/A', 'Vendor Name': 'Acme', TIN: '234567890', 'Payment Amount': '700',
  })
  slot.open(await file('Not Just Coffee LLC'))!()
  slot.confirm.mockClear()
  const tea = await file('Not Just Tea LLC')
  expect(() => slot.open(tea)).toThrow('Different business')
  expect(slot.confirm).not.toHaveBeenCalled()
})

test.each(['Applied For', 'Waiting for W-9', 'XXX-XX-1234 (SSN)', '•••‑••‑1234'])
('confirms one fill for %s with blank or absent payer columns and pins the TIN', async initial => {
  for (const withPayer of [true, false]) {
    const slot = singleSlot()
    const file = (TIN: string) => csvProject({
      ...withPayer ? { 'Payer Name': '', 'Payer ID': 'N/A' } : {},
      'Vendor Name': 'Acme', TIN, 'Payment Amount': '700',
    })
    slot.open(await file(initial))!()
    slot.confirm.mockClear()
    const filled = await file('234567890')
    slot.open(filled)!()
    slot.check(filled)
    for (const next of [await file(''), await file('345678901'), await file(initial)])
      expect(() => slot.open(next)).toThrow('Different business')
    expect(slot.confirm).toHaveBeenCalledOnce()
  }
})

test.each(['Not on file', 'Not yet provided', 'Not Just Coffee LLC', 'Alpha'])
('reopens 82519158 name and EIN for %s', async name => {
  const slot = singleSlot()
  const file = (amount: string) => csvProject({
    'Payer Name': name, 'Payer EIN': '123456789', 'Vendor Name': 'Acme', TIN: '234567890', 'Payment Amount': amount,
  })
  const original = await file('700')
  const anchor = await datasetId(['payer-name', name.toLowerCase()])
  const parent = await datasetId(['business', anchor, JSON.stringify(['payerein', '123456789'])])
  slot.open(parent + '/' + original.split('/')[1])!()
  slot.confirm.mockClear()
  if (name === 'Not on file' || name === 'Not yet provided') {
    const changed = await file('701')
    expect(() => slot.open(changed)).toThrow('Different business')
    expect(slot.confirm).not.toHaveBeenCalled()
  }
  slot.open(original)!()
  slot.check(original)
  slot.open(original)!()
  expect(slot.confirm).toHaveBeenCalledOnce()
})
