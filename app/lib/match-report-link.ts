export function findMatchReportHref(reports: any[], fixture: { date?: string; opponent?: string; team?: string }): string | undefined {
  const date = String(fixture.date || '').slice(0, 10)
  const normalise = (value: unknown) => String(value || '').toLowerCase().replace(/\b(fc|afc|football club)\b/g, '').replace(/[^a-z0-9]/g, '')
  const opponent = normalise(fixture.opponent)
  if (!date || !opponent) return
  for (const report of reports || []) {
    try {
      const match = typeof report.matchData === 'string' ? JSON.parse(report.matchData) : report.matchData
      if (!match || !report.slug) continue
      const other = normalise(match.opponent)
      const team = normalise(match.team)
      if (team && fixture.team && team !== normalise(fixture.team)) continue
      if (String(match.date || '').slice(0, 10) === date && other && (other === opponent || other.includes(opponent) || opponent.includes(other))) {
        return '/match-reports/' + encodeURIComponent(report.slug)
      }
    } catch {}
  }
}
