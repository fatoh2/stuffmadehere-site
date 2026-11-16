# Goldfish Review Report: Stage 7, Critic Review (round 2)

**Target:** `docs/designs/production-readiness-design.md`, FeatureRange lines 1-878 (commit 03437c3)
**Standards:**
* `feature-spec-standard.md` for the design and structural reviewers.
* The persona only for the style reviewer.

**Extra context supplied by the owner:**
* `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts` and `odometer.ts`.
* A text copy of YouTube's developer policies, saved on 2026-11-16.

**Withheld:** the round 1 reports.

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

## Design reviewer (`egm-design`)

**Verdict:** not ready to approve. There are no Blockers, but there are 6 Major findings and 7 Nits. Most Majors are claims about YouTube compliance or monitoring that do not hold as written.

**Standard check.**
* All five required areas are present: problem, goals and non-goals, architecture, alternatives and risks.
* The alternatives section is thorough.
* The gap is in Risks: D7-1, D7-2 and D7-4 describe risks that have no row in the table.

**Disclosure from the reviewer.** One search across the whole repository returned a few matching lines from files in this `round-2/` folder. The reviewer did not open those files. It had already drafted D7-3 from the policy text before that search ran.

### D7-1. Old deployments keep YouTube data with no time limit - Severity: Major
* **Affected Scope:** lines 332-339, 645-649, 828, 851-852; Open Question 5 (230-231).
* **Discrepancy Description:**
  * Lines 336-339 say nothing is stored, because the pages are rebuilt every day.
  * But the host keeps every deployment it builds, each at its own address, and the design relies on that history for instant rollback (851-852).
  * The daily job adds about 365 copies a year of titles, view counts and the subscriber count, and none of them expire.
  * Alternative C was rejected (645-649) because "a strict reading of the 30-day rule" counts kept past copies as storage. The same reading applies to the host's list of deployments.
* **Rationale:**
  * The facts route was chosen to comply with III.E.4: statistics may be kept for no more than 30 days, and other data must be deleted or refreshed within 30 calendar days. By the design's own standard, the chosen route breaks that rule.
  * A rollback to a deployment older than 30 days would also put old data back on the live site.
* **Suggested fix:**
  * Add an owner task before step 4: check whether the host has a deployment-retention setting.
    * If it does, set it to 30 days or less, for both production and preview deployments.
    * Check whether the host exempts any deployment from it, such as the current production one.
  * Write the result into "YouTube's storage rule", and add a row to the Risks table.
  * Say that a rollback must never target a deployment older than 30 days.
  * If no such setting exists, say which reading of the rule the design accepts.

### D7-2. The heartbeat shows that a build ran, not that the live site is fresh - Severity: Major
* **Affected Scope:** lines 150-152, 264-265, 338-339, 376, 464, 606-607, 851-852.
* **Discrepancy Description:**
  * The plugin pings at the end of the Vite build (line 376; plan lines 996-997), but the diagram shows the ping after deploy (464).
  * A build can succeed while nothing new goes live. Two cases:
    * a later step of the host's build fails, for example the `api/` functions;
    * promotion is paused after an instant rollback, which the design itself says happens (851-852).
  * In both cases the monitor still gets a ping every day while the live site stays on an old deployment.
* **Rationale:**
  * The heartbeat is the only guard for the 30-day rule (339, 606), and it is the second notice promised in Goal 4.
  * If the owner forgets to undo a rollback, the live data ages past 30 days and nothing raises an alarm.
  * Open Question 5 also has to be answered in deployments, not days, because the daily job adds one production deployment a day. If the free plan reaches only one deployment back, a bad change noticed after the next 05:00 build can no longer be rolled back.
* **Suggested fix:**
  * Have the build write its date into each page with one token, for example `<meta name="built" content="{{facts.buildIso}}">`.
  * Move the ping into `/api/refresh`. Before posting to the hook, it reads that date from the live Home page, and pings `HEARTBEAT_URL` only if the date is today's or yesterday's. A failed deploy, a paused promotion and a stopped schedule would then all raise the alarm.
  * Correct the diagram.
  * Rephrase Open Question 5 in deployments.

### D7-3. Only the storage section of YouTube's policies is applied - Severity: Major
* **Affected Scope:** lines 168-172, 330-339, 380-385, 535-536, 864-865.
* **Discrepancy Description:** The design treats the developer policies as binding for storage (III.E.4), but it skips other "must" rules that the facts route triggers. In the saved copy:
  * **III.A.1.** The client must show a link to YouTube's Terms of Service.
  * **III.A.2.** The client's privacy policy must say it uses YouTube API Services and must link to Google's Privacy Policy. Users are to agree to it before using the client.
  * **The Made For Kids rule.**
    * The client must look up the Made For Kids status of every video it embeds.
    * The gimbal embeds the latest video, which the build now picks with no person involved (CUJ 1).
    * The fetch (380-385) does not read that status.
  * **III.F branding.** Any page that shows YouTube stills must make clear that YouTube is the source. The design does not say whether today's "Watch on YouTube" links meet that.
  * Goal 8 limits the note to browser storage, the vote and address exposure. The proposed note text (plan lines 1531-1536) contains none of the items above.
* **Rationale:**
  * The design justifies the whole facts route by policy compliance, yet leaves these rules out.
  * That exposes the API key and the site to the same enforcement the storage work was meant to avoid.
  * Every one of these fixes is cheap.
* **Suggested fix:**
  * Extend Goal 8 and the note with one sentence and two links. For example: "Video facts come from YouTube API Services; YouTube's Terms of Service and Google's Privacy Policy apply."
  * Add `status` to the existing videos request; it is the same one-unit call. If the latest video is Made For Kids, either link to it instead of embedding it, or fail the build.
  * State whether the current attribution meets III.F. If it does not, add YouTube's name or logo beside the stills.
  * Say how the design reads "agree before use" for a site with no accounts.

### D7-4. One removed video stops every update, with no time limit - Severity: Major
* **Affected Scope:** lines 258-273, 350-352, 601-613.
* **Discrepancy Description:**
  * If any filed video is removed or made private, every production build fails until the owner deletes its entry (CUJ 4).
  * Until then, the live site keeps showing the removed video, and every other fact stops updating:
    * new uploads;
    * the latest-video section;
    * the view and subscriber figures.
  * The Risks table has no row for this.
* **Rationale:**
  * Hiding or removing an old video is a normal thing for a channel to do. Shane would see a video he removed still being promoted.
  * If the owner is away, the frozen pages pass 30 days old. III.E.4.e also asks for "reasonable efforts" to keep stored data matching YouTube.
  * There is no last resort if the fetch keeps failing, because production cannot build without YouTube.
* **Suggested fix:**
  * Treat a single missing filed id as a removal:
    * leave the video out of the pages;
    * name it in the build log;
    * fail only when more than one filed id is missing at once, which is what a cut-off answer from YouTube looks like.
  * Either way, add a Risks row.
  * Name the last resort for when builds cannot succeed for close to 30 days, for example removing the production deployment.

### D7-5. The scripts-off goal promises more than the plan hides - Severity: Major
* **Affected Scope:** lines 160-167, 283-289, 488-494.
* **Discrepancy Description:**
  * Goal 7 and CUJ 6 say no control that needs scripts is shown.
  * The hidden list (492-494) covers only the menu key, the pin cylinder, the placards, the replay buttons, the tilt button, the servo group and the sound switch.
  * The HTML has many more buttons that work only with scripts:
    * **Home:** "Putt badly", "Fire a random one", the play button on the latest still, and the six drawer fronts.
    * **Ideas:** the five vote counters, "Reset my votes", "Shove it", "Tilt your phone", the "Sign it" form and "From the first guess".
    * **About:** "Scramble it again", "Hold to load" and "Throw a target".
    * **Build log:** "Back" and "Next frame".
  * The step 3 exit check (plan line 930) looks only for sliders, replay buttons, placards and the sound switch. It would pass while the goal fails.
* **Rationale:**
  * Line 125 says a goal is met only through its check. Here the check is weaker than the goal, so the owner would sign off a state the goal rules out.
  * Dead buttons are the fault the production review raised in item 8.
* **Suggested fix:** Choose one of the following:
  * Hide every `button` and `#signForm` when scripts are off, and change the check to "no visible button except drawer fronts". The drawer fronts are the exception: they should look like plain headings.
  * Narrow Goal 7 and CUJ 6 to the controls actually listed.

### D7-6. Putting every `.js` rule inside `@media (scripting: …)` breaks the scripted look on browsers that lack the feature - Severity: Major
* **Affected Scope:** lines 175-177, 488-490, 527-530.
* **Discrepancy Description:**
  * Browsers that do not know the `scripting` media feature ignore both `@media (scripting: enabled)` and `@media (scripting: none)`.
  * The design names Safari 17 as the first Safari that supports it, so iPhones stuck on iOS 16 fall below that.
  * With scripts running, those browsers lose every rule that depends on the `js` class today:
    * the Home title's text is no longer hidden while the CNC cuts it (`page.css:374`);
    * the gantry no longer shows (`page.css:207`);
    * the About hero shows the photo instead of the painting canvas (`about.css:10-12`);
    * the build slip's rows are visible before they are fed (`page.css:303-304`).
* **Rationale:**
  * The Home hero is the first thing every visitor sees.
  * Line 176 says WebKit is untested, but the design never says this group of browsers gets a broken first screen.
  * The audit runs only Chromium, so it cannot catch this.
* **Suggested fix:**
  * Rules already tied to a class that only scripts add (`is-live`) need no media query: drop the `.js` prefix.
  * Rules that hide content until a script reveals it (`[data-rise]`, `[data-reveal]`) go inside `@media (scripting: enabled)`. Older browsers then just skip the entrance motion.
  * Key the About hero swap on a class that `about.ts` adds.
  * Put only the scripts-off fallback inside `@media (scripting: none)`, and state any remaining limit in one line.

### D7-7. The step order leaves a gap with no refresh and no monitor - Severity: Nit
* **Affected Scope:** lines 441 and 586-599.
* **Discrepancy Description:**
  * Today `/api/channel` keeps the nameplate and the days-since counter within an hour of YouTube. Step 4 deletes it.
  * The daily job and the heartbeat arrive only at step 7, after two owner sign-offs.
  * In between, a new upload reaches the site only when someone pushes, which repeats the November failure. Nothing raises an alarm.
* **Suggested fix:** Either:
  * do step 7 right after step 4, since it needs only the generator, the hook and the secrets; or
  * keep `/api/channel` until step 7.

### D7-8. The made-up facts are not "the same every time" - Severity: Nit
* **Affected Scope:** lines 280-281, 371-375.
* **Discrepancy Description:**
  * CUJ 5 promises that fixture builds are identical.
  * But the span in years and the build month (in the plan's token table) come from the build date.
  * So an audit can pass one day and fail the next with no new commit.
* **Suggested fix:** Give fixture builds a fixed build date.

### D7-9. Only titles are escaped - Severity: Nit
* **Affected Scope:** lines 343-346, 417-418, 441-444, 824-825.
* **Discrepancy Description:**
  * The hand-written headline and description fill the same text and attribute slots as titles: the heading, the alt text and the play label.
  * A quote in a headline would break an attribute.
  * Values in `virtual:facts` end up inside JavaScript.
* **Suggested fix:**
  * Escape every token value for the place it lands.
  * Write `virtual:facts` with `JSON.stringify`.
  * Add a test with a quote in a headline.

### D7-10. Three reasons for rejecting alternatives do not hold - Severity: Nit
* **Affected Scope:** lines 667-681, 801-806.
* **Discrepancy Description:**
  * F and G are rejected for keeping "stored YouTube data", but the chosen design keeps the same data in every deployed page (see D7-1).
  * Y is rejected because one job keeps the keep-alive working when the hook fails, but two separate jobs would do that too.
* **Suggested fix:** Give the real reasons:
  * **G:** rebuilding only on change lets deployed figures age past 30 days when nothing changes.
  * **Y:** one schedule fewer.

### D7-11. How the API key is handled - Severity: Nit
* **Affected Scope:** lines 275-278, 389, 819-821.
* **Discrepancy Description:**
  * The design says a failed fetch "stops the build with the request named". If that name is the request's address, the key is printed in the build log, because today the key is sent in the query string (`api/channel.ts:36`). That breaks line 821.
  * CUJ 5 says previews have no key, but nothing makes that true; the plugin only ignores the key.
* **Suggested fix:**
  * Send the key in the `X-Goog-Api-Key` header.
  * Name failed requests by endpoint and page number.
  * Limit the key to Production in the host.
  * Restrict the key to the YouTube Data API in Google's console.

### D7-12. On Home the skip link skips the first section - Severity: Nit
* **Affected Scope:** lines 313-317, 495-496.
* **Discrepancy Description:** On Home, `<main>` starts after `#miss` (`index.html` lines 90 and 108), so the skip link jumps past "Won't let you miss" and its Fire link.
* **Suggested fix:** Start `<main>` before `#miss`, or say that this target is deliberate.

### D7-13. The fifty-a-day limit is easy to get around over IPv6 - Severity: Nit
* **Affected Scope:** lines 509-515.
* **Discrepancy Description:** One home connection has a huge number of IPv6 addresses, so a visitor can rotate past the limit.
* **Suggested fix:** For IPv6 addresses, hash only the first 64 bits.

**Not checked by this reviewer:**
* any host behaviour: deployment-retention settings, how far back rollback reaches on the free plan, and cron timing;
* the sketch image;
* `ideas.html` and `log.html`, beyond searches.

If the host offers no retention control, D7-1 needs a decision from the owner, not just a setting.

## Structural reviewer (`egm-structural`)

**Verdict:** not ready to approve. There are no Blockers, 8 Major findings and 9 Nits. The layout meets the feature-spec standard. Several goals make claims that no check tests, and the YouTube storage argument has gaps.

**Standard compliance:**
* **Headings.** One H1, followed by these H2s:
  * Overview, Terms, The Problem, The Proposed Answer;
  * Goals, Non-Goals, Open Questions, CUJs;
  * Technical Plan (Architecture), Risks and Mitigations, Alternatives Considered;
  * Non-Functional Requirements, Additional Resources, Future Improvements.

  H3s and H4s nest correctly, and no heading level is skipped.
* **Required sections.** All five that the standard requires are present:
  * Problem (76);
  * Goals and Non-Goals (123, 193);
  * Architecture (319);
  * Alternatives (615), with 26 entries, each giving pros, cons and a reason;
  * Risks (601).
* **Tables, code and links.** The tables are well formed and the one code block (452-468) is closed. All five relative links resolve.
* **The policy quote.** The quote at 333-335 matches III.E.4.b word for word, and III.E.4.d in substance.
* **The supplied files.** "What stays hand-written" (410-416) matches the selectors that `drawers.ts`, `sorter.ts` and `gimbal.ts` read. It leaves out what `odometer.ts` reads (see T7-14).

### T7-1. Goals contain claims that no check tests - Severity: Major
* **Affected Scope:** lines 148-152, 160-167, 168-172, 173-177, 178-182.
* **Discrepancy Description:** Line 125 says "A goal with no passing check is not met". These claims have no matching check:
  * **Goal 4** says the heartbeat monitor tells the owner (150-151). Step 7 only checks that one ping arrives (946). The alarm itself is never triggered.
  * **Goal 7**:
    * "The play button is visible on any still" (166):
      * step 3's exit checks (928-935) include no play-button check;
      * step 5 (942) repeats "the step 3 … play-button checks", which do not exist.
    * "No control that needs scripts shows": the screenshot check (930) leaves out the menu key, the pin cylinder and the tilt button, which are listed at 492-493.
    * "Every video title is readable" is broader than CUJ 6 and its check, which cover only the ledger and the drawers. The sorter cards on About show no title text.
  * **Goal 8** says "No endpoint returns an internal error string" (169). No step 1 check tests this.
  * **Goal 9** says the site "caches hashed files" (173). The only header check is `curl -sI` on Home (948), which is a page, not an `/assets/` file.
  * **Goal 10** says the build log has its own share card (180-181). Step 9 checks only "the files in file 9 and file 10" (951), and the card is file 11.
* **Rationale:** By the document's own rule, these goals can never count as met. The alternative is that they get marked met without a test.
* **Suggested fix:**
  * **Step 1:** check that a malformed POST returns one of the fixed reasons and no error text.
  * **Step 3:** check the play disc's computed colours. Check also that the menu key, the pin cylinder and the tilt button are absent from the scripts-off screenshots.
  * **Step 8:** run `curl -sI` on one `/assets/` file and expect `max-age=31536000, immutable`; on a page, expect revalidation.
  * **Step 9:** check that `public/og/log.jpg` exists and that `log.html` points at it.
  * **Goal 4:** either trigger the alarm once, by shortening the monitor's window for a day, or drop the heartbeat from the goal's claim.
  * **Goal 7:** narrow the claim to "every title in the ledger and the drawers".

### T7-2. The risks table covers almost only the facts package - Severity: Major
* **Affected Scope:** lines 601-613.
* **Discrepancy Description:** Eight of the nine rows are about package 1, and the ninth is about the content security policy. Packages 2, 3 and 4 have no rows. These failure modes are missing:
  * **Browsers without the `scripting` media feature.**
    * In such a browser neither `(scripting: enabled)` nor `(scripting: none)` matches. Every rule moved out of `.js` then stops applying, even though scripts run.
    * Two examples: `.js .cnc.is-live > .cnc__text { color: transparent; }` (`page.css` 374) and `.js .now.is-live .gantry { display: block; }` (`page.css` 207).
    * The CNC would then cut text that is already showing, and the gantry would never appear.
  * **Self-hosted fonts change how text measures.** An audit run is planned (588-589), but there is no risk row.
  * **The 1280 px still adds 100-250 kB for each lifted row** (837-839). This is recorded only under Non-Functional Requirements.
  * **Sketch A at 1024 wide** (see T7-13).
* **Rationale:** The standard requires the spec to identify failure modes and how they are mitigated.
* **Suggested fix:**
  * Add at least one row per package.
  * In the `scripting` row, state what older browsers do, and give either a mitigation or an accepted limit. Place it next to "WebKit is not tested" (176-177).

### T7-3. No alternative is weighed for removing the inline script - Severity: Major
* **Affected Scope:** lines 488-490, 527-531 and 615-813.
* **Discrepancy Description:**
  * Replacing the one-line script with `@media (scripting)` touches every page and every `.js` rule, yet it has no entry in Alternatives.
  * Lines 530-531 ("With no inline script, the policy … needs no hash") show the obvious alternative was in mind: keep the script and allow it with a `'sha256-…'` source in `script-src`.
  * That alternative works in every browser and moves no CSS. Its only cost is a hash that must match a script that never changes.
* **Rationale:** Under the standard's Alternatives Rule, a spec fails if it proposes one path without showing that others were weighed. This is the most far-reaching decision in packages 2 and 3.
* **Suggested fix:** Add "Keep the inline script, allowed by hash" as an alternative, with its pros, cons and the reason it was rejected.

### T7-4. "The local classification run" is never defined, and it contradicts where the key lives - Severity: Major
* **Affected Scope:** lines 225-227, 359-360 and 609. It conflicts with 275-281 and 819-821.
* **Discrepancy Description:**
  * Open Question 3 and the risk row at 609 both rely on this run. Nothing in the document says what the run is, what starts it, or where its key comes from. There is no section, file, exit check or owner task for it.
  * "Local" means a developer's computer. CUJ 5 says such a computer has no key (277-278), and lines 819-821 put the key only in the host's production settings.
  * The run's output is YouTube API data, which must not be committed (201, 828).
* **Rationale:** A risk mitigation and an open question depend on a step nobody can carry out from this document. Carrying it out as described would break two of the document's own statements.
* **Suggested fix:**
  * Add a short subsection under "What counts as a video". It should give:
    * the command;
    * how the key reaches the machine (for example, pulled into a git-ignored file and deleted afterwards);
    * what the run prints;
    * that nothing the run writes is committed.
  * Add the run to step 4's exit checks and to the owner's tasks.
  * Reword 277-278 and 819-821 to allow this one exception.

### T7-5. The storage argument ignores the host's old deployments - Severity: Major
* **Affected Scope:** lines 330-339 and 640-649; also 230-231 and 851-852.
* **Discrepancy Description:**
  * Alternative C is rejected because "the public history keeps every past copy of YouTube's data", which "a strict reading of the 30-day rule counts as storage" (645-647).
  * The chosen route does the same on the host:
    * each daily production deployment is a full copy of that day's YouTube data;
    * the host keeps earlier deployments;
    * the design relies on them for instant rollback (605, 851) and for Open Question 5.
  * Lines 336-337 say the data is written "only into the pages it deploys". It also goes into the `virtual:facts` script chunk under `/assets/` (443, 520-521).
* **Rationale:** Under the same strict reading, the chosen route also keeps API data past 30 days. That removes the stated reason for preferring it to Alternative C, and owner decision 1 rests on that reason.
* **Suggested fix:**
  * Under "YouTube's storage rule", state how long the host keeps old production deployments.
  * If the host allows it, set retention to 30 days or less. That also caps the answer to Open Question 5.
  * If retention cannot be set, explain why these copies differ from git history, and add a risk row.
  * Change "only into the pages" to "only into the deployed files".

### T7-6. The heartbeat shows that a build ran, not that the live site changed - Severity: Major
* **Affected Scope:** lines 376, 464, 606-607 and 851-852.
* **Discrepancy Description:**
  * The plugin pings after "a successful production build" (376).
  * After an instant rollback, the host "pauses the promotion of later builds" (851-852).
  * So scheduled builds keep succeeding and pinging while the live site stays on the old deployment. Its data ages past 30 days, and the monitor stays silent.
  * The diagram (464) draws the ping after "deploy", which a build plugin cannot see. The diagram and the text disagree.
* **Rationale:** Risk row 606 says the heartbeat guards the 30-day rule, but it fails in the one case the design itself names: a rollback.
* **Suggested fix:**
  * Ping only when the live site is fresh. For example, `/api/refresh` could read a build-date stamp from the live home page and ping only if it is under 30 hours old, with the monitor's window widened to match.
  * At minimum, add a risk row, and add this line at 851-852: "a rollback must be undone within 30 days; the heartbeat does not see it".
  * Make the diagram match the text.

### T7-7. Between steps 4 and 7, nothing keeps the live YouTube data fresh - Severity: Major
* **Affected Scope:** lines 586-599 and 336-339.
* **Discrepancy Description:**
  * Step 4 puts fetched data on the live site.
  * The daily rebuild, the deploy hook and the heartbeat arrive only at step 7, after steps 5 and 6, which wait for owner sign-off (186-187, 941, 944).
  * In that gap only pushes refresh the data, and the gap has no time limit.
* **Rationale:**
  * "Rebuilt every day" (338-339) is false during this window.
  * A new upload would not appear until someone pushes.
  * The document itself calls the order between packages "the riskiest part" (747).
* **Suggested fix:** Either:
  * ship the deploy hook, `/api/refresh` and the heartbeat with step 4, keeping the deliberate failure in step 7; or
  * state under "Order" that steps 4 to 7 must finish within 30 days, with at least one push a week until then.

### T7-8. The privacy note leaves out what YouTube's policies require of a site that uses the API - Severity: Major
* **Affected Scope:** lines 168-172 and 535-536; policy section III.A.
* **Discrepancy Description:**
  * The design cites YouTube's developer policies only for storage (III.E.4).
  * The same document's section III.A requires an API client to:
    * link to YouTube's Terms of Service;
    * have a privacy policy that says it uses YouTube API Services;
    * link to Google's Privacy Policy.
  * The site uses the API at build time and embeds YouTube's player (`gimbal.ts` 136).
  * Goal 8 limits the note to three sentences about browser storage, the vote and who sees a visitor's address, so it includes none of these items.
* **Rationale:** The note is being written now, and this design fixes its text and length.
* **Suggested fix:**
  * Add "This site uses YouTube API Services" to goal 8 and to the note, with links to YouTube's Terms of Service and Google's Privacy Policy.
  * Drop the fixed limit of three sentences.
  * If the owner decides III.A does not apply, record that decision and its reason under "Decisions that cross packages".

### T7-9. Forward references and undefined terms - Severity: Nit
* **Affected Scope:**
  * "step N": 152, 167, 171-172, 175-176, 182 and 224-231;
  * "file 1" and "file 31": 404 and 570;
  * "the guard": 350-352, 477-479 and 608;
  * "the house size": 557, 758 and 760;
  * `.plate`: 50.
* **Discrepancy Description:**
  * Step numbers are used from line 152, but the steps are listed only at 586-599.
  * "File 1" and "file 31" are defined only at 958 and 1371.
  * "The guard" and "the house size" are not in Terms.
  * `.plate` also matches the drawer cabinet (`index.html` 292).
* **Suggested fix:**
  * Under Goals, add one line pointing to "Order" for steps and to the file list for files.
  * Write the paths `build/facts.mjs` and `src/styles/page.css` instead of the file numbers.
  * Add "Guard" and "House size" (`--step-head`) to Terms.
  * Use `#nameplate` in the Terms row.

### T7-10. Uneven structure and repeated content in the Technical Plan - Severity: Nit
* **Affected Scope:** lines 328-479 against 481-570; 572-599 against 884-895; 198-199 against 794-799; 488-490 against 527-531.
* **Discrepancy Description:**
  * Section 1 has eleven H4 subsections, while sections 2 to 4 are flat bulleted lists. So "see the content security policy below" (490) cannot be a link.
  * The build order is written twice (586-599 and 884-895).
  * The `robots.txt` non-goal repeats Alternative X.
  * The `scripting` change is described twice.
* **Rationale:** The design's own premise is that anything written twice drifts apart.
* **Suggested fix:**
  * Give sections 2 to 4 H4 subheadings, at least one for "Content security policy".
  * Keep the order only in the step table, and point to it from "Order".
  * Use anchor links at 132-133, 233, 348 and 490.

### T7-11. The diagram's success branch hangs from the wrong box - Severity: Nit
* **Affected Scope:** lines 459-462.
* **Discrepancy Description:**
  * In a monospace font, "│ ok ▼" sits at column 54, under "keep", not under "check".
  * "Last good stays live," starts three columns to the left of "build fails,".
  * So the diagram reads as if data reaches the pages before it is checked.
* **Suggested fix:** Move the branch six columns right, and align the failure text under "build fails,".

### T7-12. "The layout audit checks eight sizes" is not true until step 5 - Severity: Nit
* **Affected Scope:** lines 71-74.
* **Discrepancy Description:**
  * `scripts/audit.mjs` lists six sizes today (31-37), and step 5 adds the other two (1439).
  * So the step 3 check "audit at eight sizes" (905) cannot run as written.
* **Suggested fix:** Write "from step 5, eight sizes; until then, six", and correct row 905.

### T7-13. Sign-off leaves out 1024 wide, the narrowest desktop width - Severity: Nit
* **Affected Scope:** lines 73-74, 186-187, 552-555 and 568.
* **Discrepancy Description:**
  * Sketch A was drawn and checked at 1024, 1366, 1440 and 1920.
  * Desktop sign-off covers only 1366, 1440 and 1920.
  * At 1024 the two columns are tightest.
* **Suggested fix:** Add 1024x768 to the sign-off sizes, or say why it is left out.

### T7-14. The contract between the build and the pages is incomplete - Severity: Nit
* **Affected Scope:** lines 405-416 and 562-563.
* **Discrepancy Description:**
  * "What blocks emit" leaves out the `figure.row__inline` that follows each `.row` today (`index.html` 177). It is kept until step 6 (1013-1014).
  * "What stays hand-written" leaves out the nameplate's `[data-odo]` and `data-key` spans. `odometer.ts` reads them (38-39), and they hold tokens.
  * The 640 px still fallback is 4:3 with black bars, while the sketch's CSS forces 16:9 (1415). The design does not say how the image is cropped.
* **Suggested fix:**
  * Add the `.row__inline` figures (until step 6) and `[data-odo]` to the lists.
  * Either state the crop for the 640 px still (for example `object-fit: cover`), or fall back straight to the 320 px still, which is already 16:9.

### T7-15. Small contradictions between sections - Severity: Nit
* **Discrepancy Description and fix:**
  * **Goal 5 (153-154)** says "No page reads a figure from a run-time source", but the vote counts on Ideas do. Write "no YouTube figure".
  * **Line 839** says "Nothing else … changes page weight", which contradicts 205-207 (lazy loading, re-encoded textures). Mention both.
  * **Line 843** says "Each step is its own commit", which contradicts 843-845, where steps 7 and 8 need several commits. Write "each step is one or more commits".
  * **Line 875** lists Open Question 2 as future work, but that question is answered at step 6 (223-224). Write "if Open Question 2 is answered no".

### T7-16. A risk row has no real check, and its mitigation is one the design rejects elsewhere - Severity: Nit
* **Affected Scope:** line 610.
* **Discrepancy Description:**
  * The row's check is "CUJ 1", which is a journey, not a check.
  * "The owner files it when they see it" relies on someone noticing, which is the reason Alternative E was rejected (663-665).
* **Suggested fix:** Have the build log print "unfiled: <id>, <title>", test it under `FACTS_FIXTURE=new`, and use that as the check. Otherwise, mark the row as an accepted limit.

### T7-17. Inconsistent link text, and a link description that may be wrong - Severity: Nit
* **Affected Scope:** lines 19-20 against 858; 860-861.
* **Discrepancy Description:**
  * The same file is linked once with its path as the link text (19-20) and once with a name (858).
  * Line 860-861 promises "the resolution in the same folder". The reviewer listed the folder's file names without reading any of them, saw no separate resolution file, and noticed a new round-2 subfolder.
* **Suggested fix:**
  * Use descriptive link text throughout.
  * Say where the resolution lives, or drop the phrase.
  * Label the link "first-round review".

**Not checked by this reviewer:**
* the brief and the sketch image;
* the pixel figures at 107-109 (no pages were rendered);
* the host's documentation on deployment retention and rollback. T7-5 and T7-6 rely on the design's own description of these.

## Style reviewer (`egm-style`)

**Verdict:** approve with changes: no Blockers, 3 Major, 9 Nits. The prose is already dry and direct. The problems are claims that other parts of the document, or the code, contradict, and a few terms that are never defined or have changed meaning.

The persona file is the only standard applied. Besides the target, the reviewer read `api/channel.ts`, `vercel.json` and the `fetch(` calls under `src`, to check two claims.

### S7-1. Statements that the document or the code contradicts - Severity: Major
* **Affected Scope:** lines 85-86, 150-151, 264-265, 717, 839.
* **Discrepancy Description:**
  * **85-86.** "The wrong latest video was shown to the one reader most likely to check it." Lines 14, 39 and 188-189 say Shane has not seen the site. So the sentence is either false or rhetoric.
  * **150-151 (Goal 4) and 264-265 (CUJ 3).** Both say the host's failure notice reaches the owner. Open Question 4 (228-229) and the risk row at 607 say this is unknown for builds started by the hook, which are the daily builds.
  * **839.** "Nothing else in this plan changes page weight." But the plan also:
    * re-encodes two textures and lazy-loads a still (205-206);
    * self-hosts the typefaces (516-519);
    * adds PNG icons (537).
  * **717.** "A YouTube call runs in the browser." In fact the browser calls `/api/channel` (`src/lib/live.ts:17`). The YouTube call runs on the server, cached at the edge for an hour (`api/channel.ts:1-2`).
* **Rationale:** Line 125 makes every goal checkable, and as worded Goal 4 can fail its own check for a reason the document already lists as open. A reader who trusts 85-86 or 839 gets the history and the page-weight picture wrong.
* **Suggested rewrite:**
  * **85-86:** delete the sentence, or write "Had Shane opened the site in those nine days, he would have seen the wrong latest video."
  * **150-151:** "...the last good version stays live, and the owner is told by the heartbeat monitor within 30 hours, and by the host's failure notice if the host sends one for hook-started builds (Open Question 4)."
  * **264-265:** "The heartbeat monitor alerts the owner if no build has succeeded for 30 hours. The host's failure notice also reaches the owner if the host sends one (Open Question 4)."
  * **839:** "The other weight changes are small: self-hosted typefaces in place of Google's, two re-encoded textures, lazy loading of the latest-video still, and two PNG icons."
  * **717:** "Every page view still depends on a run-time endpoint that calls YouTube."

### S7-2. "Launch" is never defined, and line 13 calls the site live - Severity: Major
* **Affected Scope:** lines 13, 39, 195, 813, 869.
* **Discrepancy Description:**
  * Line 13 says the site "is live ... and has not been launched".
  * Line 195 lists "Launching the site, lifting `noindex`, or moving to another address" as three separate items. So launching is not the same as lifting `noindex`.
  * No line says what launching is.
* **Rationale:** The first Non-Goal and the "At launch" future work both depend on this word. A reader cannot tell which act is out of scope.
* **Suggested rewrite:**
  * Add a Terms row: `| Launch | <owner to confirm: lifting noindex and announcing the site publicly>, only after Shane has seen it | Not in this plan |`.
  * **Line 13:** "It is deployed at `stuffmadehere.vercel.app`, hidden from search, and not yet announced."
  * **Line 195:** "Launch (lifting `noindex` and announcing the site), and moving to another address."

### S7-3. "The guard" and "before" carry meanings left over from an earlier design - Severity: Major
* **Affected Scope:** lines 350-352, 479, 608, 643-644, 667-674.
* **Discrepancy Description:** The document uses three different terms for checks, and their meanings have drifted:
  * **"The guard".** Line 351 defines it as the check that every hand-kept id comes back with a title.
    * Lines 479 and 608 then say "the guard" protects production's layout, which that check does not do.
    * The check that does bear on layout is the non-empty-title check, step 4 of the fetch pipeline (line 386).
  * **"The 'before'".** Lines 643-644 and 667 use it to mean a comparison against earlier facts, which this design does not have. It is never defined.
  * **"The hand-kept guard".** Line 674 introduces this third form.
* **Rationale:** Nobody can tell which check the risk table's mitigation (608) means, so it cannot be verified. "Before" is never defined.
* **Suggested rewrite:**
  * **350-351:** "Every id in the hand-kept file must come back from YouTube with a title. This *presence check* stops a video from vanishing unnoticed."
  * **479 and 608:** "...proven with the worst-case title, and the build's refusal of an empty title (fetch pipeline step 4)."
  * **643-644:** "The previous commit holds the last facts, so a build can compare against them."
  * **667:** "### Alternative F: Compare each build's facts with those the last build published"
  * **673-674:** "It adds state between builds that the presence check does not need."

### S7-4. Terms used without a definition, or in shifting forms - Severity: Nit
* **Affected Scope:** lines 32, 88, 90, 92-93, 99-101, 114-115, 119, 151, 160, 241, 264, 280, 339, 341, 350, 371, 387, 467, 477, 481, 557, 583, 587, 606, 612, 758, 760.
* **Discrepancy Description and rewrite, term by term:**
  * **"Fixed controls"** (32, 99, 119, 160, 481).
    * It is not in the Terms table, and line 100 never names the "two vertical tabs". Lines 483-486 imply they hold the sound switch and the servo sliders.
    * Rewrite: add a Terms row.
  * **"House size"** (557, 758, 760). It is never given a value. Rewrite: give the value and say it is the size of the other section headings.
  * **"Heartbeat monitor"** (151, 264, 339, 606).
    * No line says it is an external service. Line 376 names only `HEARTBEAT_URL`.
    * Rewrite at first use: "an external heartbeat monitor (<service>) that emails the owner when `HEARTBEAT_URL` has had no ping for 30 hours".
  * **"Made-up facts"** (280, 371, 467, 477, 583, 612). It is informal, and the code calls them fixtures (`FACTS_FIXTURE`). Rewrite: "fixture facts" throughout.
  * **"The hand-kept file"** (241, 280, 350) against **"files"** (114-115, 341, 387).
    * The singular means `videos.hand.json`, but line 341 defines two such files.
    * Rewrite: "the video file (`videos.hand.json`)" wherever the singular is meant.
  * **Wording fixes:**
    * 88: "a hand session" becomes "a manual review".
    * 90: "decides none of" becomes "closes none of".
    * 92-93: "the one the host adds": name the header.
    * 101: "lands on the hero title" becomes "overlaps the hero title".
    * 587: "exposed" becomes "the one item that keeps personal data today".

### S7-5. Forward references with no pointer - Severity: Nit
* **Affected Scope:** lines 152, 159, 167, 172, 182, 221, 227, 231, 404, 570, 593.
* **Discrepancy Description:**
  * Step numbers appear from line 152, but the list of steps comes only at 586-599.
  * "File 1" (404), "file 31" (570) and "the two new checks" (159, 593) are defined only in the implementation plan, and nothing says so.
* **Suggested rewrite:**
  * After line 125, add: "Step numbers follow the order at lines 586-599. File numbers and exit checks are in the Detailed Implementation Plan."
  * Name the two checks where line 159 mentions them.
  * Line 404: "The full list is the token table of file 1 in the Detailed Implementation Plan."

### S7-6. Subjective or unquantified wording - Severity: Nit
* **Affected Scope:** lines 12, 82, 114, 174, 183, 205, 207, 373, 523, 678, 700, 724-725, 747, 832-833, 838.
* **Suggested rewrite, line by line:**
  * **12:** "a working simulated machine" becomes "an interactive animated machine".
  * **82:** "about twenty sentences": give the exact count.
  * **114:** "two small hand-kept files" becomes "two hand-kept files".
  * **174 and 523:** "simple headers": name them.
  * **183:** "is right at every size" becomes "has no phone defects below 64em and matches sketch A from 64em".
  * **205:** "two free changes" becomes "two changes that keep every pixel size".
  * **207:** put "healthy" in quotes as the review's word.
  * **373:** "titles of realistic length": give the range of the real titles.
  * **678:** "Far fewer builds" becomes "About six builds a year, one per upload, instead of 365".
  * **700:** "Simpler to write and to read" becomes "A plain Node script, with no plugin hooks".
  * **724-725:** "Visibly soft ... the sharp one" becomes "Scaled up about 1.6 times in the 750 px column. Sketch A was approved with the 1280 px still."
  * **747:** "the riskiest part" becomes "The order between packages is the main constraint".
  * **832-833:** "a few units" becomes "about four list requests at one quota unit each, out of a daily quota of 10,000". Also, "per fifty videos" is loose, because the channel request does not grow with the number of videos.
  * **838:** "often 100-250 kB": state the measured range and the sample it comes from.

### S7-7. Absolutes that need a qualifier - Severity: Nit
* **Affected Scope:** lines 29-30, 113-114, 156, 166, 247, 337-339.
* **Discrepancy Description and rewrite:**
  * **29-30 and 113-114.** "When the site is built, once a day" leaves out that every push to `main` is also a production build (472-473). Rewrite: "fetched from YouTube on every production build: once a day on a schedule, and on every push to `main`".
  * **337-339.** "At most a day old" holds only while the builds succeed. Rewrite: "at most a day old while the daily build succeeds; the heartbeat monitor reports after 30 hours without one".
  * **156 and 247.** "Fits any title" overstates it, because the three-line clamp cuts long titles. Rewrite: "never overflows its box for any title: clamped to three lines, with the rest cut off".
  * **166.** "Visible on any still" becomes "a paper triangle on an ink disc, so it does not depend on the still's colours".

### S7-8. The desktop measurements in the Problem section do not say what is wrong - Severity: Nit
* **Affected Scope:** lines 107-109.
* **Discrepancy Description:** The figures 26 px, 640 px and 300 px are given with no reference value.
* **Suggested rewrite:** "On desktop at 1440 wide the heading is 26 px, below the <N> px house size, and the ledger (640 px) and preview (300 px) together use 940 of the section's 1440 px."

### S7-9. The same statement is made in several sections - Severity: Nit
* **Affected Scope:**
  * "Nothing fetched from the YouTube API is committed": 30-31, 117-118, 201, 336, 828.
  * Title escaping: 417-418 and 824-825.
  * The vote pseudonym: 295-296, 511-512, 826-827.
  * Plugin versus script: 364-366 and 698-703.
  * `robots.txt`: 198-199 and 794-799.
  * Reading the store before the hook: 470-471 and 805-806.
  * Layout protection: 477-479 and 608.
  * "Nobody noticed": 81 and 663-665.
* **Rationale:** Every copy must be kept in step with the others. S7-3 is one case where copies have already drifted apart.
* **Suggested rewrite:**
  * Delete 828.
  * Fold 824-825 into 417-418.
  * Cut 198-199 down to "(see Alternative X)".
  * Cut 364-366 down to "A Vite plugin, loaded from `vite.config.ts` (see Alternative J)".

### S7-10. Rejection reasons that do not come from the listed cons - Severity: Nit
* **Affected Scope:** lines 618-619, 673-674, 732-733, 805-806.
* **Discrepancy Description:**
  * Lines 618-619 say each reason is "the con that decided it", but the reasons given for F, N and Y appear nowhere among their cons.
  * Y's reason also argues for the option it rejects: a separate store job would keep the keep-alive running whatever the hook does.
* **Suggested rewrite:**
  * **F.** Reason: "The published file would itself be stored YouTube data."
  * **N.** Move "whoever can read the records already holds the store's token" into Cons. Reason: "A second secret adds no protection."
  * **Y.** Reason: "It relies on the host allowing two daily jobs."

### S7-11. Goal headlines narrower than the goal bodies - Severity: Nit
* **Affected Scope:** lines 160-167, 173-177, 178-182.
* **Discrepancy Description:**
  * Goal 7's body adds the gantry and the play button. These are neither fixed controls nor a no-script concern.
  * Goal 10's body adds icons, the share card and the README.
  * Goal 9's headline lists five separate items.
* **Suggested rewrite:**
  * Make the gantry and play-button sentence a goal of its own, with its own check.
  * Widen Goal 10's headline: "The repository states its licence, every page has PNG icons and a share card, and the layout audit runs on every push."

### S7-12. Wordiness, date format and small ambiguities - Severity: Nit
* **Affected Scope:** lines 4-5, 18-25, 27, 79, 321, 538-539, 664, 819-821, 834.
* **Suggested rewrite:**
  * **Dates.** Use ISO dates throughout (2026-11-01, 2026-11-10, 2026-11-15).
  * **18-25.** Rewrite "Three documents lead here" as a list of the three documents. As it stands they are hard to count.
  * **27.** Delete "in one document".
  * **538-539.** "made again" becomes "regenerated".
  * **819-821.** "(new)" implies only some secrets are new, but `CRON_SECRET` is also new: nothing in `api/` or `vercel.json` references it yet. Rewrite: "`YOUTUBE_API_KEY` (exists) and three new ones: `CRON_SECRET`, `DEPLOY_HOOK_URL` and `HEARTBEAT_URL`."
  * **834.** "One scheduled build a day, plus one per push to `main`."

**Not checked by this reviewer:**
* lines 879-1554;
* the sketch image;
* the linked documents.

The placeholders above need values from the owner or from the code: the house size, the range of title lengths, the names of the two new checks, and the names of the two side tabs.
