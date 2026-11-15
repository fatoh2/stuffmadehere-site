# Comprehension Report: Stage 6, Comprehension Test

**Target:** `docs/designs/production-readiness-design.md`, FeatureRange lines 1-782 and DetailedRange lines 783-1319
**Standard:** none (self-containment test)
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts`, `odometer.ts`

| Reviewer | Status |
| --- | --- |
| `egm-comprehension` | completed |

The reviewer read the persona, the whole target and the four supplied files. In three places the document's own text was not enough, and it read `index.html` and `about.html`; each place is named in its finding. It did not read the review file or the brief.

## What this proposes

The plan makes the Stuff Made Here fan site fit to be called production without launching it. That site has four pages and a 404, and each section is an animated "machine". The plan does not lift `noindex` and does not change the address.

The core change is about video facts:
- They move into a machine-written `src/data/facts.json`, a hand-kept `src/data/videos.hand.json` and a hand-kept `src/data/machines.json`.
- A Vite plugin fills marker blocks and tokens in the HTML at build time. When a YouTube key is present it fetches from YouTube. On a bad answer it fails the build, so the last good deploy stays live.
- A 05:00 UTC cron calls a new `/api/refresh`. That function reads the vote store to keep it alive, then fires a deploy hook.
- `/api/channel` shrinks to subscribers and total views.

Around that core there are three more packages:
- **Chrome:** the right-edge tabs go, the servo sliders move into the menu door, and the plan adds scripts-off navigation, a skip link, clean links, 44 px footer links, a solid gantry part and a new play button.
- **Setup:** the vote rate-limit key becomes an HMAC with a guaranteed expiry plus an origin check. Fonts are served from the site, `/assets/` is cached, simple headers are added, a hash-based CSP runs report-only and is then enforced, and the site gains a privacy note, icons, share cards and an MIT licence with exclusions.
- **"All videos":** a phone fix and the desktop sketch A.

"Done" means each open review item is closed by a named check or deferred in writing. The work runs as ten ordered steps, each its own commit and deploy. The reviewer read "the owner" as the site's maintainer, not Shane; see finding C6-1.

## How the existing system works, per this document

It is a static multi-page Vite site on Vercel. The only header beyond the host's own is `noindex`.

The video list is typed by hand in four places: `src/data/videos.ts`, the Home ledger rows and six drawers, and the About sorter cards. About twenty sentences also state the total by hand. At run time `/api/channel` returns subscribers, views, the video count and the latest video. Scripts then overwrite the nameplate's video drum and the Ideas days-since counter, which is how the page came to contradict itself.

Votes on Ideas go to `/api/vote`, which uses a key-value store. Each day's rate-limit key contains the voter's IP and may never expire. An existing 05:00 UTC cron calls `/api/vote` to keep that store active.

Fonts load from Google, every static file revalidates, and a servo-scroll panel puts two vertical tabs on the right edge. The only automated check is `scripts/audit.mjs`, which tests section height, sideways scroll and console errors at six sizes and is run by hand from a GitHub workflow. The machines read the list markup by class and data attribute: `.row[data-id][data-views]`, `.drawer__part`, `.sort__card[data-family]`.

## Findings

No Blockers: the reviewer could paraphrase every section. 10 Major, 5 Nits.

### C6-1. "The owner" means two different people - Severity: Major
* **Affected Scope:** Lines 14-15 and 36 against 147-149; uses at 98, 197-198, 278, 547, 596, 984, 1266-1275.
* **Discrepancy Description:** The Overview introduces "the channel's owner, Shane Wighton". After that, "the owner" picks sketches, edits JSON, creates deploy hooks, gets build-failure emails and lifts `noindex`. Line 36 says search stays off "until Shane has seen it"; goal 12 says "until the owner lifts it". A new reader may conclude Shane edits `videos.hand.json` and approved sketch A.
* **Rationale & Recommendation:** Define "the owner" in the Overview as the site's maintainer, by name, and use "Shane" for the channel's owner everywhere else.

### C6-2. The site's machine and control names are never defined - Severity: Major
* **Affected Scope:** Machines and sections: nameplate and its "video drum" (361), ledger, drawers, sorter ("sorting line"), gantry (422), camshaft (335, 488), launcher, landing slot, "lifted video", flying card (530). Fixed controls: menu door, menu key, "fixed lock" (502, 1214), the lock's "pin" and "pin cylinder" (415, 1093), placards. Labels: "the slip" (1028), "the sheet" (1049), "watch note" (1029, 1050, 1060), "Fire button" (357, 1033), "play label" (357, 1033), "the plate" (136, 1311), days-since counter, "one-viewport rule" (578). "Build log" (95) reads as a CI log until line 1064 says it is a page.
* **Discrepancy Description:** The site design document is linked only in Additional Resources, never where these terms are used. The reviewer needed `index.html` to learn that "play label" is the `aria-label` on `.gimbal__play`, that the latest-video still sits inside the gimbal player, that the video drum is `<span data-odo="42" data-key="videos">`, and that "the two vertical tabs" are the servo panel's "Servo scroll" toggle and a duplicate "Sound off" toggle, the sound switch also existing as `.lock__sound`.
* **Rationale & Recommendation:** Add a short glossary after the Overview: name, page, one-line description, and the file that mounts it.

### C6-3. The markup contract (lines 331-337) does not match the supplied mechanism files - Severity: Major
* **Affected Scope:** Lines 331-337, 820, 902-903, 1032-1034, 1294-1295.
* **Discrepancy Description:**
  - `drawers.ts` never reads `.drawer__part`. It reads `.drawer`, `.drawer__front`, `.drawer__slot`, `.drawer__bin` (all non-null asserted) and `.drawers__head`, and sizes an open drawer from `.drawer__bin`'s `scrollHeight`. The document does not say whether `drawer:<family>` replaces only the bin's contents or the whole drawer.
  - `sorter.ts` reads `data-family` on cards and on `.sort__bin`. A card whose family matches no bin goes to bin 0, "Can't miss", silently (`Math.max(0, families.indexOf(family))`, line 51). Bins are not in the contract, and nothing says an unknown hand-file `family` fails the build; a typo such as `locks` would file a video under "Can't miss". The six bin values in `about.html` match the six family values today.
  - `gimbal.ts`: the `latest` marker block replaces the still and the play label, which sit inside the gimbal (`.gimbal__ring`, `.gimbal__frame`, `.gimbal__play`, `.gimbal__tilt`, all non-null asserted). The contract does not mention the gimbal, and does not say whether the play label uses the title or the headline. The gantry also assembles this block, and its selectors are not stated.
  - `odometer.ts` reads `data-odo` before the text; the drum stores its figure in both. If only the text is tokenised, the drum still rolls to 42.
* **Rationale & Recommendation:** Replace the one-line contract with a table per marker block: what the generator emits, what stays hand-written, which file reads which selector or attribute. Add "an unknown family fails the build".

### C6-4. No single list of tokens, and the parts disagree - Severity: Major
* **Affected Scope:** 321-325 against 820, 1026-1034, 1047-1050, 1057-1060.
* **Discrepancy Description:** Lines 322-325 list five token kinds; file entries add more: the "as of October 2026" line; the About sheet's views and subscribers; the Fire button's link; "42 since 2020-03-04", an ISO date, while the only date helper produces "1 November 2026"; the watch-note totals; machine counts "per page and origin". Line 820 has a `since` marker that lines 321-324 omit. "Ten are machines" (1049) sits beside the machine counts, though the nameplate's "10 ... machines that won't let you miss" suggests it is the count of can't-miss videos; its source file is unclear. The nameplate also types "10" and "2020" by hand, and neither is in the step-4 list. How `page: "everywhere"` counts toward "The twelve on the home page" is undefined. An unknown token fails the build, so the token set is part of the contract.
* **Rationale & Recommendation:** One table: token name, source field, formula, every place it is used.

### C6-5. What happens to a hand-kept id that the committed facts or the fixture lack - Severity: Major
* **Affected Scope:** 217-221, 297-300, 311-315, 401-403, 548-552, 838-839, 933-940, 1299-1301.
* **Discrepancy Description:** The guard runs only on fetched data. CUJ 2 pushes a hand entry for a video the committed `facts.json` may not hold yet, because the repository lags until `npm run facts` is run. That push triggers the CI audit, which builds with no key from `facts.json` and from the fixture. What `mergeHand()` does with such an id is undefined: skipping it leaves the floor rule unenforced on no-key builds; failing breaks the audit on every CUJ 2 push. The fixture is a frozen copy: after video 43 the made-up video may no longer be newest, and "every total is 43" becomes wrong.
* **Rationale & Recommendation:** State the no-key behaviour; add `npm run facts` to CUJ 2; build the fixture at test time from `facts.json` plus one entry; phrase the expected total as "committed total + 1".

### C6-6. Technical Plan items with no place in the Detailed plan - Severity: Major
* **Affected Scope:** 544-546, 1248; 182-184, 304-305; 339-342; 902-903.
* **Discrepancy Description:** (a) The README-versus-`machines.json` check has no file, step or runner; if it runs in the build from step 4 it fails as soon as the owner's review changes `machines.json`, until step 9 rewrites the README. (b) The "one real call" that tests the three-minute rule has no step and no owner action. (c) The one-table drawer names have no file entry, and nothing says which name wins among "Shop", "Everything else" and "the rest"; only ledger rows are generated, and the drawer-front and sorter-bin labels are not listed as changing, so "cannot drift again" is not delivered. (d) `family` validation has no home.
* **Rationale & Recommendation:** Give each a file entry and a step.

### C6-7. The review's open items are never listed - Severity: Major
* **Affected Scope:** Goal 1 (88-91); "review item 4" (1126), "review item 7" (1177).
* **Discrepancy Description:** "Done" is defined against "every bullet under the review's 'Open' heading", but the document never lists them or maps them to goals and steps. A reader cannot confirm coverage.
* **Rationale & Recommendation:** A table of open item, goal, step and closing check, or the deferral entry.

### C6-8. The viewport sizes that define "done" are never listed, and they disagree - Severity: Major
* **Affected Scope:** 115, 123, 145-146, 479-480, 485, 500-501, 1211, 1270-1272, 1289-1292.
* **Discrepancy Description:** "The six audited sizes" and "the three phones" are never listed. Line 485 gives the sketch at four widths; line 500 says "five sizes". 1920x1080 needs `--size` as "one extra size", yet goal 11's sign-off includes it and goal 6's heading check never covers it. Sign-off leaves out 1024 although sketch A applies from 64em.
* **Rationale & Recommendation:** List the sizes once, with names, and refer to that list everywhere.

### C6-9. The two vote-origin rules contradict each other - Severity: Major
* **Affected Scope:** 434-435 against 1134-1135.
* **Discrepancy Description:** "Accepted only when its origin is this site" refuses a POST with no `Origin` header; "a POST whose `Origin` host differs ... gets 403" lets it through. The goal 8 checks test only a foreign origin.
* **Rationale & Recommendation:** State the missing-`Origin` case and add it to the check.

### C6-10. "The store" and the keep-alive are assumed knowledge - Severity: Major
* **Affected Scope:** 196, 372, 391, 431-433, 751-753, 956-957.
* **Discrepancy Description:** The document never says what the store is, why it goes inactive or after how long, whether a GET of `/api/vote` counts as activity, or what "the store's token" is. The plan moves the cron and makes the read indirect; the rollback relies on that read.
* **Rationale & Recommendation:** One sentence naming the store, its idle rule, and why the read counts.

### C6-11. Clean links change one step before the dev and preview servers can serve them - Severity: Nit
* **Affected Scope:** 418-420, 1023-1025 (step 3) against 823-824, 1002 (step 4).
* **Discrepancy Description:** Links switch in step 3, but the dev and preview mapping arrives with the plugin in step 4. The document does not say how the host serves `/about` today.
* **Rationale & Recommendation:** Move the mapping to step 3, or say it waits for step 4.

### C6-12. Words with two meanings - Severity: Nit
* **Discrepancy Description:** "machine" means both the site's machines (`machines.json`) and the automated fetch ("the machine's file", 287, is `facts.json`). "Refresh" means `/api/refresh` and "the refresh script" (402, 878). "The brief" (336, 478, 1296) is the file the Overview calls "a plan", defined only at 764. Also undefined: "six-lens" (567), "gate" (705), "live block" (1094) beside "latest block".
* **Rationale & Recommendation:** One term per thing.

### C6-13. The scripts-off rule and "the one inline script" are not connected in the text - Severity: Nit
* **Affected Scope:** 411, 451, 456-457.
* **Discrepancy Description:** The reader must infer that the inline script marks the page as scripted, which is why a hash mismatch drops pages into scripts-off styling.
* **Rationale & Recommendation:** Say it in one sentence.

### C6-14. Goal 5's check would fail against the plan's own code - Severity: Nit
* **Affected Scope:** 112-113, 1304-1305.
* **Discrepancy Description:** "No code path sets the count or the latest video at run time", yet the plan's two TypeScript labels and the gimbal's title set text at run time from `virtual:facts`, and `sorter.ts` rewrites bin counts at run time (its lines 106 and 115).
* **Rationale & Recommendation:** Reword as "from no run-time source other than the build".

### C6-15. Small contradictions - Severity: Nit
* 290 "A person never edits it" against 877 "written by hand".
* 81-82 says the policy comes "last", but steps 9 and 10 follow it.
* 749-750 says one commit and one deploy per step, but steps 7 and 8 each need more than one.
* 192 says "three textures", against "two textures" at 193, 162-163 and file 37.
* 658-660 says no other part of the page states subscribers and views, but the About sheet does (1049).
* 990 cites "the owner's fifth decision", but only three decisions are listed (278-280).
* 1215 says the fault "has now happened three times", but only one occurrence is described.
* 302-303 is ambiguous on whether past live streams count as videos (compare 834).
* "Nothing new, nothing happens" (397, 574) is quoted with no source.
* The "four hand-typed copies" (45) are never listed.

## Not checked by the reviewer

It did not read the review file or the brief, so it could not verify C6-7 or the brief references. It did not confirm how `scripts/audit.mjs` serves pages, which affects how much C6-11 matters in practice.
