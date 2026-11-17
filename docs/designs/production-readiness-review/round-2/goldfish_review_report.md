# Goldfish Annotated Review Report, round 2

**Status: resolved.** The owner chose "auto accept" on 2026-11-17. All 31 PROPOSE FIX items are applied to the design; the DECLINE item (nine proposals) is not. 0 contested, 0 escalated, 0 left unaddressed.

Where applying an item needed a detail it did not state, the author decided it:

*   Item 10: the scripts-off hiding list also names the servo group (`.lock__servo`), so its read-outs do not show without their sliders.
*   Item 11: the rule's function returns the verdict, so it is named `classify` instead of `isVideo`. The unfiled-upload line prints in every build, which the `FACTS_FIXTURE=new` exit row needs.
*   Items 7 and 12: file 2 gains a case where `madeForKids` gives `embed` false.
*   Item 24: the two deliberate-failure entries each carry `"family": "other"`, so `validateHand` accepts them.
*   Item 25: the rejected-options table also lists O3b (b).
*   Item 29: Goal 10's headline reads "the pages have PNG icons and the build log its own share card", since the 404 page has no card.
*   Item 7: "address" meaning the site's location reads "web address", and still and watch addresses read "URLs".

**Target:** `docs/designs/production-readiness-design.md` (`full file`, lines 1-1554, commit 03437c3). Line references point at that version.
**Findings source:** `consolidated_review_report.md` in this folder (decisions O1-O8, actions A1-A23 and the Nit batch, each traced to its raw findings in the stage reports).
**Tally:** 32 items. 31 PROPOSE FIX, 1 DECLINE (nine proposals not taken), 0 CONTEST, 0 ESCALATE.

Items are grouped by the consolidated action they resolve, so one item can close several raw findings. Severity follows the highest any reviewer gave: High is a Blocker, Medium a Major, Low a Nit.

## The owner's decisions (2026-11-17)

| Decision | Chosen | Differs from the author's pick |
| --- | --- | --- |
| O1 How pages know scripts run | (a) Keep the one-line script; the policy allows it by its hash | No |
| O2 The worst-case title | (a) Clamp at three lines; the owner signs off the cut text | No |
| O3a Agreement before use | (a) A footer sentence | No |
| O3b Attribution | (a) The "on YouTube" links and the player's branding are the attribution | No |
| O3c Made For Kids | (b) The build reads each video's status; a marked latest video gets a link, not the player | No |
| O3d The site's own counts | (b) The nameplate shows YouTube's own upload count, Shorts included; the site's count appears only with its lists | Yes |
| O4 A removed video | (b) One missing filed video is left out and logged; two or more fail the build | Yes |
| O5 Audit scope | (a) The two new checks cover only the latest-video heading and "All videos" | No |
| O6 Proving the alarm | (a) The monitor's own test alert | No |
| O7 The local classification run | (a) Deleted; each production build logs every unfiled upload with its verdict | No |
| O8 When the daily job ships | (b) Step 7, as drafted; the gap from step 4 to step 7 is accepted | Yes |

One computed value: the inline script `document.documentElement.classList.add('js')`, byte-identical on the five pages, hashes to `sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo=` (computed 2026-11-17 with `openssl dgst -sha256 -binary | openssl base64`).

## Prioritized Findings & AI Suggestions

### Item 1. "Not clipped" can never pass with the clamped worst-case title [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: High
*   **Affected Scope:** [Lines 1389-1396](docs/designs/production-readiness-design.md#L1389-L1396) (file 31, step 5), [1441-1443](docs/designs/production-readiness-design.md#L1441-L1443) (file 33), [156-159](docs/designs/production-readiness-design.md#L156-L159) (Goal 6), [940-941](docs/designs/production-readiness-design.md#L940-L941)
*   **Discrepancy Description:** The 100-character fixture title runs to about 5 lines on desktop and 7-8 on a phone, so a three-line clamp always cuts it and the h2's `scrollHeight` exceeds `clientHeight`. A clamp on `.now__stack` would also clip the part the gantry carries in (K9-1, R9-1, K9-3, A1).
*   **Rationale:** Step 5 and the CI run could never pass, and a clamp on the h2 hides the heading during assembly.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O2 (a). The check must test what the clamp promises: at most three visible lines and no sideways overflow. `Range.getClientRects()` also returns the hidden lines under a clamp, so the line test uses the box height, not a rectangle count.
*   ***Proposed Edit:***
    *   Location: file 31 step 5; file 33; Goal 6; the step 5 exit rows.
    *   Change:
        *   File 31: the clamp sits on `.now__stack .line` (`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere`). `.now__stack` keeps `overflow: visible`, so the gantry's carried part is never clipped.
        *   File 33, **Not clipped**: `#all .all__head` fails when `scrollWidth > clientWidth + 1` or `scrollHeight > clientHeight + 1`. The clamped `.now__stack .line` fails when its height exceeds three times its computed `line-height` plus 1 px, or when `scrollWidth > clientWidth + 1`.
        *   Goal 6: "It wraps at any point, is clamped to three lines with the rest cut off, takes a size step by length, and never runs under the menu key."
        *   The step 5 sign-off row reads "Owner signs off the cut text".

### Item 2. "Not under the key" cannot fail below the first screen [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: High
*   **Affected Scope:** [Lines 1444-1446](docs/designs/production-readiness-design.md#L1444-L1446), [940](docs/designs/production-readiness-design.md#L940)
*   **Discrepancy Description:** The audit measures once at scroll 0 in viewport coordinates (`audit.mjs:128-142`), while the key is fixed to the viewport, so a heading three screens down never overlaps it (K9-2, R9-3, part of K9-4, A2).
*   **Rationale:** The fault the check exists for would pass.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The servo scroll settles with a section's top at the viewport's top, so the key's resting position relative to a section is known without scrolling, and no machine starts. O5 (a) limits the check to two headings, so no exclusion list is needed.
*   ***Proposed Edit:***
    *   Location: file 33.
    *   Change: "**Not under the key**: for the two headings, take the rectangles of `Range.getClientRects()` over the heading's text, keep those inside the element's own box (which drops the lines a clamp hides), and move them into section coordinates by subtracting the section's `getBoundingClientRect().top`. Take the rectangles of `#lockMenu` and, where shown, `.lock__cyl` at scroll 0; they are fixed, so the same numbers are their place relative to any section that has settled at the top. A heading fails when any text rectangle overlaps either by more than 1 px. A rectangle counts when its width and height are above 0 and the element's computed `visibility` is `visible`."

### Item 3. Keep the inline script and allow it by its hash [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 488-490](docs/designs/production-readiness-design.md#L488-L490), [527-534](docs/designs/production-readiness-design.md#L527-L534), files 14-18, [1333](docs/designs/production-readiness-design.md#L1333), [1375-1376](docs/designs/production-readiness-design.md#L1375-L1376), [1428-1433](docs/designs/production-readiness-design.md#L1428-L1433)
*   **Discrepancy Description:** Browsers without the `scripting` media feature (Safari before 17, Chrome before 120, Firefox before 113) skip both `@media` blocks and lose the scripted look; no alternative to removing the script was weighed (Z5-5, C6-22, D7-6, T7-2, T7-3, Z8-6, R9-14 N14).
*   **Rationale:** A visible regression on older browsers for a policy that a hash allows at no cost.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O1 (a). The line is identical on all five pages, so one hash covers them. Step 3 moves no CSS, and file 32's present content (about.css) drops out of the plan.
*   ***Proposed Edit:***
    *   Location: Technical Plan 2 "Scripts off"; Technical Plan 3 "Content security policy"; files 14-18, 26, 31, 32; Alternatives; Risks.
    *   Change:
        *   "Scripts off" opens: "The pages keep the one-line script that marks them as scripted (`html.js`). Rules for scripts off stay keyed on `html:not(.js)`."
        *   "Content security policy": "The inline script that marks a page as scripted stays, byte-identical on the five pages, and the policy allows it by its hash, `'sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo='`. It works in every browser. Editing that line changes its hash and the policy then blocks it; the step 8 sweep reports that." The rest of the bullet stays.
        *   File 26: `script-src 'self' 'sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo='`.
        *   Files 14-18: delete "the inline `js` script is removed". File 18's step 3 entry goes.
        *   File 31: delete the sentence moving `.js` rules into `@media (scripting: …)`.
        *   File 32 (`about.css`) leaves the plan; its number is reused for the mechanism files of item 12.
        *   Risks: a row "Someone edits the inline script | The policy blocks it and the scripted look is lost | The step 8 sweep; any later edit reruns it".
        *   Alternatives: options (b) and (c) of O1 go into the new table of item 25.

### Item 4. The host's copies and the storage rule [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 330-339](docs/designs/production-readiness-design.md#L330-L339), [218-231](docs/designs/production-readiness-design.md#L218-L231) (Open Question 5), [851-852](docs/designs/production-readiness-design.md#L851-L852), [667-681](docs/designs/production-readiness-design.md#L667-L681), [1519-1520](docs/designs/production-readiness-design.md#L1519-L1520)
*   **Discrepancy Description:** The 30-day argument covers the repository only; the host's old deployments and committed screenshots also hold YouTube data. Rollback's reach was left open (Z5-1, C6-3, D7-1, T7-5, R9-12, Z8-2, D7-10, A3).
*   **Rationale:** The policy applies to every stored copy.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** H1 and H2 (Vercel's documentation, read 2026-11-16) settle both: the free plan caps production retention at 30 days, and rollback reaches one deployment back.
*   ***Proposed Edit:***
    *   Location: "YouTube's storage rule"; Open Questions; "Rollout and rollback"; Alternatives F and G; the owner's list.
    *   Change:
        *   The storage paragraph says the build writes facts "only into the files it deploys", on every production build (daily from step 7, and on every push to `main`), so the live site holds data at most a day old while those builds succeed.
        *   A new paragraph: "The host keeps copies too. On the free plan, production deployments are deleted after at most 30 days, the plan's cap since 2026-04-29. Kept beyond that are the last three deployments, the last three ready production deployments and the one serving the live address; while the daily build runs, they are days old. A deleted deployment answers 410 and can be restored for up to 30 days. Previews hold only fixture facts. Sign-off screenshots come from fixture builds, and no screenshot of production is committed."
        *   The owner's list, before step 4: "confirm in the dashboard that the project's deployment retention is 30 days or less".
        *   Open Question 5 is deleted. "Rollout and rollback" gains: "On the free plan, instant rollback reaches only the deployment before the live one. After a rollback the host stops promoting new production builds until a deployment is promoted by hand, so daily builds run but do not go live, and the heartbeat stops (item 5). A rollback restores the schedule of the deployment it returns to, so rolling back across step 7 restores the schedule on `/api/vote`."
        *   Alternative G's reason: "When nothing changes, the deployed figures age past 30 days." Alternative F's reason: "It adds state between builds, and a read of the live site, for a case the build log's unfiled-upload lines already show."

### Item 5. The heartbeat proves a build ran, not that the live site is fresh [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 368-376](docs/designs/production-readiness-design.md#L368-L376), [446-473](docs/designs/production-readiness-design.md#L446-L473), [148-152](docs/designs/production-readiness-design.md#L148-L152), [258-265](docs/designs/production-readiness-design.md#L258-L265), [605-607](docs/designs/production-readiness-design.md#L605-L607), [992-997](docs/designs/production-readiness-design.md#L992-L997), [1118-1133](docs/designs/production-readiness-design.md#L1118-L1133)
*   **Discrepancy Description:** The plugin pings after any successful production build, so a rollback, a failed promotion or a preview-only success looks healthy. Goal 4 and CUJ 3 promise a failure notice the design elsewhere calls unknown (Z5-1, C6-2, D7-2, T7-6, T7-11, R9-9, S7-1 part, Z8-3, A4).
*   **Rationale:** The alarm is the only thing between a stopped job and the 30-day limit.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** H3: `VERCEL_PROJECT_PRODUCTION_URL` is set at run time, so `/api/refresh` can read the live Home page with no new secret. One date in a meta tag covers rollbacks, failed builds, a failed hook and a stopped schedule. It also removes R9-9's `closeBundle` question.
*   ***Proposed Edit:***
    *   Location: the generator bullets; "The daily job" and its diagram; Goal 4; CUJ 3; Risks rows 605-607; Open Question 4; files 1, 6 and 14.
    *   Change:
        *   The generator loses "After a successful production build, the plugin pings `HEARTBEAT_URL`", and file 1 loses the matching sentence.
        *   File 14, step 7: `<meta name="facts-built" content="{{facts.buildIso}}">` in Home's head (`buildIso` is the build date in UTC, `YYYY-MM-DD`).
        *   "The daily job" and file 6: `/api/refresh` (1) calls `totals()`; (2) fetches `https://$VERCEL_PROJECT_PRODUCTION_URL/` and reads `facts-built`; when that date is today or yesterday in UTC it sends a GET to `HEARTBEAT_URL`; (3) posts to `DEPLOY_HOOK_URL`. A ping means "the live site was built within about a day". The monitor emails the owner after 30 hours without one.
        *   The diagram is redrawn with the ping inside `/api/refresh` and the check branch written as two labelled lines ("check fails ──▶ build fails; last good stays live", "check passes ──▶ …deploy"), which also closes T7-11.
        *   Goal 4: "…the last good version stays live. A production build without the API key fails the same way. The heartbeat monitor emails the owner once the live site is more than about a day old; the host's failure notice may also arrive. *Check:* the unit test `loadFacts` in production without the key, the deliberate failure, and the monitor's test alert (item 18)."
        *   CUJ 3 "Then" ends: "The heartbeat monitor emails the owner when it has had no ping for 30 hours; the host's failure notice may arrive sooner."
        *   Risks: rows 606 and 607 become one: "The schedule stops, a build or the hook fails, or a rollback leaves an old build live | `/api/refresh` pings only while the live build date is today or yesterday; the monitor emails after 30 hours without a ping | The monitor's test alert, and its first ping after step 7".
        *   Open Question 4 is deleted; step 3 of the deliberate failure records whether a notice arrives instead of requiring one (R9-14 N8).

### Item 6. The gap between step 4 and step 7 [`egm-zoom-out`, `egm-design`, `egm-structural`] - Severity: Medium
*   **Affected Scope:** [Lines 586-599](docs/designs/production-readiness-design.md#L586-L599), [601-613](docs/designs/production-readiness-design.md#L601-L613)
*   **Discrepancy Description:** Step 4 deletes `/api/channel` and moves every figure to the build; the daily job and the alarm arrive only at step 7. In between nothing refreshes or watches the figures (Z5-1, D7-7, T7-7, Z8-4, A5).
*   **Rationale:** A gap longer than 30 days breaks the storage rule.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O8 (b): the owner keeps the approved order. The design should record the accepted gap and its bound; it should not move the steps.
*   ***Proposed Edit:***
    *   Location: Risks; the "Order" text.
    *   Change:
        *   A Risks row: "From step 4 until step 7, figures refresh only when someone pushes, and nothing watches them | Accepted by the owner (2026-11-17). Steps 5 and 6 each push and rebuild, and step 7 goes live within 30 days of the last production build | The date of step 7's first scheduled build, against the last push before it".
        *   The order text adds one sentence saying the owner kept this order knowing the gap.
        *   "Ship the daily job with step 4" goes into item 25's table.

### Item 7. YouTube's other rules, the privacy note and the nameplate [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 330-339](docs/designs/production-readiness-design.md#L330-L339), [168-172](docs/designs/production-readiness-design.md#L168-L172) (Goal 8), [535-536](docs/designs/production-readiness-design.md#L535-L536), [1006-1009](docs/designs/production-readiness-design.md#L1006-L1009), [1016-1044](docs/designs/production-readiness-design.md#L1016-L1044), [1530-1536](docs/designs/production-readiness-design.md#L1530-L1536), [886](docs/designs/production-readiness-design.md#L886), [1143](docs/designs/production-readiness-design.md#L1143), [1311](docs/designs/production-readiness-design.md#L1311)
*   **Discrepancy Description:** Only the storage clause of YouTube's policies is applied. III.A (terms and privacy), III.F (attribution), the Made For Kids lookup and the derived-figures clause are not. "Address" means both an IP address and a URL; the privacy note uses the site's internal words; the view phrase counts views as "people" (Z5-3, Z5-4, C6-7, D7-3, T7-8, R9-13, S9-2, S9-3, Z8-5, A6).
*   **Rationale:** The site is a YouTube API client today, through its figures and its player.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O3a (a), O3b (a), O3c (b), O3d (b). The policy text was checked against the saved copy: the Made For Kids clause says clients "must look up" the status of each embedded video, and the derived-data clause asks for a disclosure wherever non-YouTube figures sit beside YouTube's. The nameplate and the drawing sheet also show hand-kept figures (17,342 lb, the patents), so they need that disclosure under either reading.
*   ***Proposed Edit:***
    *   Location: a new "YouTube's other rules" subsection after the storage rule; Goal 8; Technical Plan 3 "Privacy note"; file 1 (fetch, tokens, view phrase); files 14, 15, 32; the owner's list.
    *   Change:
        *   **"YouTube's other rules"**, four bullets:
            *   Terms and privacy: the footer note says the site uses YouTube API Services and that using the site means accepting YouTube's Terms of Service, and links them and Google's Privacy Policy.
            *   Attribution: every still links to its video "on YouTube", and the player carries YouTube's own branding.
            *   Made For Kids: the fetch reads each video's `status.madeForKids`. The latest video is the only one the site embeds. When YouTube marks it, its play button opens the video on YouTube instead of loading the player.
            *   Figures not from YouTube: where the site shows YouTube's figures, it shows YouTube's own upload count, Shorts included. The site's own count of videos appears only with its lists, as the size of that list. On the nameplate and the drawing sheet, one line names the source: "Uploads, views and subscribers from YouTube as of `{{facts.buildDay}}`; the other figures are this site's own."
        *   **Tokens:**
            *   a new `channelVideos` (YouTube's `statistics.videoCount`) fills the video drum's `data-odo` and text, and the drawing sheet's video cell, which becomes "Uploads: N on YouTube, Shorts included";
            *   the drum's label becomes "uploads on YouTube, Shorts included";
            *   `buildMonth` becomes `buildDay` (long date) on the plate's sub line, which takes the source line above;
            *   on the sheet, the source line replaces the "Sheet: 1 of 1" cell, so the grid keeps its count (the author's call);
            *   `firstIso` is dropped;
            *   the four watch notes drop the number: "Opens the channel on YouTube, where every video lives."
        *   **The view phrase**: "About 2 million views so far." and "About 640,000 views so far."
        *   **Goal 8** drops "three sentences" and adds "and the terms YouTube's API requires".
        *   **The privacy note** (proposed text, approved by the owner before step 9): "This site stores three things in your browser: whether sound is on, whether the hoop has already run its first-visit warm-up, and the votes you have cast. To limit each visitor to fifty votes a day, the server stores a code made from your IP address and the date, never the IP address itself, and deletes it within 24 hours. Vercel, which hosts the site, and YouTube, when a video picture or the player loads, see your IP address, as any web server does. The videos and their figures come through the YouTube API Services: using this site means accepting [YouTube's Terms of Service](https://www.youtube.com/t/terms), and [Google's Privacy Policy](https://policies.google.com/privacy) covers what YouTube collects."
        *   **Wording**: "address" becomes "IP address" at 886 and 1311, and "URL" at 1143.

### Item 8. One removed video no longer stops every build [`egm-design`, `egm-comprehension`] - Severity: Medium
*   **Affected Scope:** [Lines 350-352](docs/designs/production-readiness-design.md#L350-L352), [258-273](docs/designs/production-readiness-design.md#L258-L273) (CUJs 3 and 4), [386](docs/designs/production-readiness-design.md#L386), [971-974](docs/designs/production-readiness-design.md#L971-L974), [1052-1055](docs/designs/production-readiness-design.md#L1052-L1055), [1126-1132](docs/designs/production-readiness-design.md#L1126-L1132)
*   **Discrepancy Description:** A filed video that Shane removes or makes private stops every production build, with no time limit, until the owner deletes its entry (D7-4, first half of C6-3).
*   **Rationale:** An ordinary act by Shane would freeze the site.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O4 (b). It reverses the rule at 350-352, so the CUJs, the tests and the deliberate failure all change. The deliberate failure must now add two unknown ids, or it would pass.
*   ***Proposed Edit:***
    *   Location: "The hand-kept files"; fetch pipeline step 4; CUJs 3 and 4; file 1 (`checkFacts`); file 2; the deliberate failure; Alternatives.
    *   Change:
        *   Lines 350-352 become: "Every id in the video file should come back from YouTube with a title. When exactly one does not, the build treats it as removed: it leaves that video out of every page, prints `facts: missing <id>, left out`, and carries on; the owner deletes the entry when they see the line. When two or more are missing, the build fails and names them, since that points at a broken answer rather than a removal. This is the *presence check*."
        *   `checkFacts(facts, hand)` returns the facts without a single missing id and throws on two or more, or on an empty title.
        *   CUJ 3's list reads "missing two or more videos the video file names".
        *   CUJ 4's "Then": "The build leaves the video out of every page, names it in the log, and goes live; the counts drop by one. The owner deletes its entry. If two or more filed videos are missing at once, the build fails and names them."
        *   File 2 cases: one missing id is left out with the log line; two missing ids fail.
        *   The deliberate failure commits two ids, `AAAAAAAAAAA` and `AAAAAAAAAAB`.
        *   Item 25's table gains "Stop the build on any missing filed video".

### Item 9. A last resort for failures that last [`egm-zoom-out`, `egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 601-613](docs/designs/production-readiness-design.md#L601-L613), [605](docs/designs/production-readiness-design.md#L605)
*   **Discrepancy Description:** Nothing says what happens if builds cannot succeed for weeks, for example a revoked key or YouTube refusing the project (Z5-1, Z8-9, A8).
*   **Rationale:** The last good deployment then ages past 30 days.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One row. Under O4 (b) a single removed video no longer belongs in it.
*   ***Proposed Edit:***
    *   Location: Risks.
    *   Change: "Builds cannot succeed for weeks: a revoked key, YouTube down, or two or more filed videos gone | The heartbeat alarm, then a fix within 30 days of the last good build. If no fix is possible, the owner removes the production deployment before day 30 | The monitor's test alert". The row at 605 drops "or the host's instant rollback is used", since a rollback brings back older data.

### Item 10. Scripts off: one rule hides what needs scripts [`egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 488-494](docs/designs/production-readiness-design.md#L488-L494), [1380-1383](docs/designs/production-readiness-design.md#L1380-L1383), [930](docs/designs/production-readiness-design.md#L930), [283-289](docs/designs/production-readiness-design.md#L283-L289)
*   **Discrepancy Description:** Goal 7 promises that no script-dependent control shows, but the list hides only some (buttons, inputs, `#signForm`, the landing slot stay). `.lock` stays fixed, so the navigation still covers the hero (C6-5, D7-5, T7-1 Goal 7 part, R9-8, K9-10, Z8-8, A7).
*   **Rationale:** The production review's open item 8 would stay open.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** A rule by element type cannot miss a control the way a named list can.
*   ***Proposed Edit:***
    *   Location: "Scripts off"; file 31 step 3; the step 3 exit row.
    *   Change:
        *   With scripts off (`html:not(.js)`): every `button` and `input` is hidden except `.drawer__front`, which reads as a heading; so are `#signForm`, `.tag`, `.lock__cyl`, `.lock__key` and the landing slot (`#landing`).
        *   `.lock` itself becomes static, and `.lock__list` drops `justify-content: flex-end` and `max-width: 60vw`. `nav.lock` comes before the hero in the markup, so the navigation sits above the title.
        *   The ledger and `.drawer__slot` open to full height.
        *   The step 3 check: "With scripts off, on Home, About, Ideas and Log: no visible `button` or `input` except drawer fronts; the navigation's bottom edge is above the `h1`'s top edge; every ledger and drawer title is visible."

### Item 11. Classifying uploads without a local run [`egm-comprehension`, `egm-structural`, `egm-implementation-readiness`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 225-227](docs/designs/production-readiness-design.md#L225-L227), [359-360](docs/designs/production-readiness-design.md#L359-L360), [609-610](docs/designs/production-readiness-design.md#L609-L610), [889](docs/designs/production-readiness-design.md#L889)
*   **Discrepancy Description:** The "local classification run" is never described and needs the key outside production (C6-1, T7-4, R9-6, Z8-7). The risk row for an unfiled video has no real check (T7-16).
*   **Rationale:** An undefined procedure in step 4.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O7 (a). Step 4 files every known video by hand, so the rule decides only new uploads; a log line answers the same question with no key outside production.
*   ***Proposed Edit:***
    *   Location: "What counts as a video"; Open Question 3; Risks rows 609-610; the step table; file 1; the step 4 exit rows.
    *   Change:
        *   The last sentence at 359-360 becomes: "Step 4 files every known video by hand, so the rule decides only uploads nobody has filed. Each production build prints one line per unfiled upload: `facts: unfiled <id> "<title>" <verdict>`, where the verdict is `kept`, `short`, `live` or `ignored`."
        *   Open Question 3 is answered by the first production build's log.
        *   Row 609 drops "the local classification run comes first".
        *   Row 610's check becomes "the unfiled line in a `FACTS_FIXTURE=new` build".
        *   The step table drops the run.
        *   The step 4 exit rows gain "`FACTS_FIXTURE=new` build log | One `facts: unfiled` line with verdict `kept`".

### Item 12. Step 4 fails the type check; the mechanism files [`egm-zoom-out`, `egm-codebase-details`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 1270-1285](docs/designs/production-readiness-design.md#L1270-L1285) (files 20, 21), [1428-1433](docs/designs/production-readiness-design.md#L1428-L1433) (file 32)
*   **Discrepancy Description:** With `/api/channel` gone, `const plate` (`main.ts:138`) and `const clock` (`ideas.ts:56`) are unused, and `noUnusedLocals` fails `tsc`. `OdometerHandle.set` and `EscapementHandle.setSince` lose their only callers (Z5-2, K9-5, R9-14 N12, A10).
*   **Rationale:** `npm run build` would fail at step 4.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Checked in the repository. O3c (b) also needs a change to `gimbal.ts`, so the three mechanism files share one entry.
*   ***Proposed Edit:***
    *   Location: files 20, 21 and 32.
    *   Change:
        *   File 32 becomes "`src/mechanisms/odometer.ts`, `escapement.ts`, `gimbal.ts` (Modify)":
            *   Step 4: delete `OdometerHandle` with `set()` and `EscapementHandle` with `setSince()`; both mount functions return nothing.
            *   Step 5: `mountGimbal` takes `embed: boolean`; when it is false, the play button opens the video's watch page in a new tab and no player loads.
        *   File 20: `mountOdometers($('#nameplate'))` with no binding; `mountGimbal` receives `latest.embed`.
        *   File 21: `mountEscapement(…)` with no binding.
        *   File 5 and `virtual:facts` add `embed` to `latest`.

### Item 13. The fetch, specified [`egm-codebase-details`, `egm-implementation-readiness`, `egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 378-392](docs/designs/production-readiness-design.md#L378-L392), [963-970](docs/designs/production-readiness-design.md#L963-L970), [1013-1015](docs/designs/production-readiness-design.md#L1013-L1015), [832-833](docs/designs/production-readiness-design.md#L832-L833)
*   **Discrepancy Description:** No channel, endpoints or `part` values; no thumbnail mapping or duration parsing; the key would appear in error text if requests are named by URL (K9-9, R9-11, D7-11, K9-17, K9-25, A11).
*   **Rationale:** The only code that knows the handle is deleted in the same step.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Each detail is fixed by the API or by today's `api/channel.ts`; none needs a decision.
*   ***Proposed Edit:***
    *   Location: the fetch pipeline and file 1.
    *   Change:
        *   **Requests**, at one quota unit each:
            *   `channels.list` with `part=statistics,contentDetails&forHandle=stuffmadehere`, giving the uploads playlist and the channel's subscribers, views and upload count;
            *   `playlistItems.list` with `part=contentDetails&maxResults=50`, following `nextPageToken`;
            *   `videos.list` with up to 50 ids per call and `part=snippet,contentDetails,statistics,liveStreamingDetails,status`.
        *   **The key** goes in the `X-Goog-Api-Key` header. Errors name the endpoint and page (`videos.list, page 2`), never the URL.
        *   **Thumbnails**: `maxres` (1280 px) → `maxres`, `standard` (640 px) → `sd`, `medium` (320 px) → `mq`.
        *   **Durations**: parsed from ISO 8601, with tests for `PT21M50S` (1310), `PT1H` (3600) and `P0D` (0).
        *   **Dates**: `date` is `videoPublishedAt.slice(0, 10)` in UTC, and videos are sorted oldest first.
        *   **Hidden statistics**: a video with no `viewCount` counts as 0 views; a hidden channel subscriber count fails the build naming it.
        *   **Signature**: `fetchFacts(key, hand, { fetch, timeoutMs = 20000 })`.
        *   **Log**: the success line is `facts: N videos from YouTube`.
        *   **Owner tasks**: limit `YOUTUBE_API_KEY` to the Production environment in the host, and to the YouTube Data API in Google's console.
        *   **Cost** (832-833): "one channel request, and one list request and one video request per fifty videos, at one quota unit each, out of a daily quota of 10,000".

### Item 14. The token contract, completed [`egm-comprehension`, `egm-structural`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-design`, `egm-style`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 394-418](docs/designs/production-readiness-design.md#L394-L418), [998-1044](docs/designs/production-readiness-design.md#L998-L1044), [1207-1215](docs/designs/production-readiness-design.md#L1207-L1215)
*   **Discrepancy Description:** The nameplate's `data-odo`, the sorter's `data-family`, empty values, `latest.still` and `latest.size`, the `.Words` forms, Ideas' meta descriptions, two hand-typed "March 2020", the name-join rule, number formats and escaping of hand-written text are unspecified; steps 4 and 5 both claim `latest.*` (C6-4, C6-6, C6-17, T7-14, R9-4, K9-6, K9-19, K9-20, K9-24, R9-14 N1 and N4, D7-9, S9-15, Z8-10, A12).
*   **Rationale:** An unknown token fails the build, so every gap is a build failure or a figure left hand-typed.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is the plan's central interface. Each gap has one obvious answer from the markup.
*   ***Proposed Edit:***
    *   Location: "The contract between the build and the pages"; file 1's formatting rules and token table; files 14 and 16.
    *   Change, by group:
        *   **Contract**:
            *   "What stays hand-written" adds the nameplate's `[data-odo]` spans with their `data-key`; each drum's `data-odo` holds the same token as its text. It also adds the `figure.row__inline` that follows each `.row` until step 6.
            *   The sorter bins' `data-family` equals the `DRAWERS` keys, which `validateHand` enforces.
            *   The token pattern is `{{facts.[A-Za-z0-9.-]+}}`.
            *   An empty value is valid; "unfilled" means a `{{facts.…}}` left in the output.
        *   **Escaping**: every inserted string from YouTube or the video file (titles, descriptions, headlines) is escaped for the place it lands. `virtual:facts` is written with `JSON.stringify`. The privacy note is the site's own text and is inserted as written. A test feeds a headline holding a quote.
        *   **Formats**:
            *   thousands separated by commas;
            *   the view figure is rounded first, and the form is chosen by the rounded value, so 996,000 reads "About 1 million views so far.";
            *   one-decimal millions round half up;
            *   lengths count Unicode code points.
        *   **Tokens**:
            *   `latest.headline` is the headline, or the title when there is none.
            *   `latest.still` is the file name of the largest still (`maxresdefault.jpg`, `sddefault.jpg` or `mqdefault.jpg`), used on Home as `https://i.ytimg.com/vi/{{facts.latest.id}}/{{facts.latest.still}}`. Ideas keeps `hqdefault.jpg` with `{{facts.latest.id}}`.
            *   `latest.size` is the heading's size step, `l`, `m` or `s`.
            *   New: `machines.home.video.Words` and `machines.home.new.Words` (`index.html:139`, `:444`); `machines.ideas.all.Words` also fills `ideas.html:7` and `:11`.
            *   The two phrase tokens become `machines.about.names` and `machines.ideas.names`, joined with ", ".
            *   `firstMonth` also fills `index.html:423` and `about.html:86`.
            *   Item 7's `channelVideos`, `buildDay` and `buildIso`.
        *   **Ownership**: file 1 defines every token at step 4. Ideas' days-since block uses `latest.*` from step 4; Home's latest-video section from step 5.

### Item 15. Fixture facts, fixed [`egm-design`, `egm-codebase-details`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 975-980](docs/designs/production-readiness-design.md#L975-L980), [275-281](docs/designs/production-readiness-design.md#L275-L281) (CUJ 5)
*   **Discrepancy Description:** Only titles and dates are defined; zero views make the camshaft divide by zero; the span and build month follow the clock, so fixture builds differ by day (D7-8, K9-8, R9-5, A13).
*   **Rationale:** CUJ 5 promises the same output every time, and the audit depends on it.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One table.
*   ***Proposed Edit:***
    *   Location: file 1, `fixtureFacts`.
    *   Change: a table. Every fixture video is 1,310 s long and not marked Made For Kids.

        | Fact | Value |
        | --- | --- |
        | Titles | Lengths 20, 31, 44, 52, 67 characters in turn; `new` 60; `worst` 100 with `Antidisestablishmentarianisms0` |
        | Dates | Evenly spaced from 2020-03-04 to 2026-11-01; `new` and `worst` on 2026-11-14 |
        | Views | 1,000,000 + 250,000 × i, oldest first from i = 0; the newest filed video 2,039,199; `new` and `worst` 640,000 |
        | Stills | `mq`, except the newest video at `maxres` |
        | Channel | 4,760,000 subscribers, 355,000,000 views, 61 uploads |
        | Extra ids | `FIXTURENEW1` for `new`, `FIXTUREWST1` for `worst` |
        | Build date | 2026-11-15 |

### Item 16. The audit's scope and exit code [`egm-comprehension`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 1441-1448](docs/designs/production-readiness-design.md#L1441-L1448), [940](docs/designs/production-readiness-design.md#L940), [943](docs/designs/production-readiness-design.md#L943), [953](docs/designs/production-readiness-design.md#L953)
*   **Discrepancy Description:** A failure in an untouched section is "reported", yet every gate needs exit code 0; the egg heading would trip "Not clipped" everywhere (C6-9, R9-2, K9-4, A14).
*   **Rationale:** The gates could not be read either way.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O5 (a). Two named headings remove the egg problem and the exclusion list.
*   ***Proposed Edit:***
    *   Location: file 33.
    *   Change:
        *   The two new checks run on `#now .now__stack .line` and `#all .all__head` only.
        *   Every failure of any check sets exit code 1.
        *   The existing checks run on every section at all eight sizes. If one fails at a new size in a section this plan does not touch, step 5 fixes it before its exit check.
        *   Lines 1447-1448 are deleted.
        *   File 33 states that `FACTS_FIXTURE` already reaches the plugin, because the audit builds in its own process (K9-18).
        *   The comment at `audit.mjs:4` loses "six sizes".

### Item 17. The skip link [`egm-style`, `egm-design`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 1224-1250](docs/designs/production-readiness-design.md#L1224-L1250) (files 15-17), [913](docs/designs/production-readiness-design.md#L913), [933](docs/designs/production-readiness-design.md#L933), [1254-1260](docs/designs/production-readiness-design.md#L1254-L1260)
*   **Discrepancy Description:** Files 15-17 shorten `<main id="main" tabindex="-1">` to `<main id="main">`, so focus stays on `body` and the check fails on three pages. On Home `<main>` opens after `#miss`, so the skip link skips the first section (S9-1, D7-12, R9-14 N7, A15).
*   **Rationale:** A defect as written.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Checked: none of the five `<main>` elements has a tabindex, `index.html:108` opens `<main>` after `#miss` (line 90), and no style or script targets `main`.
*   ***Proposed Edit:***
    *   Location: files 14-18; exit rows 913 and 933.
    *   Change:
        *   Files 15, 16 and 17 spell out step 3 as file 14 does, with verbs (S9-1's wording): "remove the servo panel; add `#lockServo` to the door and `data-own-wheel` to `#lockList`; add the skip link as the first element in the body; give `<main>` `id="main" tabindex="-1"`; change the `.html` links to clean ones". Step 2 reads "remove the three Google font lines".
        *   File 14: `<main>` opens before `#miss`.
        *   The skip link's text is "Skip to content".
        *   File 18: 404 gets no skip link, because its three links sit directly under the header.
        *   Rows 913 and 933 name Home, About, Ideas and Log.

### Item 18. Every goal gets a check [`egm-structural`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 920-954](docs/designs/production-readiness-design.md#L920-L954), [902-918](docs/designs/production-readiness-design.md#L902-L918)
*   **Discrepancy Description:** Goals 4, 7, 8, 9 and 10 make claims no exit check tests: the malformed POST, the play disc's colours, the cache split, the log card, the footer note and the textures (T7-1, S9-14, A16).
*   **Rationale:** Line 125: a goal with no passing check is not met.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** O6 (a) for Goal 4. The rest are one row each.
*   ***Proposed Edit:***
    *   Location: "Exit checks by step".
    *   Change, rows added:
        *   **Step 1.** A POST whose body is not JSON: 400 with reason `bad request` and no error text.
        *   **Step 3.**
            *   `.gimbal__play`'s computed background is the ink colour, and its triangle is the paper colour.
            *   Wheel over the open door at 1366x768 on Home (the row names a page, R9-14 N8).
        *   **Step 7.** The monitor's test alert: the email arrives.
        *   **Step 8.** `curl -sI` on one `/assets/` file gives `immutable`; on Home, no `immutable`.
        *   **Step 9.**
            *   `public/og/log.jpg` exists and `log.html`'s `og:image` points at it.
            *   The four footers show the approved note.
            *   The two textures are smaller in bytes than before, and the owner saw no difference.

### Item 19. The vote and the store [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 1135-1143](docs/designs/production-readiness-design.md#L1135-L1143), [1305-1318](docs/designs/production-readiness-design.md#L1305-L1318), [1118-1124](docs/designs/production-readiness-design.md#L1118-L1124), [924-925](docs/designs/production-readiness-design.md#L924-L925)
*   **Discrepancy Description:** Old `rl:<ip>:*` records may keep IP addresses with no expiry. `./_kv` without `.js` likely fails under ES modules. `totals()` needs `IDEAS`. Status codes, `Origin: null` and `/api/refresh`'s failure status are unstated (R9-7, K9-12, R9-10, K9-13, R9-14 N6, A17).
*   **Rationale:** Goal 8 says the store holds no address.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Checked: `vote.ts` today returns 503 `no store`, 405 `GET or POST`, 400 `unknown idea`, 429 `enough for today` and 500 with the error text. `package.json` has `"type": "module"`. The import extension is not verified on the host, so a preview POST settles it.
*   ***Proposed Edit:***
    *   Location: files 6, 7 and 25; the owner's list; exit rows for steps 1 and 7.
    *   Change:
        *   **File 7**: `IDEAS` moves into `_kv.ts` and is exported.
        *   **Files 6 and 25**: import from `'./_kv.js'`.
        *   **File 25 status codes**:
            *   403 `origin`, including `Origin: null`;
            *   405 and 400 (body not JSON) `bad request`;
            *   400 `unknown idea`;
            *   429 `enough for today`;
            *   503 (no store) and 500 (store error) `store`.
        *   **File 6 response**: `{ "store", "fresh", "hook" }`:
            *   `store` is true when `totals()` succeeded;
            *   `fresh` is true when the live build date was today or yesterday and the ping was sent;
            *   `hook` is true when the hook answered 2xx.
            *   The status is 200 when `store` and `hook` are both true, and 502 otherwise, so a failure shows in the host's log.
        *   **Owner's list, after step 1 deploys**: "delete every `rl:*` record whose name is not `rl:` plus 32 hex characters".
        *   **Step 1 exit row**: "one POST to `/api/vote` on the step's preview deployment, before merging, returns 200".

### Item 20. The landing slot [`egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 1216-1218](docs/designs/production-readiness-design.md#L1216-L1218), [1356-1358](docs/designs/production-readiness-design.md#L1356-L1358), [1423-1424](docs/designs/production-readiness-design.md#L1423-L1424)
*   **Discrepancy Description:** "Starts with no image" can be read as removing the `<img>` the camshaft looks up with a non-null assertion; during a shot, a slot that follows the lifted row shows the target before the card lands (K9-11, A18).
*   **Rationale:** Either reading breaks a machine.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Checked in `camshaft.ts` at the cited lines.
*   ***Proposed Edit:***
    *   Location: files 14, 29 and 31, step 6.
    *   Change:
        *   `#landing` keeps `<img alt="" width="320" height="180">` with no `src` and without the `is-empty` class.
        *   The camshaft updates the slot only while the launcher is idle, and `fire()` stops adding `is-empty`.
        *   File 31 deletes `page.css:394-397` with the in-list rules.

### Item 21. Stale README and workflow lines [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 1478-1496](docs/designs/production-readiness-design.md#L1478-L1496), [1451-1457](docs/designs/production-readiness-design.md#L1451-L1457), [952](docs/designs/production-readiness-design.md#L952)
*   **Discrepancy Description:** File 37 misses video totals and machine counts at `README.md:3, 20, 33, 36, 66, 67, 86`; "six sizes" stays in `audit.yml:3-5` (K9-7, R9-14 N12, A19).
*   **Rationale:** Step 9's check "README states no video total" would fail.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Line numbers checked by the reviewer against the repository.
*   ***Proposed Edit:***
    *   Location: files 34 and 37.
    *   Change:
        *   File 37 lists those README lines with what each loses: the total at 66, 67 and 86; the machine counts at 3 and 33; "live channel figures" at 36; "six sizes" at 20.
        *   File 34 rewrites the comment at `audit.yml:3-5`.

### Item 22. Exit checks that do not depend on today's count [`egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 937-939](docs/designs/production-readiness-design.md#L937-L939)
*   **Discrepancy Description:** "42" is hard-coded, so a 43rd upload before step 4 would fail a correct build (S9-4, A20).
*   **Rationale:** The plan exists so totals follow the channel.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Local.
*   ***Proposed Edit:***
    *   Location: rows 937-939.
    *   Change:
        *   Row 937: "every total shows the fixture count plus one".
        *   Row 938: "`facts: N videos from YouTube` and no error, where N is the number of uploads that pass the rule on build day (42 when this plan was written)".
        *   Row 939: "every list total equals N; the video drum equals YouTube's upload count; `/api/channel` returns 404".

### Item 23. The testing rule [`egm-style`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 1050-1051](docs/designs/production-readiness-design.md#L1050-L1051), [1060](docs/designs/production-readiness-design.md#L1060), [1546-1547](docs/designs/production-readiness-design.md#L1546-L1547)
*   **Discrepancy Description:** "A case that passes its input and one that rejects bad input" is ambiguous, forces made-up rejections on formatters, and is stated twice; 1309 s and 1310 s test the same thing (S9-5, R9-14 N5, K9-22, A21).
*   **Rationale:** Nobody could tell whether the suite meets it.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** S9-5's wording names the functions that can fail.
*   ***Proposed Edit:***
    *   Location: file 2; Verification Plan.
    *   Change:
        *   File 2: "Each exported function has at least one case with valid input that checks its output. `validateHand`, `checkFacts`, `loadFacts`, `fetchFacts` and the token replacement also each have a case with invalid input that checks the error."
        *   The Verification Plan's coverage line points to file 2.
        *   The minutes cases are 1289, 1290 and 1350 s.

### Item 24. The deliberate failure moves to the Verification Plan [`egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 1126-1132](docs/designs/production-readiness-design.md#L1126-L1132), [945](docs/designs/production-readiness-design.md#L945)
*   **Discrepancy Description:** A test procedure sits under `api/refresh.ts`'s changes and does not say which file it edits (S9-6, A22).
*   **Rationale:** A builder of file 6 reads a procedure as code.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Local. It also carries item 8's two ids and item 5's "record whether a notice arrives".
*   ***Proposed Edit:***
    *   Location: file 6; the Verification Plan; row 945.
    *   Change:
        *   The procedure moves under "**Deliberate failure (step 7)**" in the Verification Plan.
        *   Step 1: "Commit to `main` entries for `AAAAAAAAAAA` and `AAAAAAAAAAB` under `videos` in `src/data/videos.hand.json`."
        *   Step 3 records whether a notice arrives.
        *   Row 945: "The build fails naming both ids; the live latest video is unchanged; whether the host's notice arrived is recorded (procedure under Verification Plan)".

### Item 25. Contradictions, loose terms, and the decided alternatives [`egm-style`, `egm-comprehension`, `egm-structural`] - Severity: Medium
*   **Affected Scope:** [Lines 85-86](docs/designs/production-readiness-design.md#L85-L86), [13](docs/designs/production-readiness-design.md#L13), [195](docs/designs/production-readiness-design.md#L195), [153-155](docs/designs/production-readiness-design.md#L153-L155), [477-479](docs/designs/production-readiness-design.md#L477-L479), [608](docs/designs/production-readiness-design.md#L608), [640-674](docs/designs/production-readiness-design.md#L640-L674), [717](docs/designs/production-readiness-design.md#L717), [839](docs/designs/production-readiness-design.md#L839), [843](docs/designs/production-readiness-design.md#L843), [875](docs/designs/production-readiness-design.md#L875)
*   **Discrepancy Description:** Several statements contradict other parts of the document or the code. "Launch" is undefined. "The guard" and "before" carry meanings from an earlier design (S7-1 rest, S7-2, S7-3, C6-14, T7-15, A23). The owner's rejected options are not recorded (T7-3).
*   **Rationale:** A reader who trusts these lines gets the history, the scope or the checks wrong.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Each edit is local and takes the reviewers' wording where it fits.
*   ***Proposed Edit:***
    *   Location: as listed.
    *   Change:
        *   **Line 85-86** is deleted.
        *   **Launch**:
            *   Line 13 reads "It is deployed at `stuffmadehere.vercel.app`, hidden from search, and not yet announced."
            *   Terms gains "Launch | Lifting `noindex` and announcing the site, after Shane has seen it | Not in this plan".
            *   Line 195 reads "Launch (lifting `noindex` and announcing the site), and moving to another address."
        *   **Goal 5** says "no page reads a YouTube figure from a run-time source".
        *   **Lines 479 and 608** read "…proven with the worst-case title, and the build's refusal of an empty title".
        *   **Alternative C** cons drop "before"; its pro reads "The previous commit holds the last facts, so a build can compare against them." Alternative F is titled "Compare each build's facts with those the last build published".
        *   **Line 717**: "Every page view depends on a run-time endpoint that calls YouTube."
        *   **Line 839**: "The other weight changes are small: self-hosted typefaces in place of Google's, two re-encoded textures, lazy loading of the latest-video still, and two PNG icons."
        *   **Line 843**: "Each step is one or more commits."
        *   **Line 875**: "removing them below 64em too, if the owner decides so at the step 6 sign-off (Open Question 2)".
        *   **Decided alternatives**: Alternatives gains a table, "Options the owner rejected on 2026-11-17". It has one row each, with what spoke for it and the con that decided it, for:
            *   O1 (b) and (c), O2 (b), O3a (b), O3c (a), O3d (a), O4 (a), O5 (b), O6 (b), O7 (b), O8 (a).

### Item 26. Definitions and pointers [`egm-comprehension`, `egm-structural`, `egm-style`] - Severity: Low
*   **Affected Scope:** Terms (42-74); first uses of step and file numbers (152, 404, 570); [1020](docs/designs/production-readiness-design.md#L1020), [1031](docs/designs/production-readiness-design.md#L1031), [1203](docs/designs/production-readiness-design.md#L1203), [1275](docs/designs/production-readiness-design.md#L1275), [1355](docs/designs/production-readiness-design.md#L1355), [1463](docs/designs/production-readiness-design.md#L1463), [436](docs/designs/production-readiness-design.md#L436), [949](docs/designs/production-readiness-design.md#L949)
*   **Discrepancy Description:** Undefined or colliding names, and step and file numbers used before they are introduced (C6-15, C6-16, C6-21, T7-9, S7-4, S7-5).
*   **Rationale:** A fresh reader stalls on each.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Terms rows only for words used in several sections; a few words in place for the rest.
*   ***Proposed Edit:***
    *   Location: Terms; after the Goals' first line; the cited lines.
    *   Change:
        *   **Terms rows**:
            *   Fixed controls: the controls fixed to the window, which are the menu key, the pin cylinder, and today the "Servo scroll" and "Sound off" tabs on the right edge.
            *   House size: `--step-head`, the size of the other section headings, 88 px at 1440 wide.
            *   Presence check (item 8).
            *   Heartbeat monitor: an outside service that emails the owner when `HEARTBEAT_URL` has had no ping for 30 hours.
            *   Fixture facts: the made-up facts every build outside production uses.
            *   Launch (item 25).
            *   The nameplate row names `#nameplate` instead of `.plate`.
        *   **Pointer**: one line after Goals' first sentence: "Step numbers refer to the step table at the start of the Detailed Implementation Plan, and file numbers to its file list."
        *   **"File 1" and "file 31"** are written with their paths at first use.
        *   **Single-use names**, explained where they appear:
            *   "the slip" is the paper slip in the method section;
            *   "detail D" is About's detail of the most-watched video;
            *   `#reel` is the build log's reel;
            *   the `#top` handler turns `#top` links into a servo scroll;
            *   `data-own-wheel` tells the servo scroll to leave wheel events alone;
            *   `cams` is the camshaft's list of rows;
            *   "the Fire button" becomes "the hero's Fire button (`#fire`)";
            *   "download the plate" becomes "download the pantograph's plate on Ideas".
        *   **Wording**: "made-up facts" becomes "fixture facts", and "the hand-kept file" becomes "the video file (`videos.hand.json`)" where the singular is meant.

### Item 27. Counts, sizes and still sizes [`egm-comprehension`, `egm-structural`, `egm-codebase-details`] - Severity: Low
*   **Affected Scope:** [Lines 71-74](docs/designs/production-readiness-design.md#L71-L74), [905](docs/designs/production-readiness-design.md#L905), [186-187](docs/designs/production-readiness-design.md#L186-L187), [420-426](docs/designs/production-readiness-design.md#L420-L426), [562-563](docs/designs/production-readiness-design.md#L562-L563), [985](docs/designs/production-readiness-design.md#L985), [552-570](docs/designs/production-readiness-design.md#L552-L570)
*   **Discrepancy Description:** "Eight sizes" is stated as today's fact; desktop sign-off leaves out 1024 wide; still names are not mapped and the 640 px still is 4:3; two drawer-name mismatches are missing; `Can't` has a straight apostrophe; the sketch's placard disagrees with the text (C6-10, T7-12, K9-25, T7-13, C6-17, T7-14 crop, C6-18, K9-14, C6-8).
*   **Rationale:** Small, each checkable.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Local edits.
*   ***Proposed Edit:***
    *   Location: as listed.
    *   Change:
        *   **Sizes**: "The layout audit checks six sizes today; step 5 adds 1024x768 and 1920x1080." Sign-off uses all eight sizes, and "seven sign-off sizes" becomes "the eight sizes" throughout. Row 905 says "audit at six sizes".
        *   **Drawer names**: lines 422-423 add "Robot arm" against "Toolpaths" and "Lock" against "Locks".
        *   **Stills**: the 640 px fallback is cropped with `object-fit: cover`, which `.all__preview img` already has.
        *   **`DRAWERS`**: uses `Can’t miss` with U+2019.
        *   **Sketch**: after the sketch link: "The sketch's panels are not labelled. Where the sketch and this text differ, the text wins, including on the placard's position."

### Item 28. Policy rows, reasons and small claims [`egm-comprehension`, `egm-implementation-readiness`, `egm-style`, `egm-design`] - Severity: Low
*   **Affected Scope:** [Line 906](docs/designs/production-readiness-design.md#L906), [1529](docs/designs/production-readiness-design.md#L1529), [243-247](docs/designs/production-readiness-design.md#L243-L247), [728-733](docs/designs/production-readiness-design.md#L728-L733), [801-806](docs/designs/production-readiness-design.md#L801-L806), [448-450](docs/designs/production-readiness-design.md#L448-L450), [453](docs/designs/production-readiness-design.md#L453)
*   **Discrepancy Description:** Several small gaps (C6-19, R9-14 N9, C6-20, C6-23, S7-10, D7-10 Y, C6-12, C6-13):
    *   `robots.txt` is missing from item 3's row;
    *   no reason is given for turning off the toolbar;
    *   CUJ 1 promises a view figure that may be empty;
    *   Alternatives N and Y have reasons that do not come from their cons;
    *   the keep-alive's reason and the sender of the cron secret are unstated.
*   **Rationale:** Each leaves a reader guessing.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Local edits.
*   ***Proposed Edit:***
    *   Location: as listed.
    *   Change:
        *   Item 3's row adds "`robots.txt`: rejected, see Alternative X".
        *   Line 1529 adds "because its injected script would show as a policy message in the sweep".
        *   CUJ 1 reads "and its view figure once it passes 100,000".
        *   Alternative N: the token argument moves into Cons, and the reason is "A second secret adds no protection".
        *   Alternative Y's reason: "One schedule does both jobs; a second adds configuration and nothing else."
        *   Line 449 adds "the store's free plan archives a store that receives no commands".
        *   The daily job adds "the host's scheduler sends `Authorization: Bearer <CRON_SECRET>` itself once `CRON_SECRET` is set".

### Item 29. Wording: absolutes, measurements, repeats and dates [`egm-style`, `egm-structural`] - Severity: Low
*   **Affected Scope:** [Lines 29-30](docs/designs/production-readiness-design.md#L29-L30), [113-114](docs/designs/production-readiness-design.md#L113-L114), [107-109](docs/designs/production-readiness-design.md#L107-L109), [160-182](docs/designs/production-readiness-design.md#L160-L182), [198-199](docs/designs/production-readiness-design.md#L198-L199), [364-366](docs/designs/production-readiness-design.md#L364-L366), [586-599](docs/designs/production-readiness-design.md#L586-L599), [819-828](docs/designs/production-readiness-design.md#L819-L828), and the S7-6 lines
*   **Discrepancy Description:** Statements that need a qualifier, measurements with no reference, the same statement in several places, the build order written twice, goal headlines narrower than their bodies, unnamed "simple headers", and non-ISO dates (S7-6 in part, S7-7, S7-8, S7-9, S7-11 headline only, S7-12, T7-10 in part).
*   **Rationale:** Copies drift; unqualified absolutes mislead.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Taken where the fix is a fact the author has. Left out are rewordings of plain phrases (S7-6 at 12, 82, 114, 373 and 838), new H4 headings and anchor links (T7-10), and S7-11's new goal, which Stage 8 dropped.
*   ***Proposed Edit:***
    *   Location: as listed.
    *   Change:
        *   **When facts are fetched**: lines 29-30 and 113-114 read "fetched from YouTube on every production build: once a day on a schedule, and on every push to `main`".
        *   **Problem section**: line 107-109 reads "the heading is 26 px against the house size of 88 px, and the ledger (640 px) and preview (300 px) together use 940 of the section's 1440 px".
        *   **Repeats**:
            *   line 828 is deleted;
            *   824-825 fold into 417-418;
            *   198-199 become "(see Alternative X)";
            *   364-366 become "A Vite plugin, loaded from `vite.config.ts` (see Alternative J)";
            *   the "Order" list becomes a pointer to the step table plus its two reasons (the vote first because it is the one item that keeps personal data today; the policy late because it can stop a machine from loading) and item 6's sentence.
        *   **Goals**:
            *   Goal 10's headline: "The repository states its licence, every page has PNG icons and a share card, and the layout audit runs on every push."
            *   Goal 11's headline: "has no phone defects below 64em and matches sketch A from 64em".
            *   Goal 7's last sentence: "the play button is a paper triangle on an ink disc, so it does not depend on the still's colours".
        *   **Headers**: "simple headers" becomes "fixed security headers", named once in Technical Plan 3.
        *   **Other S7-6 lines**:
            *   205: "two changes that keep every pixel size";
            *   207: "healthy" in quotes;
            *   G's pro: "About six builds a year, one per upload, instead of 365";
            *   J's pro: "A plain Node script, with no plugin hooks";
            *   M's cons: "Scaled up about 1.6 times in the 750 px column; sketch A was approved with the 1280 px still";
            *   P's reason: "The order between packages is the main constraint".
        *   **Secrets** (819-821): "`YOUTUBE_API_KEY` (exists) and three new ones: `CRON_SECRET`, `DEPLOY_HOOK_URL` and `HEARTBEAT_URL`."
        *   **Dates**: ISO throughout (2026-11-01, 2026-11-10, 2026-11-15).

### Item 30. Stage 9's remaining Nits [`egm-style`, `egm-codebase-details`, `egm-implementation-readiness`] - Severity: Low
*   **Affected Scope:** the step and exit tables, files 1, 8, 10, 15-18, 28, 31, 35, 36, 37, 39, the Verification Plan
*   **Discrepancy Description:** Seven rows numbered "9"; "the second list"; loose table wording; cryptic "Why" lines; unstated specifics; wordy phrasing; inconsistent list labels; the detail D link; the design-document wording; the carried part's stacking; the share card's wait; step 4 with no audit; the report-only branch; font sources (S9-7 to S9-13, K9-15, K9-16, K9-21, K9-23, R9-14 N2, N3, N10, N11, N12 rest).
*   **Rationale:** Each is a small precision gap.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Local edits, using the reviewers' wording.
*   ***Proposed Edit:***
    *   Location: as listed.
    *   Change, by group:
        *   **Tables**:
            *   The item 9 rows are numbered 9a-9g, with a line naming item 9 "Smaller things".
            *   "The second list" becomes "the out-of-scope list" throughout.
            *   S9-9's table rewrites are applied.
            *   Step 4 gains the exit row "The audit | Exit code 0".
        *   **Prose**:
            *   S9-10's "Why" rewrites are applied.
            *   S9-11's specifics are added: "05:00 UTC", `YOUTUBE_API_KEY` by name, the four secrets named, `Copyright (c) 2026 Fathallah Haj`.
            *   S9-12's three named rewrites are applied.
            *   Step labels are uniform in file 26, and the README list uses one label form.
        *   **Files**:
            *   **File 1**: detail D has "still, alt text and caption".
            *   **File 39**: quotes "photographed" (line 179) and "photograph" (line 258).
            *   **File 31**: `.part.is-carried { position: relative; z-index: 2; background: var(--dark); }`, except the "Watch on YouTube" link, which keeps its own fill.
            *   **File 35**: waits for `document.fonts.status === 'loaded'`.
            *   **File 26**: the report-only header goes on a preview branch, and only the enforced header merges to `main`.
            *   **File 8**: the fonts come from Google Fonts, latin subset, and `OFL.txt` carries both families' copyright lines.
            *   **File 36**: re-encoded with Pillow at quality 82, progressive.
        *   **README**: gives `Remove-Item Env:FACTS_FIXTURE` to clear the fixture.

### Item 31. Future Improvements: the existing `--url` audit [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 871-872](docs/designs/production-readiness-design.md#L871-L872)
*   **Discrepancy Description:** "An audit run against the live site" describes something the audit already supports (Z5-7).
*   **Rationale:** It reads as new tooling.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One line.
*   ***Proposed Edit:***
    *   Location: Future Improvements.
    *   Change: "Run the existing `--url` audit against production after each production deploy."

### Item 32. Proposals not taken [several] - Severity: Low to Medium
*   **Affected Scope:** various
*   **Discrepancy Description:** Proposals that add weight or break a decision already made:
    *   **D7-13**: IPv6 prefix hashing;
    *   **Z5-6**: replacing file 31's CSS with a pointer;
    *   **R9-14 N13**: tooling and thresholds for step 10;
    *   **T7-2**: a Risks quota per package;
    *   **D7-1**: preview retention;
    *   **D7-6**: an About class added by a script;
    *   **D7-3**: failing the build on Made For Kids;
    *   **D7-7, second option**: keeping `/api/channel` until step 7;
    *   **S7-11**: a new goal.
*   **Rationale:** Stage 8 judged these unneeded (Z8-11, Z8-12).
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Each reason:
    *   **IPv6**: a vote is a toy count.
    *   **CSS pointer**: the Stage 9 reviewers used that CSS block to check selectors.
    *   **Step 10**: it reruns the review's own listed checks, and new tooling is a Non-Goal.
    *   **Risks quota**: item 3's row covers the main non-facts risk.
    *   **Preview retention**: previews hold fixture data.
    *   **About class**: O1 (a) keeps `html.js` from the first paint.
    *   **Failing the build**: it would stop CUJ 1.
    *   **Keeping `/api/channel`**: two writers.
    *   **New goal**: Goal 7 keeps the gantry sentence.
*   ***Proposed Edit:*** None.

DECLINE also covers the parts of items 29 and 30 named there as left out.
