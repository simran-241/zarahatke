# Zara Hatke!

An Indian trivia game where the least obvious right answer wins. Ten questions a day, 30 seconds
each. *Sahi toh sab sochte hain, tum zara hatke socho!*

- `apps/web`: Next.js, Tailwind, Framer Motion, React Three Fiber, GSAP
- `apps/api`: FastAPI. It owns the clock, the matching and the score
- `supabase/migrations`: plain Postgres SQL, also valid on Supabase
- `seed/questions`: 99 questions in 11 categories
- `docs/architecture.md`: how it works and why

## Run it

You need Node 22.18+, pnpm 10, Python 3.12 and Postgres 15+. No accounts or keys.

```bash
# database, once
sudo -u postgres psql -c "create role zara login createdb password 'zara'" -c "create database zara_hatke owner zara" -c "create database zara_hatke_test owner zara"

# API, on port 8000
cd apps/api
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m app.migrate
.venv/bin/python -m app.importer
.venv/bin/python -m uvicorn app.main:app --reload

# web, on port 3000, in a second terminal from the repo root
pnpm install
pnpm dev
```

Open http://localhost:3000. For a phone on the same network, add its address to
`allowedDevOrigins` in `apps/web/next.config.ts`.

## Test it

```bash
cd apps/api && .venv/bin/python -m pytest -q && .venv/bin/ruff check .
pnpm test                       # web units
pnpm --filter web typecheck
pnpm e2e                        # builds the site and plays a whole challenge in a browser
```

`pnpm e2e` recreates its own `zara_hatke_e2e` database and uses ports 8010 and 3100. Set
`CHROME_PATH` to use an installed Chrome, or run `pnpm --filter web exec playwright install chromium`.

## Change it

- **Rarity bands and points**: insert a new active row in `scoring_configs`. Each day's challenge keeps
  the snapshot it started with, so changes apply from the next show.
- **Questions**: edit `seed/questions/*.json` and run `python -m app.importer` again. It is safe to repeat.
- **Name, tagline, wordmark**: `apps/web/src/lib/brand.ts`, then `node scripts/make-brand-assets.mjs`
  with the site running.
- **Unlisted answers**: they wait for review. With `ADMIN_TOKEN` set, list them with
  `GET /api/admin/reviews` and settle one with `POST /api/admin/reviews/{id}` and `{"approve": true}`.
  Waiting players get their points.

## Optional services

See `.env.example`. Google sign-in needs a Supabase project with the Google provider and
`<site>/auth/callback` as a redirect URL. AI checks need a key for any OpenAI-compatible endpoint.
Neither has been tried against the live service yet; the tests use locally signed tokens and mocked
replies.
