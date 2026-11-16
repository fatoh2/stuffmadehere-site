# Goldfish Review Report: Stage 5, Initial Zoom Out (round 2)

**Target:** `docs/designs/production-readiness-design.md` (lines 1-1554, full file, commit 03437c3)
**Standard:** `zoom-out-standard.md`
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`; a text copy of YouTube's developer policies saved on 2026-11-16 (reviewers cannot open URLs)
**Withheld:** the round 1 reports in `docs/designs/production-readiness-review/`, so this read is independent

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

**Verdict:** approve after changes. There are no Blockers, 2 Major findings and 5 Nits. The reviewer judged the facts plan the right size for the problem. Its main finding is that the plan applies YouTube's 30-day rule to the repository only, and not to the copies the host keeps and serves.

The reviewer also read, to check claims: `api/channel.ts`, `api/vote.ts`, `src/lib/live.ts`, `src/data/videos.ts`, `src/main.ts`, `src/ideas.ts`, `camshaft.ts`, `servo.ts`, `escapement.ts`, `scripts/audit.mjs`, `scripts/og.py`, `vercel.json`, `package.json`, `tsconfig.json`, `vite.config.ts`, `audit.yml`, `README.md`, the production review, and the stylesheets' `.js` rules.

## Prioritized Findings (Blockers -> Major -> Nits)

### Z5-1. The 30-day rule stops at the repository; the host keeps copies, and the monitor can be fooled - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 330-339, 376, 591-595, 605-606, 641-649, 851-852, 930, 941, 944, 996-997; Open Question 5 (231).
* **Discrepancy Description:** Alternative C is rejected because "a strict reading of the 30-day rule" counts every past copy in the public history as storage (645-646). The chosen route has the same kind of copies, and the design names none of them. There are four gaps:
  * **Old deployments.**
    * Every production deployment is a full copy of the pages, with YouTube data built in.
    * The host keeps old deployments for instant rollback, and the daily rebuild makes about 365 of them a year.
    * Under III.E.4.d, data older than 30 calendar days must be deleted or refreshed.
    * The design never says how long the host keeps deployments. If Open Question 5 finds the free plan rolls back only one step, the older copies serve no purpose.
  * **Rollback hides the problem.**
    * The heartbeat ping is sent from inside the Vite build, at the end of a successful build, before the host puts that build live (376, 996-997).
    * Line 852 says a rollback "pauses the promotion of later builds until undone".
    * So after a rollback the daily builds keep succeeding and pinging, and the monitor stays quiet while the live site serves old data. That is the exact failure the heartbeat exists to catch (339, 606).
  * **The gap between steps 4 and 7.**
    * Step 4 puts YouTube data on the live site, but the daily job only arrives at step 7, after two sign-off steps.
    * In between, only a push refreshes the data, and no monitor is watching.
  * **Screenshots.**
    * The repository already holds pictures of the live site: the sketches in `docs/designs/assets/` and the build-log screenshots in `public/log/`.
    * The plan asks for several screenshot sets (930, 941, 944).
    * After step 4, screenshots of production carry API data, and nothing keeps them out of git.
* **Rationale:**
  * Following III.E.4 is the stated reason for choosing the daily rebuild over the simpler committed-file options (B, C and D). If the chosen route also keeps old copies, that reason for rejecting those options no longer holds.
  * Every production deploy now needs the API key (368-370). If the key were withdrawn after a policy complaint, every deploy would stop.
* **Suggested fix** (settings and sentences, no new code):
  * Set the host's deployment retention for production deployments to 30 days or less, and say so under "Rollout and rollback".
    * Check in the dashboard that the free plan offers this, on the same visit as Open Question 5.
    * If it does not, record it as a limit the owner accepts.
    * The chosen route stays right either way, because git history cannot be cut back the same way.
  * Add: "The heartbeat cannot see a rollback; undo any rollback, or promote a fresh build, within a few days."
  * Add to the order: "From step 4 until step 7 lands, production is rebuilt at least every 30 days; any push does it."
  * Add: "Screenshots of production pages are not committed; sign-off screenshots come from a fixture build or stay outside the repository."

### Z5-2. Deleting `/api/channel` leaves two unused methods in the machines, and step 4's type check fails - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 881-882 ("each file below is listed once"), 937, 1191, 1270-1277 (file 20), 1279-1285 (file 21).
* **Discrepancy Description:**
  * Two methods exist only to receive the `/api/channel` figures:
    * `src/mechanisms/odometer.ts`: `OdometerHandle` and its `set()` method (29-32, handle at 119-137). Only `main.ts` 139-146 uses it, to roll the nameplate.
    * `src/mechanisms/escapement.ts`: `setSince()` (9-20). Only the `/api/channel` block in `ideas.ts` 57-76 uses it.
  * The design removes both callers but lists neither file.
  * After step 4, `const plate` (`main.ts` 138) and `const clock` (`ideas.ts` 56) are never read.
  * `tsconfig.json` sets `"noUnusedLocals": true`, so `tsc --noEmit` fails. That check is the first part of `npm run build` (1191), which is step 4's exit check (937).
* **Rationale:** The file list claims to be complete, yet as written step 4 fails its own exit check. The quick fix of dropping the two variable names would leave two unused methods behind in the machines.
* **Suggested fix:** Add both files at step 4:
  * Delete `OdometerHandle` and `set()`, so that `mountOdometers` returns nothing.
  * Delete `EscapementHandle` and `setSince()` the same way.
  * In files 20 and 21, call `mountOdometers(...)` and `mountEscapement(...)` without keeping the result.

### Z5-3. Two generated phrases describe YouTube figures as something else - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 356-358, 389-392, 434-435, 1006-1009 (the view phrase), 1020 (`total` on the video drum).
* **Discrepancy Description:**
  * **"People."** The view phrase says "About 2 million people have watched it", but a view count counts views, not people. III.E.4.f requires API data to be "presented accurately".
  * **The video total.**
    * The site's total is its own count under its own rule: longer than 180 seconds, not live, not on the ignore list. The design says it will not match YouTube's channel total (389-392).
    * On the nameplate it sits beside YouTube's subscriber and view figures, under the label "videos since March 2020".
    * III.E.4.h requires a clear note when figures that do not come from YouTube are shown next to YouTube's figures.
* **Rationale:** Today the view phrase is one hand-typed sentence (`index.html` line 138). The design turns it into a rule that rewrites it at every upload. If Open Question 3 finds Shorts, Shane's channel page will show a different video count from the site's.
* **Suggested fix:**
  * Change the phrase to "About 2 million views so far."
  * Label the drum as the site's own count, for example "videos on this site since March 2020", or add a few words to the plate's sub line saying which figures come from YouTube.

### Z5-4. The privacy note leaves out what YouTube asks every API client to show - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 168-172 (goal 8), 535-536, 1530-1536.
* **Discrepancy Description:** Section III.A of the same policy asks for two things that the three proposed sentences leave out:
  * a link to YouTube's Terms of Service;
  * a privacy note that says the site uses YouTube API Services and links Google's Privacy Policy.
* **Rationale:** The note is being written and approved now, before step 9, and every deploy now depends on keeping the key.
* **Suggested fix:**
  * Add one sentence with two links: "The video facts come from YouTube API Services; see YouTube's Terms of Service and Google's Privacy Policy."
  * III.A also asks users to agree before use. Whether that applies to a read-only fan page is the owner's call; record which way it went.

### Z5-5. Moving every `.js` rule into `@media (scripting: ...)` breaks three machines on older browsers, and the simpler option is not weighed - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 176-177, 488-490, 527-533, 1375-1376, 1431-1432. Alternatives (615-813) has no entry for this.
* **Discrepancy Description:**
  * Older browsers lack the `scripting` media feature: Safari before 17 (which the design notes), Chrome before 120 and Firefox before 113. They skip both `@media (scripting: enabled)` and `@media (scripting: none)`.
  * While running scripts, those browsers then lose the scripted rules:
    * the gantry stays hidden (`page.css` 207-208);
    * the CNC heading's real text stays visible under the machined canvas (`page.css` 374);
    * About's painting-robot canvas never shows (`about.css` 9-12).
  * The audit runs current Chromium and does not test WebKit, so nothing would catch this.
  * The one-line `js` script is identical on all five pages, so one hash in `script-src` would let it keep running with no CSS change. The design lists "needs no hash" as a gain but never weighs keeping the hash.
* **Suggested fix:** Pick one of these two and record the other in Alternatives:
  * Keep the inline script and add its one hash to `script-src`. This drops the CSS move from step 3 and from file 32.
  * Keep the move, but leave the scripted rules as they are and put only the scripts-off overrides inside `@media (scripting: none)`. It is the same amount of work, and older browsers keep the scripted state they need.

### Z5-6. Twenty lines of CSS in a design document - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 1399-1421 (also 568-570).
* **Discrepancy Description:**
  * File 31 copies the sketch's style rules down to pixel and font-size values.
  * The decisions behind those rules are already stated at 556-566: 7:5 columns, bottoms aligned, a 110 px gutter, the heading at the house size on two lines, and the still at full column width.
  * Sign-off is on screenshots anyway.
* **Rationale:** The block will stop matching the shipped stylesheet as soon as step 6 starts, and it invites review of numbers that the screenshot sign-off decides.
* **Suggested fix:** Replace the block with "start from the sketch's styles" plus a path to where those styles live. Keep the list of decisions at 556-566.

### Z5-7. Checking the live site's data needs no new tool - Severity: Nit (optional)
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 475-479, 608, 871-872.
* **Discrepancy Description:**
  * The Future Improvements entry "Auditing production's data" reads like new work, but `scripts/audit.mjs` already audits a running site with `--url` (its line 12).
  * The only missing piece is something that starts the audit after a production deploy.
  * One candidate is a workflow on GitHub's `deployment_status` event. GitHub does not switch that event off after 60 quiet days, as it does with scheduled runs.
* **Suggested fix:** Reword the entry as "start the existing `--url` audit after each production deploy". Before relying on the event, check that builds started by the deploy hook raise it. This plan's scope does not change.

## Checked and found sound

* **The root problem.** One hand-kept file plus a daily fetch, building every list and count, answers item 1 of the production review directly. Apart from Z5-6, the plan stays at the level of parts and how data moves between them.
* **Reuse:**
  * `data-own-wheel` (`servo.ts` line 85) for the door;
  * `thumb()` and `watchUrl()`;
  * `og.py` for the icons;
  * the existing `.only-wide` / `.only-narrow` pair for the sorter's short name;
  * store helpers moved into `api/_kv.ts` instead of the site calling itself over the network.
* **The supplied machines match the "What stays hand-written" list (410-416):**
  * `drawers.ts` reads `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin` and `.drawers__head`;
  * `sorter.ts` reads `data-family` on cards and bins, and works out its own counts;
  * `gimbal.ts` reads the four `.gimbal__*` elements;
  * `odometer.ts` reads `data-odo` and `data-key`.
* **Headers.** The Permissions-Policy and the content security policy still allow everything `gimbal.ts` uses: tilt, muted autoplay, fullscreen and the `youtube-nocookie.com` frame.
* **Policy quotes.** The quotes from III.E.4.b and III.E.4.d (333-335) match the saved policy text.
* **Inline styles.** The figure "41 inline style attributes" (811) matches a count across the four pages.

## Not checked by the reviewer

* The host's deployment-retention options.
* How far back the free plan can roll back.
* Whether builds started by the deploy hook raise GitHub deployment events.

Z5-1's fix depends on the owner checking the first two in the dashboard.
