import { guides, seo } from '../site'
import { Guide, Questions, ScrollTable, Steps } from '../guide'

const path = guides[4][1]
const title =
  'Matching Vendor Names Across Payment and W-9 Records Before 1099 Filing'
const lead =
  'W9Ready matches vendor names after normalizing capitalization, extra spaces and punctuation, so "ACME Design, LLC." and "Acme Design LLC" group together. A name that differs by a legal suffix, such as "Acme Design", is flagged as a possible duplicate for you to check.'
export const metadata = seo(path, title + ' | W9Ready', lead)

const rows = [
  [
    'ACME Design, LLC. and Acme Design LLC',
    'The payment matches the directory entry after normalization.',
    'Both rows contribute to one vendor total.',
  ],
  [
    'Acme Design LLC and Acme Design',
    'The names stay separate. Both show a Possible duplicate warning.',
    'The legal suffix still matters. Compare both rows before combining records.',
  ],
  [
    'North Studio appears only in payments',
    'Without a directory match, North Studio can appear as Unmatched Payee.',
    'A payee that already has its own row is checked as a vendor record rather than as an unmatched payee.',
  ],
]

export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <h2>How names match in each import mode</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>Names in the records</th>
            <th>Two files</th>
            <th>Single combined file</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((value) => (
                <td key={value}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </ScrollTable>
      <Steps
        workflow={{
          name: 'How to reconcile vendor names',
          steps: [
            'Export the vendor directory and the payment list for the calendar year under review.',
            'Keep vendor names as recorded. Do not delete suffixes before import.',
            'Review every Possible duplicate warning and decide whether the rows are the same legal entity.',
            'Check Unmatched Payee rows for renamed contacts or payments recorded under a trade name.',
            'Keep tax IDs as text so leading zeros stay in place.',
          ],
        }}
      />
      <Questions
        items={[
          [
            'Should I merge every possible duplicate?',
            'No. Check the signed W-9 and your vendor records before combining totals. Two businesses can share a name stem.',
          ],
          [
            'What if the payment uses a trade name?',
            'Compare the invoice with the vendor record and confirm the legal name with the vendor. Correct the source records and import them again.',
          ],
        ]}
      />
    </Guide>
  )
}
