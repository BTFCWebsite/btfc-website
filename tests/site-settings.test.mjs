import assert from 'node:assert/strict'
import test from 'node:test'
import {evaluate, parse} from 'groq-js'
import {SITE_SETTINGS_ID, SITE_SETTINGS_QUERY} from '../app/lib/site-settings.ts'

const settings = {_id: SITE_SETTINGS_ID, _type: 'siteSettings', seasonTicketAdult: '£89', seasonYear: '2026/27'}
async function run(dataset, query = SITE_SETTINGS_QUERY) {
  return (await evaluate(parse(query), {dataset})).get()
}

test('a newer stray settings document or draft never replaces the published record', async () => {
  const wrong = {_id: 'siteSettings', _type: 'siteSettings', _updatedAt: '2099-01-01', seasonTicketAdult: '£100'}
  const draft = {...wrong, _id: `drafts.${SITE_SETTINGS_ID}`}
  assert.deepEqual(await run([wrong, draft, settings]), settings)
})

test('the homepage projection returns the same approved prices and season', async () => {
  assert.deepEqual(await run([settings], `${SITE_SETTINGS_QUERY} { seasonYear, seasonTicketAdult }`),
    {seasonYear: '2026/27', seasonTicketAdult: '£89'})
})

test('missing settings return null instead of selecting an arbitrary record', async () => {
  assert.equal(await run([{...settings, _id: 'another-record'}]), null)
  assert.equal(await run([{...settings, _type: 'newsArticle'}]), null)
})
