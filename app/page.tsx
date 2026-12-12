export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { client } from './lib/sanity.client'
import { SITE_SETTINGS_QUERY } from './lib/site-settings'
import NewsSection from './NewsSection'
import LeaguePosition from './LeaguePosition'
import LatestResultLink from './LatestResultLink'
import { findMatchReportHref } from './lib/match-report-link'

const SPONSORS = [
  { name: 'Brackenfern Advisory Limited', role: 'Ground & First Team Sponsor', logo: '/sponsors/brackenfern-logo.png' },
]

function formatDate(dateStr: string) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

const FALLBACK_LAST = {
  _id: '',
  opponent: 'Shortwood United',
  venue: 'Home',
  btfcScore: 2,
  opponentScore: 1,
  btfcPenaltyScore: undefined as number | undefined,
  opponentPenaltyScore: undefined as number | undefined,
  date: '2026-11-17',
  competition: 'Hellenic League Division One',
  sourceUrl: undefined as string | undefined,
}

const FALLBACK_NEXT = {
  opponent: 'Fixture details unavailable',
  venue: 'Home',
  date: null as string | null,
  competition: 'Hellenic League Division One',
  kickoff: '15:00',
  sourceUrl: undefined as string | undefined,
  status: 'scheduled' as string,
}

const FALLBACK_SETTINGS = {
  seasonYear: '2026/27',
  seasonTicketAdult: '—',
  seasonTicketConcession: '—',
  seasonTicketIntro: 'All First XI home league and club cup games included, excluding FA Vase ties.',
}

export default async function HomePage() {
  let lastResult = FALLBACK_LAST
  let nextFixture = FALLBACK_NEXT
  let seasonYear = FALLBACK_SETTINGS.seasonYear
  let seasonTicketAdult = FALLBACK_SETTINGS.seasonTicketAdult
  let seasonTicketConcession = FALLBACK_SETTINGS.seasonTicketConcession
  let seasonTicketIntro = FALLBACK_SETTINGS.seasonTicketIntro

  try {
    const [fullTimeResponse, manualFixtures, settings] = await Promise.all([
      fetch('https://www.brimscombeandthruppfc.co.uk/api/full-time?team=First%20XI&widget=969980533&division=320568525&kind=matches', {
        cache: 'no-store',
      }).then(response => response.ok ? response.json() : { matches: [] }),
      client.withConfig({ useCdn: false }).fetch(
        `*[_type == "fixture" && team == "First XI"] { date, opponent, status }`,
        {},
        { cache: 'no-store' }
      ),
      client.fetch(
        `${SITE_SETTINGS_QUERY} { seasonYear, seasonTicketAdult, seasonTicketConcession, seasonTicketIntro }`,
        {},
        { next: { revalidate: 300 } }
      ),
    ])

    const officialMatches = Array.isArray(fullTimeResponse?.matches) ? fullTimeResponse.matches : []
    const normalise = (value = '') => String(value).toLowerCase().replace(/[^a-z0-9]/g, '')
    const matches = officialMatches.map((match: any) => {
      const override = (Array.isArray(manualFixtures) ? manualFixtures : []).find((fixture: any) =>
        fixture?.date === match?.date && normalise(fixture?.opponent) === normalise(match?.opponent)
      )
      return override?.status ? { ...match, status: override.status } : match
    })
    const played = matches
      .filter((match: any) => match?.played === true && match?.date && match?.opponent)
      .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))[0]
    const upcoming = matches
      .filter((match: any) => match?.played !== true && match?.date && match?.opponent)
      .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)))[0]

    if (played && String(played.date) > FALLBACK_LAST.date) lastResult = played
    if (upcoming) nextFixture = upcoming
    if (settings?.seasonYear) seasonYear = settings.seasonYear
    if (settings?.seasonTicketAdult) seasonTicketAdult = settings.seasonTicketAdult
    if (settings?.seasonTicketConcession) seasonTicketConcession = settings.seasonTicketConcession
    if (settings?.seasonTicketIntro) seasonTicketIntro = settings.seasonTicketIntro
  } catch (e) {
    // Use current safe fallbacks if Full-Time or Sanity is temporarily unavailable.
  }

  const lastIsAway = lastResult.venue === 'Away'
  // The result tile should lead to the matching Lily White report when known.
  let latestReportHref = '/fixtures'
  try {
    const reports = await client.withConfig({ useCdn: false }).fetch(
      `*[_type == "matchReport" && published == true && defined(slug.current)] | order(_updatedAt desc)[0...80] {
        headline, matchData, "slug": slug.current
      }`,
      {},
      { cache: 'no-store' }
    )
    latestReportHref = findMatchReportHref(reports, lastResult) || '/fixtures'
  } catch {
    // The match reports index remains available when Sanity cannot be reached.
  }
  const nextIsAway = nextFixture.venue === 'Away'
  const lastScore = lastIsAway
    ? `${lastResult.opponentScore ?? 0}–${lastResult.btfcScore ?? 0}`
    : `${lastResult.btfcScore ?? 0}–${lastResult.opponentScore ?? 0}`
  const lastResultTitle = lastIsAway
    ? `${lastResult.opponent} ${lastScore} BTFC`
    : `BTFC ${lastScore} ${lastResult.opponent}`
  const nextFixtureTitleBase = nextIsAway
    ? `${nextFixture.opponent} vs BTFC`
    : `BTFC vs ${nextFixture.opponent}`
  const nextIsPostponed = nextFixture.status === 'postponed'
  const nextFixtureTitle = nextIsPostponed ? `POSTPONED — ${nextFixtureTitleBase}` : nextFixtureTitleBase
  const knownYateleyPenaltyWin = lastResult.date === '2026-09-12' && String(lastResult.opponent || '').toLowerCase().includes('yateley united')
  const penaltyScore = lastResult.btfcPenaltyScore != null && lastResult.opponentPenaltyScore != null
    ? `${lastResult.btfcPenaltyScore}-${lastResult.opponentPenaltyScore}`
    : knownYateleyPenaltyWin ? '5-4' : null
  const latestResultHref = lastResult.sourceUrl || '/fixtures'
  const longestFixtureTitleLength = Math.max(
    lastResultTitle.length,
    nextFixtureTitle.length
  )
  const fixtureCardsMaxWidth = Math.min(
    1100,
    Math.max(960, Math.ceil(longestFixtureTitleLength * 27.5 + 144))
  )
  const fixtureTitleFontSize = Math.max(
    15,
    Math.min(22, (fixtureCardsMaxWidth - 144) / (longestFixtureTitleLength * 1.35))
  )

  const fixtureCardBase = {
    border: '1px solid rgba(255,255,255,.12)',
    borderRadius: 8,
    padding: '16px 28px',
    textAlign: 'left' as const,
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 112,
    boxSizing: 'border-box' as const,
    backdropFilter: 'blur(8px)',
    display: 'flex',
    flexDirection: 'column' as const,
    justifyContent: 'center',
  }

  const fixtureTitle = {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 800,
    fontSize: fixtureTitleFontSize,
    color: '#fff',
    letterSpacing: '.03em',
    lineHeight: 1.08,
    whiteSpace: 'nowrap' as const,
    overflowWrap: 'normal' as const,
  }

  return (
    <main>
      {new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) === '12/12/2026' && (
        <aside role="status" aria-label="Match postponement" style={{ background: '#991B1B', color: '#fff', padding: '16px 20px', textAlign: 'center', lineHeight: 1.5 }}>
          <strong style={{ display: 'block', fontSize: 19 }}>MATCH POSTPONED: BTFC v Newent Town</strong>
          <p>Saturday 12 December’s First XI home match is off. Please do not travel to Brackenfern Meadow for this fixture.</p>
        </aside>
      )}
      <style>{`
        @media(max-width:768px) {
          .news-grid { grid-template-columns: 1fr !important; }
          .fixtures-grid { grid-template-columns: 1fr !important; }
          .hero-cards { flex-direction: column; align-items: stretch; }
          .hero-cards > * { min-width: unset !important; max-width: none !important; width: 100% !important; }
          .promo-inner { flex-direction: column !important; }
          .jessons-strip { flex-direction: column; gap: 6px !important; padding: 12px 20px !important; text-align: center; }
          .jessons-divider { display: none; }
          .stats-strip { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .stats-strip > div {
            width: 100%;
            min-width: 0;
            padding: 14px 8px !important;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            border-right: 1px solid rgba(255,255,255,.18);
            border-bottom: 1px solid rgba(255,255,255,.18);
          }
          .stats-strip > div:nth-child(2n) { border-right: 0 !important; }
          .stats-strip > div:nth-last-child(-n+2) { border-bottom: 0; }
        }
      `}</style>

      <section style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '100px 24px 0', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
          <img src="/matchday/Ground_Pic.jpeg" alt="Brackenfern Meadow" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 55%', filter: 'contrast(1.05) saturate(1.05)' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(4,27,95,.12)' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%', background: 'linear-gradient(0deg,rgba(4,27,95,.92) 0%,transparent 100%)' }} />
        </div>

        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, justifyContent: 'center', paddingBottom: 60 }}>
          <div style={{ width: 120, height: 120, borderRadius: '50%', border: '3px solid #fff', boxShadow: '0 0 0 3px #041B5F, 0 0 0 5px #1149D8', overflow: 'hidden', background: '#fff' }}>
            <img src="/branding/crest.png" alt="BTFC" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>

          <h1 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 'clamp(48px,10vw,110px)', color: '#fff', margin: '18px 0 0', letterSpacing: '.04em', lineHeight: .88, textShadow: '0 2px 20px rgba(4,27,95,.9)' }}>
            BRIMSCOMBE<br />&amp; THRUPP FC
          </h1>
          <p style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 12, color: 'rgba(255,255,255,.7)', letterSpacing: '.22em', textTransform: 'uppercase', margin: '14px 0 44px' }}>
            Est. 1886 · The Lilywhites
          </p>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 48 }}>
            <Link href="/tickets" style={{ background: '#1149D8', color: '#fff', padding: '16px 36px', borderRadius: 6, fontFamily: "'Montserrat', sans-serif", fontWeight: 800, fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', textDecoration: 'none', boxShadow: '0 8px 28px rgba(17,73,216,.45)' }}>
              🎟 Season Tickets
            </Link>
            <Link href="/fixtures" style={{ background: 'transparent', color: '#fff', border: '2px solid rgba(255,255,255,.28)', padding: '14px 36px', borderRadius: 6, fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', textDecoration: 'none' }}>
              View Fixtures
            </Link>
          </div>

          <div className="hero-cards" style={{ display: 'flex', gap: 16, flexWrap: 'nowrap', justifyContent: 'center', alignItems: 'stretch', width: '100%', maxWidth: fixtureCardsMaxWidth }}>
            <LatestResultLink fixture={{ date: lastResult.date, opponent: lastResult.opponent, team: "First XI" }} initialHref={latestReportHref} style={{ ...fixtureCardBase, background: 'rgba(255,255,255,.06)', borderLeft: '4px solid #EF4444', textDecoration: 'none' }}>
              <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 9, color: 'rgba(255,255,255,.5)', letterSpacing: '.16em', textTransform: 'uppercase', marginBottom: 6 }}>Latest Result</div>
              <div style={fixtureTitle}>
                {String(lastResult.date).startsWith('2026-11-17')
                  ? <>BTFC <span style={{ color: '#EF4444' }}>2–1</span> Shortwood United</>
                  : <>{lastIsAway ? lastResult.opponent + ' ' : 'BTFC '}<span style={{ color: '#EF4444' }}>{lastScore}</span>{lastIsAway ? ' BTFC' : ' ' + lastResult.opponent}</>}
              </div>
              <div style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 11, color: 'rgba(255,255,255,.4)', marginTop: 7, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                {formatDate(lastResult.date)} · {lastResult.competition}
              </div>
            </LatestResultLink>
            <Link href="/matchday" aria-label="View Matchday information for the next fixture" style={{ ...fixtureCardBase, background: 'rgba(17,73,216,.3)', borderLeft: '4px solid #1149D8', textDecoration: 'none' }}>
              <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 9, color: 'rgba(255,255,255,.5)', letterSpacing: '.16em', textTransform: 'uppercase', marginBottom: 6 }}>Next Fixture</div>
              <div style={fixtureTitle}>{nextFixtureTitle}</div>
              <div style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 11, color: 'rgba(255,255,255,.4)', marginTop: 7, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                {nextFixture.date ? `${formatDate(nextFixture.date)}${!nextIsPostponed && nextFixture.kickoff ? ` · ${nextFixture.kickoff}` : ''}` : nextFixture.competition}
              </div>
            </Link>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, width: 'calc(100% + 48px)', marginLeft: -24, marginRight: -24 }}>
          <div className="jessons-strip" style={{ background: 'rgba(4,27,95,.95)', borderTop: '1px solid rgba(255,255,255,.08)', padding: '16px 40px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 10, color: 'rgba(255,255,255,.4)', letterSpacing: '.15em', textTransform: 'uppercase' }}>Home of BTFC</span>
            <div className="jessons-divider" style={{ width: 1, height: 18, background: 'rgba(255,255,255,.15)' }} />
            <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 20, color: '#fff', letterSpacing: '.06em' }}>BRACKENFERN MEADOW</span>
            <div className="jessons-divider" style={{ width: 1, height: 18, background: 'rgba(255,255,255,.15)' }} />
            <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 10, color: 'rgba(255,255,255,.4)', letterSpacing: '.12em', textTransform: 'uppercase' }}>Ground Sponsor</span>
            <div style={{ background: '#fff', borderRadius: 4, padding: '3px 10px', display: 'flex', alignItems: 'center' }}>
              <img src="/sponsors/brackenfern-logo.png" alt="Brackenfern Advisory Limited" style={{ height: 22, objectFit: 'contain' }} />
            </div>
          </div>
          <div className="stats-strip" style={{ background: '#1149D8', display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
            {[
              { value: <LeaguePosition />, label: 'League Position' },
              { value: 'Hellenic', label: 'Division One' },
              { value: seasonYear || '2026/27', label: 'Season' },
              { value: 'Est. 1886', label: 'Founded' },
            ].map(({ value, label }) => (
              <div key={label} style={{ padding: '14px 36px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,.18)' }}>
                <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 26, color: '#fff', letterSpacing: '.04em' }}>{value}</div>
                <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 9, color: 'rgba(255,255,255,.65)', letterSpacing: '.12em', textTransform: 'uppercase', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <NewsSection />

      <section style={{ padding: '72px 24px', background: '#F2F2F2' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div className="promo-inner" style={{ background: '#041B5F', borderRadius: 8, padding: '44px 40px', display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1 }}>
              <span style={{ display: 'inline-block', background: '#1149D8', color: '#fff', padding: '3px 10px', borderRadius: 4, fontFamily: "'Montserrat', sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 12 }}>Now On Sale</span>
              <h3 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 'clamp(26px,3.5vw,42px)', color: '#fff', margin: '0 0 8px', letterSpacing: '.04em' }}>{seasonYear} Season Tickets</h3>
              <p style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 13, color: 'rgba(255,255,255,.55)', margin: 0 }}>{seasonTicketIntro}</p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {[['Adult', seasonTicketAdult], ['Concession', seasonTicketConcession]].map(([label, price]) => (
                <div key={label} style={{ background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 6, padding: '12px 18px', textAlign: 'center' as const, minWidth: 90 }}>
                  <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 10, color: 'rgba(255,255,255,.5)', letterSpacing: '.1em', textTransform: 'uppercase' as const }}>{label}</div>
                  <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 28, color: '#fff' }}>{price}</div>
                </div>
              ))}
              <Link href="/tickets" style={{ background: '#1149D8', color: '#fff', padding: '16px 28px', borderRadius: 6, fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 20, textDecoration: 'none', letterSpacing: '.04em', boxShadow: '0 8px 28px rgba(17,73,216,.45)' }}>
                🎟 Buy Now
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: '72px 24px', background: '#041B5F' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 'clamp(30px,4.5vw,50px)', color: '#fff', margin: '0 0 8px', letterSpacing: '.04em' }}>Club Sponsors</h2>
            <p style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 14, color: 'rgba(255,255,255,.5)' }}>Our valued club partners</p>
            <div style={{ width: 52, height: 4, background: '#1149D8', margin: '12px auto 0', borderRadius: 2 }} />
          </div>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 36 }}>
            {SPONSORS.map(s => (
              <Link key={s.name} href="/sponsors" style={{ textDecoration: 'none' }}>
                <div style={{ background: '#fff', border: '2px solid rgba(255,255,255,.1)', borderRadius: 8, padding: '28px 24px', textAlign: 'center' as const, width: 240 }}>
                  <div style={{ height: 3, background: '#1149D8', margin: '-28px -24px 24px' }} />
                  <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                    <img src={s.logo} alt={s.name} style={{ maxHeight: 64, maxWidth: 200, objectFit: 'contain' }} />
                  </div>
                  <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 17, color: '#2D2D2D', marginBottom: 4 }}>{s.name}</div>
                  <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 9, color: '#1149D8', letterSpacing: '.1em', textTransform: 'uppercase' as const }}>{s.role}</div>
                </div>
              </Link>
            ))}
          </div>
          <div style={{ textAlign: 'center' }}>
            <Link href="/sponsors" style={{ display: 'inline-block', color: 'rgba(255,255,255,.6)', border: '2px solid rgba(255,255,255,.2)', padding: '12px 28px', borderRadius: 6, fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', textDecoration: 'none' }}>
              All Sponsors →
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
