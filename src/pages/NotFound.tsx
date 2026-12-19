import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useMeta } from '../hooks/useMeta'

export default function NotFound() {
  const { pathname } = useLocation()
  useMeta('404', 'This page does not exist.')
  return (
    <section className="nf container" data-hero>
      <p className="mono">HTTP 404 · {pathname}</p>
      <h1 className="nf__big" data-reveal>4<span className="dot">0</span>4</h1>
      <p className="lede" data-reveal>
        Nothing lives here. Failing closed, as is tradition.
      </p>
      <Link to="/" className="btn btn--solid" data-reveal>
        <ArrowLeft size={16} aria-hidden="true" /> Back home
      </Link>
    </section>
  )
}
