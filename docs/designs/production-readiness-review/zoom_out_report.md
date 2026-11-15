# Goldfish Review Report: Stage 5, Initial Zoom Out

**Target:** `docs/designs/production-readiness-design.md` (lines 1-1319, full file)
**Standard:** `zoom-out-standard.md`
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

**Verdict:** revise before approval. No blockers, 5 Major, 7 Nits. The reviewer found the goal clear and the plan aimed at the cause, and close to the review and the brief.

## Prioritized Findings (Blockers -> Major -> Nits)

### Z5-1. An option that removes most of the accepted costs was never weighed - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Technical Plan section 1 (lines 283-403, especially 365-403); Decisions (548-555); Alternatives B (585-599) and L (696-703); Rollout (749-759).
* **Discrepancy Description:** Fetching at build time, started by a deploy hook, brings costs the design accepts: every build including unrelated pushes depends on YouTube; a removed video blocks every deploy until the hand file is edited; the live site can run ahead of `facts.json`, so what is live cannot be rebuilt from a commit and reverting one commit does not undo the data; the daily rebuilds are never audited. Alternative B was rejected mainly for GitHub's 60-day switch-off.
* **Rationale & Recommendation:** Weigh a variant: keep the planned Vercel cron, but have `/api/refresh` fetch and guard itself, and when the shown facts change commit `facts.json` through GitHub's contents API instead of calling the deploy hook. No 60-day switch-off; the key stays in one place; a commit made with the owner's token is the owner's push; builds become offline and depend only on the commit; an outage or a removed video fails only the refresh; "before" is the previous commit, which closes the guard's known gap; every data change is a push, so the every-push audit covers it; `scripts/facts.mjs` is no longer needed to bring the repository up to date. Costs: a GitHub token replaces `DEPLOY_HOOK_URL`, and failures need another way to reach the owner, such as the function opening a GitHub issue. Add it as an alternative for the owner to decide before step 7, after checking that the host deploys a commit pushed through the API.

### Z5-2. `/api/channel` is no longer needed once the site rebuilds daily - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 360-363; Alternative H, third bullet (657-660); file entries 22, 25, 26 (1089-1126).
* **Discrepancy Description:** The endpoint is kept only to update subscribers and total views more often than daily. `facts.json` already holds both, every build writes them, and the nameplate shows them as "4.76 M" and "355 M", where a figure a day old looks the same. Keeping it keeps two writers for two figures (the pattern goal 5 removes), a runtime YouTube call, `src/lib/live.ts`, the runtime blocks in `main.ts`, and step 1's error-string fix.
* **Rationale & Recommendation:** Delete `api/channel.ts`, `live.ts` and their callers; the nameplate's "as of" line becomes a build token. If the owner keeps it, record a reason other than "a day old".

### Z5-3. `virtual:facts` is a second path for data the page already carries - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 327-329, 818-823, 926-931; files 21-23 (1081-1104).
* **Discrepancy Description:** The scripts need four values: the latest video's id, title and date, and the total. `camshaft.ts` already collects every `.row`, so the count is there; `sorter.ts` already counts cards; the plugin writes the latest block and can put `data-id` and `data-title` on `#gimbal` and a `<time datetime>` in the `since` block. The existing machines read the page (`data-odo`/`data-key`, `data-family`, `.row[data-id]`), as the brief notes at its line 61.
* **Rationale & Recommendation:** Drop `virtual:facts` and `src/facts.d.ts`; have `main.ts`, `ideas.ts` and `camshaft.ts` read the DOM; cut `videos.ts` to its URL helpers. One path from build to browser.

### Z5-4. The list of what the machines read from generated markup is incomplete - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 320-337, 1032-1034, 1058-1060.
* **Discrepancy Description:** Lines 331-333 list `.row`, `.drawer__part`, `.sort__card` as the contract. In the code, `drawers.ts` reads `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin`, `.drawers__head` and never `.drawer__part`; `camshaft.ts` also reads `.row__title` and `.ledger__roll`, with rows between `.ledger__year` separators. The `latest` marker block replaces markup that two unlisted machines read: `pickplace.ts` reads `[data-part]` in `#now` (missing, the gantry silently assembles nothing and the height audit would not notice), and `gimbal.ts` reads `.gimbal__ring`, `.gimbal__frame`, `.gimbal__play`, `.gimbal__tilt`. The nameplate token feeds `odometer.ts` through `data-odo`.
* **Rationale & Recommendation:** Use marker blocks only for the repeated lists (ledger, drawer contents, sorter cards). Fill single values in `latest` and `since` with tokens in text and attributes, so the gimbal and `data-part` structure stays hand-written. Write the full selector list in the Technical Plan.

### Z5-5. The README check makes documentation part of the deploy gate - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 544-545; file 5 (907-924); file 38 (1238-1248).
* **Discrepancy Description:** A check compares the README's headings and table rows with the machine list and fails on a difference. Unit tests run inside `build`, so a README heading written in words or a reworded table row would stop a deployment; that is parsing prose. The README already disagrees with itself ("The About page's three machines" sits over six rows). The `video` field in `machines.json` is read by no count.
* **Rationale & Recommendation:** Drop the README check; take the counts out of the README headings or point the README at `machines.json`. Keep `machines.json` as the only source for the counts the site states. Drop the `video` field until something reads it.

### Z5-6. A CSS media feature could replace the inline script, its policy hash and the build check - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 450-458, 840-842, 1151.
* **Discrepancy Description:** The one inline script only adds the `js` class, used in 19 places in `page.css` and `about.css`. `@media (scripting: none)` and `(scripting: enabled)` give the same result in current browsers (Chrome 120+, Firefox 113+, Safari 17+).
* **Rationale & Recommendation:** Switch, removing the script from five pages, the hash in `vercel.json`, the post-build comparison and its test, and the silent failure it guards. If the script stays, move the hash check into the unit tests; a facts plugin reading the host's header config is the wrong place.

### Z5-7. Vite already maps the clean URLs in development and preview - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 418-420, 822-824.
* **Discrepancy Description:** Vite 6.4.5's `htmlFallbackMiddleware` rewrites `/about` to `/about.html` when the file exists, in both the dev and preview servers. The host already has `cleanUrls: true`.
* **Rationale & Recommendation:** Delete the plugin's URL mapping; step 3 changes only the hrefs.

### Z5-8. `/api/refresh` calls the site's own `/api/vote` over HTTP - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 391-392, 955-958.
* **Discrepancy Description:** An extra network hop on the one keep-alive that already works, and the design does not say which address to call.
* **Rationale & Recommendation:** Move `kv()` and `totals()` into `api/_store.ts` (underscore files are not deployed as functions) and import it from both. Or keep `/api/vote` as its own cron entry after checking the plan's cron limit.

### Z5-9. `scripts/icons.py` needs Pillow, a new Python dependency - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 972-978.
* **Discrepancy Description:** `scripts/og.py` already renders images with Playwright; the icon is three shapes.
* **Rationale & Recommendation:** Render the inline SVG at 32 and 180 px with og.py's Playwright setup, or make the two PNGs once and commit them without a script.

### Z5-10. The architecture section drops into implementation detail - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 504-528 (a 22-line CSS block) and 346-353 (the 18- and 40-character thresholds).
* **Rationale & Recommendation:** Move the CSS and the numbers to the implementation plan, file 33. Keep the layout's intent in the architecture; the sketch image is the record.

### Z5-11. The 1920x1080 check is a one-off flag - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 1210-1211, 1292-1293.
* **Discrepancy Description:** 1920 is a sign-off size and the size the review judged item 7 at; a one-off `--size` option lets it regress unnoticed.
* **Rationale & Recommendation:** Add `[1920, 1080]` to `SIZES` in `audit.mjs` and drop the option.

### Z5-12. `family` values in the hand-kept file are not checked - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 815-817, 902-903.
* **Discrepancy Description:** In `sorter.ts`, `Math.max(0, families.indexOf(family))` sends an unknown family to bin 0, "Can't miss", silently; with a typo the video has no drawer marker and appears in no drawer.
* **Rationale & Recommendation:** Fail the build on an unknown `family`, with a unit test.

## Not checked by the reviewer

It did not verify that a commit pushed through GitHub's contents API deploys on the host's free plan, or the plan's current cron limit, and it ran nothing. Z5-1 depends on that deploy check.
