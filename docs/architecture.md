# Architecture and design system

## Shape of the system

```
apps/web   Next.js (App Router, TypeScript, Tailwind, Framer Motion, React Three Fiber)
apps/api   FastAPI, psycopg 3, plain SQL
supabase/migrations   The only schema source. Works with `supabase db push` and with our runner
seed/      A small starter question set. The full bank is imported from JSON
```

The browser only talks to the web origin. Next.js proxies `/api/*` to FastAPI, so the session
cookie is first-party, HttpOnly and SameSite=Lax. The API owns every rule: the browser renders
state and never computes a score, a deadline or a rarity.

### Decisions

| Decision | Why |
| --- | --- |
| Plain SQL migrations in `supabase/migrations` | One history for local Postgres and Supabase |
| RLS on for every table, no policies | The API connects as owner; the public Supabase keys can read nothing until a policy says so |
| Sessions are opaque random tokens, stored hashed | Guests need no credentials. Supabase JWTs are exchanged for the same token |
| Row lock on the game session for each move | Serialises double taps, retries and lifeline races |
| Day boundary is midnight in Asia/Kolkata | One daily challenge for all of India |

### A turn

1. `POST /sessions/{id}/next` picks the question, stores `starts_at` and `deadline_at`, and returns
   them with `server_now`. The client shows time from the server's clock offset.
2. `POST /sessions/{id}/submit` stamps arrival time first, then matches, then locks and writes.
   A submission later than the deadline plus a short network grace is a timeout. A second
   submission for the same position returns the stored result.
3. After question 10 the session is settled: leaderboard, streak, achievements.

### Checkpoints and points

Earned points are never lost, in any mode. A miss scores zero and play continues. Leaving early or
running past the daily cut-off keeps every point so far. Questions 3 and 7 (`game_modes.config`) are
milestones: the curtain falls and the player's rank is celebrated.

An answer that is not on a list is not wrong. It waits in the review queue and the player sees
"Jaanch mein" (being checked).

### Answer engine

`normalise -> exact -> alias -> phonetic -> compact -> contained -> fuzzy -> AI adapter -> review queue`

- Devanagari is transliterated to Latin with schwa deletion. Phonetic keys fold common Hinglish
  spellings (aa/a, ee/i, w/v, ph/f, z/j, sh/s, doubled letters).
- A stage that matches two different answers is ambiguous and never accepted.
- Fuzzy tolerance grows with length and needs a clear margin over the runner-up.
- The AI adapter may only say `valid`, `invalid` or `unsure`. It never sees or returns rarity.
- Without an AI key, unknown answers wait in `answer_reviews`. Approval credits the players
  who gave that answer, on the snapshot they played.

### Rarity

`share = (real_count + k * seed_share) / (real_players + k)`

- Below `min_sample` real players the seeded share is used alone and labelled **Andaza** (estimate).
- Between `min_sample` and `real_sample` the figure is blended and labelled so.
- Shares map to tiers with the thresholds in `scoring_configs`. Displayed percentages round down, so keep
  band edges on whole percents (or tenths below 10%) and a figure never contradicts its band.
- Percentiles appear once `percentile_min_players` (30, in `game_modes.config`) have played that day.
- The result is frozen in `scoring_snapshots` when the challenge is created, so the first and the
  last player of the day are scored on the same table.
- Each day also freezes two spare questions. Palat Do serves the first; a question retired during the day
  is replaced by the last unused one (`challenges.question_at`), for everyone who has not reached it yet.
  With no unused spare left, that slot answers 503 `question_gone` and logs an error.
- Valid answers missing from a snapshot get a provisional tier with a cap, not a jackpot.

## Design system

**Idea:** a single-screen cinema that broadcasts a quiz. Light mode is the poster wall outside;
play happens inside, on a dark stage. The host is **Dabba Ji**, a CRT television in a bandhgala.

| Token | Value | Use |
| --- | --- | --- |
| cream | #FFF5DC | page, paper |
| ink | #21172B | text, outlines, stage |
| lavender | #BBA0FF | secondary surfaces |
| lime | #D4F66B | primary action |
| pink | #FF9BC5 | accents, alerts |
| yellow | #FFCF48 | reward, gold |

- **Outline** 3px ink. **Shadow** hard, offset 5px, no blur. Pressing moves a control into its shadow.
- **Texture** halftone dots and paper grain, never a soft gradient.
- **Type** Bricolage Grotesque 800, condensed for posters; Space Grotesk for interface;
  Noto Sans Devanagari for Hindi.
- **Wordmark** the letters stand in a queue and one steps out of line: *hatke*.
- **3D** cel-shaded with inverted-hull ink outlines, so models look printed like the interface.
- **Motion** Framer Motion springs for the interface; GSAP timelines for the stage (curtains, lock,
  reveals). Suspense is the exception to snappy: the lock is slow on purpose.
- **Name** `apps/web/src/lib/brand.ts` holds the name, tagline and wordmark letters. Everything else
  reads it. `scripts/make-brand-assets.mjs` redraws the icons and the social card from it.

| Tier | Colour | Stage event | Line |
| --- | --- | --- | --- |
| Aam | cream | mangoes fall (aam is also mango) | Sabne yahi bola! |
| Khaas | lavender | kulhad rises, steaming | Thoda alag, achha laga! |
| Hatke | lime | auto-rickshaw drives in | Kuch toh baat hai! |
| Zabardast | pink | anaar fountain | Arey waah! |
| Anmol | sky-lit lavender on ink | cut gem and rays | Aap toh mahaan ho! |
| Lakhon Mein Ek | gold | blackout, golden ticket, fireworks | Lakhon mein ek! |
| Not valid | ink | picture lost, colour bars | Rukawat ke liye khed hai |
| Time up | ink | power cut | Batti gul! |

**Fallbacks:** no WebGL, reduced motion, or the "Lite graphics" setting swap every 3D scene for a
drawn SVG scene with the same host and props. All 3D is loaded after the interface.
