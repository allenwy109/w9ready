export function Guide({
  title,
  lead,
  children,
}: {
  title: string
  lead: string
  children: React.ReactNode
}) {
  return (
    <article>
      <span className="privacy">W9Ready guides</span>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      {children}
      <p>
        <small>
          Not tax or legal advice. Verify the reporting year and exceptions with
          your tax professional.
        </small>
      </p>
      <a href="/" className="primary">
        Open the readiness checker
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
      <table>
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
      </table>
      <p>
        Open Column mapping after import. Leave unavailable fields unmapped. Use
        a separate Yes or No column based on your signed forms. Keep tax IDs as
        text to preserve leading zeros.
      </p>
    </>
  )
}
