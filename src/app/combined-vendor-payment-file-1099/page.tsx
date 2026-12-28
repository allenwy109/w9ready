import { combinedGuide } from '../geo'
import { Guide, Questions, Steps, Troubleshooting } from '../guide'
import { seo } from '../site'

const path = combinedGuide[1]
const title = 'Should you use one combined file or two files for 1099 review?'
const lead =
  'Use two files to find payments missing a match in your vendor directory. W9Ready compares payee names in the payment ledger with names in the directory. Choose Single Combined File when each payment row already includes vendor details. Each payee with its own named row counts as a vendor record.'
export const metadata = seo(path, title + ' | W9Ready', lead)

export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <Steps
        workflow={{
          name: 'How to check payments against vendor records',
          steps: [
            'Keep one row per payment and fill in the payee name on every row. Remove subtotals before saving as CSV or XLSX.',
            'Choose Two Files for a separate Vendor Directory and Annual Payments ledger. Choose Single Combined File for one sheet containing both sets of columns.',
            'Open Column mapping. Check Vendor Name in each file and Payment Amount in the payment data. Map W-9 On File and TIN / EIN / SSN where you keep vendor details.',
            'Review Unmatched Payee and Possible duplicate entries. Confirm the legal name against the signed W-9 before correcting the source files and importing again.',
          ],
        }}
      />
      <h2>Why the same payee can get a different status</h2>
      <p>
        In the sample data, Delta Research appears only in Annual Payments.
        With the default threshold, it shows Unmatched Payee. Import that
        ledger alone as a combined file and the same row supplies the vendor
        name. Delta Research now shows Missing W-9 because the ledger has no
        W-9 On File column.
      </p>
      <Troubleshooting
        rows={[
          [
            'A known vendor shows Unmatched Payee',
            'The ledger may use a trade name or omit a legal suffix.',
            'Compare the mapped names in both files. Confirm the business name with the vendor before merging records.',
          ],
          [
            'No unmatched payees appear in a combined file',
            'Each named payee already counts as a vendor.',
            'Use two files to check the ledger against an independent vendor list.',
          ],
          [
            'A payment is missing from the vendor total',
            'The row may have a blank vendor name.',
            'Fill in the confirmed name on each payment row and check the Payment Amount mapping.',
          ],
        ]}
      />
      <Questions
        items={[
          [
            'Can I put the directory and ledger on separate tabs in one workbook?',
            'W9Ready reads the first nonempty worksheet. Save the tabs as separate files or combine the columns on one sheet.',
          ],
          [
            'Can the same vendor appear on several payment rows?',
            'Yes. W9Ready adds the amounts for rows with the same normalized vendor name. Leave out summary rows to avoid counting payments twice.',
          ],
          [
            'Will Acme Design match Acme Design LLC?',
            'The names stay separate. W9Ready flags both as possible duplicates so you can check the legal suffix.',
          ],
          [
            'Can a payee missing from the directory show Below Threshold?',
            'Yes. W9Ready checks the payment total first. Look for Vendor directory record in Missing Items to find a missing match.',
          ],
        ]}
      />
    </Guide>
  )
}
