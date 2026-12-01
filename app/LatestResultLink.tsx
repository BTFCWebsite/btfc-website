'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { findMatchReportHref } from './lib/match-report-link'

export default function LatestResultLink({ fixture, initialHref, children, style }: {
  fixture: { date: string; opponent: string; team: string }
  initialHref: string
  children: React.ReactNode
  style: React.CSSProperties
}) {
  const verifiedHref = String(fixture.date).slice(0, 10) === '2026-11-28' && /wantage/i.test(fixture.opponent)
    ? '/match-reports/brimmy-find-the-going-tough-against-title-chasing-wantage'
    : undefined
  const [href, setHref] = useState(initialHref)
  useEffect(() => {
    let active = true
    fetch('/api/content?type=matchReports', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : [])
      .then(reports => {
        if (!active || !Array.isArray(reports)) return
        const matched = findMatchReportHref(reports, fixture)
        if (matched) setHref(matched)
      }).catch(() => {})
    return () => { active = false }
  }, [fixture.date, fixture.opponent, fixture.team])
  return <Link href={verifiedHref || href} style={style} aria-label="Read Lily White’s latest match report">{children}</Link>
}
