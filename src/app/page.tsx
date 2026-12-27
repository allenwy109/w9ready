import { seo } from './site'
import { homeFAQs, homeWorkflow, software } from './geo'
import { JsonLd, Steps, Questions, RelatedGuides } from './guide'
import Workbench from './workbench'
import Walkthrough from './walkthrough'
import { LockKeyhole } from 'lucide-react'
export const metadata = seo(
  '/',
  'W9Ready | W-9 & 1099 Readiness Checker',
  'Check vendor payments, flag missing W-9s and invalid TIN formats, and prepare follow-up emails locally in your browser.',
)
export default function Home() {
  return (
    <div className="wrap">
      <div className="hero">
        <div>
          <span className="privacy">
            <LockKeyhole size={14} />
            Files never leave your browser
          </span>
          <h1>W-9 readiness checker</h1>
          <p>
            Match vendor records with payments, spot missing W-9s, and
            <br className="wide" /> prepare follow-up emails before 1099 season.
          </p>
        </div>
        <img src="/paperwork.svg" width="345" height="190" alt="" />
      </div>
      <Workbench />
      <article className="home-guide">
        <JsonLd data={software} />
        <Steps workflow={homeWorkflow} />
        <Walkthrough />
        <RelatedGuides />
        <Questions items={homeFAQs} />
        <p>
          <small>
            For vendor onboarding and AP workflow preparation only. Not tax or
            legal advice.
          </small>
        </p>
      </article>
    </div>
  )
}
