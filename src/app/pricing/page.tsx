import { FREE_EXPORT_LIMIT } from '../../lib/export'
import { liveApi } from '../../lib/billingOrigin.mjs'
import { seo, contact } from '../site'
import { breadcrumb } from '../geo'
import { JsonLd, ScrollTable } from '../guide'
const live = process.env.NEXT_PUBLIC_BILLING_ORIGIN === liveApi
const title = 'Start with a free review'
const path = '/pricing/'
export const metadata = seo(
  path,
  'Pricing | W9Ready',
  live
    ? 'Compare free W-9 checks with Single Business and Accountant Multi-Client passes for full CSV exports.'
    : 'Compare free local W-9 checks with planned Single Business and Accountant Multi-Client season passes.',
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
          <b>{live ? 'US$19.00' : '$19'}</b>Single Business Season Pass
          {live && <>
            <p>One-time payment · 12 months of access · 1 workspace</p>
            <a className="primary" href="#billing-account">Buy Single Business</a>
          </>}
        </section>
        <section>
          <b>{live ? 'US$39.00' : '$39'}</b>Accountant Multi-Client Pass
          {live && <>
            <p>One-time payment · 12 months of access · Unlimited workspaces</p>
            <a className="primary" href="#billing-account">Buy Accountant</a>
          </>}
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
            <td>{FREE_EXPORT_LIMIT}</td>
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
            <td>{live ? 'Live' : 'Planned'}</td>
            <td>{live ? 'Live' : 'Planned'}</td>
          </tr>
        </tbody>
      </ScrollTable>
      {live ? (
        <>
          <h2>Full CSV exports</h2>
          <p>
            Free Starter exports up to {FREE_EXPORT_LIMIT} vendors per file.
            Both passes export all filtered rows in the status report and all
            filtered vendors needing follow-up in the mail merge file.
          </p>
          <p>Verify your email, then select your pass to check out. Applicable taxes are added at checkout.</p>
        </>
      ) : (
        <>
          <h2>Season pass early access</h2>
          <p>
            Stripe Live checkout is being configured. Paid features are planned for
            one filing season. The current workbench limits both report and mail
            merge exports to {FREE_EXPORT_LIMIT} rows per file for everyone.
          </p>
          <a href={'mailto:' + contact}>Early Access via {contact}</a>
        </>
      )}
      <p>
        <small>Not tax or legal advice.</small>
      </p>
      <a className="primary" href="/">
        Use Free Starter
      </a>
    </article>
  )
}
