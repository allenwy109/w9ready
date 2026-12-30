'use client'
import { changeProject, datasetId, useAccess, verifyForExport } from '../lib/billingAccess'
import { useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react'
import {
  ArrowDownToLine,
  Users,
  Wallet,
  Database,
  SlidersHorizontal,
  ChevronDown,
  Search,
  CheckCircle2,
  FileQuestion,
  ShieldAlert,
  UserRoundSearch,
  CreditCard,
  ArrowDownCircle,
  UploadCloud,
  Table2,
  Files,
  FileSpreadsheet,
  X,
  Mail,
  Info,
  RotateCcw,
} from 'lucide-react'
import {
  analyze,
  detectMapping,
  displayText,
  labels,
  parseAmountToCents,
  statuses,
  type Vendor,
  type Mapping,
  type Field,
} from '../lib/rules'
import type { Sheet } from '../lib/spreadsheet'
import {
  buildStatusReportCsv,
  buildMailMergeCsv,
  buildChaseEmail,
  exportPlan,
  FREE_EXPORT_LIMIT,
  followUp,
} from '../lib/export'
import { directoryCsv, paymentsCsv } from '../lib/sampleData'
import { Email } from './copy'

type Source = Sheet & { file: string; mapping: Mapping; sample?: boolean; fingerprint?: string }
const icons = [
  CheckCircle2,
  FileQuestion,
  ShieldAlert,
  UserRoundSearch,
  CreditCard,
  ArrowDownCircle,
]
const titles = [
  'Ready',
  'Missing W-9',
  'Invalid/Missing TIN',
  'Unmatched Payee',
  'Likely Exempt',
  'Below Threshold',
]
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})
const fields: Field[][] = [
  ['name', 'email', 'w9', 'tin', 'entity'],
  ['name', 'amount', 'method'],
  Object.keys(labels) as Field[],
]
function download(name: string, csv: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
  )
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Drop({
  index,
  source,
  onFile,
}: {
  index: number
  source?: Source
  onFile: (f: File) => void
}) {
  const [drag, set] = useState(false)
  const Icon = [Users, Wallet, FileSpreadsheet][index]
  return (
    <label
      className={'drop ' + (drag || source ? 'filled' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        set(true)
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        e.preventDefault()
        set(false)
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0])
      }}
    >
      <input
        type="file"
        accept=".csv,.xlsx"
        onChange={(e) => {
          if (e.target.files?.[0]) onFile(e.target.files[0])
          e.target.value = ''
        }}
      />
      <span className="tile">
        <Icon size={24} />
      </span>
      <strong>
        {['Vendor Directory', 'Annual Payments', 'Single Combined File'][index]}
      </strong>
      {source ? (
        <>
          <span>
            {displayText(source.file)} ({source.rows.length} rows)
          </span>
          <b>Replace file</b>
        </>
      ) : (
        <>
          <span>
            Drag and drop or <b>browse files</b>
          </span>
          <small>CSV or XLSX</small>
        </>
      )}
    </label>
  )
}
function sourceOf(sheet: Sheet, file: string): Source {
  if (!sheet.rows.length) throw Error('No records')
  return { ...sheet, file, mapping: detectMapping(sheet.headers) }
}
export default function Workbench() {
  const access = useAccess()

  const [files, setFiles] = useState<Record<number, Source>>({})
  const [single, setSingle] = useState(false)
  const [preset, setPreset] = useState('600'),
    [custom, setCustom] = useState('')
  const [query, search] = useState(''),
    [filter, select] = useState('')
  const [error, warn] = useState(''),
    [email, preview] = useState<Vendor>()
  const dialog = useRef<HTMLDialogElement>(null)
  const generation = useRef(0)
  const pending = useRef([0, 0, 0])
  const indices = single ? [2] : [0, 1]
  const project = single ? files[2]?.fingerprint :
    files[0]?.fingerprint && files[1]?.fingerprint ?
      files[0].fingerprint + ':' + files[1].fingerprint : ''
  const [chooseWorkspace, setChooseWorkspace] = useState(false)
  useLayoutEffect(() => {
    if (changeProject(project || '')) setChooseWorkspace(true)
    else if (access) setChooseWorkspace(false)
  }, [project, access])
  useLayoutEffect(() => () => { changeProject('') }, [])

  function clear() {
    generation.current++
    setFiles({})
    warn('')
    select('')
    search('')
    preview(undefined)
  }
  async function sample() {
    clear()
    setSingle(false)
    setPreset('600')
    const token = generation.current
    const { parseSpreadsheetFile: parse } = await import('../lib/spreadsheet')
    if (token === generation.current)
      setFiles({
        0: {
          ...sourceOf(parse('vendors.csv', directoryCsv), 'Sample vendors.csv'),
          sample: true,
        },
        1: {
          ...sourceOf(
            parse('payments.csv', paymentsCsv),
            'Sample payments.csv',
          ),
          sample: true,
        },
      })
  }
  async function load(i: number, file: File) {
    const token = generation.current,
      request = ++pending.current[i]
    warn('')
    select('')
    search('')
    try {
      const { parseSpreadsheetFile } = await import('../lib/spreadsheet')
      const source = sourceOf(
        parseSpreadsheetFile(file.name, await file.arrayBuffer()),
        file.name,
      )
      if (process.env.NEXT_PUBLIC_BILLING_SANDBOX)
        source.fingerprint = await datasetId([source.headers, source.rows])
      if (token === generation.current && request === pending.current[i])
        setFiles((prev) => ({ ...(prev[0]?.sample ? {} : prev), [i]: source }))
    } catch {
      if (token === generation.current && request === pending.current[i])
        warn(
          'Could not read that file. Check for a header and data rows in a CSV or XLSX. Previous files are unchanged.',
        )
    }
  }
  const { results, message } = useMemo<{
    results: Vendor[]
    message?: string
  }>(() => {
    let cents = 0
    try {
      cents = parseAmountToCents(preset === 'custom' ? custom : preset)
    } catch {}
    if (cents <= 0)
      return {
        results: [],
        message:
          'Enter a positive USD threshold with up to two decimal places.',
      }
    const payments = files[single ? 2 : 1],
      directory = single ? undefined : files[0]
    if (!payments || (!single && !directory)) return { results: [] }
    if (
      [payments, directory].some(
        (f) => f && f.mapping.tin && f.mapping.tin === f.mapping.amount,
      )
    )
      return {
        results: [],
        message: 'Use separate columns for payments and tax IDs.',
      }
    if (
      !payments.mapping.name ||
      !payments.mapping.amount ||
      (directory && !directory.mapping.name)
    )
      return {
        results: [],
        message:
          'Map Vendor Name in each file and Payment Amount in your payments data.',
      }
    if (
      payments.rows.some(
        (row) =>
          !row[payments.mapping.name]?.trim() ||
          !row[payments.mapping.amount]?.trim(),
      )
    )
      return {
        results: [],
        message:
          'Some payments lack a name or amount. Check mapping and remove blank or subtotal rows.',
      }
    try {
      return { results: analyze(payments, directory, cents) }
    } catch {
      return {
        results: [],
        message:
          'Check the amount column for invalid USD amounts or extra report headings.',
      }
    }
  }, [files, single, custom, preset])
  const rows = results.filter(
    (v) =>
      (!filter || v.status === filter) &&
      [v.name, v.email, v.normalizedKey].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  )
  const { status, mail } = exportPlan(rows,FREE_EXPORT_LIMIT,!!access)
  const [confirmation, setConfirmation] = useState('')
  useEffect(() => setConfirmation(''), [results, query, filter])
  async function downloadCsv(kind: 'status' | 'mail') {
    if (access && !(await verifyForExport(access))) {
      setConfirmation('Download stopped. Verify your purchase and workspace before exporting.')
      return
    }
    const report = kind === 'status'
    const { included, total, omitted } = report ? status : mail
    const name = 'w9-' + kind
    download(name, report ? buildStatusReportCsv(rows,{full:!!access}) : buildMailMergeCsv(rows,{full:!!access}))
    setConfirmation(
      `Downloaded ${name}.csv: ${included.length} of ${total} ${total === 1 ? 'vendor' : 'vendors'} exported, ${omitted} omitted.` +
        (report && omitted ? ' Vendors requiring action were prioritized.' : ''),
    )
  }
  const loaded = Object.keys(files).length > 0
  return (
    <>
      {process.env.NEXT_PUBLIC_BILLING_SANDBOX && chooseWorkspace && !access && (
        <p role="alert">Dataset changed. <a href="#billing-account">Choose or activate another workspace</a> for full exports. If all slots are used, you’ll need another purchase.</p>
      )}
      {process.env.NEXT_PUBLIC_BILLING_SANDBOX && access && <div role="status" style={{padding:12,background:"#e8f7ee",color:"#153e29"}}>Sandbox · {access.sku} active · all filtered rows · {access.sku==="accountant"?"multiple clients":"one business"}</div>}
      <section className="panel import">
        <div className="bar">
          <h2>
            <UploadCloud />
            Import files
          </h2>
          <div className="actions">
            {loaded && (
              <button onClick={clear}>
                <RotateCcw />
                Reset
              </button>
            )}
            <button className="primary" onClick={sample}>
              <Database />
              Load Sample Dataset
            </button>
          </div>
        </div>
        <div className="tabs">
          {[
            'Two Files: Vendor Directory + Payments',
            'Single Combined File',
          ].map((s, i) => (
            <button
              key={s}
              aria-pressed={single === !!i}
              onClick={() => {
                if (single !== !!i) {
                  clear()
                  setSingle(!!i)
                }
              }}
            >
              {i ? <FileSpreadsheet /> : <Files />}
              {s}
            </button>
          ))}
        </div>
        <div className="drops">
          {indices.map((i) => (
            <Drop
              key={i}
              index={i}
              source={files[i]}
              onFile={(file) => load(i, file)}
            />
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="threshold">
          <strong>Reporting threshold</strong>
          <div className="tabs">
            {['600', '2000', 'custom'].map((p, i) => (
              <button
                key={p}
                aria-pressed={preset === p}
                onClick={() => setPreset(p)}
              >
                {['$600', '$2,000', 'Custom'][i]}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <input
              aria-label="Custom threshold"
              type="number"
              step=".01"
              min=".01"
              placeholder="USD"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          )}
          <small>
            <Info size={15} />
            Not tax or legal advice
          </small>
        </div>
        <details className="mapping">
          <summary>
            <SlidersHorizontal />
            Column mapping{' '}
            <small>
              {loaded
                ? 'Review auto-detected columns'
                : 'Auto-detected after import'}
            </small>
            <ChevronDown />
          </summary>
          {!loaded && (
            <p>Import a file to match its headers to vendor fields.</p>
          )}
          {indices.map((i) => {
            const f = files[i]
            return (
              f && (
                <fieldset key={i}>
                  <legend>{displayText(f.file)}</legend>
                  {fields[i].map((k) => (
                    <label key={k}>
                      {labels[k]}
                      <select
                        value={f.mapping[k]}
                        onChange={(e) =>
                          setFiles({
                            ...files,
                            [i]: {
                              ...f,
                              mapping: { ...f.mapping, [k]: e.target.value },
                            },
                          })
                        }
                      >
                        <option value="">Not mapped</option>
                        {f.headers.map((h) => (
                          <option key={h} value={h}>
                            {displayText(h)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </fieldset>
              )
            )
          })}
        </details>
        {message && <p role="alert">{message}</p>}
      </section>
      <div className="bar overview">
        <h2>Readiness overview</h2>
        <small>{results.length} vendors</small>
      </div>
      <div className="metrics">
        {statuses.map((s, i) => {
          const Icon = icons[i]
          return (
            <button
              className={'tone' + i}
              key={s}
              aria-pressed={filter === s}
              onClick={() => select(filter === s ? '' : s)}
            >
              <Icon />
              <b>{results.filter((v) => v.status === s).length}</b>
              <span>{titles[i]}</span>
            </button>
          )
        })}
      </div>
      <section className="panel results">
        <div className="bar">
          <h2>Vendor results</h2>
          {filter && (
            <button onClick={() => select('')}>
              {filter}
              <X />
            </button>
          )}
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Search vendors"
              aria-label="Search vendors"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        {rows.length ? (
          <table>
            <thead>
              <tr>
                {[
                  'Vendor name',
                  'Total paid',
                  'Status',
                  'Missing items',
                  'Masked TIN',
                  'Recommended action',
                  'Follow-up',
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((v, i) => (
                <tr key={i}>
                  <td>
                    <strong>{v.name}</strong>
                    {v.duplicateWarning && (
                      <small className="duplicate">{v.duplicateWarning}</small>
                    )}
                  </td>
                  <td>
                    {usd.format(v.totalPaidCents / 100)}
                    <small>
                      {v.paymentCount} payment{v.paymentCount !== 1 ? 's' : ''}
                    </small>
                  </td>
                  <td>
                    <span className={'pill tone' + statuses.indexOf(v.status)}>
                      {v.status}
                    </span>
                  </td>
                  <td>{v.missingItems.join(', ') || 'None'}</td>
                  <td>{v.maskedTin}</td>
                  <td>{v.recommendedAction}</td>
                  <td>
                    {followUp(v) ? (
                      <button
                        onClick={() => {
                          preview(v)
                          dialog.current?.showModal()
                        }}
                      >
                        <Mail />
                        Copy Chase Email
                      </button>
                    ) : (
                      'None'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">
            <Table2 />
            {results.length
              ? 'No vendors match your filters.'
              : 'Import your files or load the sample dataset to see vendor results.'}
          </div>
        )}
        <div className="exports">
          {status.omitted > 0 && (
            <p className="export-notice">
              Free status report exports {status.included.length} of {status.total}{' '}
              vendors ({status.omitted} omitted). Vendors requiring action come first.
              {mail.omitted > 0 &&
                ` Mail merge exports ${mail.included.length} of ${mail.total} follow-up vendors (${mail.omitted} omitted).`}
            </p>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={!rows.length}
              onClick={() => downloadCsv('status')}
            >
              <ArrowDownToLine />
              Download Status Report CSV
            </button>
            <button
              disabled={!mail.total}
              onClick={() => downloadCsv('mail')}
            >
              <ArrowDownToLine />
              Download Mail Merge CSV
            </button>
          </div>
          <div role="status">{confirmation}</div>
          <small>
            Exports use the current filters. Free exports include up to{' '}
            {FREE_EXPORT_LIMIT} vendors per file. Individual email copies are
            always free. Paid plans · One-time payment · 12 months of access
          </small>
          {status.omitted > 0 && (
            <p>
              <a href="/pricing/">Compare export limits and planned season passes</a>.
            </p>
          )}
        </div>
      </section>
      <dialog ref={dialog}>
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {email && (
          <Email key={email.normalizedKey} {...buildChaseEmail(email)} />
        )}
      </dialog>
    </>
  )
}
