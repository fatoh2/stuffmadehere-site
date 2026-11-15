# Goldfish Annotated Review Report

**Status: resolved (2026-11-15).** The owner chose auto accept: the 36 proposed fixes were applied to the design in one revision. Item 7 (video IDs under YouTube's storage rule) was escalated and left open for the owner; items 33 to 36 were declined. Line references in this report point at the reviewed version of the design, commit 674efcb.

**Target:** `docs/designs/production-readiness-design.md` (`full file`, lines 1-1319)
**Findings source:** `consolidated_review_report.md` (actions A1-A29 and the nit groups, each traced to its raw findings), read together with the owner's decisions D1-D6 of 2026-11-15 recorded at the end of that report.
**Tally:** 41 items. 36 PROPOSE FIX, 1 ESCALATE, 4 DECLINE, 0 CONTEST.

Items are grouped by the consolidated action they resolve, so one item can close several raw findings. Severity follows the highest any reviewer gave. High is a Blocker, Medium a Major, Low a Nit.

## Prioritized Findings & AI Suggestions

### Item 1. The owner's facts-route decision is not in the design [`egm-zoom-out`, `egm-design`] - Severity: High
*   **Affected Scope:** [Lines 283-403](docs/designs/production-readiness-design.md#L283-L403) (Technical Plan section 1), plus Goals 3-4, CUJs 2-5, Alternatives B-E and Rollout
*   **Discrepancy Description:** Half of Stage 7's design fixes, including its Blocker, depend on whether production builds fetch from YouTube; the route was open (Z8-1, Z8-3, Z8-4, Z8-10, Z5-1).
*   **Rationale:** Decide the route before the fixes that depend on it.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The owner chose D1: the deploy hook stays, the repository holds no YouTube data, and builds outside production use a made-up fixture. YouTube's developer policies III.E.4.b and III.E.4.d (read on 2026-11-15) limit stored API data to 30 days without a refresh. That rules out a committed snapshot refreshed by hand, and it counts against committing data into a public history.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 1, "The two files" and "The daily job", and the diagram.
    *   Change: Remove `src/data/facts.json` and `scripts/facts.mjs`. The build fetches the facts into memory on every production build. Outside production it calls `fixtureFacts(hand)`, which returns made-up titles of realistic lengths for every hand-filed id, plus one unfiled video and one worst-case title. Redraw the diagram with no committed facts. Add a short "YouTube's storage rule" paragraph that quotes III.E.4.b and says the deployed site holds data at most one day old for as long as the daily job runs. Rewrite Goals 3 and 4, CUJs 2, 4 and 5 and Rollout to match. Under Alternatives, add "real copy in the repository" and "commit through GitHub's API" as rejected, each with its reason.

### Item 2. Production can ship made-up or stale data without notice [`egm-design`] - Severity: High
*   **Affected Scope:** [Lines 105-109](docs/designs/production-readiness-design.md#L105-L109), [239-244](docs/designs/production-readiness-design.md#L239-L244), [757-759](docs/designs/production-readiness-design.md#L757-L759)
*   **Discrepancy Description:** A production build without the key passes and ships whatever data it has (K7-1, C6-5).
*   **Rationale:** Make a production build without the key fail, with a named cause.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Under D1 this would ship the fixture, which is worse than stale facts. The guard is essential.
*   ***Proposed Edit:***
    *   Location: Goal 4, CUJ 5, Technical Plan "Loading the facts", file 1, Rollout.
    *   Change: Add "When `VERCEL_ENV` is `production`, a build without `YOUTUBE_API_KEY` fails with 'production build needs the YouTube API key'. Builds outside production never fetch and always use the fixture." Delete the Rollout bullet that suggests removing the key during an outage. Replace it with: "while YouTube is unreachable, pushes fail; use the host's instant rollback or wait."

### Item 3. "The owner" reads as Shane [`egm-style`, `egm-comprehension`, `egm-design`] - Severity: High
*   **Affected Scope:** [Lines 14-15](docs/designs/production-readiness-design.md#L14-L15), [36](docs/designs/production-readiness-design.md#L36), [147](docs/designs/production-readiness-design.md#L147), [538](docs/designs/production-readiness-design.md#L538), [690](docs/designs/production-readiness-design.md#L690)
*   **Discrepancy Description:** The only role defined is "the channel's owner, Shane Wighton", but "the owner" picks sketches, files videos and gets failure notices (K7-2, C6-1).
*   **Rationale:** Define the role once and use "Shane" for the channel's owner.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** A fresh reader cannot tell the two people apart. The fix is local.
*   ***Proposed Edit:***
    *   Location: Overview paragraph 1; line 147; lines 538 and 690.
    *   Change: Replace "its first real reader is meant to be the channel's owner, Shane Wighton" with "its first real reader is meant to be Shane Wighton, who runs the channel. In this document 'the owner' means the site's author, who holds the repository and host accounts." Change line 147 to "until the owner lifts it after Shane has seen the site". Change "his" to "Shane's" at 538 and 690.

### Item 4. The build-to-page contract is unwritten [`egm-style`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-comprehension`, `egm-zoom-out`] - Severity: High
*   **Affected Scope:** [Lines 320-337](docs/designs/production-readiness-design.md#L320-L337), [818-827](docs/designs/production-readiness-design.md#L818-L827), [1026-1060](docs/designs/production-readiness-design.md#L1026-L1060)
*   **Discrepancy Description:** No marker or token syntax, no token list and no value rules. Some figures are missed, and the `latest` and `since` blocks would regenerate markup the gimbal and gantry need (R9-2, R9-4, R9-5, R9-6, R9-10, C6-4, Z5-4, K7-33, K7-40).
*   **Rationale:** Two developers would produce incompatible plugin and markup.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is the plan's central interface. Every reviewer who read the implementation found it.
*   ***Proposed Edit:***
    *   Location: New subsection "The contract between the build and the pages" in Technical Plan section 1; file 1; files 16-19.
    *   Change, in four parts:
        *   **Blocks.** Marker blocks only for the repeated lists, written `<!-- facts:ledger -->...<!-- /facts:ledger -->`, `facts:drawer:<key>` and `facts:sorter`.
        *   **Tokens.** Single values are tokens written `{{facts.name}}`, valid in text and in attribute values. They are replaced in `transformIndexHtml` with `order: 'pre'`, before Vite's own `%ENV%` pass. The `latest` and `since` sections stay hand-written containers that hold tokens, so the gimbal's four elements and the `data-part` elements never move.
        *   **One table, one row per token.** Each row gives the name, source field, format and today's output. It covers:
            *   the total as a figure and as words, lower and capitalised;
            *   the first video's date in three forms: "March 2020", "2020-03-04" and "4 March 2020";
            *   the build date as "November 2026";
            *   the span in whole years, rounded down from the first video's date to the build date;
            *   subscribers and total views as "4.76M" and "355M";
            *   views as "about 2 million" from one million up, "about 640,000" from 100,000, and the sentence omitted below 100,000;
            *   the can't-miss count;
            *   each drawer's count;
            *   every machine-count sentence with its filter, including the About and Ideas footers and each "Six" on Ideas.
        *   **Missed figures.** Tokenise the nameplate's "10", "355", "4.76" and "28", About's "Can't-miss machines 10" and "28 million", and the video drum's `data-odo` and its text.

### Item 5. The skip link would do nothing on three pages [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: High
*   **Affected Scope:** [Lines 1023-1024](docs/designs/production-readiness-design.md#L1023-L1024), 1047, 1057, 1068
*   **Discrepancy Description:** `main.ts:68-73`, `about.ts:34-39` and `ideas.ts:34-39` cancel every link to `#top`, so focus never moves (R9-1). Verified.
*   **Rationale:** CUJ 9 fails on Home, About and Ideas.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The fix is a target change on four pages.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 2 "Skip link"; files 16-19.
    *   Change: "The skip link is the first element in the body, points at `#main`, and `<main>` gets `id="main" tabindex="-1"` on all four pages."

### Item 6. The texture check names the wrong surfaces [`egm-codebase-details`] - Severity: High
*   **Affected Scope:** [Lines 1234-1235](docs/designs/production-readiness-design.md#L1234-L1235)
*   **Discrepancy Description:** The nameplate uses `milled-680.jpg`, which is neither file being re-encoded (R9-3). Verified.
*   **Rationale:** The check would pass while the files that changed go unexamined.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** A one-line correction.
*   ***Proposed Edit:***
    *   Location: File 37.
    *   Change: "Kept only if no difference shows at full size: `plate-blue.jpg` on the hero ground; `milled.jpg` on the hero's cut letters and on the Ideas table and pantograph plates."

### Item 7. The hand-kept file stores video IDs; whether that is "API data" is a judgement [Elephant, from `egm-design` K7-42] - Severity: Medium
*   **Affected Scope:** [Lines 882-905](docs/designs/production-readiness-design.md#L882-L905) (file 4, `src/data/videos.hand.json`)
*   **Discrepancy Description:** The policy defines API Data as all data provided to an API client and exempts no identifiers. The hand file keeps about 42 video IDs indefinitely.
*   **Rationale:** D1 was chosen to keep YouTube API data out of the repository.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** The owner types these IDs from public video links, not from the API, and the site has linked to videos by ID since it began. Whether such IDs count as stored API data is a reading of YouTube's terms that no file in the repository settles. The owner needs to accept the reading or change the design.
*   ***Proposed Edit:***
    *   Location: Non-Functional Requirements, "Security and privacy".
    *   Change, if the owner confirms: "The hand-kept file holds video IDs the owner copies from public video links; it holds no data fetched from the API."

### Item 8. No Risks and Mitigations section [`egm-design`, `egm-structural`] - Severity: Medium
*   **Affected Scope:** Whole document; risks scattered at 185-188, 396-403, 552-555, 619-621, 742, 747-759
*   **Discrepancy Description:** The standard requires failure modes with mitigations (K7-3).
*   **Rationale:** Several risks have no mitigation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** D1 fixes the route, so the list can be written now.
*   ***Proposed Edit:***
    *   Location: New H2 "Risks and Mitigations" before Non-Functional Requirements.
    *   Change: A short list, each with risk, mitigation and check.
        *   YouTube unreachable: pushes fail; instant rollback or wait.
        *   The daily job stops: data ages past the 30-day rule; the heartbeat (Item 9).
        *   CI audits the fixture, never production's data: the layout clamp (Item 13) plus the worst-case fixture title.
        *   A hook build's failure notice is unproven: the deliberate failure (Item 9).
        *   The free plan's build allowance: one build a day plus pushes.
        *   Preview deployments show fixture data: stated, and acceptable for the policy sweep.
        *   A new video with no hand entry is never flagged: the heartbeat does not cover it; the owner files it when they see it.

### Item 9. Failure alerting is unproven and has no fallback [`egm-design`, `egm-zoom-out`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 105-109](docs/designs/production-readiness-design.md#L105-L109), 185-188, 559-561, 1302-1303
*   **Discrepancy Description:** The failure email is assumed and proven last, after the schedule has moved. There is also no procedure for the deliberate failure (K7-4, Z8-2, R9-22).
*   **Rationale:** A silent failure recreates the stale-site problem.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** On the hook route the heartbeat belongs to the production build, which runs every day.
*   ***Proposed Edit:***
    *   Location: Technical Plan "The daily job"; step 7; Verification.
    *   Change: "Each successful production build pings `HEARTBEAT_URL`, a free uptime monitor that emails the owner when no ping arrives for 30 hours. This covers a failed build and a schedule that stopped." Step 7 order: create the hook and the secrets; deliberate failure; confirm the host's notice and the heartbeat alarm; only then move the schedule. Procedure: on a branch `refresh-fail-test`, add the id `AAAAAAAAAAA` to the hand file; trigger the deploy hook for that branch; observe the failure and the notice; delete the branch. Drop the GitHub-issue idea.

### Item 10. The markup contract is wrong, and the hand files are not validated [`egm-design`, `egm-structural`, `egm-comprehension`, `egm-zoom-out`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 331-337](docs/designs/production-readiness-design.md#L331-L337), 809-817, 882-924, 933-940
*   **Discrepancy Description:** The contract names `.drawer__part`, which no script reads, and misses what the scripts do read. An unknown `family` lands in "Can't miss" silently. The fixture drifts (K7-7, C6-3, Z5-12, R9-12).
*   **Rationale:** A wrong contract breaks mounts; a typo misfiles a video silently.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The selectors are verified against the code.
*   ***Proposed Edit:***
    *   Location: The new contract subsection (Item 4); file 1; file 7.
    *   Change: The generated markup is three rows:
        *   `.row` (an anchor) with `data-id`, `data-views` and `data-still`, holding `.row__title`, `.row__kind` and `.row__year`, with `.ledger__year` separators;
        *   each drawer bin's `.drawer__part` children;
        *   `.sort__card` with `data-family` and `aria-label="Title (Year)"`.

        Containers stay hand-written. Validation fails the build on an unknown `family`, `page` or `from`, or an id both filed and ignored. A hand id missing from the fetched list fails the build and names the id. The fixture is generated by `fixtureFacts()` from the hand file, so it never drifts. Remove file 7's committed fixture.

### Item 11. The drawer-name table is missing [`egm-implementation-readiness`, `egm-codebase-details`, `egm-style`, `egm-comprehension`] - Severity: Medium
*   **Affected Scope:** [Lines 339-342](docs/designs/production-readiness-design.md#L339-L342), 1084-1086
*   **Discrepancy Description:** No values, no location, and the drawer and bin labels stay hand-typed (R9-8, C6-6(c)).
*   **Rationale:** "Cannot drift again" is not delivered.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The values exist today in three places.
*   ***Proposed Edit:***
    *   Location: File 1.
    *   Change: Add `DRAWERS` with six `{key, long, short}` entries: `cant-miss` "Can't miss" / "Can't miss"; `toolpath` "Toolpaths" / "Toolpaths"; `explosive` "Explosive" / "Explosive"; `lock` "Locks" / "Locks"; `assembly` "Assembly" / "Assembly"; `other` "Everything else" / "The rest". Ledger rows and drawer fronts use `long`; sorter bins use `long` on wide screens and `short` on narrow ones. Tokenise the drawer labels and bin labels.

### Item 12. File 1 lacks step changes other entries rely on [`egm-codebase-details`, `egm-style`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 803-844](docs/designs/production-readiness-design.md#L803-L844), 1035-1037, 1174-1176
*   **Discrepancy Description:** The step-6 row change, `data-still`, and keeping `.row__inline` through steps 4-5 have no home (R9-9).
*   **Rationale:** The plan promises each file lists all its changes.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Mechanical.
*   ***Proposed Edit:***
    *   Location: File 1.
    *   Change: "Step 4: rows carry `.row__inline` and `data-still`. Step 6: rows drop `.row__inline`."

### Item 13. The latest-video heading needs its fitting rule [`egm-design`, `egm-implementation-readiness`, `egm-style`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 344-353](docs/designs/production-readiness-design.md#L344-L353), 828-830, 936-938, 1198-1200
*   **Discrepancy Description:** No size values, no cap formula, and a fixture that tests only past titles (K7-5, R9-11, Z8-7).
*   **Rationale:** A long title could be cut off unseen.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The owner chose D4.
*   ***Proposed Edit:***
    *   Location: Technical Plan "The latest-video block"; file 1; file 33.
    *   Change: Remove `nowrap` and the longest-word computation. The heading gets `overflow-wrap: anywhere` and a clamp of 3 lines. Its size step by text length is the present size up to 18 characters, 70% of it up to 40, and 50% beyond. Its width stops 7.5rem short of the right edge below 48em. The fixture's worst-case title is 100 characters and contains one 30-character word. Record "stop the build" as a rejected alternative.

### Item 14. The fetch pipeline is ambiguous [`egm-design`, `egm-implementation-readiness`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 302-319](docs/designs/production-readiness-design.md#L302-L319), 831-839, 853
*   **Discrepancy Description:** Undefined:
    *   which total is compared;
    *   the order of steps;
    *   the video rule's edges;
    *   the date field;
    *   when the first real call happens.

    (K7-6, R9-13, K7-34.)
*   **Rationale:** A standing mismatch would block every production build.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The reported-total check is the fragile part and adds little once the hand-file floor exists.
*   ***Proposed Edit:***
    *   Location: Technical Plan "Loading the facts" and "The guard"; file 1; step 7.
    *   Change, as an ordered pipeline:
        1.  Read the uploads list until `nextPageToken` is absent.
        2.  Read lengths, views, live status, still sizes and channel totals in batches of fifty.
        3.  Keep a video when it is filed in the hand file, or longer than 180 seconds, not live or upcoming, and not ignored.
        4.  Check that every hand id is present and every title is non-empty.
        5.  Merge.

        The date is `contentDetails.videoPublishedAt`. Drop the reported-total comparison. Step 7 begins with one build run locally with the owner's key in the environment, which prints the classification and writes nothing.

### Item 15. The rollback and kill-switch claims do not hold for this host [`egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 747-759](docs/designs/production-readiness-design.md#L747-L759)
*   **Discrepancy Description:** Clearing an environment variable does not reach a running function, and reverting needs a working build (K7-8).
*   **Rationale:** The stated escape would not work in an outage.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** These are platform claims; the fix avoids depending on them.
*   ***Proposed Edit:***
    *   Location: Rollout.
    *   Change: The kill switch is "turn off cron jobs in the project's settings, or delete the deploy hook". Rollback is "the host's instant rollback, which needs no build; verify how far back it reaches on the free plan before step 7". "One commit" applies to the most recent step only.

### Item 16. The scheduled function calls the site over HTTP [`egm-zoom-out`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 955-959](docs/designs/production-readiness-design.md#L955-L959)
*   **Discrepancy Description:** No address is named. A deployment-specific address may be protected, and an unset secret could match `Bearer undefined` (Z5-8, R9-14, R9-23).
*   **Rationale:** The keep-alive could fail silently.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** A shared helper removes the hop.
*   ***Proposed Edit:***
    *   Location: File 9; new file `api/_kv.ts`; file 27.
    *   Change: Move `kv()`, `cmd()` and `totals()` into `api/_kv.ts` (underscore files are not deployed as functions) and import it from `api/vote.ts` and `api/refresh.ts`. `/api/refresh` returns 401 for any request when `CRON_SECRET` is unset or does not match. It returns `{ store: boolean, hook: boolean }`.

### Item 17. Scripts-off still shows dead controls [`egm-implementation-readiness`, `egm-codebase-details`, `egm-design`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 246-252](docs/designs/production-readiness-design.md#L246-L252), 411-415, 576-583, 1191-1195
*   **Discrepancy Description:** The door's servo group and sound switch would show. The list is mostly invisible, while CUJ 6 and Alternative A claim it is readable (R9-15, K7-9).
*   **Rationale:** Goal 7 says no control that needs scripts is shown.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** These are CSS rules plus two corrected claims.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 2; file 33; CUJ 6; Alternative A.
    *   Change: Under `@media (scripting: none)` (Item 28), hide the door's servo group and `.lock__sound`, and set `.ledger` and `.drawer__slot` to full height. CUJ 6 then reads "every title is in the page and readable".

### Item 18. Wheel scrolling over the door is swallowed [`egm-codebase-details`] - Severity: Medium
*   **Affected Scope:** [Lines 1020-1022](docs/designs/production-readiness-design.md#L1020-L1022), 1157-1160
*   **Discrepancy Description:** `servo.ts` cancels wheel events outside `[data-own-wheel]`, and the door lacks the attribute (R9-16). Verified.
*   **Rationale:** The sliders could be out of reach.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Reuses the existing mechanism.
*   ***Proposed Edit:***
    *   Location: Files 16-19, step 3.
    *   Change: "`#lockList` gets `data-own-wheel`; check the open door at 1366x768."

### Item 19. Audit sizes and the two new checks are underspecified [`egm-style`, `egm-structural`, `egm-design`, `egm-zoom-out`, `egm-comprehension`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 1203-1214](docs/designs/production-readiness-design.md#L1203-L1214), 1288-1293
*   **Discrepancy Description:** 1024x768 and 1920x1080 are not audited, and the new checks have no algorithm (K7-19, Z5-11, C6-8, R9-17).
*   **Rationale:** The sketch's breakpoint and a sign-off size are never checked.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One list, no new option.
*   ***Proposed Edit:***
    *   Location: File 34.
    *   Change: Add `[1024, 768]` and `[1920, 1080]` to `SIZES` and drop `--size`. Check "not clipped": every visible `h1`-`h3` and `.wordmark` outside `.sr-only` and canvas, failing when `scrollWidth > clientWidth + 1` or `scrollHeight > clientHeight + 1`. Check "not under the key": the element's text rectangles from `Range.getClientRects()` must not intersect `#lockMenu`'s or `.lock__cyl`'s rectangle by more than 1 px. Failures outside this plan go on the second list. The `--facts` option is replaced by `FACTS_FIXTURE=worst`.

### Item 20. Verification is not tied to steps, and "done" is not listed [`egm-style`, `egm-implementation-readiness`, `egm-structural`, `egm-comprehension`] - Severity: Medium
*   **Affected Scope:** [Lines 88-91](docs/designs/production-readiness-design.md#L88-L91), 785-799, 1277-1313
*   **Discrepancy Description:** Checks lack pass criteria, step 10 is undefined, goals 3, 7, 8 and 10 have no check, and Goal 1 points at a structure the review lacks (R9-21, K7-15, C6-7).
*   **Rationale:** "Done" must be checkable.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is the design's own first goal.
*   ***Proposed Edit:***
    *   Location: Goal 1; new table in the Detailed Implementation Plan; Verification Plan.
    *   Change:
        *   Goal 1 names "Open, in order of weight", items 1-8 and each bullet of item 9, and gets its *Check:*.
        *   A table maps each open review item to its goal, step and closing check.
        *   A step-to-exit-check table gives each check an observable result: a command's exit code, a value or a selector.
        *   Step 10 is defined as re-running `audit_prod.py`'s measurements, the link check and the screenshot sweep against production, then writing the deferral list and the second list.

### Item 21. The vote rules leave cases open [`egm-style`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-comprehension`, `egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 431-436](docs/designs/production-readiness-design.md#L431-L436), 1123-1136
*   **Discrepancy Description:** Undefined or wrong:
    *   a missing `Origin`;
    *   the error strings;
    *   the HMAC input;
    *   the "never without expiry" claim, which is not atomic;
    *   "cannot be read back", which is overstated.

    (R9-23, C6-9, K7-17, K7-36.)
*   **Rationale:** These are security claims that must be checkable.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Owner answer 11 keeps the store token as the key; only the wording and the cases change.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 3 "The vote"; file 27.
    *   Change:
        *   The record name is `rl:` plus the first 32 hex characters of HMAC-SHA256(store token, address + "|" + UTC date as YYYY-MM-DD).
        *   Increment and set the one-day expiry in one Lua `EVAL`, so the record cannot exist without an expiry.
        *   A POST whose `Origin` is missing or names another host returns 403 `{ok:false, reason:"origin"}`.
        *   Other errors return `{ok:false, reason:"store"}` or `"bad request"`.
        *   Describe the stored value as "a one-day pseudonym, not the address".

### Item 22. The privacy note has no text [`egm-style`, `egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 459-461](docs/designs/production-readiness-design.md#L459-L461), 1038-1039, 1204
*   **Discrepancy Description:** The note has no text and no approver, and it omits the host (R9-24, K7-37).
*   **Rationale:** It is public copy about data handling.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The fonts move to the site, so Google drops out of the list.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 3; file 33; "What the owner does".
    *   Change: Put in the text, for the owner's sign-off: "This site keeps three things in your browser: whether sound is on, whether the hoop has shown its homing run, and the votes you have cast. To limit votes to fifty a day, the server keeps a one-day code made from your address, never the address itself. Vercel, which hosts the site, and YouTube, when a thumbnail or the player loads, see your address as any web server does." It is inserted through a token on all four pages.

### Item 23. The plan reimplements clean URLs [`egm-codebase-details`, `egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-implementation-readiness`] - Severity: Medium
*   **Affected Scope:** [Lines 418-420](docs/designs/production-readiness-design.md#L418-L420), 823-824
*   **Discrepancy Description:** Vite already rewrites `/about` to `/about.html` (R9-25, Z5-7, C6-11, K7-39). Verified.
*   **Rationale:** Dead code, and a false dependency of step 3 on step 4.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Verified in Vite's source.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 2; file 1.
    *   Change: Delete the mapping and its test, and add "Vite's dev and preview servers already serve `/about` from `about.html`."

### Item 24. The README check makes prose a deploy gate [`egm-zoom-out`, `egm-implementation-readiness`, `egm-style`, `egm-comprehension`, `egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 544-546](docs/designs/production-readiness-design.md#L544-L546), 907-924, 1238-1248
*   **Discrepancy Description:** The check has no owner, and a reworded heading would stop a deployment (Z5-5, R9-7, C6-6(a), K7-40, R9-29).
*   **Rationale:** Parsing prose is fragile.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** `machines.json` is the source; the README can point at it.
*   ***Proposed Edit:***
    *   Location: Decisions "What counts as a machine"; file 5; file 38.
    *   Change: Delete the README check and the `video` field. File 38 takes the counts out of the README headings, points at `src/data/machines.json`, and corrects README lines 20, 44, 118 and 121. It also adds `npm test` to "Run it".

### Item 25. Vocabulary: a glossary and one term per thing [`egm-style`, `egm-comprehension`] - Severity: Medium
*   **Affected Scope:** Throughout; first uses at 42-530
*   **Discrepancy Description:** Two problems:
    *   site terms are undefined;
    *   several words carry more than one meaning: "machine" three, "key" four, "review" three, and "still" and "thumbnail" name the same image.

    (K7-16, K7-17, K7-18, K7-28, C6-2, C6-12, R9-36.)
*   **Rationale:** A fresh reader cannot follow packages 2 and 4.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Every reader-facing review raised it.
*   ***Proposed Edit:***
    *   Location: New "Terms" list after the Overview; replacements throughout.
    *   Change:
        *   **Terms list.** About 20 terms used in the Goals and CUJs, one line each with its section. It links the site design document for the rest.
        *   **"Machine"** is kept for the site's machines. "The machine may change facts" becomes "the build may change facts".
        *   **"Key"** is always written "API key", "menu key" or "record name".
        *   **"Still"** is used throughout.
        *   **The three documents** are named "the production review", "the brief" and "the site design document".
        *   **Package 2** is renamed "Fixed controls".

### Item 26. Sizes and breakpoints are never listed [`egm-style`, `egm-comprehension`, `egm-structural`] - Severity: Medium
*   **Affected Scope:** [Lines 115-146](docs/designs/production-readiness-design.md#L115-L146), 478-501, 1173-1203, 1269-1272
*   **Discrepancy Description:** The six sizes are unnamed, "four widths" contradicts "five sizes", and "phones" and "desktop" map to different breakpoints (K7-19, C6-8, R9-20).
*   **Rationale:** Pass and fail depend on these sizes.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One list fixes every reference.
*   ***Proposed Edit:***
    *   Location: The Terms list (Item 25); every mention.
    *   Change: "Audited sizes: 375x667, 390x844, 430x932 (phones, below 48em), 768x1024 (tablet), 1024x768, 1366x768, 1440x900, 1920x1080. 'Desktop' means 64em and wider." Sign-off is "the three phones, the tablet, 1366, 1440 and 1920". Fix the count to "four widths".

### Item 27. Structural fixes [`egm-structural`, `egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 32-34](docs/designs/production-readiness-design.md#L32-L34), 49-50, 71-74, 144-145, 175-200, 721-779
*   **Discrepancy Description:** Four problems:
    *   the headings under Non-Functional Requirements are inverted;
    *   Overview item 4 is out of date;
    *   the Open Questions are not questions;
    *   some claims are subjective.

    (K7-12, K7-13, K7-20, K7-21.)
*   **Rationale:** The outline and the scope statements disagree with the body.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Mechanical.
*   ***Proposed Edit:***
    *   Location: As listed.
    *   Change:
        *   Under Non-Functional Requirements, the three topics become H3s, and Additional Resources and Future Improvements become H2s.
        *   Overview item 4 reads "rebuilt to sketch A, chosen by the owner".
        *   "The worst mistake it can make" becomes "the wrong latest video was shown to the reader most likely to check it".
        *   Lines 71-74 list the measured phone defects.
        *   Goal 11 says "the landing slot always shows the lifted video's still".
        *   The Open Questions become questions, each saying who answers it and when. The settled list is replaced by a pointer to Decisions.

### Item 28. The content security policy, per the owner's choice [`egm-design`, `egm-implementation-readiness`, `egm-zoom-out`, `egm-comprehension`] - Severity: Medium
*   **Affected Scope:** [Lines 131-137](docs/designs/production-readiness-design.md#L131-L137), 450-458, 754-756, 840-842, 1149-1151
*   **Discrepancy Description:** The hash check sits in the wrong place, the sweep conditions are unstated, and the preview toolbar would trip the policy (K7-11, R9-18, Z5-6, C6-13).
*   **Rationale:** The owner chose D2: now.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Removing the inline script removes the hash and its check.
*   ***Proposed Edit:***
    *   Location: Technical Plan section 3; files 1, 16-20, 28, 33; step 8.
    *   Change:
        *   Remove the inline `js` script from the five pages.
        *   Rewrite the 29 `.js` and `html:not(.js)` selectors as `@media (scripting: enabled)` and `(scripting: none)` blocks. This needs Safari 17 or later.
        *   The policy's `script-src` becomes `'self'` with no hash, and the post-build hash check is removed.
        *   The sweep runs on a preview made by pushing a branch, with the toolbar turned off in project settings. It covers the six named actions in Chrome. WebKit is untested and stated as a limit.
        *   "Report-only period" becomes "report-only for the sweep, then enforced".

### Item 29. Alternatives need the decisions and one template [`egm-structural`, `egm-style`, `egm-design`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 565-717](docs/designs/production-readiness-design.md#L565-L717)
*   **Discrepancy Description:** Two problems:
    *   the alternatives for packages 2 and 3 are missing;
    *   the template is mixed, and several "Reason for Rejection" lines say only "the owner chose".

    (K7-14, K7-23, Z8-6.)
*   **Rationale:** The reasons should be technical.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** D1-D6 add six new decisions that belong here.
*   ***Proposed Edit:***
    *   Location: Alternatives.
    *   Change:
        *   Add entries for:
            *   the two rejected facts routes (Item 1);
            *   keeping `/api/channel`;
            *   stopping the build on a long title;
            *   page attributes in place of the build-time module, with the owner's reason (typed values checked by the compiler);
            *   the 480 px still.
        *   Add one line pointing to the brief for the licence, the sliders and the self-hosted fonts.
        *   Use Pros, Cons and Reason for every entry, with the deciding con as the reason and the decision-maker recorded once.

### Item 30. Shared identifiers are unnamed [`egm-style`] - Severity: Medium
*   **Affected Scope:** [Lines 1021-1023](docs/designs/production-readiness-design.md#L1021-L1023), 1101-1103, 1157, 1166-1167, 1192-1197
*   **Discrepancy Description:** The carried-part class, the door group and how `ideas.ts` gets its start date are unnamed (R9-19).
*   **Rationale:** Two files must agree on each name.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Mechanical.
*   ***Proposed Edit:***
    *   Location: Files 16-19, 23, 29, 30, 33.
    *   Change: The carried class is `is-carried`; the door group is `<div class="lock__servo" id="lockServo">`; the skip target is `#main` (Item 5). `ideas.ts` reads `latest.date` from `virtual:facts` (D5).

### Item 31. Deleting `/api/channel` [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 360-363](docs/designs/production-readiness-design.md#L360-L363), 657-660, files 22, 25, 26
*   **Discrepancy Description:** Two writers for subscribers and views (Z5-2, Z8-5).
*   **Rationale:** The owner chose D3: delete it.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One writer for every figure.
*   ***Proposed Edit:***
    *   Location: Technical Plan "One writer"; files 22, 25, 26; Goal 5.
    *   Change: Files 25 and 26 become Delete (`src/lib/live.ts`, `api/channel.ts`). File 22 removes the live block from `main.ts`. The nameplate's figures and "as of" line become tokens. Goal 5 reads "every figure on every page comes from the build". Step 1 drops the channel endpoint's error fix.

### Item 32. The page-weight sentence is wrong [`egm-design`, `egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 743-745](docs/designs/production-readiness-design.md#L743-L745)
*   **Discrepancy Description:** The 1280 px stills add weight on desktop (K7-10).
*   **Rationale:** The owner chose D6 and accepted the cost.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** State the cost.
*   ***Proposed Edit:***
    *   Location: Performance and cost.
    *   Change: "Desktop previews load the 1280 px still where YouTube has one, often 100-250 kB against about 20 kB today, so scrolling the list downloads more; accepted by the owner. The typefaces move to the site. Nothing else changes weight."

### Item 33. Load the large still only after a row settles [`egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 495-496](docs/designs/production-readiness-design.md#L495-L496)
*   **Discrepancy Description:** Proposed to limit the extra weight (K7-10).
*   **Rationale:** Stage 8 drops it: weight work is a non-goal, and the owner accepted the cost.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Recorded, not done.
*   ***Proposed Edit:*** None.

### Item 34. A report endpoint and a required WebKit sweep [`egm-design`] - Severity: Medium
*   **Affected Scope:** [Lines 131-137](docs/designs/production-readiness-design.md#L131-L137)
*   **Discrepancy Description:** Part of K7-11.
*   **Rationale:** No visitors to report from; no WebKit browser on the build machine.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** WebKit stays a stated limit (Item 28). The endpoint is new tooling and a non-goal.
*   ***Proposed Edit:*** None.

### Item 35. "Duplicate id" as a named failure [`egm-design`] - Severity: Low
*   **Affected Scope:** [Lines 882-905](docs/designs/production-readiness-design.md#L882-L905)
*   **Discrepancy Description:** Part of K7-7.
*   **Rationale:** `JSON.parse` keeps the last duplicate silently, so it cannot be detected without a custom parser.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Recorded.
*   ***Proposed Edit:*** None.

### Item 36. A user journey for package 4 [`egm-structural`] - Severity: Low
*   **Affected Scope:** [Lines 202-274](docs/designs/production-readiness-design.md#L202-L274)
*   **Discrepancy Description:** Part of K7-26.
*   **Rationale:** Goal 11's sign-off is already the acceptance check.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Recorded. The other half of K7-26, splitting CUJ 7, is fixed in Item 38.
*   ***Proposed Edit:*** None.

### Item 37. Wording, references and figures [`egm-style`, `egm-structural`, `egm-comprehension`] - Severity: Low
*   **Affected Scope:** Throughout
*   **Discrepancy Description:** K7-24, K7-25, K7-27, K7-29, K7-30, K7-31, K7-32, C6-15, R9-35, R9-37, R9-38.
*   **Rationale:** These are cheap to fix and make the document clearer.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Batch them.
*   ***Proposed Edit:***
    *   Location: As listed in the stage reports.
    *   Change:
        *   Move the CSS block and the size numbers to file 33.
        *   Make the solution paragraph under The Problem its own heading.
        *   Turn the bold lead-ins in section 1 into H4s.
        *   Make the references in Additional Resources relative links.
        *   Make each goal heading state its criterion.
        *   Literal wording in place of the listed metaphors.
        *   Cut the filler.
        *   Name each unnamed reference.
        *   "365 builds a year".
        *   Fix the small contradictions listed in C6-15.
        *   Give the verbs the broken instructions are missing.
        *   Copyright line "Fathallah Haj".
        *   Keep one provenance line, with "EGM" spelled out.

### Item 38. Behavioural nits [`egm-design`, `egm-codebase-details`, `egm-implementation-readiness`] - Severity: Low
*   **Affected Scope:** Throughout
*   **Discrepancy Description:** K7-26 (split CUJ 7), K7-38, K7-41, R9-26, R9-30, R9-31, R9-33, R9-34, R9-39.
*   **Rationale:** Small corrections to behaviour and tests.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Each is a sentence.
*   ***Proposed Edit:***
    *   Location: As listed.
    *   Change:
        *   CUJ 1 states exact deltas: the total and "Everything else" rise by one.
        *   Split CUJ 7 into a visitor voting and a post from another site, and "tunes" becomes "adjusts the servos".
        *   File 40 also corrects the site design document's "photographed" and its texture count.
        *   Step 6 uses `thumb()` and `watchUrl()` in `camshaft.ts`; the camshaft total is `cams.length`.
        *   Goal 5's check reads "no value comes from a run-time source".
        *   The `test` script is `node --test build/facts.test.mjs`, with the PowerShell form shown.
        *   `fetchFacts(key, {fetch, timeoutMs})` takes an injectable fetch.
        *   `og.py`'s log entry waits for `#reel` to be ready, limit 8 s.
        *   The placard's phone position is set.
        *   The landing slot starts empty with no placeholder image.
        *   Line 332 and lines 495-496 are corrected.

### Item 39. Small tooling and licence nits [`egm-zoom-out`, `egm-codebase-details`] - Severity: Low
*   **Affected Scope:** [Lines 972-990](docs/designs/production-readiness-design.md#L972-L990)
*   **Discrepancy Description:** Z5-9 and R9-28: Pillow for icons. R9-32: licence exclusions.
*   **Rationale:** No new dependency, and a complete exclusion list.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** `og.py` already drives a browser.
*   ***Proposed Edit:***
    *   Location: Files 11 and 12.
    *   Change: Render the inline icon at 32 and 180 px with `og.py`'s Playwright setup, and drop `scripts/icons.py`. Add `docs/designs/assets/` to the licence exclusions. The fixture now holds made-up titles, so it needs no exclusion.

### Item 40. Production data is never audited on this route [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 548-555](docs/designs/production-readiness-design.md#L548-L555)
*   **Discrepancy Description:** CI audits the fixture; production builds fetch real data that no audit renders (Z8-3).
*   **Rationale:** The design admits only that the daily rebuilds go unaudited.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** D1 keeps this cost. Stating it honestly is the fix, and the clamp (Item 13) covers the main risk.
*   ***Proposed Edit:***
    *   Location: Decisions "When the layout audit runs"; Risks (Item 8).
    *   Change: "The audit on every push builds with the generated fixture, never with production's data. The heading's clamp and the worst-case fixture title are what protect production's layout."

### Item 41. A smaller shape for the whole design [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 283-403](docs/designs/production-readiness-design.md#L283-L403)
*   **Discrepancy Description:** Z8-10 proposes offline builds with commits through the API.
*   **Rationale:** The owner chose a different route (D1). The parts of Z8-10 that are independent of the route are taken in Items 14, 16 and 23: no reported-total guard, the shared store helper, no URL mapping. So are Z8-7's clamp and Z8-11's sizing of the policy work.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Record the route as a rejected alternative (Item 1). The rest is absorbed.
*   ***Proposed Edit:***
    *   Location: Alternatives.
    *   Change: As in Item 1.
