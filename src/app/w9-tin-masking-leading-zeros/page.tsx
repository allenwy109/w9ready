import { tinGuide } from '../geo'
import { Guide, Questions, Steps, Troubleshooting } from '../guide'
import { seo } from '../site'

const path = tinGuide[1]
const title = 'How to preserve leading zeros in W-9 TINs and read masked results'
const lead =
  'Format the TIN column as text before entering tax IDs or importing a CSV into a spreadsheet. This keeps leading zeros in place. W9Ready shows only the last four digits of an accepted TIN in vendor results and status reports. Other entries show Missing or Invalid format.'
export const metadata = seo(path, title + ' | W9Ready', lead)

export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <Steps
        workflow={{
          name: 'How to prepare and check a TIN column',
          steps: [
            'Set the tax ID column to text before you paste values into the vendor directory or combined file.',
            'Compare any short entry with the signed W-9. Reenter the confirmed digits in the text column and save the file as CSV or XLSX.',
            'Import the file into W9Ready. Open Column mapping and select the tax ID column for TIN / EIN / SSN.',
            'Check the masked value in Vendor results. In the status report, compare Masked TIN with TIN Status.',
          ],
        }}
      />
      <h2>What masking looks like in the sample data</h2>
      <p>
        Choose Load Sample Dataset and find Acme Design LLC. Its masked TIN
        reads **-***2014. Harbor Studio shows Invalid format because its entry
        has eight digits. The mask alone cannot tell you whether the original
        value started with a zero.
      </p>
      <Troubleshooting
        rows={[
          [
            'A TIN has only eight digits',
            'A spreadsheet may have dropped a leading zero.',
            'Check the original form before adding any digit. Changing the cell format alone cannot restore a lost zero.',
          ],
          [
            'Every TIN shows Missing',
            'The tax ID column may be unmapped or blank.',
            'Check the selected header and the values beneath it in the vendor directory or combined file.',
          ],
          [
            'Nine digits show Invalid format',
            'All digits may be identical, or the entry may include periods.',
            'Compare the entry with the W-9. The format check ignores spaces and hyphens.',
          ],
        ]}
      />
      <Questions
        items={[
          [
            'Does a masked TIN confirm the vendor’s identity?',
            'No. W9Ready checks the format. It cannot confirm that the tax ID belongs to the named vendor.',
          ],
          [
            'Can I recover a leading zero from the status report?',
            'No. The report shows only the final four digits of an accepted TIN. Use the signed W-9 to correct the source file.',
          ],
          [
            'Which file should contain the TIN in two-file mode?',
            'Put the TIN in the vendor directory. W9Ready reads the vendor name, amount and payment method from the payment ledger.',
          ],
          [
            'Why does a vendor with an invalid TIN show Missing W-9?',
            'W9Ready checks W-9 On File before assigning Missing/Invalid TIN Format. Review both the signed form and the tax ID entry.',
          ],
        ]}
      />
    </Guide>
  )
}
