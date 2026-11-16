# Consolidated Review Report, round 2

*Line references in this report and in the stage reports point at the reviewed version of the design, commit 03437c3. The round 1 reports are in the folder above this one.*

**Target:** `docs/designs/production-readiness-design.md`, 1554 lines. FeatureRange is lines 1-878 and DetailedRange is lines 879-1554.
**Mode:** a consolidated report using all review rubrics, run without checkpoints.
**Date:** 2026-11-16
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts` and `odometer.ts`.
**Supplied by the author:** a plain-text copy of YouTube's developer policies, saved on 2026-11-16, because reviewers cannot open URLs.
**Withheld from every reviewer:** the round 1 reports, so that this round is an independent read.

## Stage and reviewer status

| Stage | Report | Reviewers | Status | Findings as raised |
| --- | --- | --- | --- | --- |
| 5 Initial zoom out | `zoom_out_report.md` | zoom-out | completed | 0 Blocker, 2 Major, 5 Nit |
| 6 Comprehension | `comprehension_report.md` | comprehension | completed | 0 Blocker, 9 Major, 14 Nit |
| 7 Critic | `critic_report.md` | design, structural, style | all completed | 0 Blocker, 17 Major, 25 Nit |
| 8 Intermediate zoom out | `intermediate_zoom_out_report.md` | zoom-out | completed | 0 Blocker, 10 Major, 2 Nit |
| 9 Implementation readiness | `implementation_readiness_report.md` | readiness, codebase details, style | all completed | 3 Blocker, 28 Major, 36 Nit |

* **Runs.** All nine reviewer runs completed on the first attempt. None was retried, and none is recorded as not run.
* **Exposure to other reports.** Two reviewers, the Stage 7 design critic and the Stage 9 codebase reviewer, saw a few lines of this round's earlier reports in a repository-wide search. Both say they did not open those files.
* **Independence.** No reviewer saw the round 1 reports.

## Verdict

**Not ready to approve or build, but much closer than round 1.**

What no reviewer disputed:
* the goals;
* the facts route the owner chose in round 1 (a deploy hook with build-time fetch);
* the four-package shape;
* the order of steps.

Stage 8 judged the design about the right size. About thirty findings collapse into eight single changes, and thirteen proposed fixes should be dropped because they add weight or break a decision already made.

What is left falls into three groups:

1. **The two new audit checks do not work as written** (Blockers A1 and A2):
   * with the worst-case title, "Not clipped" can never pass;
   * "Not under the key" can never fail below the first screen.
2. **YouTube's policy is applied only to storage, and only to the repository.** The gaps are:
   * the host's old deployments;
   * a heartbeat that cannot see a rollback;
   * the gap between steps 4 and 7;
   * policy sections III.A and III.F;
   * the Made For Kids rule;
   * the clause on derived figures.

   The host facts below settle most of the storage part.
3. **Places where an implementer would have to guess or would break the build:**
   * the fetch calls;
   * the tokens and the fixture facts;
   * the scripts-off hidden list;
   * the skip link's `tabindex`;
   * a type-check failure at step 4.

After merging there are 2 Blockers, 21 Major actions and one batch of Nit edits. Eight choices belong to the owner and come first.

## Facts the author checked

The reviewers flagged these as things they could not verify. The author checked them on 2026-11-16.

### On the host (Vercel's documentation)

* **H1. Deployment retention**, from `vercel.com/docs/deployment-retention`, last updated 2026-09-16, and the changelog of 2026-04-27:
  * Deployment retention "is available on all plans".
  * For Hobby, the default is 30 days for production and for pre-production deployments. Since 2026-04-29, "the maximum retention policy for Hobby plans will be capped at 30 days".
  * Some deployments are kept beyond the window:
    * the last 3 deployments created;
    * the last 3 ready production deployments;
    * any deployment holding the production alias.
  * A deployment past its window answers 410. It can still be restored for a recovery period: 30 days, or the retention length if that is shorter.
  * **Effect:**
    * The host already deletes old production deployments at 30 days on this plan, so Z8-2's single change is mostly true already. The design needs one paragraph and a dashboard check that the project's policy is 30 days or less.
    * Choosing a shorter policy, for example 7 days, also shortens the window in which a deleted deployment can be restored.
    * The Stage 8 owner question "if the host has no setting" does not arise.
    * Alternative C's reason for rejection stands: the host's copies are cut back, git history is not.
* **H2. Instant rollback**, from `vercel.com/docs/instant-rollback`, last updated 2026-07-07:
  * "Hobby users can roll back to the immediately previous deployment."
  * "After a rollback, Vercel turns off auto-assignment of production domains", so new builds do not go live until the rollback is undone by promoting a deployment.
  * A rollback "restores the cron job definitions associated with the target deployment".
  * **Effect:**
    * Open Question 5 is answered: a rollback reaches one deployment back.
    * The heartbeat problem raised by Z5-1, C6-2, D7-2 and T7-6 is real.
    * Rolling back across step 4, or across the step that moves the cron, restores the old cron path. One line in "Rollout and rollback" should say so.
* **H3. The production address inside a function**, from `vercel.com/docs/environment-variables/system-environment-variables`:
  * `VERCEL_PROJECT_PRODUCTION_URL` is available "both build and runtime" and "is always set".
  * **Effect:** Z8-3's move of the heartbeat into `/api/refresh` needs no new secret to find the live Home page.
* **Not checked: how the host runs relative ES-module imports** (K9-12, R9-10).
  * The repository has `"type": "module"` in `package.json`, and no file in `api/` imports another today.
  * Writing `./_kv.js` and sending one POST to a preview deployment before merging covers this either way.

### In the repository

| Finding | What the author checked |
| --- | --- |
| Z5-2, K9-5 | `tsconfig.json:8` has `noUnusedLocals: true`. `plate` (`main.ts:138`) and `clock` (`ideas.ts:56`) are read only by the `/api/channel` blocks. Neither `odometer.ts` nor `escapement.ts` is in the design's file list. **Confirmed.** |
| K9-2, R9-3 | `scripts/audit.mjs:128-142` measures each page once, after load, without scrolling. **Confirmed.** |
| S9-1 | None of the five `<main>` elements has a `tabindex` today. **Confirmed.** |
| Z8-6 | The one-line `js` script is byte-identical on all five pages (`index`, `about` and `ideas` at line 19, `log` at 16, `404` at 10). **Confirmed.** |
| Z8-10 | The six sorter bins in `about.html` use exactly the six family keys. **Confirmed.** |
| T7-17 | The round 1 resolution exists, as `goldfish_review_report.md` in the linked folder. The reviewer listed the folder but did not read the file. The link text should name it. |
| R9-13 | The policy text (saved copy, lines 571-575) says an API client must not "(ii) access or use API Data to create new or derived data or metrics". Figures not based on API Data need "a clear and prominent disclosure". **Confirmed as quoted.** |

## Decide first: choices only the owner can make

They are listed in the order the edits depend on them.

### O1. How the pages know scripts are running
* **Raised by:** Z5-5, C6-22, D7-6, T7-2, T7-3 and Z8-6.
* **The problem.** Browsers that lack the `scripting` media feature skip both `@media` blocks. That means Safari before 17, Chrome before 120 and Firefox before 113. With scripts running, they lose the scripted look of the first screen:
  * the CNC heading's text shows under the cut;
  * the gantry stays hidden;
  * About shows the photo instead of the painting.
* **Why it is yours.** Round 1 put "the content security policy now" to you together with removing the inline script.
* **Options:**
  * **(a) Keep the one-line script, and allow it by its hash** (Z8-6).
    * One hash covers all five pages.
    * Step 3 moves no CSS rules, and files 14-18, 31 and 32 shrink.
    * It works in every browser.
    * Cost: if anyone edits that line, the policy blocks it. The step 8 sweep would report that.
  * **(b) Remove the script, but re-key the rules.**
    * Rules tied to `is-live` drop their `.js` prefix.
    * Rules that hide content until it is revealed go under `@media (scripting: enabled)`.
    * Only the scripts-off fallbacks go under `@media (scripting: none)`.
    * Cost: more CSS work, and older browsers lose the entrance motion. The About hero swap stays unsolved, because a class added by a script would flash the photo first (Z8-11).
  * **(c) As drafted,** with the loss on older browsers recorded as an accepted limit.
* Whichever you pick, the others go into Alternatives (T7-3).

### O2. What the worst-case title should do
* **Raised by:** K9-1, R9-1 and K9-3.
* **The problem.** The `worst` fixture is a 100-character title containing a 30-character word. At the smallest size step it runs to about 5 lines on desktop and 7 or 8 on a phone, so a three-line clamp always cuts it.
* **Options:**
  * **(a) Accept a clamped worst case.**
    * Put the clamp on `.now__stack .line`, not on the h2, so the gantry's carried part is not clipped (K9-3).
    * Let long words break.
    * The audit checks that the heading renders at most 3 lines with no sideways overflow, and skips the vertical "Not clipped" test for clamped elements.
    * You sign off on the cut text in the step 5 screenshots.
  * **(b) Add a fourth, smaller size step,** and state the expected line count at each of the eight sizes.
    * Cost: the 30-character word still needs to break at phone width.
    * Cost: a much smaller hero heading for very long titles.

### O3. YouTube's other rules
* **Raised by:** Z5-4, C6-7, D7-3, T7-8, R9-13 and Z8-5.
* **Context.** The site is already an API client today, through `/api/channel` and the embedded player. So these duties come before this design, and they are not a reason to change the facts route.
* The privacy-note sentence and its two links (YouTube's Terms of Service, Google's Privacy Policy) are needed under any reading. They are an action (A6), not a choice.
* Four readings need your call:
  * **O3a. Agreement before use (III.A).**
    * (a) A footer sentence saying that using the site means accepting YouTube's Terms of Service.
    * (b) A click-through before the site opens. It would be the first thing Shane meets, it cannot work with scripts off, and it adds a stored choice.
  * **O3b. Attribution (III.F).**
    * (a) State that the "on YouTube" links and the player's own branding are the attribution.
    * (b) Add "from YouTube" under the stills.
  * **O3c. Made For Kids.**
    * (a) Record that you checked the channel, and accept the risk that a future video is marked.
    * (b) Read the status in the existing videos request, and show a link instead of the player when a video is marked.
    * Failing the build is not an option, because it would stop CUJ 1 (Z8-11).
  * **O3d. The site's own counts (clause ii).** The total counts uploads that pass the site's rule, and the drawer counts follow your filing. Both sit beside YouTube's subscriber and view figures.
    * (a) Keep the site's own counts, with a clear disclosure on the plate's sub line, for example "YouTube figures as of …; video and drawer counts are this site's own".
    * (b) Show YouTube's own video count on the nameplate, which includes Shorts. Keep the site's count only where the lists are, labelled as the site's list.
* "People" becomes "views" in the view phrase under any reading (Z5-3).

### O4. A removed video
* **Raised by:** D7-4.
* **The situation.** Today, one filed video that Shane removes or makes private stops every production build, until you delete its entry.
* **Options:**
  * **(a) Keep the rule,** and add a "last resort" row to the Risks table (A8).
  * **(b) Treat one missing id as a removal.** Leave it out of the pages, name it in the build log, and fail only when more than one id is missing.
    * Cost: it reverses the decision at lines 350-352 and changes CUJs 3 and 4.
    * Cost: it needs its own tests, and "more than one" is an arbitrary line.

### O5. What the audit's new checks cover
* **Raised by:** C6-9, R9-2 and K9-4.
* **The problem.** The plan says a failure in an untouched section is "reported", but every exit check requires exit code 0.
* **Options:**
  * **(a) Run the two new checks only on the headings this plan changes:** the latest-video heading and "All videos".
  * **(b) Run them on every page,** and either fix what they find in step 5 or keep a named list of known failures.
* Either way, the new 1024 and 1920 sizes still run the existing height check on every section.

### O6. How the heartbeat alarm is proved
* **Raised by:** T7-1.
* **Options:**
  * **(a) Use the monitor's own test alert.** It takes minutes.
  * **(b) Leave the deliberate failure in place for two days.** It proves the whole path from failure to email.

### O7. The local classification run
* **Raised by:** C6-1, T7-4, R9-6 and Z8-7. Stage 8 and Stage 9 disagree.
* **Options:**
  * **(a) Delete the run** (Z8-7).
    * Step 4 files all 42 known videos, so the 180-second rule decides only uploads nobody has filed.
    * The first production build's log prints each unfiled upload's id and verdict.
    * A Short that slips through shows as 43 until you add it to `ignore`.
    * The rule that only production holds the key stays true.
  * **(b) A local script** (R9-6) that runs the fetch with your own key from a git-ignored file. It passes when the kept set equals the 42 known ids.
    * Cost: a key on your computer, and reworded lines 277-281 and 819-821.

### O8. When the daily job ships
* **Raised by:** Z5-1, D7-7, T7-7 and Z8-4.
* **Proposal.** Stage 8 proposes moving the deploy hook, `/api/refresh`, the cron move and the heartbeat into step 4. Step 7 keeps only the deliberate failure. This changes the order you approved, so it is listed here.
* **Rejected answers.**
  * "Keep `/api/channel` until step 7" brings back two writers.
  * "Push at least weekly" relies on memory.
  * Both break decisions already made (Z8-11).
* **Options:**
  * **(a) Ship the job with step 4.** No code changes; about six text edits.
  * **(b) Keep the order as drafted,** and accept that step 4's data does not refresh, and nothing watches it, until step 7.

## Blockers

### A1. The "Not clipped" check and the clamp contradict each other
* **Raised by:** K9-1 and R9-1 (both Blockers); K9-3 (Major).
* **Lines:** 978-980, 1389-1396, 1441-1443, 940 and 953.
* **Problem.** As drafted, step 5 and the step 9 workflow can never pass with the worst-case title.
* **Action.** Follow O2:
  * state which element carries the clamp: `.line`, not `.now__stack`;
  * write the rule for clamped elements into file 33;
  * add the line-count check, using `Range.getClientRects()` on `.line`.

### A2. The "Not under the key" check cannot fail below the first screen
* **Raised by:** K9-2 (Blocker) and R9-3 (Major); the exclusions part of K9-4.
* **Lines:** 1441-1446 and 940.
* **Problem.** The audit measures once at scroll 0 in viewport coordinates, while the key is fixed to the top of the viewport.
* **Action.** Measure in section coordinates: shift the key's rectangle down by each section's `getBoundingClientRect().top`. This needs no scrolling, so no machine starts. Also:
  * define "visible" as a non-zero rectangle with `visibility: visible`;
  * name the exclusions as selectors: `.sr-only`, `.egg`, any heading with a `canvas` child, `h1.cnc`, `h2.cnc` and `#ideasMark`.

## Major actions

Each action lists the findings it closes.

### A3. The host's copies and the storage rule
* **Closes:** Z5-1 (deployments and screenshots), C6-3 (second half), D7-1, T7-5, R9-12, Z8-2 and D7-10 (F and G).
* **Action.** Under "YouTube's storage rule", add one paragraph built on H1:
  * production deployments are deleted at 30 days or sooner;
  * the latest three are kept, and they are days old;
  * a deleted deployment answers 410 while it can still be restored.
* **Owner task before step 4:** confirm the project's policy is 30 days or less. Optionally choose a shorter one.
* **Other edits:**
  * Write H2 into "Rollout and rollback": one deployment back, auto-promotion off until undone, and the cron path restored.
  * Close Open Question 5.
  * Change "only into the pages" to "only into the deployed files".
  * Do not commit production screenshots. Sign-off screenshots come from fixture builds.
  * Rewrite the reasons for Alternatives F and G.

### A4. The heartbeat checks the live site
* **Closes:** Z5-1 (rollback), C6-2, D7-2, T7-6, T7-11, R9-9, S7-1 (the Goal 4 parts) and Z8-3.
* **Action:**
  * The build writes a `buildIso` date into one `<meta>` tag on Home.
  * `/api/refresh` reads that tag from `https://$VERCEL_PROJECT_PRODUCTION_URL/` (H3). It pings `HEARTBEAT_URL` only if the date is today or yesterday in UTC, and then posts to the hook.
  * The Vite plugin drops its ping.
* **Rewrites:**
  * the diagram;
  * Goal 4, CUJ 3 and the risk rows 606-607;
  * the definition of a ping, which now means "the live site is fresh".
* **Removals:**
  * Open Question 4 and step 3 of the deliberate failure stop carrying weight.
  * R9-9's `closeBundle` concern disappears.

### A5. The daily job ships with step 4
* **Closes:** Z5-1 (the gap), D7-7, T7-7, Z8-4 and D7-7 (Nit).
* **Depends on:** O8.
* **Action.** If O8 is (a), edit:
  * the order list and the step table;
  * exit-check rows 946-947;
  * the owner's settings, which move to "before step 4";
  * the step labels in files 6 and 26.

### A6. YouTube's other rules, the privacy note and the plate
* **Closes:** Z5-3, Z5-4, C6-7, D7-3, T7-8, R9-13, S9-2, S9-3 and Z8-5.
* **Depends on:** O3.
* **Action:**
  * Add a short "YouTube's other rules" paragraph after the storage rule, naming the readings from O3.
  * Rewrite the privacy note in plain words:
    * "IP address", not "address";
    * no "homing run" or "still";
    * add the sentence on YouTube API Services with its two links.
  * Goal 8 drops "three sentences".
  * Name the source on the plate's sub line.
  * Write "views", not "people".

### A7. Scripts off: one hiding rule
* **Closes:** C6-5, D7-5, T7-1 (the Goal 7 parts), R9-8, K9-10 and Z8-8.
* **Depends on:** O1, for the mechanism.
* **Action:** with scripts off:
  * Hide every `button` and `input`, `#signForm`, `.tag` and `.lock__cyl`.
  * Make one exception: `.drawer__front`, which reads as a heading.
  * Make `.lock` itself static, not only `.lock__list`, and drop `justify-content: flex-end` and `max-width: 60vw`.
  * Hide the landing slot.
* **The step 3 check becomes** "no visible button or input except drawer fronts" on the four pages.

### A8. A last resort for long failures
* **Closes:** D7-4 (with O4), C6-3 (first half), Z5-1's point about the key, and Z8-9.
* **Action.** Add one Risks row covering a removed video, a revoked key and YouTube being down. The mitigation is the heartbeat alarm, then a fix within 30 days. If a fix is impossible, the owner removes the production deployment before day 30.

### A9. Classifying uploads
* **Closes:** C6-1, T7-4, R9-6, Z8-7 and T7-16.
* **Depends on:** O7.
* **Action:**
  * Under (a): the build prints one line per unfiled upload, with its id and its verdict (kept, short, live or ignored).
  * Under either option, `FACTS_FIXTURE=new` shows that line, which gives T7-16 its check.

### A10. Step 4's type check and the dead methods
* **Closes:** Z5-2, K9-5 and R9-14 N12 (the first part).
* **Action:**
  * Add `src/mechanisms/odometer.ts` and `escapement.ts` to step 4.
  * Delete `OdometerHandle` with its `set()`, and `EscapementHandle` with its `setSince()`.
  * Files 20 and 21 call the two mount functions without keeping a result.

### A11. The fetch, specified
* **Closes:** K9-9, R9-11, D7-11, K9-17 and K9-25 (the second part).
* **Action.** Name the three requests:
  * `channels.list` with `part=statistics,contentDetails&forHandle=stuffmadehere`;
  * `playlistItems.list` with `part=contentDetails&maxResults=50`;
  * `videos.list`, up to 50 ids per call, with `part=snippet,contentDetails,statistics,liveStreamingDetails`, plus `status` if O3c is (b).

  Then state how the results are read and reported:
  * Map the thumbnail keys maxres, standard and medium to `maxres`, `sd` and `mq`.
  * Parse ISO 8601 durations, with tests for `PT21M50S`, `PT1H` and `P0D`.
  * Use the signature `fetchFacts(key, hand, opts)`.
  * Send the key in the `X-Goog-Api-Key` header.
  * Errors name the endpoint and page, never the URL.
  * The success line is `facts: N videos from YouTube`.
  * Say what happens when a statistic is hidden.
  * `date` is `videoPublishedAt.slice(0, 10)` in UTC, and videos are sorted oldest first.

### A12. The token contract, completed
* **Closes:** C6-4, C6-6, C6-17, T7-14, R9-4, K9-6, K9-19, K9-20, K9-24, R9-14 N1 and N4, D7-9, S9-15 and Z8-10.
* **Action:**
  * **Nameplate drums.** Every drum's `data-odo` takes a token together with its text.
  * **Sorter bins.** One sentence: the bins' `data-family` equals the `DRAWERS` keys, which `validateHand` already enforces.
  * **Empty values.** An empty value is valid. "Unfilled" means a `{{facts.…}}` left in the output.
  * **Each token's exact value:**
    * `latest.headline` is the headline, or the title when there is none;
    * `latest.still` is defined for each place it is used;
    * `latest.size` is the heading's size step.
  * **Missing tokens.** Add `.Words` and Ideas' two meta descriptions. Unify the `names` token, with its join rule. Use `firstMonth` for the two hand-typed "March 2020".
  * **Formatting.** Write out the sentence template. Give the rounding rules and the thousands separator.
  * **Escaping.** Escape every inserted value from YouTube or the hand-kept file. The privacy note is inserted as written (Z8-11).
  * **Ownership and timing.** State which step owns `latest.*`. The `.row__inline` figures stay until step 6.

### A13. Fixture facts, fixed
* **Closes:** D7-8, K9-8 and R9-5.
* **Action.** Add a fixture table:
  * views, with no zero values (the camshaft divides by the maximum);
  * lengths;
  * channel totals;
  * dates, with an end date;
  * ids and dates for `new` and `worst`;
  * stills;
  * a fixed fixture build date, so CUJ 5 holds.

### A14. The audit's scope and exit code
* **Closes:** C6-9, R9-2 and K9-4 (the second part).
* **Depends on:** O5.
* **Action:** state the exit code for each case, and apply O5.

### A15. The skip link
* **Closes:** S9-1, D7-12 and R9-14 N7 (the skip-link parts).
* **Action:**
  * Files 15-17 give `<main>` both `id="main"` and `tabindex="-1"`, as file 14 does.
  * The check names Home, About, Ideas and Log.
  * Say whether the 404 page gets a skip link.
  * Say whether Home's `<main>` should start before `#miss`.

### A16. Every goal gets a check
* **Closes:** T7-1 (the other parts) and S9-14.
* **Depends on:** O6, for Goal 4.
* **Action.** Add these checks:
  * **Step 1:** a malformed POST returns a fixed reason, with no error text.
  * **Step 3:** the play disc's computed colours.
  * **Step 8:** `curl -sI` on one `/assets/` file expects `immutable`, and a page expects revalidation.
  * **Step 9:** the build-log card exists and `log.html` points at it; the footer shows the approved note; the two textures are smaller than before.

### A17. The vote and the store
* **Closes:** R9-7, K9-12, R9-10, K9-13 and R9-14 N6.
* **Action:**
  * After step 1 deploys, delete every `rl:*` key that is not `rl:` plus 32 hex characters. Old records may hold IP addresses with no expiry.
  * Import with `./_kv.js`, and POST to a preview before merging.
  * Move `IDEAS` into `_kv.ts`.
  * State the status codes:
    * 503 and 500 → `store`;
    * 405 and 400 → `bad request`.
  * Handle `Origin: null`.
  * Give `/api/refresh`'s status codes.

### A18. The landing slot
* **Closes:** K9-11.
* **Action:**
  * Keep the `<img>` in `#landing`, with no `src`.
  * Update the slot only while the launcher is idle.
  * Stop adding `is-empty` in `fire()`.
  * Delete `page.css:394-397` along with the in-list rules.

### A19. Stale README and workflow lines
* **Closes:** K9-7 and R9-14 N12 ("six sizes").
* **Action.** Add these lines to files 37 and 34:
  * `README.md:3, 20, 33, 36, 66, 67, 86`;
  * the comments at `audit.mjs:4` and `audit.yml:3-5`.

### A20. Exit checks that do not depend on today's count
* **Closes:** S9-4.
* **Action.** Replace "42" in lines 938-939 with N taken from the build log.

### A21. The testing rule
* **Closes:** S9-5, R9-14 N5 and K9-22.
* **Action:**
  * Every export gets one case with valid input.
  * The validators and the token replacement each get one case with invalid input.
  * The rule is stated once.
  * The minutes cases are 1289, 1290 and 1350.

### A22. Where the deliberate failure lives
* **Closes:** S9-6.
* **Action.** Move the procedure into the Verification Plan, and name `src/data/videos.hand.json` in it.

### A23. Contradicted claims and loose terms
* **Closes:** S7-1 (except the Goal 4 parts), S7-2, S7-3 with C6-14, and T7-15.
* **Action:**
  * **Line 85-86:** delete it, or make it conditional.
  * **Line 717:** the YouTube call runs on the server.
  * **Line 839:** list the other weight changes.
  * **Launch:** define it in Terms, and reword line 13 to "deployed, hidden from search, not yet announced".
  * **The guard:** name it once as "the presence check", and point the layout protection at fetch step 4. Remove "before" from C and F.
  * **Other corrections:**
    * Goal 5 says "no YouTube figure";
    * "one or more commits";
    * Open Question 2 in Future Improvements.

## Nits (one editing pass)

* **Definitions:**
  * Terms rows only for words used in several sections: presence check, house size, launch and fixed controls.
  * Single-use names get a few words where they appear: the slip, detail D, `#reel`, `cams`, the `#top` handler, `data-own-wheel` and the "Fire" button.
  * One line after the Goals points to the step order and the file numbering.
* **Covered by those edits:**
  * Comprehension: C6-15, C6-16 and C6-21.
  * Structure: T7-9.
  * Style: S7-4 and S7-5.
* **Counts and sizes:**
  * Six audit sizes today, eight from step 5 (C6-10, T7-12, K9-25).
  * Add 1024x768 to the desktop sign-off (T7-13).
  * The still-size mapping, `object-fit: cover` for the 640 px still, and `latest.size` described (C6-17, T7-14).
  * The two missing drawer-name pairs (C6-18).
* **Policy and alternatives:**
  * `robots.txt` added to item 3's deferral (C6-19, R9-14 N9).
  * The reason for turning off the toolbar (C6-20).
  * The view figure in CUJ 1 "once it passes 100,000" (C6-23).
  * The reason for Alternative Y (S7-10, D7-10).
* **Edits that close several findings each:**
  * The Goal 4 check names the missing-key unit test (C6-11).
  * One clause on why the store needs a keep-alive (C6-12).
  * Who sends the cron secret (C6-13).
  * Fixed headers named and the date format in ISO (S7-6, S7-12).
  * Absolutes qualified (S7-7).
  * The desktop measurements given a reference (S7-8).
  * Repeated statements cut to one place (S7-9, T7-10).
  * The goal headlines widened (S7-11, without a new goal).
  * The diagram's success branch aligned (T7-11).
* **Links and the remaining Stage 7 items:**
  * Link text names the round 1 resolution file (T7-17).
  * The sketch: the text wins on the placard's position, and each panel is labelled with its width (C6-8).
  * The last-resort row is backed by a log-line check (T7-16, via A9).
* **Remaining Stage 9 items:**
  * S9-7 to S9-13.
  * K9-14 to K9-16, K9-18, K9-21 and K9-23.
  * R9-14 N2, N3, N8, N10, N11 and N13.
  * N14 is closed by O1.
* **Optional:**
  * The Future Improvements entry becomes "start the existing `--url` audit after each production deploy" (Z5-7).
  * The CSS block in file 31 is replaced with a pointer to the sketch's styles (Z5-6).

## Dropped proposals

Stage 8 judged that these add weight or break a decision already made. The author agrees.

* **Break a goal or a decision:**
  * Keeping `/api/channel` until step 7 (D7-7's second option) brings back two writers.
  * Rules for regular pushes (Z5-1, T7-7) rely on memory.
  * Failing the build on a Made For Kids video (D7-3) stops CUJ 1.
  * An About hero class added by a script (D7-6) makes the photo flash first.
  * Rewording CUJ 5 to allow a local key (C6-1, T7-4) is resolved by O7(a).
* **Add work nobody needs:**
  * The IPv6 prefix hashing (D7-13).
  * The allow-list as a new mechanism (C6-9), replaced by O5.
  * A new goal for the gantry and the play button (S7-11).
  * A Risks-row quota per package (T7-2).
  * Retention for preview deployments (D7-1), because previews hold fixture data.
  * Terms rows for single-use names.

## Traceability

| Stage | Finding | Goes to |
| --- | --- | --- |
| 5 | Z5-1 | A3, A4, A5, A8; O8 |
| 5 | Z5-2 | A10 |
| 5 | Z5-3 | A6; O3d |
| 5 | Z5-4 | A6; O3 |
| 5 | Z5-5 | O1 |
| 5 | Z5-6 | Nits (optional) |
| 5 | Z5-7 | Nits (optional) |
| 6 | C6-1 | O7, A9 |
| 6 | C6-2 | A4 |
| 6 | C6-3 | A3, A8 |
| 6 | C6-4 | A12 |
| 6 | C6-5 | A7 |
| 6 | C6-6 | A12 |
| 6 | C6-7 | A6; O3 |
| 6 | C6-8 | Nits |
| 6 | C6-9 | O5, A14 |
| 6 | C6-10 to C6-21, C6-23 | Nits |
| 6 | C6-14 | A23 |
| 6 | C6-22 | O1 |
| 7 | D7-1 | A3 (preview part dropped) |
| 7 | D7-2 | A4 |
| 7 | D7-3 | A6; O3 (fail-the-build branch dropped) |
| 7 | D7-4 | O4, A8 |
| 7 | D7-5 | A7 |
| 7 | D7-6 | O1 (About class dropped) |
| 7 | D7-7 | O8, A5 (second option dropped) |
| 7 | D7-8 | A13 |
| 7 | D7-9 | A12 |
| 7 | D7-10 | A3; Nits |
| 7 | D7-11 | A11 |
| 7 | D7-12 | A15 |
| 7 | D7-13 | dropped |
| 7 | T7-1 | A7, A16; O6 |
| 7 | T7-2 | O1 (quota dropped) |
| 7 | T7-3 | O1 |
| 7 | T7-4 | O7, A9 |
| 7 | T7-5 | A3 |
| 7 | T7-6 | A4 |
| 7 | T7-7 | O8, A5 |
| 7 | T7-8 | A6 |
| 7 | T7-9 to T7-17 | Nits; T7-14 in A12, T7-15 in A23, T7-16 in A9 |
| 7 | S7-1 | A4, A23 |
| 7 | S7-2 | A23 |
| 7 | S7-3 | A23 |
| 7 | S7-4 to S7-12 | Nits (S7-11 without a new goal) |
| 8 | Z8-1 | the structure of this report |
| 8 | Z8-2 | A3 (with H1) |
| 8 | Z8-3 | A4 (with H3) |
| 8 | Z8-4 | O8, A5 |
| 8 | Z8-5 | O3, A6 |
| 8 | Z8-6 | O1 |
| 8 | Z8-7 | O7, A9 |
| 8 | Z8-8 | A7 |
| 8 | Z8-9 | A8 |
| 8 | Z8-10 | A12 |
| 8 | Z8-11 | Dropped proposals |
| 8 | Z8-12 | Dropped proposals |
| 9 | R9-1 | A1; O2 |
| 9 | R9-2 | A14; O5 |
| 9 | R9-3 | A2 |
| 9 | R9-4 | A12 |
| 9 | R9-5 | A13 |
| 9 | R9-6 | O7 |
| 9 | R9-7 | A17 |
| 9 | R9-8 | A7 |
| 9 | R9-9 | A4 |
| 9 | R9-10 | A17 |
| 9 | R9-11 | A11 |
| 9 | R9-12 | A3 |
| 9 | R9-13 | O3d, A6 |
| 9 | R9-14 | A10, A12, A15, A17, A19, A21; Nits |
| 9 | K9-1 | A1; O2 |
| 9 | K9-2 | A2 |
| 9 | K9-3 | A1; O2 |
| 9 | K9-4 | A2, A14 |
| 9 | K9-5 | A10 |
| 9 | K9-6 | A12 |
| 9 | K9-7 | A19 |
| 9 | K9-8 | A13 |
| 9 | K9-9 | A11 |
| 9 | K9-10 | A7 |
| 9 | K9-11 | A18 |
| 9 | K9-12 | A17 |
| 9 | K9-13 | A17 |
| 9 | K9-14 to K9-16, K9-18, K9-21, K9-23 | Nits |
| 9 | K9-17 | A11 |
| 9 | K9-19, K9-20, K9-24 | A12 |
| 9 | K9-22 | A21 |
| 9 | K9-25 | A11; Nits |
| 9 | S9-1 | A15 |
| 9 | S9-2, S9-3 | A6 |
| 9 | S9-4 | A20 |
| 9 | S9-5 | A21 |
| 9 | S9-6 | A22 |
| 9 | S9-7 to S9-13 | Nits |
| 9 | S9-14 | A16 |
| 9 | S9-15 | A12 |
