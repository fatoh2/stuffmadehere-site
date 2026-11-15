# Consolidated Review Report

*Line references in this and the stage reports point at the reviewed version of the design, commit 674efcb. The resolution is in `goldfish_review_report.md`.*

**Target:** `docs/designs/production-readiness-design.md` (1319 lines; FeatureRange 1-782, DetailedRange 783-1319)
**Mode:** consolidated report with all review rubrics, run without checkpoints
**Date:** 2026-11-11
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`

## Stage and reviewer status

| Stage | Report | Reviewers | Status | Findings after merging |
| --- | --- | --- | --- | --- |
| 5 Initial zoom out | `zoom_out_report.md` | zoom-out | completed | 0 Blocker, 5 Major, 7 Nit |
| 6 Comprehension | `comprehension_report.md` | comprehension | completed | 0 Blocker, 10 Major, 5 Nit |
| 7 Critic | `critic_report.md` | design, structural, style | all completed | 2 Blocker, 19 Major, 21 Nit |
| 8 Intermediate zoom out | `intermediate_zoom_out_report.md` | zoom-out | completed | 1 Blocker, 6 Major, 3 Nit |
| 9 Implementation readiness | `implementation_readiness_report.md` | readiness, codebase details, style | all completed | 3 Blocker, 22 Major, 14 Nit |

All ten reviewer runs completed on the first attempt. None was retried; none is recorded as not run.

## Verdict

**Not ready to approve or build.** No reviewer argued against the goals, the five fixed decisions or the four-package shape, and the codebase reviewer confirmed every file entry exists or correctly does not. The design fails on three things:

1. **One architecture question is open.** Stage 8 showed that half of Stage 7's design fixes, including its Blocker, only make sense if production builds keep fetching from YouTube. A smaller route exists where they do not (D1 below). That choice has to come before most edits.
2. **The build-to-page contract is unwritten.** No marker or token syntax, no token list, no value rules, and a markup contract that names a selector no script reads while missing the ones they do (A2, A8).
3. **"The owner" reads as Shane** throughout, which misstates who does the work (A1).

Five Blockers stand after merging. Two can be fixed in a line each (A4, A5); two need writing (A1, A2); one depends on D1 (A3).

## Decide first: choices only the owner can make

Each changes what the design says. They are listed in the order the edits depend on them.

### D1. The facts route
* **Raised by:** Z5-1, Z8-1, Z8-3, Z8-4, Z8-10; affects K7-1, K7-3, K7-4, K7-6, K7-8, C6-5.
* **Route as drafted (deploy hook):** the 05:00 job calls a deploy hook; production builds fetch from YouTube. Needs the minimum guard set: the hand-kept floor on `facts.json` plus a production key guard (K7-1), a heartbeat from each successful build and the deliberate failure before the schedule moves (K7-4), the cron-off kill switch (K7-8), the shared store helper (Z5-8), and an honest line 553: no production build is audited for its data (Z8-3). Known costs: pushes fail while YouTube is down; the live site runs ahead of the repository; every daily build is unaudited.
* **Route proposed by Stage 5 and shaped by Stage 8 (commit through GitHub's API):** the 05:00 function fetches, checks and, only when the shown facts change, commits `facts.json` through GitHub's contents API; every build is offline. Facts are stored at the precision the site shows, so "changed" is one text comparison. Removes the deploy hook, the fetch in the build, the refresh script, the key-or-no-key branch and the reported-total guard; every data change becomes an audited push; "before" is the previous commit. Costs (Z8-4): a repository-write token on the host, which can push anything to `main` if leaked (use a fine-grained token, Contents only, path fixed in code); the token's expiry date; dated statistics in public history; the owner's local `main` falls behind on commit days. Reopens owner answers 2-4 and rewords goal 4.
* **Verify before choosing:** that the host deploys a commit pushed through the API with a token; the YouTube API storage policy (K7-42).
* **Steps 1 to 6 are the same under both routes.**

### D2. The content security policy now, or at launch
* **Raised by:** Z8-11; affects K7-11, R9-18, Z5-6, C6-13, goal 9, step 8.
* Before launch the policy protects almost nothing: no visitor input reaches HTML, no third-party script loads, and `X-Frame-Options` already covers framing. It is also the step the design calls riskiest. Deferring it shrinks step 8 to four headers and the cache rule. Keeping it means: replace the inline script with `@media (scripting: ...)` so no hash exists (Safari 17 and later), drop "report-only period", one sweep with the host toolbar off, no report endpoint.

### D3. Keep or delete `/api/channel`
* **Raised by:** Z5-2, Z8-5. Owner answer 7 kept it on the premise that "no other part of the page states" subscribers and views. That premise is false: About's sheet states both, and the plan makes them build tokens, so Home would show live figures while About shows build figures. Re-ask with the corrected premise, or keep it and correct the sentence.

### D4. How the latest-video heading is guaranteed to fit
* **Raised by:** K7-5, Z8-7, R9-11. Either a build failure when a title exceeds the proven envelope (stops the site on a legitimate long title until a headline is written, against CUJ 1's "nobody edited anything"), or a CSS guarantee (`overflow-wrap: anywhere` plus a line clamp) with the size steps and fixture as the visual check, which also removes the longest-word computation.

### D5. How scripts learn the latest video and the total
* **Raised by:** Z5-3. A virtual module `virtual:facts` (as drafted), or attributes the build writes into the page (`data-id`, `data-title`, `<time datetime>`), which is how every existing machine already reads its data. The second removes `virtual:facts`, `src/facts.d.ts` and most of `videos.ts`.

### D6. The desktop still size (optional)
* **Raised by:** K7-10, K7-35, Z8-8, R9-33. Sketch A was approved with the 1280 px still, which needs a stored `still` size, a fallback and possibly deferred loading. The 480 px `hqdefault` with `object-fit: cover` removes all three, at the cost of a softer image at about 750 px.

## Blockers

| Id | Action | From |
| --- | --- | --- |
| A1 | Define "the owner" in the Overview as the site's author, who holds the repository and host accounts; call the channel's owner only "Shane"; "his" at 538 and 690 becomes "Shane's"; line 147 matches line 36. | K7-2, C6-1, design Nit 8 |
| A2 | Write the build-to-page contract: marker blocks only for the repeated lists (ledger rows, drawer bin contents, sorter cards), an attribute-safe token form for single values (not HTML comments, not `%NAME%`), and one table of tokens with model field, format, today's output and the phrases replaced. Cover the value rules: capitalised number words, "since March 2020", "2020-03-04", "October 2026", "355M"/"4.76M", the span in years with its rounding and reference date, views below a million, and every machine-count sentence with its filter (including the About and Ideas footers and each "Six" on Ideas). Tokenise the missed figures: the nameplate's "10", "355", "4.76" and "28", About's "Can't-miss machines 10" and "28 million". The video drum's token fills both `data-odo` and the text. | R9-2, R9-4, R9-5, R9-6, R9-10, C6-4, Z5-4, K7-40 |
| A3 | Close the silent fall-back to stale facts. Under either route: apply the hand-kept floor to `facts.json` on every build, so a build fails when the hand file names an id the facts lack. Under the hook route also: fail a production build with no API key, add "run the refresh script" to CUJ 2, replace the "remove the key" escape. | K7-1, C6-5, Z8-1 |
| A4 | Point every skip link at `<main id="main" tabindex="-1">` on all four pages; three pages' `#top` handlers would otherwise cancel it. | R9-1 |
| A5 | Check the re-encoded textures where they are used: `plate-blue.jpg` on the hero ground; `milled.jpg` on the hero cut and the Ideas table and pantograph plates. The nameplate uses `milled-680.jpg`. | R9-3 |

## Major actions

| Id | Action | From |
| --- | --- | --- |
| A6 | Add a short Risks and Mitigations section (risk, mitigation, check) after D1 is decided. | K7-3, Z8-9 |
| A7 | Alerting: a heartbeat from whatever runs every day (each build under the hook route; `/api/refresh` under the commit route), with a ping on caught failure; drop the GitHub-issue idea; run the deliberate failure before the schedule moves. Write that procedure: where it runs, how the bad input is introduced, how it is reverted. | K7-4, Z8-2, R9-22 |
| A8 | State the markup contract as three rows (`.row` with `data-id`, `data-views`, `.row__title` and the year separators; each drawer bin's children; `.sort__card` with `data-family`), with containers hand-written. Validate the hand files at build: unknown `family`, `page` or `from` fails; define a hand id missing from facts, and one filtered out by the video rule; build the fixture at run time from `facts.json` plus one later video. | K7-7, C6-3, Z5-4, Z5-12, R9-12, Z8-8, Z8-9 |
| A9 | Put the six drawer entries (key, long name, short name) in `build/facts.mjs`, say where each is used, and tokenise the drawer labels and the sorter bin labels. | R9-8, C6-6(c) |
| A10 | Complete file 1's entry: the step-6 row change, `data-still`, and rows keeping `.row__inline` through steps 4 and 5. | R9-9 |
| A11 | Heading per D4: either size values per breakpoint and the cap formula, or the CSS clamp; give the fixture's literal title and word length. | R9-11, K7-5, Z8-7, R9-33 |
| A12 | The fetch pipeline as an ordered list per mode: fetch until `nextPageToken` runs out (no reported-total comparison) or name the total and an offset; the rule as "180 s or shorter is not a video", stream archives decided, hand-filed ids always count; name the date field; make the first real call the first sub-step of step 7. | K7-6, R9-13, K7-34 |
| A13 | Rollback: the host's instant rollback first (verify its reach on the free plan), turning cron off in project settings as the immediate kill switch, "one commit" narrowed to the latest step. | K7-8 |
| A14 | Move `kv()`, `cmd()` and `totals()` into `api/_kv.ts` and import from both functions; no HTTP hop. `/api/refresh` refuses everything when `CRON_SECRET` is unset. | Z5-8, R9-14, R9-23 |
| A15 | Scripts off: hide the door's servo group and sound switch; at most `.ledger` and `.drawer__slot` at full height; correct CUJ 6 and Alternative A, which claim the list is readable. | R9-15, K7-9, Z8-8 |
| A16 | Add `data-own-wheel` to `#lockList`, or the door will not scroll with a mouse wheel; check the open door at 1366x768. | R9-16 |
| A17 | Add 1024x768 and 1920x1080 to the audit's sizes (drop the `--size` option); give the two new checks their selectors, exclusions, measurement and tolerance. | K7-19, Z5-11, C6-8, R9-17 |
| A18 | A step-to-check table with observable results; list the review's open items with goal, step and check (name the heading exactly; goal 1 gets its *Check:* label); define step 10; add the missing goal checks (3, 7, 8, 10). | R9-21, K7-15, C6-7 |
| A19 | Vote: a missing `Origin` returns 403; list the error strings; specify the HMAC-SHA256 input (address, day, time zone); create and increment atomically; call the stored value a one-day pseudonym; keep the store token as the key (owner answer 11). | R9-23, C6-9, K7-17, K7-36 |
| A20 | Write the privacy note's text, name the host among the companies that see addresses, and add an owner sign-off. | R9-24, K7-37 |
| A21 | Remove the clean-URL mapping from the plugin; Vite already serves `/about` locally. | R9-25, Z5-7, C6-11, K7-39 |
| A22 | Drop the README-versus-machine-list check; take the counts out of the README's headings; correct its stale lines (20, 44, 118, 121) and add the new commands. | Z5-5, R9-7, C6-6(a), K7-40, R9-29 |
| A23 | Vocabulary: a glossary limited to terms in the Goals and CUJs, linking the site design document for the rest; one term per thing ("machine" only for the site's machines, "API key" and "menu key" in full, one of still/thumbnail, one name per document). | K7-16, K7-17, K7-18, K7-28, C6-2, C6-12, R9-36 |
| A24 | List the six audit sizes once with dimensions; sign-off is "the six plus 1920x1080"; replace "phones"/"desktop" with em breakpoints; fix the four-or-five sketch count. | K7-19, C6-8, R9-20 |
| A25 | Structure: NFR's three topics become H3s and Additional Resources and Future Improvements become H2s; Overview item 4 says sketch A; Open Questions become questions with who answers and when; replace the subjective claims, including goal 11's "does not read as". | K7-12, K7-13, K7-21, K7-20 |
| A26 | Alternatives: add the D1 route not chosen; one line pointing to the brief for the licence, the sliders and the fonts; one template, with the deciding con as the reason. | K7-14, K7-23, Z8-6 |
| A27 | Correct the page-weight sentence (743-745) for whatever D6 decides. | K7-10, Z8-8 |
| A28 | Apply D2 to goal 9 and step 8; if the policy stays, turn the preview toolbar off for the sweep and say how the preview is made. | K7-11, R9-18, Z5-6, C6-13 |
| A29 | Name the identifiers files share: the carried-part class, the door group's id, the skip target; and how `ideas.ts` gets its start date (per D5). | R9-19 |

## Nits

Grouped; each source report gives lines and wording.

* **Wording and references:** K7-24 (pseudo-headings, CSS in the architecture, solution under The Problem; also Z5-10), K7-25 (links), K7-27 (goal headings), K7-29 (jargon), K7-30 (filler), K7-31 (unnamed references), K7-32 (unmeasured figures, 365 builds), R9-35, R9-37, R9-38, C6-15.
* **Behaviour:** K7-33 (views on upload day, folded into A2), K7-38 (CUJ 1's deltas), K7-41 (the site design document's texture wording), R9-26 (unused URL helpers), R9-27 (`BUILT` figures in `api/channel.ts`), R9-30 and C6-14 (goal 5's check wording), R9-31 (test script and PowerShell syntax), R9-34 (og.py entry, placard and landing slot on phones), R9-39.
* **Licence:** R9-32 (exclude the fixture and the sketch image).
* **Tooling:** R9-28 and Z5-9 (icons without Pillow).
* **CUJs:** K7-26 split CUJ 7 into two journeys; "tunes" becomes "adjusts the servos".

## Recommendations dropped or superseded

| Recommendation | Outcome | Reason |
| --- | --- | --- |
| K7-5 build-fail rule and 100-glyph fixture | Left to D4 | Stage 8: stops the site on a legitimate long title |
| K7-10 load the large still after a row settles | Dropped | Weight is a non-goal; correct the sentence instead (A27) |
| K7-11 report endpoint | Dropped | New tooling, a non-goal, no visitors to report from |
| K7-7 "duplicate id" as a named failure | Dropped | Cannot be detected: `JSON.parse` keeps the last duplicate silently |
| K7-26 a CUJ for package 4 | Dropped | Goal 11's sign-off is already the acceptance check |
| K7-14 three new Alternatives entries | Shrunk to one line | The licence and sliders are fixed decisions; self-hosted fonts are the review's own recommendation |
| C6-4 "every place it is used" column | Dropped | A hand copy of the HTML that would drift; the plugin already fails on unknown tokens |
| C6-6(a) and R9-7, specify the README check | Dropped with Z5-5 | Makes prose part of the deploy gate |
| C6-11, K7-39, Z5-7 dev URL mapping | Moot | Vite already does it |
| Z5-1 alert by opening a GitHub issue | Dropped | GitHub does not notify people of their own activity (Z8-2, unverified) |
| K7-36 a separate secret for the HMAC | Not taken | Owner answer 11; only the wording changes |
| K7-1 production key guard | Hook route only | Wrong under the commit route, where builds must not need the key |

## Facts checked by the Elephant

* Vite 6.4.5 rewrites `/about` to `/about.html` in dev and preview (`node_modules/vite/dist/node/chunks/dep-CkSfqg8D.js`, about line 35213).
* `drawers.ts` reads `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin`, `.drawers__head`, never `.drawer__part`; `gimbal.ts` reads `.gimbal__ring`, `__frame`, `__play`, `__tilt`; `camshaft.ts` reads `.row`, `.row__title`, `.ledger__roll`.
* `main.ts`, `about.ts` and `ideas.ts` cancel every `#top` link; `log.ts` does not; `#top` is each hero `<header>`.
* `.plate` and `.tag` use `milled-680.jpg`; `milled.jpg` feeds the hero cut and the Ideas plates.
* `servo.ts` cancels wheel events outside `[data-own-wheel]`, which only `#ledger` and `#projectorCanvas` carry.

## Platform claims to verify before relying on them

All come from reviewers' knowledge of the platforms, not from this repository.

* The host applies environment-variable changes only to new deployments (K7-8).
* Instant rollback on the free plan reaches only the previous production deployment (K7-8).
* Preview deployments inject a toolbar that a strict policy blocks, and previews are login-protected by default (K7-11, R9-18).
* `VERCEL_URL` sits behind deployment protection (R9-14).
* The host deploys a commit pushed through GitHub's contents API with a token (Z5-1, Z8-10).
* GitHub sends no notification for activity by the token's owner (Z8-2).
* Whether fine-grained tokens must expire (Z8-4).
* The YouTube uploads list's reported total can differ from the items returned (K7-6, R9-13).
* The YouTube API Services policies on storing API data (K7-42).
* A missing 1280 px still returns a 120x90 placeholder, not an error (K7-35).

## Traceability matrix

| Action | Raw findings |
| --- | --- |
| D1 | Z5-1, Z8-1, Z8-3, Z8-4, Z8-10 |
| D2 | Z8-11, Z5-6, C6-13, K7-11, R9-18 |
| D3 | Z5-2, Z8-5 |
| D4 | K7-5, Z8-7, R9-11 |
| D5 | Z5-3 |
| D6 | K7-10, K7-35, Z8-8, R9-33 |
| A1 | K7-2, C6-1 |
| A2 | R9-2, R9-4, R9-5, R9-6, R9-10, C6-4, Z5-4, K7-33, K7-40 |
| A3 | K7-1, C6-5, Z8-1 |
| A4 | R9-1 |
| A5 | R9-3 |
| A6 | K7-3, Z8-9 |
| A7 | K7-4, Z8-2, R9-22 |
| A8 | K7-7, C6-3, Z5-4, Z5-12, R9-12, Z8-8, Z8-9 |
| A9 | R9-8, C6-6 |
| A10 | R9-9 |
| A11 | R9-11, K7-5, Z8-7, R9-33 |
| A12 | K7-6, R9-13, K7-34 |
| A13 | K7-8 |
| A14 | Z5-8, R9-14, R9-23 |
| A15 | R9-15, K7-9, Z8-8 |
| A16 | R9-16 |
| A17 | K7-19, Z5-11, C6-8, R9-17 |
| A18 | R9-21, K7-15, C6-7 |
| A19 | R9-23, C6-9, K7-17, K7-36 |
| A20 | R9-24, K7-37 |
| A21 | R9-25, Z5-7, C6-11, K7-39 |
| A22 | Z5-5, R9-7, C6-6, K7-40, R9-29 |
| A23 | K7-16, K7-17, K7-18, K7-28, C6-2, C6-12, R9-36 |
| A24 | K7-19, C6-8, R9-20 |
| A25 | K7-12, K7-13, K7-20, K7-21 |
| A26 | K7-14, K7-23, Z8-6 |
| A27 | K7-10, Z8-8 |
| A28 | K7-11, R9-18, Z5-6, C6-13 |
| A29 | R9-19 |
| Nits | K7-24 to K7-27, K7-29 to K7-32, K7-38, K7-41, R9-26 to R9-28, R9-30 to R9-32, R9-34 to R9-39, Z5-9, Z5-10, C6-14, C6-15 |

## Owner decisions (2026-11-15)

| Decision | Chosen | Consequence for the design |
| --- | --- | --- |
| D1 Facts route | **Deploy hook, no YouTube data in the repository** (a third route, raised after the review) | Production fetches fresh at every build; builds outside production use a made-up fixture generated from the hand-kept file; nothing from the YouTube API is committed. A production build without the API key fails. Chosen with YouTube's developer policies in view: section III.E.4.b says a client "must not store statistics retrieved as Non-Authorized Data for more than 30 days", and III.E.4.d limits other non-authorized data to 30 calendar days. A committed snapshot would breach that unless refreshed, and a public history keeps every past copy, which counts against the commit route. |
| D2 Security policy | **Now** | The inline script is replaced by `@media (scripting: ...)`, so no hash exists; one sweep with the host toolbar off; then enforced. |
| D3 `/api/channel` | **Delete it** | Every figure comes from the daily build; `api/channel.ts` and `src/lib/live.ts` go; no YouTube call at run time. |
| D4 Long titles | **Let the layout absorb it** | The heading wraps anywhere and is clamped to a set number of lines; size steps by length; a worst-case fixture title as the visual check; no build failure, no longest-word computation. |
| D5 Script data | **Build-time module** (`virtual:facts`, as drafted) | Z5-3 is not taken; the decision and its reason go into Alternatives. |
| D6 Preview picture | **1280 px, as sketched** | The build records which still size exists per video and falls back; the extra download while scrolling is accepted and stated. |

The scheduled keep-alive was confirmed in the host's request log: `/api/vote` answered 200 at 05:00 UTC on 11, 12, 13, 14 and 15 November.

