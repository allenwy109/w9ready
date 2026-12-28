import { howTo } from '../geo'
import { seo, guides } from '../site'
import { JsonLd, Questions, Guide, Mapping } from '../guide'
const title = 'QuickBooks 1099 and W-9 checklist'
const lead =
  'Reconcile your vendor list with actual payments from QuickBooks Online or Desktop before requesting missing forms.'
const path = guides[0][1]
export const metadata = seo(path, title + ' | W9Ready', lead)
export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <h2>Export two reports from QuickBooks Online</h2>
      <ol>
        <li>
          Go to Reports &gt; Standard reports &gt; Vendors and payables &gt;
          Vendor Contact List. You can also search Reports for the title.
          Customize the columns to include vendor name, email and available tax
          details. Run the report and choose Export to Excel.
        </li>
        <li>
          Open Reports &gt; Standard reports &gt; Expenses and vendors &gt;
          Transaction List by Vendor. Set a custom date range from January 1
          through December 31 of the year under review. Include the vendor,
          transaction type, amount and payment method where available.
        </li>
        <li>
          Run and export to Excel. Keep checks, paid expenses and bill payments.
          Remove unpaid bills, headings and subtotals. Fill down grouped vendor
          names. Use positive payment amounts and negative refunds.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'Export two reports from QuickBooks Online',
          steps: [
            'Go to Reports > Standard reports > Vendors and payables > Vendor Contact List. You can also search Reports for the title. Customize the columns to include vendor name, email and available tax details. Run the report and choose Export to Excel.',
            'Open Reports > Standard reports > Expenses and vendors > Transaction List by Vendor. Set a custom date range from January 1 through December 31 of the year under review. Include the vendor, transaction type, amount and payment method where available.',
            'Run and export to Excel. Keep checks, paid expenses and bill payments. Remove unpaid bills, headings and subtotals. Fill down grouped vendor names. Use positive payment amounts and negative refunds.',
          ],
        })}
      />
      <h2>Using QuickBooks Desktop</h2>
      <p>
        Choose Reports &gt; List &gt; Vendor Contact List. Then open Reports
        &gt; Vendors &amp; Payables &gt; Transaction List by Vendor. Use
        Customize Report to set dates, filters and columns. For each report
        choose Excel &gt; Create New Worksheet and save a separate XLSX file
        with column headers on row one.
      </p>
      <Mapping
        system="QuickBooks"
        values={[
          'Vendor / Name',
          'Main Email',
          'Amount (paid rows only)',
          'Payment Method',
          'Signed form log',
          'Tax ID',
          'Entity Type or your own column',
        ]}
      />
      <h2>Check what the 1099 report missed</h2>
      <p>
        Open the vendor profile and edit it to check the Track payments for 1099
        checkbox. An unchecked box can hide a vendor from 1099 reports. A
        checked box alone does not prove you hold a signed form.
      </p>
      <p>
        Separate credit card payments from checks and ACH. A mixed vendor stays
        in the review queue unless the entity qualifies for the corporate flag.
        Compare the total with the{' '}
        <a href="https://quickbooks.intuit.com/learn-support/en-us/help-article/payroll/understand-contractors-need-1099s/L9Wqjtfif_US_en_US">
          QuickBooks 1099 reports
        </a>{' '}
        and review{' '}
        <a href="https://www.irs.gov/instructions/i1099mec">IRS instructions</a>{' '}
        for exceptions before filing.
      </p>
      <Questions
        items={[
          [
            'Does Track payments for 1099 confirm a signed W-9?',
            'No. Compare the vendor profile with your signed form log before marking W-9 On File.',
          ],
        ]}
      />
    </Guide>
  )
}
