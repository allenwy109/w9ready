import '@fontsource-variable/inter/index.css'
import './globals.css'
import { contact } from './site'
import Header from './header'
export const metadata = { icons: { icon: '/favicon.svg', apple: '/favicon.svg' } }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
        <footer>
          <div className="wrap">
            <span>
              <b>W9Ready</b> by Aiotfy
            </span>
            <a href={'mailto:' + contact}>{contact}</a>
            <a href="https://localledger.aiotfy.com">LocalLedger</a>
            <a href="https://tonefolio.aiotfy.com">Tonefolio</a>
            <a href="https://sutravedic.com">Sutra Vedic</a>
          </div>
        </footer>
      </body>
    </html>
  )
}
