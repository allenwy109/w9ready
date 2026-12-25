'use client'
import { useState } from 'react'
import { Copy } from 'lucide-react'
export function Email({ subject, body }: { subject: string; body: string }) {
  const [label, set] = useState('Copy email')
  return (
    <>
      <h3>Subject: {subject}</h3>
      <pre>{body}</pre>
      <button
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              'Subject: ' + subject + '\n\n' + body,
            )
            set('Copied!')
          } catch {
            set('Select text above to copy')
          }
          setTimeout(() => set('Copy email'), 2400)
        }}
      >
        <Copy />
        {label}
      </button>
    </>
  )
}
