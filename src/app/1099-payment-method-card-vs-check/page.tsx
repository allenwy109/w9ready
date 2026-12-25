import { guides, seo } from '../site'
import { Guide, Questions, ScrollTable, Steps } from '../guide'

const path = guides[5][1]
const title =
  'Separating Card Payments from Checks and ACH in a 1099 Vendor Review'
const lead =
  'Separate card payments from checks and ACH before you review vendors, because the payment method affects how a payment is reported. W9Ready reads the payment method column and can mark a vendor as Likely Exempt (Corp/Card) for review.'
export const metadata = seo(path, title + ' | W9Ready', lead)

const rows = [
  [
    'Check / ACH / Wire',
    'These methods do not trigger the card flag. A corporate classification can still trigger Likely Exempt (Corp/Card).',
    'Compare the bank entries with the vendor total.',
  ],
  [
    'Credit Card / Third-Party Payment Card',
    'If all payments use recognized methods such as Credit Card or PayPal and the total meets your threshold, W9Ready marks Likely Exempt (Corp/Card).',
    'Verify the channel for each transaction against the account statement.',
  ],
  [
    'Mixed Payment Methods',
    'A check or ACH payment alongside a card payment keeps the vendor in the usual review unless another flag applies.',
    'Filter the source spreadsheet by vendor and compare the totals for each method.',
  ],
]

export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <h2>How payment channels affect the review</h2>
      <ScrollTable>
        <thead>
          <tr>
            <th>Payment channel</th>
            <th>W9Ready review flag</th>
            <th>What to check</th>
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
          name: 'How to check payment methods',
          steps: [
            'Map the Payment Method column when you import.',
            'Filter vendors with mixed methods and review each one.',
            'In QuickBooks, check whether Track payments for 1099 is ticked. A ticked box does not prove you hold a signed W-9.',
            'In Xero, confirm card payments from the underlying account when Source only says Spend Money.',
            'Ask your tax professional about exceptions for the reporting year.',
          ],
        }}
      />
      <Questions
        items={[
          [
            'Does W9Ready subtract card payments from a mixed total?',
            'No. W9Ready adds all payment rows for the vendor. Separate the channels in your payment list to review the amounts.',
          ],
          [
            'What if the payment method is blank?',
            'A blank method prevents the all-card flag. Check the underlying account, update the payment list and import it again.',
          ],
        ]}
      />
    </Guide>
  )
}
