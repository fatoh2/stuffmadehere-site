# Goldfish Review Report: Stage 9, Implementation Readiness (round 2)

* **Target:** `docs/designs/production-readiness-design.md`, DetailedRange lines 879-1554, at commit 03437c3.
* **Standards:** `implementation-readiness-standard.md` for the readiness and codebase reviewers. The style reviewer used its persona only.
* **Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts` and `odometer.ts`, and the saved policy text.
* **Withheld:** every review report.

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

## Readiness reviewer (`egm-implementation-readiness`)

**Verdict:** not ready to build as written. The reviewer found 1 Blocker and 12 Majors, plus 14 groups of Nits. Most of the plan is concrete and matches the repository. The gaps sit mainly in steps 4, 5 and 7, with two problems in step 1.

### R9-1. The clamped heading fails the plan's own "Not clipped" check, so step 5 cannot pass - Severity: Blocker
* **Affected Scope:** lines 1389-1396 (the clamp), 1441-1443 (the check), 940 and 953 (the exit checks).
* **Discrepancy Description:**
  * Step 5 puts a three-line clamp on `.now__stack`, the `<h2 id="now-h">`.
  * The new check fails any visible `h2` with `scrollHeight > clientHeight + 1`, so a clamped box fails whenever the clamp actually cuts text.
  * With the `worst` title, the clamp cuts at every size:
    * at 1440x900, about 22 characters fit on a line, giving about 5 lines;
    * at 375 wide, the title runs to 7 or 8 lines.
  * So the `FACTS_FIXTURE=worst` audit exits 1 at step 5, and again in the step 9 workflow.
  * The implementer would have to choose between dropping the clamp, moving it to the inner `.line` (which hides the heading from the check), or exempting the heading. Each choice changes what goal 6 proves.
* **Suggested fix:**
  * Write the rule into file 33. For example: "Elements whose computed `-webkit-line-clamp` is not `none` are checked for horizontal overflow only. The latest heading additionally must render at most 3 lines."
  * State which element carries the clamp.

### R9-2. "Reported, but the audit still passes" is not defined - Severity: Major
* **Affected Scope:** lines 1447-1448, against 940, 943 and 953; also 1439.
* **Discrepancy Description:**
  * Step 5 adds two checks and two sizes that have never been audited.
  * The plan expects failures in sections it does not touch, and says to report them and put them on the second list.
  * But every exit check requires exit code 0, and `audit.mjs:281-283` sets exit code 1 on any problem.
* **Suggested fix:** Do one of these:
  * add a `KNOWN` list (page, size, selector, check) whose matches print as "known" and do not fail the run;
  * state that such failures must be fixed in step 5.

### R9-3. The "Not under the key" check has no way to measure - Severity: Major
* **Affected Scope:** lines 1441-1446.
* **Discrepancy Description:**
  * **It measures the wrong moment.** The key is fixed, and the audit measures once, at scroll 0. The November defect would not be caught.
  * **"Visible" is undefined.** Gantry parts are `visibility: hidden` while they wait, and `[data-reveal]` items start at opacity 0.
  * **"Not inside a canvas machine" is undefined.** Some headings are machines themselves: `h1.cnc`, `h2.cnc`, `h2.egg` and `#ideasMark`.
* **Suggested fix:** State the procedure:
  1. For each section, scroll so the section's top is at the top of the viewport.
  2. Run with `reducedMotion: 'reduce'`, or wait a stated time.
  3. Measure only the headings inside that section.
  4. Define "visible" as a non-zero rectangle with `visibility: visible`.
  5. List the excluded selectors by name.

### R9-4. The latest-video tokens are named but not defined - Severity: Major
* **Affected Scope:** lines 1032, 1211-1215, 1238-1241, 1031, 1115 and 1283-1284; spec lines 403-404.
* **Discrepancy Description:**
  * `latest.headline` has no fallback to the title.
  * `latest.description` and `latest.viewsPhrase` can legitimately be empty. If "" counts as "unfilled", every new video breaks the build.
  * `latest.still` could be either a URL or a size key. Home uses the maxres still, and Ideas uses the hq still.
  * `latest.size` reads like a still size, but it is the size step of the heading.
  * The sentence template is not written out.
  * The rounding for `mostViewed.viewsM` is not given.
  * The format of `latest.date` is not given. It must stay `YYYY-MM-DD`, because `ideas.ts:56` appends `T12:00:00Z`.
* **Suggested fix:**
  * Give an exact value for every token.
  * Add: "An empty string is a valid value. 'Unfilled' means a `{{facts.…}}` left in the output."
  * Write the sentence template out word for word.

### R9-5. The fixture facts are only half specified - Severity: Major
* **Affected Scope:** lines 975-980 and 1065.
* **Discrepancy Description:**
  * The fixtures leave out:
    * views and lengths;
    * the channel's totals;
    * the ids and dates of the `new` and `worst` videos;
    * where the date spacing ends;
    * the build date.
  * If every fixture view count is 0, `camshaft.ts:51, 57` computes `Math.sqrt(0/0)`. No row then lifts, nothing is logged, and the audit passes on a broken section.
* **Suggested fix:** Give fixed formulas:
  * views of 1,000,000 × (1 + i mod 7);
  * a length of 1,320 s;
  * 4,760,000 subscribers and 355,000,000 views;
  * 60 days between videos;
  * two fake 11-character ids, dated one day after the last video;
  * a fixed fixture build date.

### R9-6. The "local classification run" has no procedure - Severity: Major
* **Affected Scope:** line 889; spec lines 359-360 and 225-227.
* **Discrepancy Description:**
  * There is no file, command or pass criterion for the run.
  * `loadFacts` refuses to fetch outside production, so there is no supported way to run the fetch locally.
  * Nothing says what to do with a Short or a stream that the run finds.
* **Suggested fix:**
  * Add a script, `build/classify.mjs`, that prints each upload's verdict.
  * It passes when the kept set equals the 42 ids in `src/data/videos.ts`. Any extra id goes into `ignore`.
  * Its output is not saved.

### R9-7. Old vote records keep visitors' addresses - Severity: Major
* **Affected Scope:** lines 924-925 and 1305-1318.
* **Discrepancy Description:**
  * Today's records are named `rl:<ip>:<date>`, and they can be left with no expiry: if `EXPIRE` fails after `INCR` (`api/vote.ts:66-67`), the key never expires.
  * Step 1 renames new records but deletes none of the old ones.
  * So goal 8 is not met, and the exit check "every name is `rl:` plus 32 hex" fails on any leftover.
* **Suggested fix:** After the step 1 deploy, delete every `rl:*` key that does not match `^rl:[0-9a-f]{32}$`, using the store's console or SCAN and DEL. Then run the exit check.

### R9-8. With scripts off, many controls that need scripts still show - Severity: Major
* **Affected Scope:** lines 930, 1380-1383 and 1216-1218.
* **Discrepancy Description:** These controls stay visible with scripts off:

  | Page | Still visible (file line) |
  | --- | --- |
  | Home | "Putt badly" (117); "Fire a random one" (279); the play button (150) |
  | About | "Scramble it again" (229); "Hold to load" (243); "Throw a target" (265) |
  | Ideas | "Shove it" (99); the sign form (117); "From the first guess" (132); five tally buttons (164-168) |
  | Log | "Back" and "Next frame" (89-90) |

  The landing slot "starts with no image", so with scripts off it is an empty dark box. The exit check uses the review's narrower list, so it passes while the goal fails.
* **Suggested fix:** Do one of these:
  * Mark each control `data-needs-script`, hide `[data-needs-script]` under `scripting: none`, and extend the exit check to match.
  * Narrow goal 7 to the review's list.

### R9-9. The heartbeat's hook and its failure behaviour are not stated - Severity: Major
* **Affected Scope:** lines 996-997.
* **Discrepancy Description:**
  * The obvious hook for "end of build" is `closeBundle`, which Rollup and Vite call even when the build fails. A facts failure would then still ping, which silences the only alarm.
  * Nothing says whether a failed or slow ping fails the build.
* **Suggested fix:**
  * Ping in `writeBundle`, and only in production with `HEARTBEAT_URL` set.
  * Use a 5-second timeout.
  * When the ping fails, log a warning but don't fail the build.

### R9-10. The shared store module's import probably fails in production - Severity: Major
* **Affected Scope:** lines 1137-1141 and 1309.
* **Discrepancy Description:**
  * `"type": "module"` makes Node require file extensions on relative imports.
  * Nothing local would catch the failure:
    * `tsconfig.json` includes only `src`;
    * the audit stubs `/api`;
    * no file in `api/` imports another today.
* **Suggested fix:**
  * State the specifier `./_kv.js`.
  * POST to a preview deployment before merging.

### R9-11. The fetch pipeline leaves the API calls and the error text to the implementer - Severity: Major
* **Affected Scope:** lines 968-970 and 938; spec lines 378-392.
* **Discrepancy Description:**
  * No handle, endpoint, `part` value or field is named. The only reference, `api/channel.ts`, is deleted in the same step.
  * `fetchFacts(key, {fetch, timeoutMs})` takes no `hand`, but the stages that keep and check videos need it.
  * Naming a failed request by its URL would write the key into the build log.
  * The success log line appears only in the exit table.
  * Nothing handles a hidden subscriber count or a missing `viewCount`.
* **Suggested fix:**
  * Name each request and the fields it uses:
    * `channels.list`;
    * `playlistItems.list`;
    * `videos.list`, with up to 50 ids per call, reading `duration`, `liveBroadcastContent` and the thumbnail keys.
  * Use the signature `fetchFacts(key, hand, opts)`.
  * Make error text name the endpoint and page, never the URL.
  * Add the success log line to file 1.
  * Say what happens when a statistic is hidden.

### R9-12. Old deployments keep YouTube data past 30 days - Severity: Major
* **Affected Scope:** lines 1517-1536 and 1519; spec lines 336-339, 851-852 and 230-231.
* **Discrepancy Description:**
  * The host keeps every production deployment, and each one holds that day's data.
  * Instant rollback can serve a deployment that is older than 30 days.
  * While a rollback is in force, later builds succeed and ping the heartbeat, but the host does not promote them.
  * Between step 4 and step 7, nothing rebuilds unless someone pushes.
* **Suggested fix:** Add owner actions before step 4:
  * set retention to 30 days or less;
  * never roll back to a deployment older than 30 days, and undo any rollback within 30 days;
  * redeploy if step 7 lands more than about 25 days after step 4.

### R9-13. Other clauses of the same policy section are not addressed - Severity: Major
* **Affected Scope:** lines 1007-1009 and 1020-1033; the saved policy text, lines 559-575.
* **Discrepancy Description:**
  * The policy says a client must not "replace API Data with similar, independently calculated data" or "create new or derived data or metrics".
  * It also says figures that do not come from YouTube need a clear disclosure when they sit next to API data.
  * The plan shows several such figures next to YouTube's:
    * the site's own video count;
    * the per-drawer counts;
    * a "most watched" pick;
    * views restated as "people".
* **Suggested fix:** Record the owner's decision. For example:
  * change "people" to "views";
  * add one line saying that the video and drawer counts are the site's own.

### R9-14. Nits - Severity: Nit
* **N1. Token names.**
  * The `.Words` forms needed at `index.html:139` and `:444` are missing.
  * About's token is `machines.about.all.names`, but Ideas' is `machines.ideas.names`, so the names do not match. The join rule is not stated.
  * Ideas' two meta descriptions are missing.
  * Detail D has no link.
  * The token pattern must allow hyphens.
* **N2.** Steps 4 and 5 both claim the `latest.*` tokens.
* **N3.** Step 4 has no layout audit, although it changes every list.
* **N4. Formatting rules.** These are not given:
  * thousands separators;
  * how views of 995,000-999,999 round;
  * the rounding of the one-decimal millions;
  * what counts as a "character" for the size steps;
  * that dates are in UTC and videos are sorted oldest first.
* **N5. Tests.**
  * "Every exported function rejects bad input" forces made-up rejection behaviour on the formatting functions.
  * The exports the tests call are not named.
* **N6. The vote and the daily job.**
  * Status codes are missing, and so are the existing `no store` and `GET or POST` reasons.
  * `IDEAS` must move with `totals()`.
  * `Origin: null` needs handling.
  * The status `/api/refresh` returns when the store or the hook fails is missing.
* **N7. User-interface details.**
  * The text of the servo group's placard and of the skip link is not given.
  * With scripts off, `.lock` itself must stop being fixed.
  * The `.part.is-carried` background would override the background of the "Watch on YouTube" button.
  * Home's `<main>` starts after `#miss`.
  * The 404 page gets no skip link.
* **N8. Exit checks.**
  * Line 934 names no page: on Log the door does not overflow.
  * Line 945 requires a failure notice for hook-started builds, and Open Question 4 says one may never come. Make it "record whether it arrives".
* **N9.** `robots.txt` is left out of item 3's deferral.
* **N10.** Step 8 should say that the report-only header goes to a preview branch, and that only the enforced header merges to `main`.
* **N11. Fonts.** Say where to get the font files (latin subset only), and give `OFL.txt` both families' copyright lines.
* **N12. Loose ends.**
  * `const plate` and `const clock` become unused, which fails `tsc`.
  * Three places still say "six sizes".
  * The texture encoder and its quality are not named.
  * The year in `LICENSE` is not given.
  * Nothing says how to clear `$env:FACTS_FIXTURE`.
  * `og.py`'s `#reel` wait never fires.
* **N13.** Step 10 gives no tooling or thresholds for re-running the hand checks.
* **N14.** Safari before 17 lacks the `scripting` feature. Say that this loss is accepted.

**Checked and matching the repository:**
* every file marked Modify or Delete exists, and every file marked Create is absent;
* the `.js` rules exist only in `page.css` and `about.css`;
* the drawer counts match;
* `thumb()` accepts the three size keys;
* there are no other importers of `videos.ts`;
* with scripts off, the drawers open, because `.drawer__bin { display: grid }` overrides `[hidden]`;
* the policy covers everything the code loads;
* the cited README lines and site-design lines are correct;
* the III.E.4.b and III.E.4.d quotes match the saved policy.

**Not checked by this reviewer:**
* any build, test or audit run;
* the sketch image;
* the host's behaviour: module extensions, retention options and rollback.

R9-10 and R9-12 rest on the reviewer's reading of that behaviour.

## Codebase reviewer (`egm-codebase-details`)

**Verdict:** not ready. The reviewer found 2 Blockers, 10 Majors and 13 Nits. Both Blockers are in the layout audit's two new checks: as written, one can never pass and the other can never fail.

**Disclosure from the reviewer:** one repo-wide grep printed a few lines from the review folder. The reviewer did not open those files, and no finding relies on them.

### K9-1. The worst-case title cannot fit in three lines, so the "Not clipped" check fails at step 5 - Severity: Blocker
* **Affected Scope:** lines 978-980, 1389-1396, 1441-1443, 940 and 953.
* **Discrepancy Description:**
  * The `worst` fixture is 100 characters long and includes a 30-character word. At size step `s` it cannot fit in three lines on a phone, so the clamp cuts it.
  * A clamp needs `overflow: hidden`, which makes the h2's `scrollHeight` larger than its `clientHeight`. So "Not clipped" fails, and step 5's exit check and the step 9 CI run can never pass.
  * If the clamp moves to the inner `.line` instead (see K9-3), the h2-level check never sees the cut and passes blindly.
  * Either way, the check does not prove what goal 6 says.
* **Evidence**, at 390x844:
  * The font is `13.6vw` × 50% = 26.5 px (`page.css:227`).
  * The line is 390 − 2 × 16 px − 120 px = 238 px wide.
  * At 0.45 em per uppercase Chivo 900 glyph, 100 characters need about 1,190 px, which is about 5 lines.
  * The 30-character word alone is about 357 px, wider than one line.
* **Suggested fix:** Decide what the worst case should do, then make the check agree with that decision. Either:
  * Accept a clamped worst case. Exempt `.now__stack` from "Not clipped", check that `.now__stack .line` renders at most 3 lines (count the line boxes with `Range.getClientRects()`), and have the owner sign off on the cut.
  * Or add a fourth size step and state the expected line count at each of the eight sizes.

### K9-2. "Not under the key" measures at scroll 0 in viewport coordinates, so it cannot fail below the first screen - Severity: Blocker
* **Affected Scope:** lines 1444-1446, 940 and 1548-1550.
* **Discrepancy Description:**
  * The audit measures each page once, right after load, with the page scrolled to the top.
  * The key is fixed to the top of the viewport, and `Range.getClientRects()` returns viewport coordinates.
  * The latest-video heading sits about three viewport heights down, so it can never overlap the key in that measurement. The fault this check was written for would pass undetected.
* **Evidence:**
  * `audit.mjs:128-142` measures once, after `page.goto`.
  * `.lock` is `position: fixed; top: var(--margin)` (`page.css:136`).
* **Suggested fix:**
  * For each section, test the overlap in section coordinates: shift the key's rectangle down by that section's `getBoundingClientRect().top`. This needs no scrolling, so no machine starts.
  * If the audit scrolls instead, emulate reduced motion so the gantry stays put (`pickplace.ts:25`).

### K9-3. A clamp on `.now__stack` would hide the heading while the gantry carries it - Severity: Major
* **Affected Scope:** lines 1211-1212, 1389-1390 and 1385-1388.
* **Discrepancy Description:**
  * `-webkit-line-clamp` needs `overflow: hidden` on the box it clamps.
  * The gantry moves the heading's part with transforms that start at the feeder, far outside the h2.
  * So the h2 clips the part for the whole carry, and the heading pops in only when it is dropped.
* **Evidence:** `pickplace.ts:50-52` and `54-63` move `.part` by `transform`, starting from the feeder at `feed.y = 64`.
* **Suggested fix:**
  * Put the clamp on `.now__stack .line`, and keep `.now__stack` at `overflow: visible`.
  * Point K9-1's line-count check at `.line`.

### K9-4. The "Not clipped" check catches the egg heading, and the plan contradicts itself on untouched sections - Severity: Major
* **Affected Scope:** lines 1441-1443, 1447-1448, 940 and 953.
* **Discrepancy Description:**
  * Home's `#method-h` contains the egg canvas, which extends below the heading, so the check will very likely flag it at every size. The exclusion "not inside a canvas machine" does not cover a heading that contains a canvas.
  * Lines 1447-1448 say a failure in an untouched section is "reported and written on the second list", but lines 940 and 953 require exit code 0.
  * The two new sizes also apply the existing height check to sections this plan does not touch.
* **Evidence:**
  * `egg.ts:121-122` sets the canvas height below the heading.
  * `.egg { position: relative }` (`page.css:629`) makes the heading the canvas's containing block.
* **Suggested fix:**
  * Name the exclusions as selectors: `.sr-only`, `.egg`, and any heading with a `canvas` child.
  * State that failures in untouched sections print as WARN and do not set `process.exitCode`, or list them in an allow-list.

### K9-5. Step 4 breaks `tsc --noEmit` - Severity: Major
* **Affected Scope:** lines 1273-1276 (file 20), 1282-1284 (file 21) and 1191.
* **Discrepancy Description:** Removing the `/api/channel` blocks leaves two module-level constants unused. With `noUnusedLocals` turned on, the type check fails (TS6133), and the build fails with it.
* **Evidence:**
  * `tsconfig.json:8` sets `noUnusedLocals: true`.
  * `const plate`, at `main.ts:138`, is read only at `main.ts:141-143`.
  * `const clock`, at `ideas.ts:56`, is read only at `ideas.ts:59`.
* **Suggested fix:** In file 20, call `mountOdometers($('#nameplate'));` without a binding. In file 21, call `mountEscapement(...)` the same way. (Stage 5's Z5-2 also deletes the methods these bindings existed for.)

### K9-6. The token table, called "the full list", misses Ideas metadata and the capitalised forms - Severity: Major
* **Affected Scope:** lines 1035-1038 and 1016-1044.
* **Discrepancy Description:**
  * `machines.ideas.all` omits the meta description and the `og:description`, which both say "Six working prototypes" (`ideas.html:7` and `11`). These would stay typed by hand, against goal 2.
  * Two Home sentences need capitalised tokens that the table does not list:
    * `index.html:139`, "Six come from his videos. Six he has not built yet.", needs `machines.home.video.Words` and `machines.home.new.Words`;
    * `index.html:444`, "Six from the videos…", needs them too.
  * The table lists only `.words`, and an unknown token fails the build.
* **Suggested fix:** Add both Ideas locations and the two `.Words` tokens to the table.

### K9-7. The README edits miss video totals, so the step 9 exit check fails - Severity: Major
* **Affected Scope:** lines 1478-1496 and 952.
* **Discrepancy Description and evidence:** The listed edits miss several lines:
  * **The video total:** `README.md:66`, `:67` and `:86`.
  * **Machine counts in prose**, which the spec says the README stops stating: `README.md:3` and `:33`.
  * **Lines this plan makes stale:**
    * `README.md:36`, "live channel figures";
    * `README.md:20`, "six sizes";
    * the comment at `audit.yml:3-5`, which also says "six sizes".
* **Suggested fix:**
  * Add the README lines to file 37.
  * Add the `audit.yml` comment to file 34.

### K9-8. The fixture facts are underspecified - Severity: Major
* **Affected Scope:** lines 975-980, 1013-1015 and 1018-1041.
* **Discrepancy Description:**
  * `fixtureFacts` defines only titles and dates. It leaves out:
    * per-video views and lengths;
    * still sizes;
    * the subscriber and view totals;
    * the most-viewed video.
  * "Spaced evenly from 2020-03-04" has no end date.
  * `spanYears` and `buildMonth` use the build date, so the fixture output changes from day to day. That contradicts CUJ 5.
* **Evidence:**
  * The camshaft divides by the largest view count (`camshaft.ts:51, 57`), so all-zero views produce NaN lobes.
  * The nameplate drums need digits in `data-odo` (`odometer.ts:39, 51-62`).
* **Suggested fix:** Add a fixture table, for example:
  * **Views:** 1,000,000 + 250,000 × i, with the latest at 2,039,199 so the million phrase runs.
  * **Lengths:** 1,310 s.
  * **Channel totals:** 4,760,000 subscribers and 355,000,000 views.
  * **Dates:** evenly spaced from 2020-03-04 to 2026-11-01.
  * **Stills:** `mq`, except the latest at `maxres`.
  * **Build date:** fixed, at 2026-11-15.

### K9-9. The fetch never says which channel or which API calls - Severity: Major
* **Affected Scope:** lines 963-972, 1013-1015 and 1299-1303; for context, 380-385.
* **Discrepancy Description:** File 1 leaves out:
  * the channel handle or ID;
  * the endpoints and their `part` values;
  * how the API's thumbnail keys map to `maxres`, `sd` and `mq`;
  * how the ISO 8601 length is parsed. Upcoming premieres and running streams report `P0D`.

  The only code that knows the handle is deleted in the same step.
* **Evidence:** `api/channel.ts:23` (`HANDLE`), `:36` and `:41`.
* **Suggested fix:**
  * State the three calls:
    * `channels.list?part=statistics,contentDetails&forHandle=stuffmadehere`
    * `playlistItems.list?part=contentDetails&maxResults=50`
    * `videos.list?part=snippet,contentDetails,statistics,liveStreamingDetails&id=…`, with 50 ids per call.
  * Map `thumbnails.maxres`, `standard` and `medium` to `maxres`, `sd` and `mq`.
  * Add duration-parsing tests: `PT21M50S` → 1310, `PT1H` → 3600 and `P0D` → 0.

### K9-10. With scripts off, the navigation still sits over the hero - Severity: Major
* **Affected Scope:** lines 1380-1383.
* **Discrepancy Description:**
  * File 31 restyles only `.lock__list`, but its parent `nav.lock` is fixed, so the list stays in the top-right corner over the hero title.
  * Today's rule already makes `.lock__list` static, and the production review still found it on the title for exactly this reason.
* **Evidence:**
  * `.lock { position: fixed }` (`page.css:136`);
  * `html:not(.js) .lock__list { position: static … max-width: 60vw }` (`page.css:404`).
* **Suggested fix:**
  * With scripts off, also set `.lock { position: static; }`.
  * Drop `justify-content: flex-end` and `max-width: 60vw`.
  * `nav.lock` already comes before the hero in the markup, so it will then sit above the title.

### K9-11. The landing slot's behaviour is ambiguous and can crash the camshaft - Severity: Major
* **Affected Scope:** lines 1216-1218, 1356-1358 and 1423-1424.
* **Discrepancy Description:**
  * "Starts with no image" can be read as removing the `<img>`. The camshaft looks that image up with a non-null assertion, so every frame would then throw.
  * The plan does not say what the slot shows during a shot. `fire()` turns the shaft to the target row, so a slot that follows the lifted row would show the target before the card lands.
* **Evidence:**
  * `camshaft.ts:65-67` (`o.landing.querySelector('img')!`);
  * `fire()` sets `held = i` (`camshaft.ts:299`) and adds `is-empty` (`camshaft.ts:309`);
  * the preview avoids the same problem with `if (!launch.flying)` (`camshaft.ts:236`).
* **Suggested fix:**
  * Keep `<img alt="" width="320" height="180">` in `#landing` with no `src`, and drop its `is-empty` class.
  * Update the slot in `setOnRow` only while `launch.phase === 'idle'`.
  * Stop adding `is-empty` in `fire()`.
  * Delete `page.css:394-397` along with the in-list rules.

### K9-12. The ES-module import of `api/_kv.ts` may fail on the host - Severity: Major (likely)
* **Affected Scope:** lines 1135-1143 and 1309.
* **Discrepancy Description:**
  * `package.json:5` has `"type": "module"`, so the host runs `api/*.ts` as ES modules.
  * Node's ES-module loader needs file extensions on relative imports. So `from './_kv'` would likely fail at runtime with `ERR_MODULE_NOT_FOUND`.
  * `tsconfig.json:16` covers only `src`, so the type check would not catch it. Step 1's exit check would, but only after a broken deployment.
  * The reviewer did not run this on the host.
* **Suggested fix:** In files 25 and 6, write `import { kv, cmd, totals, limit } from './_kv.js'`.

### K9-13. The vote's reason and status mapping is incomplete, and `totals()` needs `IDEAS` - Severity: Nit
* **Affected Scope:** lines 1139-1141 and 1315-1317.
* **Discrepancy Description:**
  * Today's reasons `no store` (503) and `GET or POST` (405) have no stated mapping.
  * `totals()` reads `IDEAS` (`vote.ts:5, 35`), which the handler also uses.
* **Suggested fix:**
  * State the mapping:
    * 503 → `store` (no store);
    * 500 → `store` (a store error);
    * 405 → `bad request`;
    * 400 → `bad request` (the JSON does not parse).
  * Move `IDEAS` into `_kv.ts` and export it.

### K9-14. `DRAWERS` uses a straight apostrophe - Severity: Nit
* **Affected Scope:** line 985.
* **Discrepancy Description:** The site uses ’ (U+2019) everywhere, but `Can't miss` uses a straight '.
* **Suggested fix:** Use ’ (U+2019).

### K9-15. Detail D has no link - Severity: Nit
* **Affected Scope:** line 1031.
* **Discrepancy Description:** The table lists detail D's "still, link and caption", but `about.html:194` has no anchor.
* **Suggested fix:** Write "still, alt text and caption".

### K9-16. The site design document's wording differs on line 258 - Severity: Nit
* **Affected Scope:** line 1512.
* **Discrepancy Description:** The site design document says "photographed" at line 179 and "photograph" at line 258.
* **Suggested fix:** Quote both words.

### K9-17. The format of `latest.date` is not stated - Severity: Nit
* **Affected Scope:** lines 1114-1115 and 1282-1284.
* **Discrepancy Description:** `ideas.ts:56` appends `T12:00:00Z` to the date. A full `videoPublishedAt` timestamp would then give an Invalid Date, and the days counter would show NaN.
* **Suggested fix:** Specify the date as `videoPublishedAt.slice(0, 10)`, in UTC.

### K9-18. File 33 asks for a change that is not needed - Severity: Nit
* **Affected Scope:** line 1440.
* **Discrepancy Description:** `audit.mjs:73-75` builds in the same process, so `process.env.FACTS_FIXTURE` already reaches the plugin.
* **Suggested fix:** Say that no change is needed.

### K9-19. Two more "March 2020" are still typed by hand - Severity: Nit
* **Affected Scope:** line 1025.
* **Discrepancy Description:** `index.html:423` and `about.html:86` both state "March 2020" as fixed text.
* **Suggested fix:** Use `{{facts.firstMonth}}` in both, or exempt them in writing.

### K9-20. Steps 4 and 5 both claim the `latest.*` tokens - Severity: Nit
* **Affected Scope:** lines 1207-1215.
* **Suggested fix:** Say which of the two steps owns them.

### K9-21. The carried part's stacking order needs positioning - Severity: Nit
* **Affected Scope:** lines 1386-1387.
* **Discrepancy Description:** `z-index` does nothing on an element without `position`.
* **Suggested fix:** Write `.part.is-carried { position: relative; z-index: 2; background: var(--dark); }`. At z-index 2 the part stays under `.gantry`, which is at 3.

### K9-22. Two of the minutes test cases test nothing distinct - Severity: Nit
* **Affected Scope:** line 1060.
* **Discrepancy Description:** 1309 s and 1310 s both round to 22 minutes. The round-half-up boundary falls between 1289 s and 1290 s.
* **Suggested fix:** Test 1289, 1290 and 1350.

### K9-23. The build-log share card's ready condition never fires - Severity: Nit
* **Affected Scope:** lines 1463-1464.
* **Discrepancy Description:** `#reel` sits below the full-height hero, and `og.py` captures only the 1200x630 first screen. So the wait always runs the full 8 seconds.
* **Suggested fix:** Wait for `document.fonts.status === 'loaded'` instead.

### K9-24. `latest.still` is undefined - Severity: Nit
* **Affected Scope:** line 1032.
* **Discrepancy Description:** The plan does not say whether the token holds a size key or a URL. The two pages use different stills:
  * Home uses `maxresdefault`, at 1280x720 (`index.html:149`);
  * Ideas uses `hqdefault`, at 480x360 (`ideas.html:152`).
* **Suggested fix:** Define the token for each place it is used.

### K9-25. Small inconsistencies - Severity: Nit
* **Discrepancy Description:**
  * Line 905 says "audit at eight sizes" for step 3, but the two extra sizes arrive at step 5.
  * File 1 never specifies two pieces of output:
    * the build log line "facts: 42 videos from YouTube";
    * the thousands separator in "About 640,000 people".

**Claims checked and found correct (summary):**
* **The Vite build:**
  * A Vite plugin is the right choice: `vite.config.ts` has five HTML inputs, and `audit.mjs` calls Vite's `build()` directly.
  * `transformIndexHtml` with `order: 'pre'` runs before `htmlEnvHook`, in both build and dev.
  * The dev and preview servers map `/about` to `about.html`.
* **The pages and stylesheets:**
  * The inline `js` script is on all five pages, and only `page.css` and `about.css` hold `.js` rules.
  * The Google Fonts lines are on all five pages.
  * The 404 page already uses clean links.
  * `script-src 'self'` holds apart from the `js` script.
* **The servo and its menu door:**
  * `mountServo` has exactly four callers, and the cited servo line ranges are right.
  * `data-own-wheel` is honoured at `servo.ts:85`.
  * `lock.ts:103` locks page scrolling while the door is open.
  * The `#top` handler is at `main.ts:68`.
* **Video data, stills and live figures:**
  * Only `main.ts` and `ideas.ts` import `videos.ts`.
  * `thumb()` accepts `maxres`, `sd` and `mq`.
  * `live.ts` has only the two cited callers.
  * After step 4, only `ratchet.ts` calls `fetch`.
  * The camshaft's hand-built still URLs and its "All 42" label are where the plan says.
* **Drawers and sorter:**
  * The drawer counts (10/8/5/2/1/16) add up to 42.
  * The drawer and bin labels match.
  * The sorter reads the bins' `data-family`.
  * `.only-wide` and `.only-narrow` switch at 48em.
* **The token locations** on Home, About, Ideas and Log are correct.
* **CSS:**
  * Every selector in the sketch CSS exists, and so does `--step-head`.
  * `.all__preview img` already has `object-fit: cover`.
* **The content security policy:** its source lists match the site's real origins.
* **The vote endpoint:** `vote.ts` does INCR and EXPIRE as two separate calls, and it returns `String(err)`.
* **Other files:**
  * `vercel.json`'s cron and robots rule are as described.
  * The cited README lines are as described.
  * The texture uses are as described, and `milled-680.jpg` exists.
  * `og.py` can take a fourth card.
  * `audit.mjs` has six sizes, and `audit.yml` runs only by hand.
  * The review items match the table rows.
  * Every path in the licence exclusions exists.

**Not checked by this reviewer:**
* The reviewer ran nothing: not the build, the tests, the audit, nor anything on the host.
* K9-1 and K9-4 rest on CSS arithmetic and on Chrome's `scrollHeight` behaviour.
* K9-12 rests on how the host runs ES modules.

## Style reviewer (`egm-style`)

**Verdict:** approve after changes. There are no Blockers, 6 Major findings and 9 Nits. The prose is dry and free of hype. The problems are:
* precision gaps;
* one word used for two things;
* shorthand that loses detail.

To resolve terms, the reviewer also read lines 25-79, 204-207 and 530-543 of the target. It checked `index.html`, `about.html`, `ideas.html`, `log.html`, `404.html`, `api/channel.ts` and `vercel.json`, and the section headings of the production review.

### S9-1. The About, Ideas and Log entries drop `tabindex="-1"`, and the skip-link check also covers a page that has no `#main` - Severity: Major
* **Affected Scope:** lines 1204-1205, 1227-1231, 1237-1241, 1247-1250, 913, 929 and 933.
* **Discrepancy Description:**
  * File 14 gives `<main>` both `id="main"` and `tabindex="-1"`. Files 15, 16 and 17 shorten this to `<main id="main">`, which has no tabindex.
  * Those same entries have no verbs ("Step 2, fonts.", "clean links"), so a reader cannot tell what is added and what is removed.
  * Line 913 says the check runs "on four pages", and line 933 says "on each page".
  * `404.html` has `<main class="missing" id="missing">`, and file 18 adds no skip link to it.
* **Rationale:**
  * None of the four `<main>` elements has a tabindex today.
  * In Chrome, following `href="#main"` to an element that cannot take focus leaves `document.activeElement` on `body`.
  * Built as written, the step 3 check fails on About, Ideas and Log. It also fails on 404, if "each page" includes it.
* **Suggested rewrite:**
  * Line 1228, and the matching lines in files 16 and 17, should read:
    * "Step 2: remove the three Google font lines."
    * "Step 3, as in file 14: remove the inline script and the servo panel; add `#lockServo` to the door and `data-own-wheel` to `#lockList`; add the skip link as the first element in the body; give `<main>` `id="main" tabindex="-1"`; change the `/about.html`, `/ideas.html` and `/log.html` links to `/about`, `/ideas` and `/log`."
  * Line 933 should read "on Home, About, Ideas and Log", and line 929 should match it.

### S9-2. "Address" means both a visitor's IP address and the site's URL - Severity: Major
* **Affected Scope:** lines 886, 1143, 1311 and 1533-1535.
* **Discrepancy Description:**
  * Line 1311 hashes "address", meaning the client's IP address.
  * Line 1143 says "the site's own address", meaning a URL.
  * Line 886 says "no address stored".
  * The privacy note says "your address" three times.
* **Rationale:**
  * In the security spec, the reader has to guess what is being hashed.
  * In the privacy note, visitors can read "your address" as a postal or email address. That is a privacy claim made in words visitors can misread.
* **Suggested rewrite:**
  * Line 886: "no IP address stored".
  * Line 1143: "no request to the site's own URL".
  * Line 1311: "HMAC-SHA256(store token, client IP address + "|" + UTC date as YYYY-MM-DD)".
  * The privacy note: see S9-3.

### S9-3. The privacy note uses the site's internal vocabulary - Severity: Major
* **Affected Scope:** lines 1531-1536.
* **Discrepancy Description:**
  * "The hoop has shown its homing run", "a still" and "a one-day code made from your address" are the design team's terms. Visitors don't know them.
  * "Still" is defined only in the Terms table, which visitors never see.
  * "Keeps" is vaguer than "stores".
* **Rationale:** This is the only text in the plan that goes to the public, and it makes factual claims about visitor data.
* **Suggested rewrite:** "This site stores three things in your browser: whether sound is on, whether you have already seen the hoop's [plain name for the homing run], and the votes you have cast. To limit each visitor to fifty votes a day, the server stores a code derived from your IP address, never the IP address itself, and deletes the code within 24 hours. Vercel, which hosts the site, and YouTube, when a video thumbnail or the player loads, see your IP address, as every web server does."

### S9-4. The production exit checks hard-code the number 42 - Severity: Major
* **Affected Scope:** lines 938 and 939.
* **Discrepancy Description:** The checks pass only on "facts: 42 videos from YouTube" and on "Every total shows 42".
* **Rationale:**
  * The plan exists so that the totals follow the channel.
  * If a 43rd video comes out before step 4 ships, a correct build fails its own exit check, and someone may "fix" code that works.
* **Suggested rewrite:**
  * Line 938: "`facts: N videos from YouTube` and no error, where N is the number of channel videos that pass the rule on build day (42 when this plan was written)".
  * Line 939: "Every total equals N from the build log; `/api/channel` returns 404".

### S9-5. The test coverage requirement cannot be checked as worded, and it is stated twice - Severity: Major
* **Affected Scope:** lines 1050-1051 and 1546-1547.
* **Discrepancy Description:**
  * The requirement asks for "a case that passes its input and one that rejects bad input".
  * "Passes its input" can mean either "forwards it" or "accepts it".
  * Most exports have no bad input to reject:
    * the formatters;
    * `fixtureFacts`;
    * `isVideo`, which returns a boolean;
    * the constant `DRAWERS`.
* **Rationale:**
  * A reviewer cannot tell whether the test suite meets the requirement.
  * A developer may invent meaningless rejection cases just to satisfy it.
* **Suggested rewrite:**
  * Lines 1050-1051: "Each exported function has at least one case with valid input that checks its output. `validateHand`, `checkFacts`, `loadFacts`, `fetchFacts` and the plugin's token replacement each also have a case with invalid input that checks the error."
  * Lines 1546-1547: "The rule under file 2."

### S9-6. The deliberate-failure procedure sits under the wrong file and does not say which file it edits - Severity: Major
* **Affected Scope:** lines 1126-1132 and 945.
* **Discrepancy Description:**
  * The four steps sit under file 6's "Proposed Changes", but they change nothing in `api/refresh.ts`.
  * Step 1 says "Commit to `main` a hand-kept entry" without naming the file. Line 1494 mentions two hand-kept files.
* **Rationale:**
  * Someone building file 6 reads a test procedure as part of the function.
  * Someone running the test, which is a deliberate commit to `main`, has to guess between `videos.hand.json` and `machines.json`.
* **Suggested rewrite:**
  * Move the four steps into the Verification Plan, under the heading "**Deliberate failure (step 7)**".
  * Step 1: "Commit to `main` an entry for the id `AAAAAAAAAAA` under `videos` in `src/data/videos.hand.json`."
  * Line 945: "(procedure under Verification Plan)".

### S9-7. Seven table rows share the item number "9" - Severity: Nit
* **Affected Scope:** lines 912-918.
* **Discrepancy Description:**
  * In the production review, item 9 is "Smaller things", which has seven bullets.
  * The table repeats "9" seven times without that label, so it looks like a typo.
  * Step 10 matches its results to the items by number.
* **Suggested rewrite:**
  * Number the rows "9a" to "9g".
  * Add one line above the table: "9a-9g are the bullets under item 9, 'Smaller things'."

### S9-8. The name "the second list" does not say what the list holds - Severity: Nit
* **Affected Scope:** lines 895, 954, 1258-1259, 1448 and 1503.
* **Discrepancy Description:**
  * The name describes only the list's position.
  * It is defined only at lines 543 and 1503.
  * Lines 1258-1259 put two different lists in one sentence.
* **Suggested rewrite:**
  * Use "the out-of-scope list" everywhere.
  * Lines 1258-1259: "Its links to three pages are recorded on the out-of-scope list (file 38)."

### S9-9. Loose wording in the step and exit-check tables - Severity: Nit
* **Affected Scope:** lines 889, 890, 893, 942, 948 and 951.
* **Suggested rewrite:**
  * **Line 889.** "Made-up facts elsewhere" does not say where. Write "fixture facts outside production".
  * **Line 890.** "A second look at" is conversational. Write "the step 3 gantry and play-button checks, repeated on the new section".
  * **Lines 893 and 948.** "Simple" in "four simple headers" is a judgment, not a description. Write "four fixed security headers".
  * **Line 893.** "The policy report-only" is missing words. Write "the content security policy in report-only mode, the sweep, then enforcement".
  * **Line 942.** The pass condition "Pass" is circular. Write "A carried part's background is not transparent; the triangle is paper on an ink disc".
  * **Line 951.** "The files in file 9 and file 10" repeats "file". Name the files: `public/icon-32.png`, `public/apple-touch-icon.png`, `LICENSE` and `LICENSE-EXCLUSIONS.md`, with the pass condition "Each exists".

### S9-10. Several "Why" lines are cryptic or inaccurate - Severity: Nit
* **Affected Scope:** lines 1192, 1252, 1277, 1285, 1297, 1426, 1449, 1457 and 1476.
* **Suggested rewrite:**
  * **1192, "a failing rule".** Write "a failing unit test stops a deployment, as a type error does."
  * **1252, "shared chrome".** Write "it carries the same fonts, inline script and menu door as the other pages, states one total, and has no share card of its own."
  * **1277 and 1285, "one writer".** Write "the build is the only source of these figures."
  * **1297, "the owner deleted the endpoint".** The plan deletes the endpoint; the owner decided to delete it. Write "its only endpoint, `/api/channel`, is deleted in file 24, at the owner's decision."
  * **1426, "packages 2 and 4".** The rest of the plan counts steps, not packages. Write "most of steps 3, 5 and 6 is styling."
  * **1449.** Name the fault it refers to.
  * **1457.** Write "the owner chose to run the audit on every push."
  * **1476, "free weight savings".** Name what they are.

### S9-11. Specifics that are left unstated - Severity: Nit
* **Affected Scope:** lines 947, 964-965, 1485, 1124 and 1163.
* **Discrepancy Description:**
  * Line 947 gives 05:00 with no time zone. The host runs crons in UTC.
  * The key's variable name, `YOUTUBE_API_KEY`, never appears in the plan, so "the four secrets" (1485) cannot be checked.
  * Line 1124 does not say what `store` and `hook` mean in the return value.
  * Line 1163 gives a name but not the full copyright line.
* **Suggested rewrite:**
  * Line 947: "05:00 UTC".
  * Lines 964-965: "In production with `YOUTUBE_API_KEY` set".
  * Line 1485: "the four secrets: `YOUTUBE_API_KEY`, `DEPLOY_HOOK_URL`, `CRON_SECRET`, `HEARTBEAT_URL`".
  * Line 1124: state what each flag means. For example, "`store` is true when `totals()` succeeded; `hook` is true when the hook POST returned 2xx".
  * Line 1163: "the line `Copyright (c) 2026 <owner's name>`".

### S9-12. Indirect or wordy phrasing - Severity: Nit
* **Affected Scope:** lines 977-978, 999-1000, 1097, 1107-1108, 1116, 1142, 1177, 1202-1203, 1313-1314, 1325, 1341-1342, 1463-1464, 1472 and 1541-1542.
* **Suggested rewrite:** Each of these needs a short, plain rewrite. Three need more than a word swap:
  * **Line 1116, "the scripts import that module".** Readers can confuse this with the `scripts/` folder. Write "the page modules in `src` import it".
  * **Line 1142, "the store's access code".** It reads like a password. Write "the code that calls the store".
  * **Lines 1541-1542, "set a fixture first".** It reads as if the step were required. Write "To build a fixture variant in PowerShell, first set `$env:FACTS_FIXTURE='new'` or `'worst'`."

### S9-13. List formatting is inconsistent - Severity: Nit
* **Affected Scope:** lines 1330-1333 and 1482-1495.
* **Discrepancy Description:**
  * In entries that span several steps, every bullet starts with "Step N.", except the cache bullet and the policy bullet at 1330-1333.
  * In the README list, the labels mix three forms:
    * bold quoted section names;
    * bold words with a colon;
    * bold phrases without one.
* **Suggested rewrite:**
  * Start lines 1330 and 1331 with "Step 8.".
  * Use one label form throughout lines 1482-1495.

### S9-14. The "Open review items" table cites checks that the exit-check table does not have - Severity: Nit
* **Affected Scope:** lines 906, 908 and 909, against 951-953.
* **Discrepancy Description:**
  * Three items cite checks that are not among the step 9 exit checks:
    * line 906, "the build log's card";
    * line 908, "textures re-encoded";
    * line 909, "the note on four pages".
  * Step 10 records "the check that closed it" for each item, so these three items have no listed check.
* **Suggested rewrite:** Add three step 9 rows:
  * the log card exists, and `log.html` points at it;
  * the four footers show the approved note;
  * the two textures are smaller than before, and the owner saw no difference.

### S9-15. The escaping rule names only titles - Severity: Nit
* **Affected Scope:** line 1012.
* **Discrepancy Description:** The hand-kept `description` and `headline` (1081-1082) are also inserted into HTML, but the rule covers only titles.
* **Suggested rewrite:** "HTML text and attribute escaping for every inserted string: titles, descriptions and headlines."

**The reviewer's risk note:** S9-1 is a real defect, not just wording. Built as specified, the step 3 skip-link check fails on About, Ideas and Log.
