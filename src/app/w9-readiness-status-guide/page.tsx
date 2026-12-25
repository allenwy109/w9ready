import { guides, seo } from '../site'
import { Guide, Questions, ScrollTable, Steps } from '../guide'

const path = guides[3][1]
const title =
  'W-9 Readiness Statuses Explained: Missing W-9, Invalid TIN, Unmatched Payee and More'
const lead =
  'W9Ready sorts each vendor into one of six statuses after matching your vendor directory with payment records. The status tells you what to check next. It does not decide whether a form must be filed.'
export const metadata = seo(path, title + ' | W9Ready', lead)

const rows = [
  [
    'Ready',
    'Signed W-9 marked on file and TIN format accepted',
    'Keep the signed form with your records',
  ],
  [
    'Missing W-9',
    'No signed W-9 marked on file',
    'Request the form through your agreed secure channel',
  ],
  [
    'Missing/Invalid TIN Format',
    'TIN missing, or not a nine-digit format',
    'Ask the vendor to review the form',
  ],
  [
    'Unmatched Payee',
    'A payment did not match any vendor in the directory',
    'Confirm the business name used for the payment',
  ],
  [
    'Likely Exempt (Corp/Card)',
    'Classification or payment method suggests a possible exception',
    'Review with your tax professional',
  ],
  [
    'Below Threshold',
    'Total payments fall under the threshold you selected',
    'Confirm the threshold for the reporting year',
  ],
]

export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <h2>What each status means</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>Status</th>
            <th>What W9Ready found</th>
            <th>What to do next</th>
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
          name: 'How to review vendor statuses',
          steps: [
            'Check the reporting threshold and confirm that the payment list covers the year under review.',
            'Select Unmatched Payee and compare each payment name with the vendor directory.',
            'Review Missing W-9 and Missing/Invalid TIN Format against the signed forms you hold.',
            'Check classifications and payment methods for Likely Exempt (Corp/Card) vendors. Review Below Threshold totals for missing payments.',
            'Clear the status filter and download the status report for follow-up.',
          ],
        }}
      />
      <Questions
        items={[
          [
            'Do I need to enter a threshold?',
            'Entering a custom threshold is optional. Keep the default, select another preset or enter a positive USD amount. W9Ready checks totals against your selected threshold before assigning any other status.',
          ],
          [
            'What can I see when a TIN is masked?',
            'The results and status report show only the trailing four digits of an accepted TIN. Missing or invalid values show a note instead. The format check cannot verify the identity of the vendor.',
          ],
        ]}
      />
    </Guide>
  )
}
