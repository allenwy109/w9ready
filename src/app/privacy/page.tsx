import { seo, contact } from '../site'
import { breadcrumb } from '../geo'
import { JsonLd } from '../guide'
const title = 'Your files stay in your browser'
const path = '/privacy/'
export const metadata = seo(
  path,
  'Privacy | W9Ready',
  'Learn how W9Ready reads files locally, masks tax IDs and keeps vendor records in browser memory.',
)
export default function Page() {
  return (
    <article>
      <span className="privacy">Privacy</span>
      <h1>{title}</h1>
      <JsonLd data={breadcrumb(path, title)} />
      <p className="lead">
        W9Ready runs as a static site. Your browser reads the spreadsheet and
        performs every check on your device. No server receives your uploaded
        files.
      </p>
      <h2>What stays in memory</h2>
      <p>
        Original cells, including tax IDs, are held in tab memory for column
        mapping. W9Ready never collects, logs, or uploads user files, vendor
        lists, TINs, or workbench form contents.
      </p>
      <h2>Purchases</h2>
      <p>
        For a Single Business purchase, your browser keeps hashes of the
        business and dataset until you clear site data. Billing receives a
        workspace ID derived by hashing the order and business identity.
        To restore access, use the same payer identifier. Without one, use
        the original vendor directory or reload the original files.
      </p>
      <h2>Site analytics</h2>
      <p>
        W9Ready uses cookieless Cloudflare edge performance and aggregate
        pageview analytics. The host serves site files and may log ordinary page
        requests.
      </p>
      <h2>What appears in results</h2>
      <p>
        A format check looks for nine digits and rejects repeated digits. It
        cannot verify identity or IRS records. The results and status report
        show at most four trailing TIN digits. The mail merge excludes the tax
        ID field entirely.
      </p>
      <h2>What you control</h2>
      <p>
        Reset or reload the workbench to clear the current review. Downloads and
        clipboard copies remain under your control. Protect exported files and
        share them only with authorized recipients. Opening an email link
        launches your own mail app.
      </p>
      <p>
        Privacy questions? Contact <a href={'mailto:' + contact}>{contact}</a>{' '}
        without attaching tax documents or tax IDs.
      </p>
      <p>
        <small>Not tax or legal advice.</small>
      </p>
      <section>
        <h2>Optional HQ analytics</h2>
        <p>Your browser saves your choice in localStorage. If you opt in, Aiotfy HQ receives usage events at events.aiotfy.com/v1/events with a random visitor ID valid for up to 30 days in localStorage, a session ID, channel and campaign code. Optional feedback sends only the product, a submission ID, topic, rating and reason to events.aiotfy.com/v1/feedback. Neither request includes filenames or file contents. To withdraw, select HQ analytics · change and then No thanks. Do Not Track and Global Privacy Control block both requests.</p>
      </section>
    </article>
  )
}
