import { howTo } from '../geo'
import { seo, guides } from '../site'
import { JsonLd, Questions, Guide, Mapping } from '../guide'
const title = 'Xero 1099 and W-9 tracker'
const lead =
  'Use Xero contacts and bank activity to build a paid-vendor list, then check it against your W-9 records.'
const path = guides[1][1]
export const metadata = seo(path, title + ' | W9Ready', lead)
export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <h2>Start with Contacts</h2>
      <p>
        In Contacts &gt; All contacts, choose Export and download the CSV. Keep
        suppliers paid during the year, including any since archived. If you use
        a dedicated 1099 contact group, compare it with the full list to catch
        new suppliers.
      </p>
      <h2>Choose a payment source</h2>
      <ol>
        <li>
          For bank activity, find Account Transactions in Reports. Select the
          paying accounts and the calendar year. Show Contact, Date, Source and
          the money-out column. Update the report and export to Excel. Exclude
          transfers and unrelated entries.
        </li>
        <li>
          For bills, use Reports &gt; Payable Invoice Summary. Export the report
          to Excel and reconcile paid amounts against payment dates. A December
          bill paid in January can belong to a different review year. Split
          partial payments by date and check direct Spend Money transactions
          separately.
        </li>
        <li>
          Keep one row per payment in USD. Remove titles, blank grouping rows
          and totals. Avoid combining the same bill payment from both reports.
          See{' '}
          <a href="https://central.xero.com/0/article/Export-data-out-of-Xero-US">
            Xero export help
          </a>{' '}
          for available formats.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'Choose a payment source',
          steps: [
            'For bank activity, find Account Transactions in Reports. Select the paying accounts and the calendar year. Show Contact, Date, Source and the money-out column. Update the report and export to Excel. Exclude transfers and unrelated entries.',
            'For bills, use Reports > Payable Invoice Summary. Export the report to Excel and reconcile paid amounts against payment dates. A December bill paid in January can belong to a different review year. Split partial payments by date and check direct Spend Money transactions separately.',
            'Keep one row per payment in USD. Remove titles, blank grouping rows and totals. Avoid combining the same bill payment from both reports. See Xero export help for available formats.',
          ],
        })}
      />
      <Mapping
        system="Xero"
        values={[
          'ContactName / Contact',
          'EmailAddress',
          'Spent or reconciled Amount Paid',
          'Verified payment channel',
          'Your signed form register',
          'TaxNumber',
          'Your classification column',
        ]}
      />
      <h2>Resolve tracking gaps</h2>
      <p>
        Review expense account mappings and contact groups in your 1099 setup. A
        tracking category can describe a department without saying anything
        about a signed W-9. Check renamed contacts and legal suffix warnings
        before merging records. Confirm card payments from the underlying
        account when Source only says Spend Money.
      </p>
      <Questions
        items={[
          [
            'How do I avoid counting a payment twice?',
            'If a bill payment appears in both reports, keep one payment row. Reconcile the amount and date against the bank activity.',
          ],
        ]}
      />
    </Guide>
  )
}
