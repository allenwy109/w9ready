'use client'
import { templates, emailText } from '../../lib/export'
import { Email } from '../copy'
import { useState } from 'react'
export default function Templates() {
  const [kind, set] = useState<keyof typeof templates>('Initial Request')
  return (
    <>
      <div className="tabs">
        {(Object.keys(templates) as (keyof typeof templates)[]).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => set(k)}>
            {k}
          </button>
        ))}
      </div>
      <Email
        key={kind}
        {...emailText(kind, '[Vendor Name]', '[Sender Name]', '[Tax Year]')}
      />
    </>
  )
}
