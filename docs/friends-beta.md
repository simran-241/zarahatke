# Friends beta

Use a dedicated Supabase Free project, one Render Free web service and a Vercel Hobby project for non-commercial play. Select the beta branch on both hosts. Reuse existing resources for this repo. Stop if a provider requires payment. Publishing the URL makes the game reachable by anyone with it. Rooms require invite codes and expire after two hours.

## Database and API

1. Start with an empty dedicated PostgreSQL database. Use the Supabase session pooler connection string (port 5432), database owner, percent-encoded password and TLS (`sslmode=require`). Keep it only in Render's secret `DATABASE_URL`. Never use an existing shared schema, local dump or player export. The initial security migration enables RLS on all tables in public.
2. Generate a random 32-byte hex secret privately. Set the same `API_PROXY_SECRET` on Render and Vercel, server-side only. Do not include it in any public variable, file, commit or chat. Rotate both together.
3. Use the existing service or provision one from `render.yaml`. The service root must be the repository root. Use the Python runtime with `PYTHON_VERSION` set to 3.12.14, `ENVIRONMENT` set to production, `GUESTS_PER_IP_HOUR` set to 60, and `LAUNCH_DATE` set to 2026-01-01. Keep the launch date fixed once live. Leave optional AI, Google, admin and trust-proxy settings unset. Manual equivalent commands follow.

```sh
pip install -r apps/api/requirements.txt
```

```sh
cd apps/api && python -m app.bootstrap && python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --no-proxy-headers --no-access-log
```

The bootstrap takes migration and seed locks, applies pending repository migrations and imports the curated question bank only when empty. Never run the test setup, test suites or a second migration runner on the beta database. Health check path is `/api/health`. Expect 200 and a healthy DB. A direct request to `/api/me` should return 403. Free services may sleep. Wait for health before inviting players.

## Frontend

Use Next.js, root `apps/web`, include files outside the root, Node 24, pnpm 10 and the repository lockfile. Install with `pnpm install --frozen-lockfile`, build with `pnpm build`, use the default Next.js output. Set the production branch to beta. Restrict secrets to trusted production builds. Set `API_URL` to the Render HTTPS origin without any path, query or credentials. Set the matching server-only `API_PROXY_SECRET`. Keep Vercel system environment variables enabled. Optionally set `NEXT_PUBLIC_SITE_URL` to the stable HTTPS frontend origin for metadata. Rebuild when changing origins.

Browsers use relative API URLs. The Next.js proxy overwrites the origin and client headers before forwarding requests. FastAPI accepts only the matching origin key except on health checks, stores keyed rate-limit identifiers and issues Secure HttpOnly SameSite=Lax cookies. No third-party sign-in or AI key is needed. Production access logs are disabled at the API process. Treat provider logs and room codes as sensitive.

## Verification

Check the frontend health proxy, open the games menu and use a fresh browser profile for a practice question. Verify that the guest persists after reload. Create a private room and use a second browser profile to join, submit and compare a round. Only the hosted frontend URL works across devices. Room play uses polling and is intended for small groups. Watch free-tier usage, especially requests, bandwidth and database storage. Pause play at limits.

## Asset notes

The existing SVG art and generated icons come from the project's art and brand modules and `scripts/make-brand-assets.mjs`. The sound module synthesizes its effects locally. No TV recordings, sampled music or new commercial artwork are included. The three Google font licenses are in `apps/web/public/licenses`. Third-party packages retain their own licenses.
