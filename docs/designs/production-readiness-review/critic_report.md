# Goldfish Review Report: Stage 7, Critic Review

**Target:** `docs/designs/production-readiness-design.md` (lines 1-782, FeatureRange)
**Standards:** `egm-design` and `egm-structural` against `feature-spec-standard.md`; `egm-style` against its own persona rules
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`

## Reviewer Status

| Reviewer | Status | Verdict |
| --- | --- | --- |
| `egm-design` | completed | Not ready: 1 Blocker, 9 Major, 12 Nit |
| `egm-structural` | completed | Revise: 0 Blocker, 6 Major, 8 Nit |
| `egm-style` | completed | Revise: 1 Blocker, 6 Major, 9 Nit |

After merging duplicates: **2 Blockers, 19 Major, 21 Nits.** Where reviewers gave the same issue different severities, the highest is used and each lens's rating is shown. Two reviewers noticed the untracked Stage 5 and 6 reports in a repository search; both state they did not read them and that their findings rest on the target and source files.

## Prioritized Findings (Blockers -> Major -> Nits)

### K7-1. A production build can silently fall back to stale committed facts - Severity: Blocker
* **Reviewer Lens:** `egm-design` (Blocker)
* **Affected Scope:** Lines 49-51, 105-109 (Goal 4), 215-221 (CUJ 2), 239-244 (CUJ 5), 287-291, 401-403, 612-621 (Alternative D), 757-759 (rollback).
* **Discrepancy Description:** `facts.json` falls behind production by design; the refresh script runs only when the owner runs it, and CUJ 2 does not include it. Any production build without `YOUTUBE_API_KEY` passes and ships the old snapshot (older list, counts and latest video) with no guard and no notice: a removed, renamed or wrongly scoped variable, or the remedy the design itself prescribes at 757-759. Alternative D lists "a fall back to the committed facts is caught" as a pro, so the chosen design does not catch it, yet the rejection text admits only the entry-less-video gap. Also unspecified: what a no-key build does when the hand-kept file names an id `facts.json` lacks, the normal state of the CI audit right after CUJ 2.
* **Rationale & Recommendation:** Fail the build when `VERCEL_ENV=production` and the key is missing. Apply the hand-kept floor to `facts.json` too, so a no-key build fails on an id the snapshot lacks; that forces a refresh at CUJ 2 and lets CI catch drift. Add "run the refresh script" to CUJ 2. Replace the "remove the key" escape with the host's instant rollback, or an explicit, loudly logged offline override.

### K7-2. "The owner" is never defined, and readers will take it to mean Shane - Severity: Blocker
* **Reviewer Lens:** `egm-style` (Blocker), `egm-design` (Nit 8); also Stage 6 C6-1 (Major)
* **Affected Scope:** Lines 14 and 36 against about forty uses of "the owner" (33, 98, 107-108, 145, 147, 179-185, 197, 215-235, 278, 292, 299, 337, 381, 393-403, 478-481, 536-552, 569, 596-702, 764, 778); "his" meaning Shane at 538 and 690.
* **Discrepancy Description:** The only role defined is "the channel's owner, Shane Wighton", so every later "the owner" reads as Shane. But "the owner" chose sketch A, edits the hand file, creates the deploy hook and gets failure emails, none of which Shane can do; he has not seen the site. Line 36 ("until Shane has seen it") and line 147 ("until the owner lifts it") merge the two people. Lines 536-538 use "the owner" and "his videos" for two people in one paragraph.
* **Rationale & Recommendation:** Define the role at first use in the Overview (the site's author, who holds the repository and host accounts). Call the channel's owner only "Shane". Change "his" at 538 and 690 to "Shane's".

### K7-3. There is no Risks & Mitigations section - Severity: Major
* **Reviewer Lens:** `egm-design` (M6), `egm-structural` (1)
* **Affected Scope:** Whole document; risks scattered at 185-188, 396-403, 552-555, 619-621, 742, 747-759.
* **Discrepancy Description:** The standard requires failure modes, security implications and limits with their mitigations. The risks are present but scattered, and several have no mitigation: an entry-less new video can vanish; daily rebuilds are unaudited; the failure email is assumed; the cron has never been seen to fire; pushes fail while YouTube is down; the live site runs ahead of the repository; nothing checks the host's free-plan build allowance against a daily build.
* **Rationale & Recommendation:** Add an H2 with a table (risk, trigger, impact, mitigation, the check that proves it, who decides). Fold in K7-1 and K7-4 to K7-8, and point to it from the scattered places.

### K7-4. Failure alerting is an unverified assumption, has no fallback, and is proven last - Severity: Major
* **Reviewer Lens:** `egm-design` (M1)
* **Affected Scope:** 105-109, 185-186, 228-229, 379-381, 552-555, 559-561.
* **Discrepancy Description:** Goal 4 and CUJs 3 and 4 depend on "the host tells the owner", and the daily rebuilds are not audited. If the host does not email for hook-started builds, failures are silent and the site freezes at the last good version, the original stale-facts problem with nobody aware. The order proves the email last, after the schedule already points at `/api/refresh`. The cron has never been seen to fire. No other alerting path is weighed.
* **Rationale & Recommendation:** Run the deliberate failure before switching the schedule, as that step's exit gate. Name a fallback now; the reviewer's cheapest candidate covers both "build failed" and "cron stopped": each successful production build pings an external heartbeat monitor that emails when no ping arrives for about 30 hours.

### K7-5. The latest-video heading is proven against past titles, and the path that publishes new ones is never audited - Severity: Major
* **Reviewer Lens:** `egm-design` (M2)
* **Affected Scope:** 114-117 (Goal 6), 210-213 (CUJ 1), 346-353, 548-555.
* **Discrepancy Description:** The fixture is the longest past title (about 67 characters); YouTube allows 100, and titles change after upload. Character count stands in for width, but capitals vary widely (W against I). Above 40 characters the small size has no limit on line count, and the section clips overflow (`page.css:197`). The fault this guards against has already happened once with the audit passing. CUJ 1's "the heading fits" is stated, not checked, on the daily path.
* **Rationale & Recommendation:** Use a fixture at the input limit (100 wide glyphs plus a long unbroken word). Make the build enforce the proven envelope: fail when the heading exceeds the tested length or longest-word length, so the owner supplies a headline through CUJ 2, or clamp the lines.

### K7-6. The "pages add up to the total YouTube reports" guard is undefined and may trip permanently - Severity: Major
* **Reviewer Lens:** `egm-design` (M3)
* **Affected Scope:** 316-319, 302-305, 182-184.
* **Discrepancy Description:** Which total is unstated: the playlist's `pageInfo.totalResults` or the channel's `statistics.videoCount`, which `api/channel.ts:51` uses today. Neither is guaranteed to equal the number of public items returned once private, unlisted or removed uploads, Shorts or upcoming premieres exist, and the channel already has a removed upload. The guard runs on every production build, so a standing mismatch blocks all deploys and leaves only key removal, which leads into K7-1. The planned real call checks the three-minute rule, not this comparison.
* **Rationale & Recommendation:** Name the total and verify it on the real call; or drop the count check for "follow `nextPageToken` until absent" plus the floor; or let the hand file record an acknowledged offset.

### K7-7. The markup contract is misstated, and the hand-kept file is never validated - Severity: Major
* **Reviewer Lens:** `egm-design` (M4), `egm-structural` (3); also Stage 5 Z5-4 and Z5-12, Stage 6 C6-3
* **Affected Scope:** 292-295, 320-322, 331-337, 339-342.
* **Discrepancy Description:** The contract lists `.drawer__part`, which no script reads (it appears only in `page.css:530`). It omits what the scripts require: `drawers.ts:21-25` asserts `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin` and reads `.drawers__head`; `camshaft.ts:49-56` needs `.ledger__roll`, `.row__title` and anchor rows (it calls `.click()` at line 288); the sorter needs `.sort__bin[data-family]` and `.sort__count`; `odometer.ts:51-62` fixes the drum's digit count from the static text, and `set()` ignores a figure with a different digit count (line 124); `gimbal.ts` asserts `.gimbal__ring`, `__frame`, `__play`, `__tilt` inside `#now`. Marker-block boundaries are unspecified; a block that drops an asserted element throws and stops every later mount in `main.ts`. The one-name table gives display names but not the key vocabulary. `sorter.ts:50-51` sends an unknown family to bin 0, "Can't miss", silently; the guard validates YouTube data only.
* **Rationale & Recommendation:** For each marker block, state which element it replaces and the selectors and attributes it must emit, and which stay hand-written. Put the `data-family` keys in the one-name table. Validate the hand file at build: unknown drawer key, duplicate id, an id both filed and ignored, each a named failure.

### K7-8. The rollback and kill-switch claims are inaccurate for this host - Severity: Major
* **Reviewer Lens:** `egm-design` (M5)
* **Affected Scope:** 747-759.
* **Discrepancy Description:** "At once by clearing `DEPLOY_HOOK_URL`" does not hold: the host applies environment changes only to new deployments, so the running function keeps the old value. "Undone by reverting one commit" needs a successful build, and after step 7 every production build calls YouTube, so a revert cannot ship during an outage or a guard trip except through key removal (K7-1). The host's instant rollback, which needs no build, is not mentioned; on the free plan it may reach only the previous production deployment, which a daily rebuild replaces within a day (the reviewer asks for this to be verified). Steps 4 to 7 build on each other, so an earlier one cannot be reverted alone.
* **Rationale & Recommendation:** Make instant rollback the primary rollback, noting it pauses promotion of later builds. Use deleting the hook in the dashboard, or disabling cron jobs in project settings, as the immediate kill switch. Narrow "one commit" to the most recent step.

### K7-9. With scripts off, the video list is in the page but mostly invisible - Severity: Major
* **Reviewer Lens:** `egm-design` (M7)
* **Affected Scope:** 118-124 (Goal 7), 246-252 (CUJ 6), 411-415, 576-583.
* **Discrepancy Description:** Home's ledger is a fixed-height clipped window moved only by script (`page.css:239-240`); drawer contents sit in zero-height slots (`page.css:528`). Home's only scripts-off rules are for the menu (`page.css:403-407`). About's sorter has scripts-off rules, but its cards show thumbnails with empty alt text and keep the title in `aria-label`. A sighted visitor with scripts off reads about eight titles, which weakens CUJ 6 and Alternative A's rejection ("with scripts off the list is absent").
* **Rationale & Recommendation:** Scripts-off styles for `.ledger` (scrollable or full height) and `.drawer__slot` (height auto); make "every title readable" part of Goal 7's screenshot check.

### K7-10. "Nothing else changes page weight" contradicts the 1280 px desktop stills - Severity: Major
* **Reviewer Lens:** `egm-design` (M8)
* **Affected Scope:** 743-745 against 495-496.
* **Discrepancy Description:** The camshaft swaps the preview on every row change (`camshaft.ts:228-237`); today it is the 320 px image (about 15-25 kB). At 1280 px (often 100-250 kB) a full scroll through 42 rows multiplies desktop weight. The reviewer's estimate, not a measurement; the review measured Home at 1.8 MB after a full scroll.
* **Rationale & Recommendation:** Load the large still only after a row settles, keeping the small one while the list moves; or measure, state a budget and correct the line.

### K7-11. The content-security-policy gate is weaker than stated - Severity: Major
* **Reviewer Lens:** `egm-design` (M9)
* **Affected Scope:** 131-137 (Goal 9), 450-458, 754-756.
* **Discrepancy Description:** No report endpoint is specified and the site has almost no visitors, so the "report-only period" is one hand sweep watching a console. The sweep runs on a preview, where the host injects its toolbar for signed-in viewers and previews are login-protected by default, so it will show violations production never has, or run in conditions unlike production. The browser is unnamed; the review's "not checked" list (Safari, Firefox, real phones) is outside Goal 1, so WebKit-only paths such as the iOS tilt permission flow (`gimbal.ts:96-117`) are never exercised under the enforced policy.
* **Rationale & Recommendation:** Name the sweep's browsers including WebKit; turn off the toolbar for the sweep or allow it on previews only; add a report endpoint or drop "period".

### K7-12. The headings under Non-Functional Requirements are nested the wrong way round - Severity: Major
* **Reviewer Lens:** `egm-structural` (2), `egm-style` (Nit 15)
* **Affected Scope:** 721-779.
* **Discrepancy Description:** "Additional Resources" (761) and "Future Improvements" (770) are H3s under Non-Functional Requirements but are not about it, while its real subsections (security and privacy, performance and cost, rollout and rollback) are bold paragraphs. The horizontal rule at 719 makes the section look like an appendix.
* **Rationale & Recommendation:** Make 761 and 770 H2s and the three lead-ins H3s.

### K7-13. Overview item 4 is out of date - Severity: Major
* **Reviewer Lens:** `egm-structural` (4)
* **Affected Scope:** 32-34 against 144-146, 197-198, 481, 674-676.
* **Discrepancy Description:** The Overview says the desktop composition is either redesigned from an approved sketch or deferred; everywhere else sketch A is chosen and deferral rejected.
* **Rationale & Recommendation:** "Redesigned to the owner-approved sketch A."

### K7-14. Alternatives cover packages 1 and 4 but almost nothing in packages 2 and 3 - Severity: Major
* **Reviewer Lens:** `egm-structural` (5)
* **Affected Scope:** 405-470 against 565-717.
* **Discrepancy Description:** The review listed the licence as an owner decision (all rights reserved or an open licence); MIT is chosen with no alternative recorded. The brief asked whether the sliders move into the door or go; only "move" appears. Self-hosted typefaces are chosen without weighing system fonts or keeping Google with preconnect.
* **Rationale & Recommendation:** Short alternative entries for at least the licence and the sliders.

### K7-15. Goal 1, the "done" gate, points at structure the review does not have - Severity: Major
* **Reviewer Lens:** `egm-structural` (6); also Stage 6 C6-7
* **Affected Scope:** 88-91.
* **Discrepancy Description:** "Every bullet under the review's 'Open' heading", but the heading is "Open, in order of weight", nine numbered items of which only item 9 has bullets. Read literally, the set to close is ambiguous: seven items or fifteen. Goal 1 also lacks the "*Check:*" label every other goal has.
* **Rationale & Recommendation:** Name the heading exactly and say "each numbered item 1-8 and each bullet of item 9", or list them with goal, step and closing check.

### K7-16. "Machine" has three meanings - Severity: Major
* **Reviewer Lens:** `egm-style` (2); also Stage 6 C6-12
* **Affected Scope:** Simulated machines (12, 131, 169, 177, 199, 279, 331, 439, 483, 536-540, 687); the automated refresh (77, 98-99, 287); a computer (241).
* **Discrepancy Description:** "The machine's file" (287, `facts.json`) and "the machine list" (177, `machines.json`) are nearly the same phrase for different files. Goal 3's "The machine may change facts" can be read as being about the site's machines.
* **Rationale & Recommendation:** Keep "machine" for the simulated machines; "the YouTube-sourced file"; "The build may change facts"; "a developer's computer".

### K7-17. "Key" has four meanings, three in one security sentence, and the hashing method is not named - Severity: Major
* **Reviewer Lens:** `egm-style` (3)
* **Affected Scope:** Menu key (47, 116, 350, 414); API key (105-758); store record name (61, 129, 431, 433); the secret for the one-way code (432, 651).
* **Discrepancy Description:** Lines 431-433 use three meanings in two sentences. "Keyed one-way code" paraphrases a standard method (presumably HMAC), which a security reviewer cannot check.
* **Rationale & Recommendation:** "Record name" for the store entry; always "API key" and "menu key"; name the method and hash function ("an HMAC-SHA256 of the address and date, keyed with ...").

### K7-18. The site's own vocabulary is used without definitions - Severity: Major
* **Reviewer Lens:** `egm-style` (4); also Stage 6 C6-2
* **Affected Scope:** First uses: nameplate 42, menu key 47, placard and landing slot 72, ledger/drawers/sorter cards 92, sound tab/servo sliders/menu door 118-120, still 100, the plate 136, camshaft 335 and 488, Fire button 357, video drum 361, paper/ink grounds 412-413, pin cylinder 414, gantry 422, lifted video and launcher 474-475, fixed lock 502 and 540, flying card 530.
* **Discrepancy Description:** Packages 2 and 4, CUJ 8 and Goals 2, 7 and 11 are written almost entirely in these terms; line 422, "A part in the air is solid", is unreadable without knowing what the gantry carries. "Still" and "thumbnail" name the same image.
* **Rationale & Recommendation:** A glossary after the Overview, one line per term with its section; or point to the site design document's sections. One of "still" or "thumbnail" throughout.

### K7-19. Screen-size sets are referred to but never listed, and one count contradicts its list - Severity: Major
* **Reviewer Lens:** `egm-style` (5), `egm-structural` (Nit 7), `egm-design` (Nit 6); also Stage 5 Z5-11, Stage 6 C6-8
* **Affected Scope:** 115-116, 123, 143, 146, 478-479, 484-485 against 500.
* **Discrepancy Description:** The six audit sizes are the pass/fail basis for Goals 6 and 7 but are never listed (they are 375x667, 390x844, 430x932, 768x1024, 1366x768, 1440x900 in `scripts/audit.mjs:32-37`). The seven sign-off sizes are those six plus 1920 wide, left for the reader to work out. Lines 484-485 give the sketch at four widths; line 500 says five sizes. Neither 1024x768 (the 64em breakpoint) nor 1920x1080 is in the audit.
* **Rationale & Recommendation:** List the six once with dimensions; define sign-off as "the six plus 1920x1080"; add 1024x768 and 1920x1080 to `SIZES`; fix the four-or-five count.

### K7-20. Subjective and superlative claims, one in a pass/fail criterion - Severity: Major
* **Reviewer Lens:** `egm-style` (6)
* **Affected Scope:** 49-50 ("the worst mistake it can make"); 71 ("weaker than the rest"); 72-74 ("reads as an empty grey box", "float in an empty field"); 144-145 (Goal 11, "does not read as an empty box").
* **Discrepancy Description:** The superlative is the stated reason for the largest package and cannot be verified; "weaker" has no measure; Goal 11 tests an impression, while section 4 (477) states the same requirement objectively.
* **Rationale & Recommendation:** State the consequence as fact; replace 71-74 with the measurable defects; in Goal 11 use line 477's wording or "the landing slot always shows the lifted video's still".

### K7-21. The Open Questions are not questions and do not say who answers them or when - Severity: Major
* **Reviewer Lens:** `egm-style` (7), `egm-structural` (Nit 10)
* **Affected Scope:** 177-188, 190-200.
* **Discrepancy Description:** 180-181 states facts and asks nothing (the question surfaces only in Future Improvements); 177-179 is a planned step; 183-184's "The count matches today" does not say which count; 187-188 does not say what outcome is in doubt. The "Settled while drafting" list repeats the Decisions.
* **Rationale & Recommendation:** Each item as a question, with who answers and what event closes it. Remove the settled list or point to Decisions.

### Nits

| Id | Lens | Lines | Issue and recommendation |
| --- | --- | --- | --- |
| K7-22 | structural 7 | 80-82, 556-563, 666-667, 795, 798 | "The policy last" disagrees with the order, where it is step 8 of 10; order step 6 omits desktop sketch A, and the order never mentions the audit on every push. Align them. |
| K7-23 | structural 8, style 12, design Nit 7 | 568-569, 596-702 | Alternatives switch template after G; "Reason for Rejection" in B, C, I, J, K, L is "the owner chose" with the real reason in Cons; M is "settled without a gate" though the intro says all were put to the owner. One template, the deciding con as the reason, the decision-maker recorded once. Alternative B's "the API key in a second place" also applies to the chosen refresh script. |
| K7-24 | structural 11, style 11; Stage 5 Z5-10 | 76-82, 285-401, 504-528 | Section 1 uses bold lead-ins as pseudo-headings; the CSS block belongs with the implementation plan; "The proposed answer, in one paragraph" is solution text under The Problem. Use H4s; move the CSS; give 76-82 its own heading. |
| K7-25 | structural 13 | 18, 20, 484, 568, 763-768 | References are code-formatted paths, not links. Use relative Markdown links, at least in Additional Resources. |
| K7-26 | structural 14, style 15 | 254-263 | Package 4 has no CUJ; CUJ 7 has two independent actors in one "When"; "tunes" is unexplained. Add a CUJ; split CUJ 7; "adjusts the servos". |
| K7-27 | style 8 | 29, 58, 110, 125, 131, 133, 142, 445 | Goal headings appeal to unnamed standards or claim more than their checks ("handled properly", "standard protections", "right at every size"; goal 5's heading wider than its body); "simple headers" never named. Make each heading its criterion; name the headers. |
| K7-28 | style 9; Stage 6 C6-12 | 17-20, 52, 88, 164, 167, 193, 326, 336, 563-589, 675, 732, 767 | "The review" means three things; the brief is first "a plan"; "the design document" means the site's; pairs used interchangeably (bad/unusable answer, package/part, someone else's/third-party input). Name each once. |
| K7-29 | style 10 | 11, 27, 54, 65, 68, 98, 101, 297, 403, 405, 422, 567, 615, 705, 764, 775 | Jargon and metaphor: "Chrome" as a package name in a web project, "lean on scripts", "pay a redirect", "the floor", "a part in the air is solid", "six-lens", "without a gate", "can be lived with", "a fall back". Literal wording. |
| K7-30 | style 11 | 23, 76, 148, 278-281, 290, 327, 337, 396-397, 459, 478-480, 541, 692, 716-717 | Filler and process narration; "nothing new, nothing happens" quoted with no source and redefined; repeated size list. Cut; see the reviewer's rewrites. |
| K7-31 | style 13 | 298, 329, 341, 348-349, 366, 411 | References to things never named: "fewer videos than before", "the two labels typed in TypeScript", the resulting drawer names, the three size values, what the schedule calls today, "the rule that already detects it". Name them. |
| K7-32 | style 14 | 13, 164, 398, 742 | "Close to no visitors" unmeasured; "rates the pages healthy" by an unnamed measure; one build a day is 365, not "about 360" (398 counts unchanged builds, a different number). |
| K7-33 | design Nit 1 | 354-356 | Views rounded to a decimal of a million print "0.0 million" on upload day. Use thousands below a million, or omit under a threshold. |
| K7-34 | design Nit 2 | 302-305 | Shorts can now run to 3:00, so "shorter than three minutes" admits a 180-second Short; finished live streams unaddressed. "180 s or shorter"; treat stream archives explicitly. |
| K7-35 | design Nit 3 | 287-291, 333, 495-496, 679-680 | When the 1280 px still is missing, YouTube serves a 120x90 placeholder, so the fallback must come from API data and be stored for no-key builds (the `still` field exists only in the implementation plan). Sketch B's con about small stills also applies to sketch A's 320 px fallback at about 750 px. |
| K7-36 | design Nit 4 | 431-436, 651-653 | Whoever reads the hashed keys holds the store token, and IPv4 is small enough to enumerate, so "cannot be read back" is overstated and Alternative H's reason fails; use a separate secret or call it a one-day pseudonym. "Origin is this site" refuses votes on preview hosts and is forgeable by non-browser clients; compare with the request's host and call it CSRF protection. (Stage 6 C6-9 adds the missing-`Origin` case.) |
| K7-37 | design Nit 5 | 127-128, 459-461 | Goal 8 promises to name every company that sees a visitor's address; the note omits the host. |
| K7-38 | design Nit 9 | 211-212 | CUJ 1 "every count is one higher" is wrong: only the total and the "Everything else" count change. State the exact deltas. |
| K7-39 | design Nit 10; Stage 5 Z5-7, Stage 6 C6-11 | 418-420, 556-559 | Clean links (step 3) rely on the plugin's dev mapping, which arrives at step 4. |
| K7-40 | design Nit 11 | 322-325 | Static figures outside the tokens: About's title block (355M, 4.76M), the "28 million views" caption, the nameplate's static subscriber and view figures; since `odometer.set` ignores a change in digit count, the static figure matters. The README states "42" four times, against Goal 2; Goal 10's README check would fail at the next upload. Make them tokens or defer in writing; take totals out of the README; say where the README check runs. |
| K7-41 | design Nit 12 | 192-194 | The site design document itself says "photographed" (its lines 179, 258) and records two generated textures, not three (`milled-680.jpg` looks like a resize). Correct both. |
| K7-42 | design Nit 12 | 287-291 | Unverified: the YouTube API Services developer policies on storing and refreshing API data may conflict with a `facts.json` committed to a public repository and refreshed only on request. Treat as an open question. |

## Elephant note: facts checked during the review

* **K7-39 is moot.** Vite 6.4.5's `htmlFallbackMiddleware` already rewrites `/about` to `/about.html` in the dev and preview servers (`node_modules/vite/dist/node/chunks/dep-CkSfqg8D.js`, lines 35213-35219), confirmed in the source. Clean links work locally at step 3 without any plugin mapping.
* **K7-7's selector claims hold.** `drawers.ts` reads `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin`, `.drawers__head` and never `.drawer__part`; `gimbal.ts` reads `.gimbal__ring`, `.gimbal__frame`, `.gimbal__play`, `.gimbal__tilt`; `camshaft.ts` reads `.row`, `.row__title`, `.ledger__roll`.
* **Not checked here:** the host's behaviour claimed in K7-8 and K7-11 (environment variables on running functions, instant-rollback reach on the free plan, toolbar on previews), the YouTube count semantics in K7-6, and the API storage policy in K7-42. Each reviewer flagged these as from platform knowledge.
