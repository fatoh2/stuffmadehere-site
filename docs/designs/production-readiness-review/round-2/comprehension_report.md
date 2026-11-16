# Goldfish Review Report: Stage 6, Comprehension Test (round 2)

**Target:** `docs/designs/production-readiness-design.md` (commit 03437c3): FeatureRange 1-878 and DetailedRange 879-1554
**Standard:** none. The test is whether the document stands on its own.
**Extra context supplied by the owner:** `src/mechanisms/drawers.ts`, `sorter.ts`, `gimbal.ts` and `odometer.ts`, plus a text copy of YouTube's developer policies saved on 2026-11-16
**Withheld:** the round 1 reports

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-comprehension` | completed |

**Verdict:** there are no Blockers, because the reviewer could paraphrase every section. There are 9 Major findings and 14 Nits. The reviewer's main risk is C6-2 and C6-3 together: during a rollback or a long build failure, the live data can pass YouTube's 30-day limit while the heartbeat stays quiet.

## What this proposes

Video facts become build output. In production builds only, a Vite plugin reads the channel's uploads and statistics from the YouTube Data API and keeps the uploads that count as videos. It checks them against two hand-kept files:
* `videos.hand.json`, which holds, for each video id, its drawer, an optional description and an optional headline, plus an ignore list.
* `machines.json`, which lists the site's machines.

The plugin then fills marked blocks, `{{facts.*}}` tokens and a `virtual:facts` module. Every other build uses fixed made-up facts, and nothing from the API is ever committed.

A daily 05:00 UTC function reads the vote store, which keeps the store alive, and calls a deploy hook, so the site is rebuilt every day. A failed build leaves the last good deployment live. The host's failure notice and a 30-hour heartbeat monitor tell the owner.

The same ten ordered steps also:
* fix the vote's privacy with a hashed one-day key, an atomic expiry and an origin check;
* move the servo sliders into the menu door, and make the pages work with scripts off through the CSS `scripting` media feature;
* serve the typefaces from the site, and add caching, four headers and an enforced content security policy;
* add a privacy note, icons, a build-log share card and an MIT licence;
* rebuild "All videos": the landing slot below 64em, and sketch A from 64em up.

Search stays off and the site is not launched.

## How the existing system works, per this document

The site is a static Vite site on Vercel, with four pages and a 404, and every section is a scripted machine.

* **The video list** is typed by hand in four places: Home's ledger and drawers, About's sorter, and `src/data/videos.ts`. The total appears in about twenty sentences.
* **The live figures.** The nameplate and the days-since counter read live figures at run time from `/api/channel`, so after the 42nd upload the site contradicted itself for nine days.
* **Scripts and controls.**
  * Each page marks itself as scripted with an inline script that adds a `.js` class.
  * Two fixed tabs on the right edge overlap text.
  * The scripts-off navigation is broken.
* **Delivery.** Fonts load from Google, and there are no security headers beyond the host's own. Every file revalidates on every visit.
* **The vote.** The vote's limit puts the visitor's IP address in a record name, sometimes with no expiry. A 05:00 UTC cron calls `/api/vote` to keep the store alive.
* **The audit.** The layout audit (`scripts/audit.mjs`) runs only by hand. The document says it checks eight sizes, but today it checks six (see C6-10).

## Prioritized Findings (Blockers -> Major -> Nits)

### C6-1. The "local classification run" is never described, and it conflicts with where the key lives - Severity: Major
* **Affected Scope:** lines 225-227, 359-360, 609 and 889; it conflicts with lines 277-281 and 819-820.
* **Discrepancy Description:**
  * The run matters:
    * it answers Open Question 3;
    * it sets the ignore list and the 180-second rule;
    * it is the stated mitigation for the first production fetch.
  * The document never says who runs it, with what command, what it prints, or where its output goes.
  * "Local" means a developer's computer, which CUJ 5 says has no API key. Line 819 puts the key only in the host's production settings.
  * So a reader cannot tell how the run reaches YouTube, or whether its output, which is API data, may be saved.
* **Suggested fix:**
  * Add a short paragraph under "What counts as a video". It should name:
    * the key's source, for example the owner's own key in a local environment variable, never committed;
    * the command;
    * the printed output: each upload's id, length, live status and the rule's verdict;
    * where the output goes (the terminal only);
    * what the owner decides from it.
  * Add a step 4 row for the run in "Exit checks by step".
  * Add getting the key to the owner's tasks before step 4 (line 1519).

### C6-2. Where the heartbeat ping fires, and what it proves, is stated two ways - Severity: Major
* **Affected Scope:** lines 376, 464, 994-997, 606, 851-852 and 946.
* **Discrepancy Description:**
  * Lines 376 and 996 send the ping from the Vite plugin at the end of the build, which is before the host deploys anything.
  * The diagram at 464 shows `deploy ──▶ ping`.
  * Line 852 says the host's instant rollback "pauses the promotion of later builds until undone".
  * Taken together, during a rollback the daily builds keep succeeding and pinging while the live site stays on old data, so the monitor stays green.
  * The risk table (606) presents the heartbeat as the guard against live data ageing, which the rest of the document contradicts.
* **Suggested fix:**
  * Pick one place for the ping and draw the diagram to match.
  * Say in one sentence what a ping proves: "a production build succeeded", not "the live site is fresh".
  * Add to the rollback bullet that the heartbeat does not cover a rollback, and that the owner must undo a rollback within a stated number of days.

### C6-3. The storage-rule argument stops short - Severity: Major
* **Affected Scope:** lines 336-339, 271-273, 605-606, 645-649, 230-231 and 851-852.
* **Discrepancy Description:**
  * **No plan for after the alarm.**
    * Line 338 promises live data at most a day old "for as long as the daily job runs".
    * CUJ 4 lets a removed video block every build until the owner deletes its entry, and the risk table's only answer is an email.
    * If the failure lasts weeks, the live pages pass 30 days old, and the document never says what the owner does, or by when.
  * **One kind of past copy is rejected, another is relied on.**
    * Alternative C is rejected because "a strict reading of the 30-day rule" counts past copies of the data as storage.
    * The design itself relies on the host keeping past deployments for instant rollback (Open Question 5), and those also hold past copies.
    * The reader cannot tell why one counts as storage and the other does not.
* **Suggested fix:** Add two sentences to "YouTube's storage rule":
  * what the owner does once the alarm fires, and by when (for example: fix it, or take the pages down, before day 30);
  * either why the past deployments the host keeps are acceptable under the reading used against Alternative C, or how long they are kept.

### C6-4. The build-to-page contract leaves out attributes the machines read - Severity: Major
* **Affected Scope:** lines 396-418 (especially 410-416) and 1020-1031.
* **Discrepancy Description:**
  * **The nameplate drums.**
    * The odometer takes each drum's figure from `data-odo` first and from the text second (`src/mechanisms/odometer.ts` line 39), and every drum on the nameplate carries both (`index.html` lines 406-415).
    * The token table says "`data-odo` and text" only for `total`. For `subscribersM`, `viewsM`, `mostViewed.viewsM`, `cantMiss` and `firstYear` it says only "the nameplate drum".
    * A reader following the table would put a token in the text and leave a stale `data-odo`. With scripts on, the drums would roll to the old figure, and step 4's check that no `{{` remains would not catch it.
  * **The sorter bins.**
    * The sorter places each card by matching its `data-family` against the bins' hand-written `data-family`.
    * An unknown family silently falls into the first bin, "Can't miss" (`src/mechanisms/sorter.ts` line 51).
    * The contract never says the bins' keys must equal the `DRAWERS` keys.
  * **Line 416** says "nothing a machine reads is generated outside the three lists". That reads as false, because the odometer reads attributes that tokens fill.
* **Suggested fix:**
  * In "What stays hand-written", list the attributes that machines read:
    * each nameplate drum's `data-odo`, which must take a token together with its text;
    * each `.sort__bin`'s `data-family`, which must be a `DRAWERS` key.
  * Change the five token rows to "the nameplate drum's `data-odo` and text".
  * Reword line 416 to "the structure a machine reads is hand-written; only values inside it are tokens".

### C6-5. The scripts-off goal and the list of hidden controls disagree - Severity: Major
* **Affected Scope:** lines 162-164, 288-289, 491-494, 930 and 1380-1383.
* **Discrepancy Description:**
  * Goal 7 and CUJ 6 say that, with scripts off, no control that needs scripts is shown.
  * The hidden list names only the menu key, the pin cylinder, the placards, the replay buttons, the tilt button, the servo group and the sound switch. The step 3 exit check is narrower still.
  * Several plain buttons that only scripts wire up would still show and do nothing:
    * the gimbal's play button (`src/mechanisms/gimbal.ts` lines 133-143);
    * "Fire a random one";
    * "Putt badly".
  * A reader cannot tell which statement is meant.
* **Suggested fix:** Do one of these:
  * Add every script-only control to the hidden list, in section 2 and in file 31, and widen the step 3 check to "no button that needs scripts".
  * Narrow Goal 7 and CUJ 6 to the controls actually named.

### C6-6. Optional values collide with the rule that an unfilled token fails the build - Severity: Major
* **Affected Scope:** lines 402-404, 430-431, 1009, 1032, 1088-1089 and 1211-1212.
* **Discrepancy Description:**
  * Line 403 says a token "left unfilled" fails the build. Yet some values can legitimately be missing:
    * `latest.description` is optional;
    * `latest.viewsPhrase` is empty below 100,000 views;
    * a new video has no headline.
  * The heading is written as `{{facts.latest.headline}}` (1212), but the token table never says `latest.headline` falls back to the title. That fallback appears only in the prose at 430.
  * So a reader could conclude that CUJ 1's new, unfiled video fails the build, or shows an empty heading.
* **Suggested fix:**
  * Define "unfilled" as a token the generator has no rule for, not a token whose value is empty.
  * List the tokens that may legitimately be empty.
  * In the token table, describe `latest.headline` as "the headline, or the title when there is none".

### C6-7. The YouTube policy is cited for one rule only, though other sections bear on this design - Severity: Major
* **Affected Scope:** lines 330-339, 535-536, 864-865 and 1530-1536.
* **Discrepancy Description:**
  * The document treats the site as an "API client" but cites only III.E.4. The linked policy asks an API client for more:
    * III.A.1: a link to YouTube's Terms of Service;
    * III.A.2: a privacy policy that says the client uses YouTube API Services and links Google's Privacy Policy;
    * III.F (Branding): attribution for YouTube content such as thumbnails.
  * The privacy note the design ships (1530-1536) does none of these.
  * A reader who follows the link cannot tell whether those sections were considered and judged not to apply, or were missed.
* **Suggested fix:**
  * After the storage rule, add a short paragraph naming the other sections that apply to this site, and saying how each is met or why it does not apply.
  * If the privacy note is meant to meet III.A, extend the proposed text.

### C6-8. Sketch A cannot be read against the text that cites it - Severity: Major
* **Affected Scope:** lines 552-570; Goal 11 at 186.
* **Discrepancy Description:**
  * The text says the sketch shows four widths (1024, 1366, 1440 and 1920), but the four panels in `docs/designs/assets/all-videos-sketch-a.jpg` are not labelled.
  * The text says the "Scroll or swipe the list" placard moves to "the line between the note and the ledger". In the sketch:
    * in the upper-left panel the placard covers the first row's title;
    * in the other three it sits on the ledger's first line.
  * Goal 11's sign-off is "matches sketch A", so where the two disagree the reader cannot tell which wins.
* **Suggested fix:**
  * Label each panel with its width.
  * Either update the sketch, or state that the text wins on the placard's position.

### C6-9. It is unclear whether the audit can pass when a section this plan does not touch fails - Severity: Major
* **Affected Scope:** lines 1441-1448; the gates at 940, 943 and 953.
* **Discrepancy Description:**
  * The two new checks scan every heading on every page.
  * Line 1447 says a failure in a section this plan does not touch "is reported and written on the second list".
  * Steps 5, 6 and 9 require exit code 0, or "both runs pass", and the audit will run on every push.
  * A reader cannot tell whether such a failure turns the audit red, and so whether those gates can ever pass.
* **Suggested fix:**
  * State the exit code in that case.
  * If it is non-zero, say how known failures are excused, for example through a named allow-list.

### C6-10. "Eight sizes" is stated as today's fact - Severity: Nit
* **Affected Scope:** lines 71-74, 905 and 1439.
* **Discrepancy Description:**
  * The audit has six sizes until step 5 adds two (`scripts/audit.mjs` lines 31-38).
  * Item 2's closing check, "audit at eight sizes", is placed at step 3, before those sizes exist.
* **Suggested fix:**
  * Write "checks six sizes today, eight from step 5".
  * Then either move item 2's check to step 5, or change it to "six sizes".

### C6-11. Goal 4 points to a check that tests only half of it - Severity: Nit
* **Affected Scope:** lines 148-152, 1126-1132 and 1057.
* **Discrepancy Description:** The deliberate failure at step 7 tests a missing hand-kept id. It does not test a missing API key.
* **Suggested fix:** Name the unit test "`loadFacts` in production without the key" as the check for the missing-key case.

### C6-12. The document never says why the store needs a keep-alive - Severity: Nit
* **Affected Scope:** lines 448-450, 470, 805, 1133 and 1142.
* **Discrepancy Description:**
  * The keep-alive drives the order of the daily job and the rejection of Alternative Y.
  * The reason appears only in the README (line 119): the store's free plan archives a store that receives no commands.
* **Suggested fix:** Add that clause at line 449.

### C6-13. Who sends the cron secret is not said - Severity: Nit
* **Affected Scope:** lines 453 and 1121-1123.
* **Discrepancy Description:** A reader cannot tell who puts `Authorization: Bearer <CRON_SECRET>` on the scheduled request.
* **Suggested fix:** Add "the host's scheduler sends this header itself once `CRON_SECRET` is set".

### C6-14. "The guard" and "before" are used loosely - Severity: Nit
* **Affected Scope:** lines 350-351, 479, 608, 643-644 and 667-674.
* **Discrepancy Description:**
  * "The guard" is defined as the check that every hand-kept id comes back, yet lines 479 and 608 say it protects production's layout.
  * Alternatives C and F use a "before" that this design never defines. It is left over from an earlier comparison guard.
* **Suggested fix:**
  * Name the guard once, for example "the hand-kept-id check, `checkFacts`", and say at 479 what it protects.
  * Rewrite C and F without "before", or define it.

### C6-15. Two names collide with other things - Severity: Nit
* **Affected Scope:** lines 436, 1032, 1215 and 949.
* **Discrepancy Description:**
  * **"The Fire button"** is the hero's cartridge button (`#fire`). Because it is listed under the latest-video section, readers will take it for the launcher's "Fire a random one".
  * **"Download the plate"** (949) means the pantograph's engraved plate on Ideas, but in the Terms table "plate" means the nameplate.
* **Suggested fix:** Add both names to the Terms table, or name them in full where they are used.

### C6-16. Other site-specific names are used without a definition - Severity: Nit
* **Affected Scope:**
  * "the slip" (1020);
  * "detail D" (1031);
  * "house size" (557 and 758), which is `--step-head`;
  * `#reel` (1463);
  * "the `#top` handler" (1275-1276): the click handler in `main.ts` that turns `#top` links into a servo scroll;
  * `data-own-wheel` (1203): it tells the servo scroll to leave wheel events alone (`servo.ts` line 85), which is why "the door scrolls with the mouse wheel" works;
  * "homing run", in the public privacy note (1532);
  * `cams` (1355).
* **Suggested fix:** Add a few words at first use, or a row in the Terms table.

### C6-17. The still size names are not mapped, and `latest.size` is ambiguous - Severity: Nit
* **Affected Scope:** lines 562-563, 1013-1015 and 1032.
* **Discrepancy Description:**
  * `maxres`, `sd` and `mq` are never tied to 1280, 640 and 320 px.
  * In the token table, `latest.size` (the heading's size step: l, m or s) sits beside `latest.still`, and both have the same description, "The latest video".
* **Suggested fix:**
  * Give the mapping once.
  * Describe `.size` as "heading size step: l, m or s".

### C6-18. The drawer-name mismatch is understated - Severity: Nit
* **Affected Scope:** lines 422-423.
* **Discrepancy Description:**
  * The text names only Shop, Everything else and The rest.
  * There are two more mismatches: the ledger says "Robot arm" where the drawer says "Toolpaths", and "Lock" where the drawer says "Locks" (`src/data/videos.ts` lines 18-19).
* **Suggested fix:** Add those two pairs.

### C6-19. `robots.txt` is neither closed nor deferred - Severity: Nit
* **Affected Scope:** line 906; compare 198-199 and 794-799.
* **Discrepancy Description:**
  * Production review item 3 lists the missing `robots.txt`.
  * Goal 1 says every item is closed or deferred in writing, but item 3's deferral entry leaves `robots.txt` out.
* **Suggested fix:** Add "`robots.txt`: rejected, see Alternative X" to item 3's row.

### C6-20. No reason is given for turning off the preview toolbar - Severity: Nit
* **Affected Scope:** line 1529.
* **Discrepancy Description:** The owner is told to turn off the host's toolbar for preview deployments before step 8, with no reason given.
* **Suggested fix:** Add the reason, if this is it: "its injected script would show up as a policy message in the sweep".

### C6-21. "File N" is used before the numbering is introduced - Severity: Nit
* **Affected Scope:** lines 404, 570 and 945.
* **Discrepancy Description:** A reader of the FeatureRange meets "file 1" and "file 31" before learning that the files are numbered in the Detailed Implementation Plan.
* **Suggested fix:** At first use, write "file 1 (`build/facts.mjs`) in the Detailed Implementation Plan".

### C6-22. Browsers without the `scripting` feature are not covered - Severity: Nit
* **Affected Scope:** lines 176-177, 488-490 and 527-530.
* **Discrepancy Description:**
  * "Supported from Safari 17" invites the question of what older browsers see, and the document does not answer it.
  * In those browsers neither `@media` block applies, so these rules all drop out:
    * the gantry rule;
    * the slip- and CNC-hiding rules;
    * the scripts-off navigation fix.
* **Suggested fix:** Add one sentence saying what those browsers get, and whether that is accepted.

### C6-23. CUJ 1 promises a view figure that may be empty - Severity: Nit
* **Affected Scope:** lines 243-247 and 1006-1009.
* **Discrepancy Description:**
  * CUJ 1 says the new video shows its "view figure".
  * But the view phrase is empty below 100,000 views, which is likely for a video uploaded the day before.
* **Suggested fix:** Write "and its view figure once it passes 100,000".

## Reviewer's scope note

As instructed, the reviewer read nothing under `docs/designs/production-readiness-review/`, including the consolidated report the design links to. It only skimmed the brief (`production-readiness.md`) and the site design document.
