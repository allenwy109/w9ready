'use client'
import { usePathname } from 'next/navigation'
import { ChevronDown, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { guides } from './site'
export default function Header() {
  const path = usePathname()
  const [open, set] = useState(false)
  const link = ([label, url]: string[]) => (
    <a key={url} aria-current={path === url ? 'page' : undefined} href={url}>
      {label}
    </a>
  )
  return (
    <header>
      <div className="wrap">
        <a className="brand" href="/">
          <img width="34" height="34" src="/icon.svg" alt="" />
          W9Ready
        </a>
        <button
          className="mobile"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? 'show' : ''}>
          {link(['Workbench', '/'])}
          <details
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false
            }}
          >
            <summary>
              Guides <ChevronDown size={15} />
            </summary>
            <div>{guides.map(link)}</div>
          </details>
          {link(['Pricing', '/pricing/'])}
          {link(['Privacy', '/privacy/'])}
        </nav>
      </div>
    </header>
  )
}
