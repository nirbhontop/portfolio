import { useEffect } from 'react'

const SITE = 'nirbh.'

export function useMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE}` : `Nirbhaya Shiwakoti — ${SITE}`
    if (description) {
      for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) {
        document.querySelector(sel)?.setAttribute('content', description)
      }
    }
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
  }, [title, description])
}
