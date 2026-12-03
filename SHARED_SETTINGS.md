# Shared website settings

All website readers use `SITE_SETTINGS_QUERY` from `app/lib/site-settings.ts`:
the content API (including its team response), homepage and Matchday page.
The query selects the existing published record
`2b7c79ef-3fb8-419d-99f1-edf1d42424e8`, matching the companion
`BTFCWebsite/btfc-studio` fix. It does not select an arbitrary/newer settings record.

The ID was verified by a read-only public production query on 3 December 2026.
That query returned one published settings document; private drafts were not inspected.
No content mutation or data migration is part of this change. Existing field values,
fallbacks, rendering and cache policies are retained.

## Validation

- `npm test`: three GROQ tests cover stray/newer records, drafts, the homepage
  projection, missing settings and wrong document types.
- `npx tsc --noEmit`: passes.
- `npm run build`: application compilation and type checks pass, but the local
  Windows/Node 24 build fails prerendering `/icon` with `TypeError: Invalid URL`
  in Next's compiled `@vercel/og`. The unchanged main branch was built in the same
  environment and fails at the same route with the same error. This is a baseline
  limitation; require a successful Vercel/Linux preview build before merging.

Tests use Node 22.6+ with type stripping enabled by the test command, or Node 24.

## Release

Review the companion Studio change and deploy only with the club's approval.
After deployment, compare homepage, Matchday and `/api/content?type=settings`
against the same published record. Open Studio's Website Settings, confirm the
record/values and normal Publish action, and perform one approved reversible edit.
Do not use ticket prices, payment links or policies for that test. Update the
operating manual after the deployed workflow is verified, not just after merging.
