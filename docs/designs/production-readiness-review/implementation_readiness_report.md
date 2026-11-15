# Goldfish Review Report: Stage 9, Implementation Readiness Test

**Target:** `docs/designs/production-readiness-design.md` (lines 783-1319, DetailedRange)
**Standards:** `egm-implementation-readiness` and `egm-codebase-details` against `implementation-readiness-standard.md`; `egm-style` against its own persona rules
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`

## Reviewer Status

| Reviewer | Status | Verdict |
| --- | --- | --- |
| `egm-implementation-readiness` | completed | Not ready: 0 Blocker, 15 Major, 12 Nit (fails the Zero-Decision Rule in 15 places) |
| `egm-codebase-details` | completed | Not ready: 2 Blocker, 9 Major, 13 Nit |
| `egm-style` | completed | Not ready: 1 Blocker, 11 Major, 8 Nit |

After merging duplicates: **3 Blockers, 22 Major, 14 Nits.** The highest severity any reviewer gave is used.

**What the reviewers found already solid:** every Modify entry exists and every Create entry correctly does not; a target list for every file; schemas for the three JSON files; the exact header and policy strings; the HMAC rate-limit design; concrete unit-test cases; runnable verification commands. Claims about current code that checked out: the three font lines per page, the "All 42" label (`main.ts:59`) and the camshaft label (`camshaft.ts:279`), the raw error strings (`api/channel.ts:74`, `api/vote.ts:75`), the cron path, the servo panel's toggle, observer and touch removal (`servo.ts:28-30, 186-189, 209-214`), the 67-character longest title, and the build log sharing the Home card.

## Prioritized Findings (Blockers -> Major -> Nits)

### R9-1. The skip link on `#top` is swallowed by existing click handlers - Severity: Blocker
* **Reviewer Lens:** `egm-codebase-details` (B1), `egm-implementation-readiness` (M11)
* **Affected Scope:** Lines 1023-1024, 1047, 1057, 1068; entries for `main.ts`, `about.ts`, `ideas.ts` (1089-1111).
* **Discrepancy Description:** `src/main.ts:68-73`, `src/about.ts:34-39` and `src/ideas.ts:34-39` attach `preventDefault(); servo.scrollTo(0)` to every `a[href="#top"]`. A skip link pointing at `#top` inherits it, so focus never moves; the next Tab walks the lock's pin buttons (nine on Home, `lock.ts:43-52`). `#top` is the hero `<header>`, not `<main>`, and has no `tabindex`. CUJ 9 fails on Home, About and Ideas; Log works only because `log.ts` has no such handler. **Verified by the Elephant.**
* **Rationale & Recommendation:** Point every skip link at `<main id="main" tabindex="-1">` and say so per page; or exclude the skip link from the three handlers and list that change under files 22-24.

### R9-2. The marker-and-token contract is never defined - Severity: Blocker
* **Reviewer Lens:** `egm-style` (B1), `egm-implementation-readiness` (M1), `egm-codebase-details` (M4); also C6-4
* **Affected Scope:** 818-827, 855, 1026-1034, 1047-1050, 1057-1060, 1068.
* **Discrepancy Description:** The plugin "fills the named marker blocks and replaces the named tokens", and unknown ones fail the build (820-821, tested at 855), but no syntax and no token list are given; every HTML entry says a phrase "becomes a token" without naming it. Tokens must work inside attributes: the nameplate drum is `<span data-odo="42" data-key="videos">42</span>` (`index.html:406`) and totals sit in `<meta content>`, so an HTML-comment syntax cannot work, and `%NAME%` would collide with Vite's own `%ENV%` replacement. Two developers would produce incompatible plugin and markup.
* **Rationale & Recommendation:** In file 1, state the block form (e.g. `<!-- facts:ledger --> ... <!-- /facts:ledger -->`) and an attribute-safe token form (e.g. `{{facts.total}}`), and add a table: token name, model field, format with today's output, and the phrases it replaces, quoted in full.

### R9-3. The texture check names the wrong surfaces - Severity: Blocker (one-line fix)
* **Reviewer Lens:** `egm-codebase-details` (B2)
* **Affected Scope:** 1234-1235.
* **Discrepancy Description:** "No difference on the hero and the nameplate", but the nameplate and placards use `/parts/milled-680.jpg` (`page.css:473, 636`), neither re-encoded file. `milled.jpg` is the hero's cut texture (`main.ts:147`) and the Ideas balance and pantograph plates (`texture('milled')`, `balance.ts:204`, `pantograph.ts:220`); `plate-blue.jpg` is the hero ground (`page.css:71`). The plan's mapping matches the stale `docs/perf/measure.py:292`. **Verified by the Elephant.**
* **Rationale & Recommendation:** Check `plate-blue.jpg` on the hero, and `milled.jpg` on the hero cut and the Ideas table and pantograph plates.

### R9-4. The rules for token values are undefined - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M2, M8), `egm-style` (M3), `egm-codebase-details` (M4)
* **Affected Scope:** 815-816, 825-827, 853-854, 1029-1030, 1047-1049, 1285.
* **Discrepancy Description:** "Span in years in words": rounding and reference date unstated; 2020-03-04 to 2026-11 is 6.7 years, so rounding prints "seven" where the page says "six". Capitalised words open sentences ("Forty-two videos", "Ten are"). Dates appear as "since March 2020", "2020-03-04" and "as of October 2026", while the only helper gives "1 November 2026". About's sheet shows "355M" and "4.76M", which no helper makes. Number words "up to ninety-nine" say nothing about 100; "minutes rounded" gives no mode. Views below a million are undefined, and CUJ 1 lands there: a video fetched within hours would print "about 0.3 million" or "about 0 million". Helpers have no exported names, though line 1285 sets coverage over "every exported function".
* **Rationale & Recommendation:** One row per value in R9-2's table with its exact output for today's facts; a rule below a million (thousands, or omit the sentence under a threshold) with test cases; helper names.

### R9-5. Machine-count tokens have no counting rules, and two footers are left out - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M3), `egm-codebase-details` (N10)
* **Affected Scope:** 816, 907-924, 1030-1031, 1043-1070.
* **Discrepancy Description:** The model gives "machine counts per page and origin" but not which filter feeds each sentence: the hero's "eight of them from his videos and six he has not built yet"; "Six come from his videos. Six he has not built yet"; the Home footer's "Six from the videos, six that are not built yet, and six more prototypes"; Ideas' "Six machines" and "The twelve on the home page". Whether `page: "everywhere"` (lock, servo) counts toward Home is unstated. The spec requires "the footer on each page", yet About's footer ("Three more machines") and Ideas' footer are not listed. "Six" appears on Ideas at lines 6, 7, 10, 11, 73, 77, 187, and the plan does not say which become tokens.
* **Rationale & Recommendation:** A table: token, filter (`page`, `from`, `counts`, `everywhere` included or not), expected value today. List the About and Ideas footers and each Ideas "Six" under step 4.

### R9-6. Stated figures the file entries do not turn into tokens - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (M5, N8, N9), `egm-implementation-readiness` (N5)
* **Affected Scope:** 1026-1031, 1046-1050.
* **Discrepancy Description:** Missed: the nameplate's `data-odo="10"` "machines that won't let you miss" (`index.html:414`); About's sheet "Can't-miss machines 10" (`about.html:208`); the Home nameplate's views and subscribers drums (`index.html:407-408`), so the "as of" token would label stale figures with a fresh date; "28 M ... most watched" (`index.html:409`) and "28 million views" (`about.html:194`). The next can't-miss upload leaves 10 beside 11 on the same pages. The video drum's token must fill both `data-odo` and the text (`odometer.ts:39` reads the attribute first).
* **Rationale & Recommendation:** Add these lines to files 16 and 17, attribute-safe per R9-2.

### R9-7. The README machine-count check has no owner - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M4), `egm-style` (M1); also Z5-5, C6-6(a)
* **Affected Scope:** 1238-1248; spec 544-545.
* **Discrepancy Description:** File 38 calls the README "the file the machine-count check reads", but no file, function, step or test implements it, or says which headings and rows are compared, how rows match entries, or what to do with rows that are not machines ("Every control", "First visit"). Added at step 4 and run in the build, it fails every build until step 9 corrects the README.
* **Rationale & Recommendation:** Either specify it fully in `build/facts.mjs` with test cases and a timing, or drop it (see the consolidated report: Stage 8 recommends dropping it).

### R9-8. The table of drawer names is missing - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M5), `egm-codebase-details` (M6), `egm-style` (M1)
* **Affected Scope:** 803-845, 1026-1027, 1047, 1084-1086; spec 339-342.
* **Discrepancy Description:** Today: "Robot arm" and "Shop" in `videos.ts:15-22` and the ledger; "Toolpaths", "Locks", "Everything else" on the drawer labels (`index.html:311, 334, 347`); "Everything else" or "The rest" on the sorter bins (`about.html:171-175`). The plan gives neither the six long/short pairs nor where each is used, nor whether drawer and bin labels become generated; as written they stay hand-typed. File 1 receives no table though line 1300 checks for "Everything else". Phones still show the name in each ledger row.
* **Rationale & Recommendation:** Put the six `{key, long, short}` entries in `build/facts.mjs` with their values, and tokenise the labels on both pages.

### R9-9. `build/facts.mjs` misses changes other entries rely on - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (M2), `egm-style` (M1), `egm-implementation-readiness` (N9)
* **Affected Scope:** 785-786, 803-844, 1035-1037, 1174-1176.
* **Discrepancy Description:** "Generated rows drop their in-list preview" at step 6 is filed under `index.html`, but the rows are written by `build/facts.mjs`, whose entry lists no step-6 change. `data-still`, read by `camshaft.ts` at step 6, is assigned to no step. Rows must keep emitting `.row__inline` through steps 4 and 5 (`camshaft.ts:54, 241, 413`; `page.css:277-279, 397`); the plan does not say so.
* **Rationale & Recommendation:** Add these steps to file 1.

### R9-10. The `latest` marker's boundaries and generated markup are undefined - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M6), `egm-codebase-details` (M3)
* **Affected Scope:** 794, 818-821, 828-830, 1032-1034, 1047-1049, 1057-1059.
* **Discrepancy Description:** Heading, sentence, link, still and play label sit in two subtrees, `.now__text` and `figure.now__object > #gimbal` (`index.html:132-156`), with `#replayNow` and `.gimbal__ring` between them. One block would regenerate markup that `gimbal.ts:11-14` non-null-asserts; a missing element throws at `main.ts:77` and every later mount is lost (hoop, camshaft, drawers, nameplate, sound). `pickplace.ts:24` assembles only `[data-part]`; the heading is two hand-set `span.line.part[data-part]` under `white-space: nowrap` (`page.css:201`), and the plan does not say whether a wrapping heading is one part or several. Whether markers fill before or after tokens is unstated. The ledger (`.ledger__year` separators styled by `:first-child`, `.row__kind`, `data-views`), the drawer bins, the sorter cards (`aria-label="Title (Year)"`, `data-family`) and the `since` figure also need their markup stated.
* **Rationale & Recommendation:** The exact HTML template for each marker, with boundaries, `data-part` placement, and how the size step and word length are written (class or custom property). Stage 5 Z5-4 and Stage 8 recommend single-value tokens in hand-written containers for `latest` and `since`, leaving the gimbal untouched.

### R9-11. The heading's sizes and the longest-word cap have no values - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M7), `egm-style` (M5)
* **Affected Scope:** 828-830, 936-938, 1198-1200.
* **Discrepancy Description:** Only thresholds (18 and 40 characters) are given; no middle or small size at any breakpoint (today's large is `min(7.4vw, 11svh)`, `13.6vw` on phones, plus two other breakpoints). No formula for the cap, which needs a glyph-width constant for Chivo 900 capitals at -0.05em and a container unit. "Stops short of the key" has no measure; the fixture's long word has no length.
* **Rationale & Recommendation:** Values per breakpoint, the cap expression and constant, the word length. Stage 8 recommends replacing the cap with `overflow-wrap: anywhere` and a line clamp.

### R9-12. Hand-kept-file edge cases and fixture drift are undecided - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M9), `egm-codebase-details` (N4, N13)
* **Affected Scope:** 809-817, 837-838, 882-905, 921-923, 933-940, 1220-1221, 1279-1281.
* **Discrepancy Description:** An unknown `family` goes to the "Can't miss" bin (`sorter.ts:51`) and into no drawer; `page` and `from` in `machines.json` are not validated either. A hand id missing from `facts.json` in a no-key build: fail or ignore? A hand id YouTube returns but `isVideo()` filters: "absent"? The committed fixture lacks the next hand-filed id after the first real upload, so the CI fixture run fails or passes for no clear reason.
* **Rationale & Recommendation:** Validate the hand files (unknown values fail); define missing-id handling per mode; build the fixture at run time as `facts.json` plus one appended video dated after all real ones.

### R9-13. The first real YouTube call is not a step, and the video rule has no escape - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M10), `egm-style` (M4)
* **Affected Scope:** 797, 831-839, 853, 942-948; spec 182-184, 304-305.
* **Discrepancy Description:** The spec's "one real call" check of the three-minute rule has no step. Nothing covers a known video under 180 s (the hand file has `ignore` but no force-include) or `pageInfo.totalResults` differing from items returned, which fails every keyed build including pushes. The pipeline order is ambiguous: whether the count check runs before or after `isVideo()`, whether `loadFacts()` also runs the guard, which mode runs the hand-id check; the same check is named twice ("collected count differs", "short page count"). The date's source field (`snippet.publishedAt`, `contentDetails.videoPublishedAt`, or the video's own) is unstated.
* **Rationale & Recommendation:** Make "run `npm run facts` with the key and reconcile against `facts.json`" the first sub-step of step 7; write the pipeline as an ordered list per mode with one name per check; add an include rule (hand-filed ids are always videos); name the date field.

### R9-14. `/api/refresh` does not say which address it calls - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M13), `egm-codebase-details` (M7); also Z5-8
* **Affected Scope:** 955-959.
* **Discrepancy Description:** The base URL could come from the `Host` header, `VERCEL_URL` or `VERCEL_PROJECT_PRODUCTION_URL`; `VERCEL_URL` is deployment-specific and may sit behind the host's default deployment protection (from platform knowledge, unverified), so the keep-alive could fail silently. Timeout and status handling are unstated.
* **Rationale & Recommendation:** Move `kv()`, `cmd()` and `totals()` from `api/vote.ts:19-39` into `api/_kv.ts` (underscore files are not deployed as functions) and import it from both functions, removing the HTTP hop; or name the production address and a timeout.

### R9-15. With scripts off, the door's servo group and sound switch stay visible - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M12), `egm-codebase-details` (M8)
* **Affected Scope:** 1020-1022, 1157-1160, 1191-1195.
* **Discrepancy Description:** The scripts-off rule shows the door's contents as fallback navigation (`page.css:403-407`); `servo.ts:28-30` removes the group only when a script runs; the hide list omits the new group and `.lock__sound` (`index.html:69`). Dead sliders and a dead button would show on every page, against goal 7.
* **Rationale & Recommendation:** Add `html:not(.js)` hides for both in file 33, step 3.

### R9-16. Wheel scrolling inside the door is captured by the servo - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (M9)
* **Affected Scope:** 1020-1022, 1157-1160.
* **Discrepancy Description:** `servo.ts` cancels every wheel event unless its target is inside `[data-own-wheel]`; only the ledger and the projector carry it, not the door (`page.css:144`, `overflow-y: auto`). The Home door is about 800 px tall at 1366x768 by the reviewer's estimate from CSS, and the new group adds 150-200 px, so on the devices that show the sliders they may be out of reach. **Verified by the Elephant** (the capture and the attribute's two users).
* **Rationale & Recommendation:** Add `data-own-wheel` to `#lockList`; check the open door at 1366x768 in step 3.

### R9-17. The two new audit checks have no algorithm - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M14)
* **Affected Scope:** 1210-1214, 1288-1291.
* **Discrepancy Description:** "No heading's text is clipped" and "no heading or wordmark text under the fixed lock or menu key" leave open: which elements count (`.sr-only` headings such as `#about-h` are clipped by design; CNC headings are canvas), how clipping is measured, which rectangle is the lock (`#lock` includes the closed door), the tolerance, and what happens when they fail outside this plan, which would block "24 of 24".
* **Rationale & Recommendation:** Selector list and exclusions; the measurement (`scrollWidth > clientWidth` plus `Range.getClientRects()` against `#lockMenu` and `.lock__cyl`); tolerance; failures outside the plan go on the second list.

### R9-18. The step-8 policy sweep will be tripped by the host's preview toolbar - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (M15); also K7-11
* **Affected Scope:** 797, 1149-1151, 1310-1312.
* **Discrepancy Description:** Previews likely inject the host's toolbar from `vercel.live`, which the policy does not allow, so "no policy report" cannot pass (platform knowledge, unverified). How the preview is created is unstated.
* **Rationale & Recommendation:** Turn off the toolbar for previews before the sweep, or define the exclusion; say how the preview is made (a branch push, or `vercel deploy` without `--prod`).

### R9-19. Names two files must share are never given - Severity: Major
* **Reviewer Lens:** `egm-style` (M2)
* **Affected Scope:** 1021-1023, 1047, 1057, 1067, 1101-1103, 1157, 1166-1167, 1192, 1195-1197.
* **Discrepancy Description:** `pickplace.ts` "carries a class" and `page.css` styles "a carried part", with no class name; the door's third group has no id or class; skip-link targets are given only for Home; `ideas.ts`'s start date "comes from the build" without saying `virtual:facts` or a markup attribute.
* **Rationale & Recommendation:** Name each shared identifier once; refer to it by name everywhere.

### R9-20. "Phones" and "desktop" map to different breakpoints - Severity: Major
* **Reviewer Lens:** `egm-style` (M6)
* **Affected Scope:** 1173-1176, 1195, 1201-1203, 1269-1272.
* **Discrepancy Description:** `camshaft.ts` says "on phones"/"on desktop"; `page.css` uses "below 48em" in one place and "from 64em up"/"below 64em" in another; the audit treats under 800 px as touch; 768x1024 is below 64em but not a phone. "The three phone sizes" are not listed (375x667, 390x844, 430x932 in `audit.mjs`).
* **Rationale & Recommendation:** Replace every "phones"/"desktop" with the em breakpoint; list the pixel sizes.

### R9-21. Checks without pass criteria, and verification not tied to steps - Severity: Major
* **Reviewer Lens:** `egm-style` (M7, M8), `egm-implementation-readiness` (N10)
* **Affected Scope:** 785, 799, 1234-1235, 1277-1313.
* **Discrepancy Description:** "No difference shows" (who judges, at what setting); "one passing and one failing case" reads as a failing test; the 1920 run has no criterion; "watched" and "looked at"; "a search of `src`" with no terms; "a screenshot of each page" with no criterion; "no policy report" with no report endpoint; the expected header value unstated. Steps have no exit checks; step 10's "the review's method run again" is undefined (the review was a hand session). Missing checks: goal 3's scheduled run in the host's log, goal 10's README counts, goal 7's 44 px links and skip link, goal 8's error strings, production after the policy is enforced. Lines 1288-1291 run the new checks "after step 2", but they exist only from step 5.
* **Rationale & Recommendation:** A step-to-check table, each check with an observable result (value, pattern or exit code); spell out step 10.

### R9-22. The deliberate failed build has no procedure - Severity: Major
* **Reviewer Lens:** `egm-style` (M9), `egm-implementation-readiness` (N4)
* **Affected Scope:** 749-750, 796-797, 1275, 1302-1303.
* **Discrepancy Description:** Where it runs, how the bad id is introduced, how it is reverted, whether pushing to `main` is intended. The owner confirms the host's notice, so it must happen on the host; the key is production-only, so it is a broken commit on `main` or a hook-started build. Steps 7 and 8 each need more than one deployment, against "one commit, one deployment per step".
* **Rationale & Recommendation:** Write the procedure with trigger and revert; correct the one-deployment claim.

### R9-23. The vote rules leave cases open, and one claim is absolute - Severity: Major
* **Reviewer Lens:** `egm-style` (M10), `egm-implementation-readiness` (N2), `egm-codebase-details` (N3); also C6-9
* **Affected Scope:** 955-959, 1123-1124, 1131-1136.
* **Discrepancy Description:** A POST with no `Origin` header is undecided while goal 8 says posts from this site only. "Fixed error word" and "fixed reason" give no strings. The HMAC input, day format and time zone are unstated. "Can never exist without an expiry" describes two commands, create-if-absent then increment; if the key expires between them the increment recreates it with no expiry. `/api/refresh` with `CRON_SECRET` unset must refuse everything (no match on `Bearer undefined`); its status codes and response shape are unstated.
* **Rationale & Recommendation:** Missing `Origin` returns 403; list the error strings; specify the HMAC input; make the create-and-increment one atomic operation (or drop "never"); fail closed when the secret is unset.

### R9-24. The privacy note's text is missing - Severity: Major
* **Reviewer Lens:** `egm-style` (M11)
* **Affected Scope:** 1038-1039, 1050, 1061, 1069, 1204.
* **Discrepancy Description:** Public, factual copy about data handling with no text and no named approver (the owner's list omits it), typed by hand into four pages.
* **Rationale & Recommendation:** Put the exact text in the plan with an owner sign-off; consider inserting it through a token.

### R9-25. The plan reimplements clean URLs Vite already provides - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (M1), `egm-implementation-readiness` (N1); also Z5-7
* **Affected Scope:** 823-824; spec 418-420.
* **Discrepancy Description:** Vite 6.4.5's `htmlFallbackMiddleware` rewrites `/about` to `/about.html` in dev and preview whenever `appType` is `spa`, the default; `vite.config.ts` does not set it. The audit's `preview()` and `og.py`'s dev server already resolve clean links. **Verified by the Elephant.**
* **Rationale & Recommendation:** Delete the mapping from `factsPlugin()` and its tests; step 3's links no longer depend on step 4.

### Nits

| Id | Lens | Lines | Issue and recommendation |
| --- | --- | --- | --- |
| R9-26 | codebase N1 | 1084-1086, 1172-1176 | `thumb` and `channelUrl` (`videos.ts:71-74`) are imported nowhere while `camshaft.ts:237, 311, 313, 364, 472` build URLs by hand; use the helpers at step 6 or drop them. The camshaft total can be `cams.length`. Line 329 says two helpers, 1086 keeps three. |
| R9-27 | codebase N2 | 1122-1125 | `api/channel.ts` `BUILT` keeps hand-typed totals that diverge from `facts.json` (355000000 vs 354586064); the client ignores non-live replies (`main.ts:140`). Import the facts or drop the figures; `contentDetails` becomes unneeded. |
| R9-28 | codebase N5; Z5-9 | 972-978 | `scripts/icons.py` adds Pillow, an undeclared dependency; `og.py`'s Playwright can screenshot the inline SVG at 32 and 180 px. |
| R9-29 | codebase N6 | 1238-1248 | README lines the entry misses: 20 (audit "only when started by hand"), 44 ("the 42 videos"), 118 (escapement follows the latest upload), 121 ("the panel on the right on desktops"); `npm test` and `npm run facts` in "Run it". |
| R9-30 | codebase N7; C6-14 | 1304-1305 | The goal 5 search would match kept code (`ideas.ts:53-54`, `main.ts:77`, `sorter.ts:106, 115`, the camshaft label). Reword to "no value comes from `/api/channel` or another run-time source". |
| R9-31 | codebase N11, style N6 | 1009-1011, 1280-1281 | The `test` script text is not given; `node --test build/` differs between Node 20 (CI, `audit.yml:30`) and newer; name the file. `FACTS_FILE=...` prefix syntax does not work in PowerShell, where the repository is developed. |
| R9-32 | codebase N12 | 985-989 | Licence exclusions miss `fixtures/facts.new-video.json` (his titles) and `docs/designs/assets/all-videos-sketch-a.jpg` (his thumbnails). |
| R9-33 | readiness N6, N7, N8 | 852, 876-877, 936-938, 1174-1176 | Give the fixture's literal title (it is goal 6's oracle). Say whether `still` may be `sd` (the spec says 1280 falls back to 320). Give `fetchFacts` an injectable fetch and timeout so the timeout test does not wait 20 s. |
| R9-34 | readiness N11, N12 | 1035-1037, 1201-1203, 1225-1229 | `og.py`'s build-log entry needs a ready predicate and time limit. Moving the placard out of `.ledger` changes its phone position, unspecified; the landing slot's initial `is-empty` markup and placeholder image are not said to change, so it stays an empty box before the first lift and with scripts off. |
| R9-35 | style N1, N5 | 861, 876-877, 990, 996, 1051, 1126, 1177, 1215, 1236, 1296 | Unresolvable references ("the owner's fifth decision", "happened three times", "the one free weight saving", "review item 4/7", "an old sentence") and inaccurate counts ("four stated figures" lists seven; "machine-written" vs "written by hand"; `still` "the largest" skips `hq`). State each inline. |
| R9-36 | style N2, N3 | 813, 902, 904-905, 955-957, 978, 1030-1068, 1094, 1133, 1196, 1213, 1300 | Synonyms drift (drawer/family/bin; store's access code/token; sorter/sorting line); house terms without selectors ("watch note", "wordmark", "the sheet", "ground colour", "the live block", "the floor", "credits"); give `CRON_SECRET` at 955. |
| R9-37 | style N4, N6 | 948, 958-959, 984, 1076, 1101-1102, 1192-1195, 1222, 1256 | Vague or broken instructions ("is styled", "the comment is replaced", "Step 2, the three font lines" with no verb, "everything it overwrote are removed", a fragment at 1194-1195, "the list and drawers with scripts off"); the exit code for "stops with a message"; the copyright name ("Fathallah Haj" on commits, "fatoh2" as author). |
| R9-38 | style N7, N8 | 792-793, 1296-1298, 1317-1319 | Decision history inside a check; "one writer" and "clean links" as shorthand in the step table; the provenance note duplicated and "EGM" never spelled out. |
| R9-39 | codebase (outside range) | 332, 495-496 | Line 332 lists `.drawer__part` as read by the machines (it is not); lines 495-496 say the fallback still is 320 px while file 3 allows `sd` (640 px). |

## Elephant note: facts checked during this stage

* **R9-1 holds:** `main.ts:68-73`, `about.ts:34-39`, `ideas.ts:34-39` each cancel every `#top` link and scroll instead; `log.ts` has no handler; `#top` is each page's hero `<header>`.
* **R9-3 holds:** `.plate` and `.tag` use `/parts/milled-680.jpg` (`page.css:473, 636`); `milled.jpg` feeds the hero cut (`main.ts:147`) and the Ideas plates (`balance.ts:204`, `pantograph.ts:220`).
* **R9-16 holds:** `servo.ts` cancels wheel events outside `[data-own-wheel]`; only `#ledger` and `#projectorCanvas` carry it.
* **R9-25 holds:** confirmed in Vite's source during Stage 5.
* **Not checked:** the host's deployment protection on `VERCEL_URL` (R9-14), the preview toolbar (R9-18), the door's height (R9-16, estimated), `node --test` directory handling (R9-31).
