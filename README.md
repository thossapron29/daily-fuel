# Daily Fuel

New and Ben log meals in ChatGPT and review nutrition, training and weight in Daily Fuel.

- Live app: https://daily-fuel-inky.vercel.app
- Public source: https://github.com/thossapron29/daily-fuel
- Hosting: Vercel, linked to the repository's `main` branch.

## Connected Supabase project

- Project: **daily-fuel** (`qkyqiufpluxfgyjhtqzr`)
- Organization: **thossapron29**
- Region: **Singapore** (`ap-southeast-1`)
- Dashboard: https://supabase.com/dashboard/project/qkyqiufpluxfgyjhtqzr
- The database was bootstrapped with remote `init_daily_fuel`, then updated with `add_one_off_meal_ingredients` (`supabase/ingredient-meals.sql`) and `add_shared_pantry` (`supabase/pantry.sql`), followed by `add_pending_pantry_nutrition` (`supabase/pending-pantry.sql`). `supabase/schema.sql` includes all updates, including `supabase/shared-menus.sql` (remote `add_partner_menu_lookup` and `explicit_menu_link_deny_policy`), for fresh projects; do not rerun the bootstrap over an existing installation.
- `.env.local` contains the project URL and public publishable key. It is ignored by Git. No service-role/secret key is used in the browser.
- Auth Site URL is `https://daily-fuel-inky.vercel.app`. Exact redirect URLs allow the production root (with and without a trailing slash) and `http://localhost:3001` (with and without a trailing slash). Email confirmation remains enabled.

## Run and sign in

```sh
npm run dev -- --port 3001
```

The current app uses Supabase whenever both URL and publishable key are configured. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is preferred; the old `NEXT_PUBLIC_SUPABASE_ANON_KEY` name remains supported. Partial configuration produces an explicit error rather than silently switching to local mode. With neither configured, local demo mode is still supported for development.

Create an account in the Daily Fuel app, confirm its email, then sign in. Use that same app account on both devices and switch between the New and Ben profiles. Signing into the Supabase management dashboard is separate from signing into Daily Fuel. App accounts and passwords are chosen by the user; no real app account is pre-created by setup.

Data is fetched on sign-in or refresh. Loading failures show a retry screen instead of misleading empty totals. The two profile slots are initialized with an idempotent upsert, so concurrent first logins do not overwrite settings. Supabase is the source of truth; changes are not mirrored into the old local demo snapshot.

## Bring existing browser data into Supabase

Browser storage belongs to its origin: if your existing data was entered on `localhost:3001`, sign into that local app with the same account and import there. It will then be available on the live app after refresh.

For an empty household, **Settings → นำเข้าข้อมูลเดิม** appears when the browser has a valid `dailyfuel` snapshot. Import before recording new cloud data.

The import includes both profiles and goals, recipes (including ingredient/source snapshots), pantry items, diary entries and weight logs. The server maps local profile slots to new database UUIDs and assigns ownership from the authenticated session. It performs the entire operation in one transaction, records a receipt to make retries idempotent, and rejects importing over existing cloud records. On failure, partial cloud data is rolled back and the original browser data remains untouched. The original `dailyfuel` value is retained even after success.

## Tables and access

- `pantry_items`: historical account-owned food records retained for backup compatibility.
- `profiles`: New/Ben body data, calorie goal and macro plan.
- `recipes`: historical recipes referenced by older diary entries.
- `entries`: per-profile/date meals, stored nutrition, recipe portion metadata and one-off ingredient/source snapshots.
- `weights`: per-profile/date weight history.
- `import_receipts`: per-account import fingerprints for safe retries.

Every table has RLS enabled. Authenticated users can read/write only their own diary, profiles and household records. The legacy linked-menu RPC is the sole exception for a read-only name/nutrient projection; it grants no direct diary/profile access. Public/anonymous roles have no table access. Composite foreign keys prevent linking an entry to another owner's profile or recipe. `import_local_data` is a security-invoker function restricted to authenticated callers; it does not bypass RLS. One shared app login means both people can view and edit both profiles.

## Nutrition calculations

TDEE is BMR times the activity factor, rounded once at the end. Blank optional Body Fat uses Mifflin–St Jeor (male +5, female −161). A valid Body Fat percentage selects Katch–McArdle: `370 + 21.6 × weightKg × (1 − bodyFatPercent / 100)`.

Maintenance uses TDEE; Cutting starts at TDEE −300; Bulking starts at TDEE +200 kcal. Advanced settings can replace this adjustment. These are selectable starting presets, not universal prescriptions. Existing custom adjustments are retained.

| Macro plan | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| Moderate Carb | 30% | 35% | 35% |
| Lower Carb | 40% | 20% | 40% |
| Higher Carb | 30% | 50% | 20% |

Macro grams use the selected calorie goal, at 4 kcal/g for protein/carbohydrates and 9 kcal/g for fat. Dashboard and Settings share the same helper. Display rounding can cause a small energy difference. Both initial profiles use generic example body data. Update them before using personal targets. Saved Supabase profiles are retained during updates.

## Weight logs and profile sync

For existing databases apply `supabase/migrations/20261223133300_log_weight_and_sync_profile.sql` before releasing the new client. Fresh installs include the function in `supabase/schema.sql`. The authenticated `log_weight` RPC locks the owner's profile and adds the measurement and profile update in one transaction. Earlier dates only extend history. For multiple readings on the newest day, the last saved reading sets the profile weight. The chart uses daily averages. Legacy records keep their original values and no timestamp is inferred. The demo writes both parts in one local snapshot.

Run `supabase/verify-weight-log.sql` against an isolated database to verify owner separation, date handling and rollback. Browser tests use `tests/browser/personal-pages.js` in demo mode and `tests/browser/weight-sync.js` with the mock configuration described below.

## Read-only food diary

Use **บันทึกผ่าน ChatGPT** from Today or Food to prepare a meal. Open the review link from ChatGPT and confirm the draft with the connected Daily Fuel account. The diary refreshes when the app regains focus. Switch date or profile to inspect the recorded meal, totals, optional nutrients, portion and any historical ingredient details. There are no create, edit or delete controls in the diary.

Old bookmarks for `/recipes` and `/pantry` redirect to `/food-diary`. The workspace no longer loads recipe or pantry catalogs. When an empty journal has a local backup, the app checks for existing rows before offering migration. Historical tables, ownership policies, backup imports and the ChatGPT authorization flow remain in place. No SQL change is required for this UI cleanup.

### Shared Dashboard and data coverage

Dashboard shows both owned profiles for the selected date without a profile switch. Each profile keeps independent energy/macro targets, diary totals, latest weight and AI analysis. The Dashboard reads the full already-loaded owner history (`mealHistory`) and filters by profile **and** date; it does not reuse the active-profile diary subset or combine totals. Other detailed pages retain their own profile selection.

The data-coverage section counts known sodium, total sugar and free sugar values against the number of recorded entries. Explicit zero counts as known; null/missing values remain unknown. Partial sums are labelled **ยอดเท่าที่ทราบ**. Coverage means completeness among recorded rows, never proof that every meal in the day was logged or that its nutrients are accurate. Separate source counts distinguish label, ChatGPT estimate, provided totals and manual/legacy entries. Expand each profile's missing-data list to see which meals lack which values. No new cloud access or schema changes are needed.

## Daily Fuel Plugin + MCP

### Analyze nutrition inside Daily Fuel

The Dashboard's **มองภาพรวมไปด้วยกัน** card calls `POST /api/nutrition-analysis` directly. Set `OPENAI_API_KEY` on the server (`.env.local` for development; the hosting environment for production), optionally `OPENAI_NUTRITION_MODEL` (default `gpt-6.2-sol`, low reasoning effort, 4,096 output tokens), then restart the server. Never use a `NEXT_PUBLIC_` prefix for these variables or paste keys into chat/source control.

The owner clicks to send the selected profile/date's recorded meals and current nutrition targets to OpenAI. The server verifies the Supabase user, reads profiles/entries with that user's JWT, RLS and explicit owner filters, calculates totals with the existing helpers, then calls the Responses API with Structured Outputs and `store:false`. Body measurements are used only on the app server to calculate targets; they are not sent to OpenAI. No service-role key, new tables or Plugin read permission is needed. This native, signed-in feature is separate from external Plugin consent.

The result shows the summary, deterministic consumed/target numbers, observations and a next step. Guided follow-ups cover the next meal and tomorrow. There is no meal/goal write or automatic analysis. Results remain only in component memory, reset when the account/profile/date/meals/targets change, and outstanding UI requests are cancelled. Empty days do not invoke the model. Optional nutrient coverage and estimated-meal counts remain visible; missing sugar/sodium is not zero, and total sugar is not free sugar. Past dates compare with **current** goals.

The server caches identical owner/snapshot/topic results for five minutes in a bounded process cache; every request re-reads the data before checking the cache. Per-owner single-flight plus six uncached requests/minute and 60/day are **best effort per process**, not durable distributed quotas. Configure provider project limits and hosting-level rate controls for a larger rollout. The model timeout is 75 seconds. Refusals, incomplete outputs, missing configuration and upstream failures show retryable errors without fabricated analysis. Provider retention policies still apply even with response storage disabled.

`tests/nutrition-analysis.test.mjs` covers scoped reads, auth/config errors, totals/unknown values, snapshot cache invalidation, output failures and usage throttling with mocked providers. A live model check requires a configured key.

The default onboarding at `/gpt` now uses a custom MCP plugin, not GPT Actions. Server URL: `https://daily-fuel-inky.vercel.app/mcp`. Public OAuth resource metadata is at `/.well-known/oauth-protected-resource` (also the `/mcp` suffix variant), and authorization-server metadata is at `/.well-known/oauth-authorization-server`. Discovery advertises static confidential clients, S256, resource `https://daily-fuel-inky.vercel.app/mcp`, and issuer identification. No DCR or CIMD is advertised. Client ID/secret are registered through the signed-in setup UI and entered directly by the owner in ChatGPT's Advanced OAuth settings. Plugin callbacks are exact allowlisted ChatGPT connector URLs. Existing legacy Action clients remain separate and usable until revoked.

`lib/mcp.ts` implements stateless JSON-RPC/Streamable HTTP with public initialize/tools-list/ping, JSON or SSE replies, no server-side session, origin checks, per-tool OAuth security schemes and tool-level authentication metadata. The four tools are getMealRecipients, prepareMealBatch, getMealBatchStatus and getDailyNutritionSummary. The owner grants the summary its own read permission. They reuse the existing gateway and meal validation. Only draft preparation changes private pending state; receipt/status is read-only. The endpoint rejects arbitrary approval fields and binds every protected call to the server-owned MCP resource identifier.

`supabase/household-mcp.sql` changes MCP to one shared account with two owned New/Ben profiles. A native human must explicitly consent to household access; existing grants are not automatically expanded. MCP clients are creator-only. Private recipient aliases map to that owner's two profiles and the same resolver controls discovery and inserts. No diary/profile data is copied from another account and public table RLS remains unchanged. Legacy GPT Actions retain the earlier per-account consent model.

`supabase/mcp.sql` adds integration kind, resource binding on codes/tokens/drafts, approval audit fields and a shared private commit helper. MCP authorization requires S256 and the exact resource through both authorization and exchange/refresh. A token for the MCP audience cannot be replayed at the legacy REST resource. Issuer `iss` is returned on successful/denied authorization redirects.

**Human review is enforced by the server, not model hints.** An MCP draft cannot be committed by the OAuth token, even with a forged approved flag. The owner opens `/gpt/review/<draft_id>` with their native Supabase session, reviews both immutable entries and clicks one confirmation button. The private helper locks current client/consents/links/draft and appends all entries atomically. Other native accounts cannot approve that draft. The MCP status tool then returns the original receipt without another write. Legacy REST commits still retain the prior Action confirmation flow.

`supabase/verify-mcp.sql` tests required resource/S256, audience rejection, inability of a model token to approve, native owner checks, paired atomic append, audit, rounding, separate totals/goals and replay in a rollback-only transaction. The full legacy OAuth batch verification also remains valid. Transport/auth metadata tests are in `tests/mcp.test.mjs`. User guidance is at `/plugin/setup.md` and `/plugin/instructions.txt`.

## Legacy Daily Fuel GPT: scoped OAuth and joint meal logging

The integration is deployed at `/gpt`. It prepares connection settings and exposes `/api/gpt/openapi`, `/gpt/instructions.txt`, `/gpt/setup.md` and `/gpt/privacy`. A user must create/save their GPT, register its exact callback through the signed-in setup page, copy the one-time client credentials into the GPT editor, and grant access. No real OAuth clients/grants are automatically created or activated by setup. Both people must independently select their own profile and enable partner logging for the **same** GPT client before one connected ChatGPT conversation can append meals for both.

`supabase/gpt-actions.sql` adds private client, consent, code, token and draft/receipt tables, all denied direct API access, plus a narrowly authenticated `gpt_bridge` RPC. Applied remote changes include `add_scoped_gpt_oauth_and_atomic_meal_batches`, `recheck_receiver_client_membership_for_gpt_batches`, `invalidate_gpt_codes_on_consent_withdrawal` and `serialize_gpt_token_exchange_with_consent_changes`. The fresh schema includes their final definitions. Account links still confer menu lookup only; bilateral, per-client logging consent is a separate capability and does not merge diary/profile access.

This is a confidential authorization-code OAuth bridge on the app's own domain, compatible with GPT Actions. It uses existing Supabase sessions only for setup/consent, and issues independent opaque, narrowly scoped capabilities for the Action. It does **not** hand a full Supabase session to ChatGPT. Codes expire in 5 minutes and are single-use, optional S256 is verified, access lasts 1 hour, and rotating refresh credentials expire after at most 30 days. Refresh reuse revokes the family. Withdrawal invalidates tokens and unused codes; profile changes rotate recipient IDs and invalidate old credentials. Secrets/codes/tokens have 256 bits of randomness and are persisted only as SHA-256 hashes, with raw credential verification inside Postgres. No service-role key or OpenAI API key is required by the web app.

The private security-definer gateway deliberately distinguishes native session-only consent operations from opaque-token operations. Token operations can only list authorized recipient aliases, prepare immutable nutrient drafts and append confirmed batches. They cannot read diary/body/goal data, alter an old meal, create an account relationship or grant themselves a partner. Client membership, both consents and account links are rechecked for new writes. Consent/client/relationship rows and drafts are locked during commits; exchange/rotation is serialized with consent changes. Public entries/profiles/weights policies stay owner-only.

The API flow is `GET /api/gpt/recipients` → `POST /api/gpt/meal-drafts` → `POST /api/gpt/meal-drafts/{draft_id}/confirm`. Preparing does not affect the diary. The last Action has `x-openai-isConsequential: true`, requiring ChatGPT's per-operation approval; the server requires the pre-existing immutable draft. One confirmation appends one or two distinct recipients in a single transaction. Duplicate prepare UUIDs with unchanged normalized values return the same draft; changed values using that UUID return 409. Repeating a committed draft returns the original receipt without appending. Idempotency is durable in Postgres, including across server restarts; the in-process HTTP throttle is only best effort. A receipt retry after successful recording does not repeat a write. OAuth revocation still invalidates the connection.

Estimated records carry `nutrition_source=chatgpt_estimate`, shown in the diary. Exact label/user totals can be identified separately. The web app refreshes its own records when it regains focus; partner journal rows are never loaded into its totals. OAuth secrets are only shown once in setup and must be copied by the owner, outside chat/public files.

Verification: `tests/gpt-actions.test.mjs` exercises request validation, callbacks/state/S256 syntax, own-versus-pair shapes, consequential schema flags, real route handlers with mocked transport, conflict/permission handling and Basic/form token exchange. `supabase/verify-gpt-actions.sql` exercises the actual gateway under test identities with **all data rolled back**, covering code binding/replay, S256, bilateral consent, pair atomicity, durable replay/conflicts, separate totals/goals, stale consent, hash non-replay, outsiders, refresh rotation/reuse and revocation/re-consent. Live HTTP checks with anonymous/invalid credentials were rejected with 401; OpenAPI is readable. The positive authenticated HTTP→database→ChatGPT path still needs the owner's first GPT registration/linking. No committed production test identities/credentials were created. UI checks use isolated, synthetic account fixtures.

## Verification

```sh
npm test
npx tsc --noEmit
```

`supabase/verify.sql` uses a transaction with disposable reserved test identities and rolls everything back. It verifies CRUD, import retries, atomic rollback, profile mapping, immutable diary snapshots and account isolation. It has been executed successfully against this project. Anonymous REST reads were checked and rejected with 401. The latest Supabase security advisory flags disabled [Leaked Password Protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection); database RLS remains enabled and ownership-based.

Historical ingredient, recipe and pantry records remain covered by the SQL verification scripts. The browser tests below exercise read-only meals and the ChatGPT shortcut.

## Deployment

Vercel project `daily-fuel` in `thossapron29's projects` is linked to this public GitHub repository. Pushes to `main` trigger production deployments. Production and Preview have `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` configured in Vercel; `.env.local` is not committed.

The public repository excludes environment files, local agent skills, generated review screenshots, dependencies and build output. Profile defaults are generic examples; existing Supabase settings are retained via the initializer's ignore-duplicates behavior.

For a future custom domain, update the Supabase Auth Site URL and add only the intended exact redirect URLs. No service-role key is needed by this app.


### Daily nutrition check-ins

`lib/nutrition-insights.ts` distinguishes macro/calorie planning targets from adult nutrient limits. Dashboard shows persistent over-plan amounts and a dismissible five-second toast once per account/profile/date/nutrient per browser tab session. Protein completion is not treated as an upper limit. Sodium uses a <2,000 mg/day adult reference; free sugar allowance uses 10% of the selected calorie target / 4 g, clearly labeled as a planning reference. Total sugars are recorded separately and are not compared with the free-sugar allowance. Reference: https://www.who.int/news-room/fact-sheets/detail/healthy-diet

`supabase/extra-nutrients.sql` (remote `add_optional_meal_sugars_and_sodium`) adds nullable `sodium_mg`, `total_sugar_g`, `free_sugar_g` eaten-portion snapshots to entries, bounded finite-value checks and a free-vs-total consistency constraint. Existing rows stay NULL. Local imports, MCP drafts, review and receipts preserve optional values. Legacy requests retain their existing hashes.

The Dashboard reports coverage per nutrient (e.g. 2/6 records) and labels estimates. Unknown is never zero, and partial under-limit totals are never shown as a complete daily result. ChatGPT should use label/brand/sauce quantities first and omit uncertain optional nutrients instead of inventing zeros.

Verification: `npm test`, production build, `supabase/verify-extra-nutrients.sql` with full rollback, existing MCP/Actions regression checks, and isolated browser fixtures for 375/768/1024/1440 layouts, optional validation, clearing to unknown and known zero. No real diary entries are fabricated for this feature's tests.

## Training

**Training** at `/training` uses the same sign-in and the same two profile UUIDs. Anyone using that login can read and edit training for both people. No fitness permissions are granted to existing MCP clients.

### Database rollout

For a fresh database use the complete `supabase/schema.sql`. For an installation already up to date through `daily-summary.sql`, apply these incremental files in order before deploying the new UI.

1. `supabase/fitness.sql` adds versioned fitness settings and extends the existing backup import guard. A household with saved fitness settings is no longer empty.
2. `supabase/workout-plans.sql` installs the catalog validation and scoped plans. Drafts can be edited. Approved plans are immutable, so editing one creates a copy.
3. `supabase/workout-sessions.sql` adds one active session per profile, conditional updates and immutable completed sessions.
4. Apply `supabase/migrations/20261218093224_personal_fitness_history.sql` and `supabase/migrations/20261218093637_training_exercise_variants.sql` in order to add the private history feed and updated exercise validation.

Check the existing schema first, run the migrations in a transaction on staging and run `supabase/verify-fitness.sql` there. This verification uses temporary identities in a rolled-back transaction. For an application rollback, keep the additive tables and restore the previous client. Do not rerun the bootstrap on an existing installation.

The curated exercise catalog is in `lib/training/catalog.ts`. Keep stable exercise IDs, weight conventions and movement keys when extending it. The Node tests compare the SQL projection with that catalog. A session links to its approved plan with a composite key. Each session row holds a bounded JSONB snapshot with distinct UUIDs for actual exercises and sets. Changing exercises closes the old block and carries only the remaining set count forward. Completed sets keep the actual load and exercise. History uses the recorded session timestamps, including rest, and shows the original plan alongside actual results.

### Generate a training plan

Sign in, choose a profile and save its fitness settings once. Training resumes an active workout first. On **แผนฝึก**, the app prioritizes confirmed plans scheduled for today in Bangkok that have no completed session today. It checks beyond the first page of saved plans when necessary. The date selected on the food screen does not change the training date. After a workout, review the latest results in **ประวัติ**. Previous sessions and imported activity remain available there.

Choose **ให้ AI จัดแผน** to open the planner. The workout type and duration default to that profile. Choose your current readiness and tap **สร้างแผนด้วย AI**. Review the suggestions, change any exercise or target, save for later or choose **ยืนยันและเริ่มฝึก**. Manual planning stays available under **จัดแผนเอง**. Generation itself never writes a plan or starts a session.

`POST /api/training-plan` authenticates the Supabase bearer token, reads the selected profile’s latest fitness version, completed workouts and imported observations, then checks the version again before responding. It summarizes lifetime experience and sends at most eight recent exercise summaries from the last 28 days. The existing training tables and approval rules remain in use. The optional `origin: "ai"` marker sits inside the plan JSON. The history migrations above are required. MCP meal permissions remain unchanged.

The OpenAI Responses API receives goal, experience, frequency, eligible exercises, time, readiness, training and cardio summaries. When explicitly selected, the app also sends InBody changes for the latest two comparable tests from the same device model and similar times of day. The server excludes profile IDs, names, gym and station names, raw notes, trainer references and health text from the model input. The goal is free text, so keep private details out of that field. Use the explicit exclusion controls in the profile. Health notes are shown locally for review. Recorded pain on a specific exercise excludes its movement pattern from generated choices within the recent history window.

Structured Outputs constrain exercise IDs and targets. Application code validates all choices, selects compatible alternatives and estimates duration including setup and rest between sets. The estimate excludes warm-up and cool-down. Starting loads can reference the first completed set of the same exercise when the target is comparable. Machines and cables require a station label and the same fitness version. A light session leaves loads blank. Review equipment and weight before training.

Set `OPENAI_API_KEY` on the server. `OPENAI_TRAINING_MODEL` defaults to [gpt-6.3-astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) with high reasoning effort, 8,192 output tokens and an 85-second shared model timeout. The API uses `store: false` and logs model, status, token counts and estimated cost without prompts or workout content. Check [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) for provider-side retention. The local demo has no authenticated AI requests.

The training endpoint allows one in-flight request per account, four attempts per minute and 24 per rolling day per process. It retries one transient upstream 502, 503 or 504 within the same timeout. The optional `OPENAI_TRAINING_MONTHLY_USD` setting reserves an estimated cost before each provider request. Zero disables calls. Leave it empty for no local USD cap. The cost estimate uses the selected model’s standard text rates in `lib/ai-pricing.ts`. A configured budget blocks unpriced models. These counters reset on server restarts and are independent across replicas, so they cannot enforce a shared monthly cap across Vercel instances or the nutrition endpoint.

### Monthly AI usage

Open **Settings → ค่าใช้จ่าย AI รายเดือน** or `/ai-usage`. Both profiles share a $100 monthly reference budget. It is a display target, independent of OpenAI credits and the optional per-process training guard. The page groups requests by the month they were recorded in Asia/Bangkok, including when reviewing older meals. Refresh to see calls from another device.

For existing installations, apply `supabase/migrations/20261221150351_ai_usage_events.sql` before releasing the API code. Fresh installs use `supabase/schema.sql`. Run `supabase/verify-ai-usage.sql` in an isolated database. Both API routes use the caller’s JWT. The database sets the account and timestamp. RLS restricts reads and appends to that account. The estimates are informational because authenticated account members can append their own usage records. Never use this ledger as a billing authority.

The app records feature, requested model, token counts and a price snapshot in billionths of a US dollar. It never records prompts, workouts, nutrition, credentials or output text in the ledger. Rates for standard text requests are maintained in `lib/ai-pricing.ts` using [model pricing](https://developers.openai.com/api/docs/pricing) and [prompt cache pricing](https://developers.openai.com/api/docs/guides/prompt-caching). Reasoning tokens count as output. Cache reads and writes count as parts of input. The local nutrition result cache avoids provider calls entirely.

Tracking starts when deployed. Incomplete responses still count when usage is available. Unpriced calls are flagged separately. Logging retries once on transient failures with the same event ID. A failed write can cause an undercount and emits `ai_usage_save_failed` without credentials or health content. For exact charges and activity outside this app, use [OpenAI Usage](https://platform.openai.com/usage).

### Imported fitness history

The history tab shows separate profile-scoped imported observations. App workouts still require an approved plan and an exact start time. The import stores local dates, optional times, provenance, file hashes and source page numbers separately, preserving the original nutrition profile. An authenticated household can read its records under RLS. Import writes are reserved for authorized maintenance. A shared login can see both profiles.

Keep source files, transcriptions and generated data outside Git. For a reviewed ZIP, `scripts/fitness_handoff.py` provides `prepare(archive, snapshot_date)` for deterministic data conversion. For handwritten sheets, visually verify the original pages before calling `scripts/pt_transcript.py` with reviewed labels, unit conventions, exercise mappings and annotations. Never treat the unverified OCR index as confirmed sessions. A transcription line represents one dated half-page. Use `page YYMMDD HHMM title|label loadxreps*count|label reps`. A missing count stays unknown. Warmups and drops have prefixes `w` and `d`. Slash-separated repetitions are combined only when specifically confirmed.

Resolve the target owner and profile UUID from the authorized household before loading any rows. In one transaction per batch, assert the recipient, check overlapping native workouts, reject conflicts on a reused source key, insert unseen rows and verify the payloads before committing. Never put health data in schema migrations. The primary key protects replays. Never change an existing profile or fabricate sessions to fill gaps. Test the import helpers with `python3 -B -m unittest discover -s tests -p 'test_*.py'` and test database isolation with `supabase/verify-personal-history.sql` in an isolated database.

The planner ignores unverified, skipped and attendance-only records, warmups and unknown repetitions. It uses completed sets as evidence, including source page and date on review. Machine readings without station identity and historical PT loads never supply a starting weight. The combined split setting lets Push include knee-dominant work and Pull include hip-dominant or leg curl movements. History-based exclusions are checked alongside current restrictions in both the catalog and database. A later symptom-free record does not remove them. Blood pressure, source files, identity, free-text health notes and raw scans stay out of model requests.

### Using Training

- Save each person's goals, available equipment and restrictions first. Explicit exclusions filter both main and substitute exercises. Free-text health notes are reminders only. Pain entries never clear an exclusion.
- Create a manual plan, give each machine a consistent gym and station label, then review and approve. Machine comparisons require a matching label. Recent performance uses the history loaded for this profile. Load older pages from ประวัติ when needed.
- Start online, then mark sets, edit the next set, swap exercises, record pain or skip. The timer recomputes from an absolute deadline. Review the completed sets and optional feedback before confirming the end. Volume counts external load times repetitions, doubling for two dumbbells or two plates and summing left and right counts for unilateral movements. Bodyweight repetitions are shown separately.
- During a connection drop keep the training page open. The signed-in client queues the pending snapshot in IndexedDB under the account and profile, retries on reconnect, and removes the pending copy on acknowledgement. If you leave during an outage, reopen that profile in Training online on the same device. A version conflict pauses writes until you decide whether to discard the unsynced changes. Avoid simultaneous editing of one session. Cold offline startup is outside this milestone. The local demo uses separate browser storage and never imports training into cloud accounts.

### Browser verification

The Playwright CLI scenarios run in fresh browser contexts with synthetic data on port 3317. Use an isolated local checkout. Create `output/playwright` for screenshots and open a Playwright CLI session with `playwright-cli open about:blank`.

- For `tests/browser/training-demo.js` and `tests/browser/training-today.js`, start `pnpm dev --hostname 127.0.0.1 --port 3317` with the three public Supabase variables explicitly set to empty strings. This exercises the empty diary and ChatGPT link, profiles, planning, resume after refresh, exercise changes, completion and layout checks.
- For `tests/browser/training-sync.js`, restart the same local server with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3379`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture-public` and an empty legacy anon key. Playwright intercepts the AI and Supabase requests, checks AI failure, plan review, edits and approval, tests offline recording and completion, and simulates a lost acknowledgement.

Run `playwright-cli run-code --filename=tests/browser/training-demo.js` or the corresponding sync file while its server is active. Keep these files as expressions without a trailing semicolon for the CLI.

### Responsive PWA layout

The same workspace uses a fixed five-tab bar up to 1024 CSS pixels wide and a top navigation row on larger screens. The compact Today view includes a week picker and a link from each profile’s meal count to that person’s read-only diary. Installed mode keeps the same offline limits described above.

Run `playwright-cli run-code --filename=tests/browser/mobile-shell.js` against the local demo configuration above in Chromium. The test checks safe areas, tap targets, scroll clearance, active tabs, history navigation, date selection and independent views of confirmed and historical meals. Use a production build on localhost to check service worker registration and the generic offline page.
