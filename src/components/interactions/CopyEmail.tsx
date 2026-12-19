import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { identity } from '../../data/site'

export function CopyEmail({ className = '' }: { className?: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(identity.email)
    } catch {
      // Fallback for browsers without async clipboard permission
      const ta = document.createElement('textarea')
      ta.value = identity.email
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" className={`copy ${copied ? 'is-copied' : ''} ${className}`} onClick={copy}>
      <span className="copy__icon" aria-hidden="true">
        {copied ? <Check size={15} /> : <Copy size={15} />}
      </span>
      <span className="copy__label">{copied ? 'Copied to clipboard' : 'Copy email'}</span>
      <span className="sr-only" aria-live="polite">{copied ? 'Email address copied' : ''}</span>
    </button>
  )
}
