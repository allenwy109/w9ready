import BillingAccount from "./BillingAccount";
import '@fontsource-variable/inter/index.css'
import './globals.css'
import { contact } from './site'
import Header from './header'
export const metadata = {
  icons: { icon: '/favicon.svg', apple: '/favicon.svg' },
}
import HqControls, {RelatedTool} from "./HqControls";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
        <RelatedTool /><HqControls />
        <footer>
          <div className="wrap">
            <span>
              <b>W9Ready</b> by Aiotfy
            </span>
            <a href={'mailto:' + contact}>{contact}</a>
            <div className="sites">
              <a href="https://localledger.aiotfy.com">LocalLedger</a>
              <a href="https://tonefolio.aiotfy.com">Tonefolio</a>
              <a href="https://kitpick.aiotfy.com">KitPick</a>
              <a href="https://memorialcard.aiotfy.com">MemorialCard</a>
              <a href="https://stocklabel.aiotfy.com">StockLabel</a>
              <a href="https://depositproof.aiotfy.com">DepositProof</a>
              <a href="https://redact.aiotfy.com">RedactLocal</a>
              <a href="https://visatimeline.aiotfy.com">VisaTimeline</a>
              <a href="https://bundleindex.aiotfy.com">BundleIndex</a>
              <a href="https://briefdeck.aiotfy.com">BriefDeck</a>
              <a href="https://seatpatch.aiotfy.com">SeatPatch</a>
              <a href="https://sutravedic.com">Sutra Vedic</a>
            </div>
          </div>
        </footer>
      <BillingAccount product="w9ready" origin="https://w9ready.aiotfy.com" />
      </body>
    </html>
  )
}
