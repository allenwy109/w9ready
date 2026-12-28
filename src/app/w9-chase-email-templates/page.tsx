import { howTo } from '../geo'
import { seo, guides } from '../site'
import { JsonLd, Questions, Guide } from '../guide'
import Templates from './templates'
const title = 'W-9 chase email templates'
const lead =
  'Choose a message and replace the bracketed fields before sending. Agree on a secure document exchange method first.'
const path = guides[2][1]
export const metadata = seo(path, title + ' | W9Ready', lead)
export default function Page() {
  return (
    <Guide path={path} title={title} lead={lead}>
      <Templates />
      <h2>Prepare a mail merge</h2>
      <p>
        Choose Download Mail Merge CSV in the workbench. Check the recipients,
        especially blank addresses for unmatched payees. Rename Personalized
        Body to Body and Custom Subject to Subject. Group by subject when your
        mail tool needs a shared subject line.
      </p>
      <p>
        Use only the merge file with your approved mail service. Sharing it
        moves names, addresses and messages outside W9Ready. Send a test to
        yourself first and inspect line breaks.
      </p>
      <h3>Gmail</h3>
      <ol>
        <li>
          Import the CSV into the first tab of Google Sheets. In an eligible
          Gmail account, compose a message and turn on{' '}
          <a href="https://support.google.com/mail/answer/12921167">
            mail merge
          </a>
          .
        </li>
        <li>
          Choose Add from a spreadsheet, select the sheet and map Email. Enter a
          shared subject, type @ and select Body. Review the recipients before
          sending.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'Gmail',
          steps: [
            'Import the CSV into the first tab of Google Sheets. In an eligible Gmail account, compose a message and turn on mail merge.',
            'Choose Add from a spreadsheet, select the sheet and map Email. Enter a shared subject, type @ and select Body. Review the recipients before sending.',
          ],
        })}
      />
      <h3>Outlook and Word</h3>
      <ol>
        <li>
          Open the CSV in Excel and save as XLSX. In Word select Mailings &gt;
          Start Mail Merge &gt; E-mail Messages. Choose Select Recipients &gt;
          Use an Existing List.
        </li>
        <li>
          Select the workbook, insert the Body merge field and preview each
          record. With classic Outlook configured, choose Finish &amp; Merge
          &gt; Send E-mail Messages. Select Email for To and enter the shared
          subject.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'Outlook and Word',
          steps: [
            'Open the CSV in Excel and save as XLSX. In Word select Mailings > Start Mail Merge > E-mail Messages. Choose Select Recipients > Use an Existing List.',
            'Select the workbook, insert the Body merge field and preview each record. With classic Outlook configured, choose Finish & Merge > Send E-mail Messages. Select Email for To and enter the shared subject.',
          ],
        })}
      />
      <h3>YAMM</h3>
      <ol>
        <li>
          Import into Sheets and create a Gmail draft with a shared subject and{' '}
          <code>{'{{Body}}'}</code> in the message.
        </li>
        <li>
          In Sheets, open Extensions &gt; Yet Another Mail Merge &gt; Start Mail
          Merge. Select the draft and Email column, test and send.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'YAMM',
          steps: [
            'Import into Sheets and create a Gmail draft with a shared subject and {{Body}} in the message.',
            'In Sheets, open Extensions > Yet Another Mail Merge > Start Mail Merge. Select the draft and Email column, test and send.',
          ],
        })}
      />
      <h3>GMass</h3>
      <ol>
        <li>
          Connect the imported Google Sheet from GMass in Gmail and select the
          recipient column.
        </li>
        <li>
          Use <code>{'{Subject}'}</code> and <code>{'{Body}'}</code> in their
          corresponding fields. Preview a personalized message and send with
          GMass.
        </li>
      </ol>
      <JsonLd
        data={howTo({
          name: 'GMass',
          steps: [
            'Connect the imported Google Sheet from GMass in Gmail and select the recipient column.',
            'Use {Subject} and {Body} in their corresponding fields. Preview a personalized message and send with GMass.',
          ],
        })}
      />
      <Questions
        items={[
          [
            'Should I ask for a tax ID by email?',
            'Ask the vendor to return the signed form through your agreed secure channel. Keep tax IDs out of email replies.',
          ],
        ]}
      />
    </Guide>
  )
}
