import { breadcrumb, combinedGuide, tinGuide, faqPage, howTo, type FAQ, type Workflow } from './geo'
import { guides } from './site'

export function JsonLd({ data }: { data: { '@type': string } }) {
  const json = JSON.stringify({ '@context': 'https://schema.org', ...data })
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json.replaceAll('<', '\\u003c') }}
    />
  )
}

export function Steps({ workflow }: { workflow: Workflow }) {
  return (
    <section className="workflow">
      <h2>{workflow.name}</h2>
      <ol>
        {workflow.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <JsonLd data={howTo(workflow)} />
    </section>
  )
}

export function Questions({ items }: { items: FAQ[] }) {
  return (
    <section className="faq">
      <h2>Frequently asked questions</h2>
      {items.map(([question, answer]) => (
        <div key={question}>
          <h3>{question}</h3>
          <p>{answer}</p>
        </div>
      ))}
      <JsonLd data={faqPage(items)} />
    </section>
  )
}

export function RelatedGuides({ current }: { current?: string }) {
  const links = current === tinGuide[1]
    ? [guides[3], guides[0], guides[1]]
    : current === combinedGuide[1]
      ? [guides[4], guides[3], guides[5]]
      : current === guides[3][1]
        ? [...guides, tinGuide]
        : current === guides[4][1]
          ? [...guides, combinedGuide]
          : guides
  return (
    <>
      <h2>Related guides</h2>
      <ul className="related">
        {links
          .filter(([, url]) => url !== current)
          .map(([label, url]) => (
            <li key={url}>
              <a href={url}>{label}</a>
            </li>
          ))}
      </ul>
    </>
  )
}

export function ScrollTable({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="table-hint">Swipe horizontally to view all columns</p>
      <div className="table-scroll" tabIndex={0}>
        <table>{children}</table>
      </div>
    </>
  )
}

export function Guide({
  path,
  title,
  lead,
  children,
}: {
  path: string
  title: string
  lead: string
  children: React.ReactNode
}) {
  return (
    <article>
      <JsonLd data={breadcrumb(path, title)} />
      <span className="privacy">W9Ready guides</span>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      {children}
      <RelatedGuides current={path} />
      <p>
        <small>
          Not tax or legal advice. Verify the reporting year and exceptions with
          your tax professional.
        </small>
      </p>
      <a href="/" className="primary">
        {path === tinGuide[1] || path === combinedGuide[1]
          ? 'Open the W9Ready readiness checker and try sample data'
          : 'Open the readiness checker'}
      </a>
    </article>
  )
}
export function Mapping({
  system,
  values,
}: {
  system: string
  values: string[]
}) {
  return (
    <>
      <h2>Map your columns</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>{system} column</th>
            <th>W9Ready field</th>
          </tr>
        </thead>
        <tbody>
          {[
            'Vendor Name (both files)',
            'Email',
            'Payment Amount',
            'Payment Method',
            'W-9 On File',
            'TIN / EIN / SSN',
            'Tax Classification',
          ].map((k, i) => (
            <tr key={k}>
              <td>{values[i]}</td>
              <td>{k}</td>
            </tr>
          ))}
        </tbody>
      </ScrollTable>
      <p>
        Open Column mapping after import. Leave unavailable fields unmapped. Use
        a separate Yes or No column based on your signed forms. Keep tax IDs as
        text to preserve leading zeros.
      </p>
    </>
  )
}

export function Troubleshooting({ rows }: { rows: [string, string, string][] }) {
  return (
    <>
      <h2>Troubleshooting</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>Symptom</th>
            <th>Likely cause</th>
            <th>What to check or fix</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([symptom, cause, fix]) => (
            <tr key={symptom}>
              <td>{symptom}</td>
              <td>{cause}</td>
              <td>{fix}</td>
            </tr>
          ))}
        </tbody>
      </ScrollTable>
    </>
  )
}
