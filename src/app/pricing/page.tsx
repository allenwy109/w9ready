import { seo, contact } from '../site'
import { breadcrumb } from '../geo'
import { JsonLd, ScrollTable } from '../guide'
const title = 'Start with a free review'
const path = '/pricing/'
export const metadata = seo(
  path,
  'Pricing | W9Ready',
  'Compare free local W-9 checks with planned Single Business and Accountant Multi-Client season passes.',
)
export default function Page() {
  return (
    <article>
      <span className="privacy">Pricing</span>
      <h1>{title}</h1>
      <JsonLd data={breadcrumb(path, title)} />
      <p className="lead">
        Check every vendor and copy individual emails for free. The sample fits
        within the free export limit.
      </p>
      <div className="plans">
        <section>
          <b>$0</b>Free Starter
        </section>
        <section>
          <b>$19</b>Single Business Season Pass
        </section>
        <section>
          <b>$39</b>Accountant Multi-Client Pass
        </section>
      </div>
      <h2>Compare plans</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>Feature</th>
            <th>Free</th>
            <th>Business</th>
            <th>Accountant</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Local CSV and XLSX checks</td>
            <td>Yes</td>
            <td>Yes</td>
            <td>Yes</td>
          </tr>
          <tr>
            <td>Individual email copies</td>
            <td>Unlimited</td>
            <td>Unlimited</td>
            <td>Unlimited</td>
          </tr>
          <tr>
            <td>Rows per CSV export</td>
            <td>10</td>
            <td>All</td>
            <td>All</td>
          </tr>
          <tr>
            <td>Intended use</td>
            <td>Starter</td>
            <td>One business</td>
            <td>Multiple clients</td>
          </tr>
          <tr>
            <td>Availability</td>
            <td>Live</td>
            <td>Planned</td>
            <td>Planned</td>
          </tr>
        </tbody>
      </ScrollTable>
      <h2>Season pass early access</h2>
      <p>
        Stripe Live checkout is being configured. Paid features are planned for
        one filing season. The current workbench limits both report and mail
        merge exports to 10 rows per file for everyone.
      </p>
      <a href={'mailto:' + contact}>Early Access via {contact}</a>
      <p>
        <small>Not tax or legal advice.</small>
      </p>
      <a className="primary" href="/">
        Use Free Starter
      </a>
    </article>
  )
}
