'use client'

import { useEffect, useState } from 'react'
import { getSponsors } from './lib/sanity.client'

export default function SponsorTickerSync() {
  const [names, setNames] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false

    async function loadNames() {
      try {
        const sponsors = await getSponsors()
        if (cancelled) return
        const sponsorNames = Array.from(new Set(
          (Array.isArray(sponsors) ? sponsors : [])
            .map((sponsor: any) => typeof sponsor?.name === 'string' ? sponsor.name.trim() : '')
            .filter(Boolean)
        ))
        setNames(sponsorNames)
      } catch (error) {
        console.error('Unable to load sponsor ticker', error)
      }
    }

    loadNames()
    return () => { cancelled = true }
  }, [])

  if (!names.length) return null

  return (
    <div aria-label="Club sponsors" style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 200,
      background: '#041B5F', borderTop: '2px solid #1149D8',
      padding: '7px 0', overflow: 'hidden',
    }}>
      <div data-sponsor-ticker style={{ display: 'flex', gap: 52, whiteSpace: 'nowrap', animation: 'ticker 30s linear infinite' }}>
        {[...names, ...names].map((name, index) => (
          <span key={index} aria-hidden={index >= names.length ? true : undefined} style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 10, color: 'rgba(255,255,255,.7)', letterSpacing: '.06em', flexShrink: 0, textTransform: 'uppercase' }}>
            {name}
          </span>
        ))}
      </div>
    </div>
  )
}
