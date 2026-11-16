# Goldfish Review Report: Stage 8, Intermediate Zoom Out (round 2)

**Target:** `docs/designs/production-readiness-design.md`, lines 1-1554, the full file (commit 03437c3, unchanged since Stage 5).
**Standard:** `zoom-out-standard.md`.
**Inputs:** this round's `zoom_out_report.md`, `comprehension_report.md` and `critic_report.md`; the owner's four mechanism files; the saved policy text.
**Withheld:** the round 1 reports.

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

**Verdict:** approve after changes. Applying every Stage 5-7 fix one at a time would grow the design more than the problem needs.
* Eight merged changes close about thirty findings.
* Thirteen proposed fixes should be dropped or handed to the owner. Four of those break a goal or a decision the design already holds.

**Extra reading.** To check claims, the reviewer also read:
* `vercel.json`, `api/channel.ts`, `api/vote.ts`, `src/mechanisms/escapement.ts`, `src/data/videos.ts`, `tsconfig.json`, and the `.js` rules in `src/styles/`;
* by search: the heads of the five HTML pages, the sorter bins in `about.html`, the nameplate in `index.html`, `src/main.ts`, `src/ideas.ts`, `scripts/audit.mjs` and `README.md`.

## How the fix set adds up

### Z8-1. Applied one by one, the fixes grow the design more than the problem needs - Severity: Major
* **Affected Scope:** the whole document, mostly lines 330-339, 586-613, 920-954 and 1517-1536.
* **Discrepancy Description:**
  * Stages 5-7 raise 72 findings. Applied as written, they add:
    * a new subsection for the classification run;
    * a new policy paragraph;
    * about 8 Risks rows, about 14 Terms rows and about 8 exit checks;
    * a thirteenth goal;
    * eight code changes, four of them new rules: a Made For Kids branch, a threshold for removed videos, an IPv6 prefix and an allow-list for the audit.
  * Five root issues each get two or three different answers, such as a sentence, a setting and code.
* **Rationale:**
  * Line 125 says a goal with no passing check is not met, so every new rule needs a test and an exit check.
  * The design's own premise is that anything written twice drifts apart (S7-9, T7-10).
* **Suggested fix:**
  * Make each of Z8-2 to Z8-9 a single change.
  * Drop the fixes listed in Z8-11 and Z8-12, or hand them to the owner.
  * Treat everything else as the text edit it is (see "Where every earlier finding goes" below).

## The five clusters

### Z8-2. Old deployments under YouTube's 30-day rule: one setting, not three answers - Severity: Major
* **Raised by:**
  * Z5-1 (its first part);
  * C6-3 (its second half);
  * D7-1, T7-5;
  * D7-10, for Alternatives F and G.
* **Affected Scope:** lines 230-231, 330-339, 605, 645-649, 667-681 and 851-852.
* **Discrepancy Description:**
  * Each daily production deployment holds that day's YouTube data, and the host keeps old deployments.
  * Alternative C was rejected because past copies count as storage.
  * Between them, the reviewers propose five separate answers:
    * a retention setting;
    * a rule against rolling back to anything older than 30 days;
    * a paragraph on why deployments differ from git history;
    * a Risks row;
    * new rejection reasons for F and G.
* **Rationale:** Without an answer, the stated reason for choosing this route over Alternative C, which is owner decision 1, does not hold.
* **One change:** set the host to keep production deployments for 30 days or less, and say so in one paragraph under "YouTube's storage rule". This settles the other answers:
  * The rollback rule then holds by itself, because nothing older exists.
  * Alternative C's reason stands: the host's copies can be cut back, but git history cannot.
  * F and G can say "kept beyond the daily rebuild".
  * Previews need no setting, because they carry made-up data (CUJ 5, 275-281).
* **Cost:**
  * One dashboard visit, the same visit as Open Question 5, and one paragraph.
  * Rollback can then reach back at most 30 days. The reviewer recalls, but did not check, that the free plan rolls back only to the previous production deployment. With a daily rebuild that copy is yesterday's.
* **Change of route:** only Alternative A avoids these copies, and it reopens goals 4, 5 and 7. It is not worth it.
* **If the host has no such setting:** the owner decides (owner decision 1 below).

### Z8-3. The heartbeat cannot see a rollback: move the ping into `/api/refresh` - Severity: Major
* **Raised by:**
  * Z5-1 (its second part), C6-2, D7-2 and T7-6;
  * T7-11, in part;
  * S7-1 and T7-1, where they concern Goal 4.
* **Affected Scope:** lines 150-152, 228-229, 264-265, 339, 376, 452-468, 606-607, 851-852, 945-946, 994-997, 1124 and 1126-1132.
* **Discrepancy Description:**
  * The Vite plugin pings at the end of the build, before the host deploys anything. So the ping cannot see:
    * a rollback, or the paused promotion that follows one;
    * a deploy step that fails after the build.
  * As written, a failed post to the deploy hook still returns 200 with `hook: false` (1124, 947), and nothing reports it.
  * The diagram draws the ping after "deploy", which the plugin cannot see.
* **Rationale:** The heartbeat is the only guard on the 30-day rule (606).
* **One change** (D7-2 and T7-6, taken in full):
  * The build writes its date into one `<meta>` tag on Home through a new `buildIso` token. The date is already computed for `buildMonth` (1028).
  * `/api/refresh` reads that tag from the live Home page. It pings `HEARTBEAT_URL` only if the date is today or yesterday (UTC), and then posts to the hook.
  * The plugin drops its ping and `HEARTBEAT_URL`.
* **What it closes:**
  * One alarm covers a rollback, a paused promotion, a failed deploy, a failed hook, a stopped schedule and a wrong `CRON_SECRET`.
  * Goal 4 no longer depends on whether the host emails about hook-started builds. Open Question 4 and step 3 of the deliberate failure (1130-1131) stop carrying weight.
  * The extra sentences proposed in Z5-1, C6-2 and T7-6 are no longer needed.
* **Cost:**
  * About six lines in `api/refresh.ts`, one token, one `<meta>` tag and one request to the site's own address.
  * The function needs the production address. The reviewer believes the host provides it as a variable, but did not check.
  * The alarm comes about a day later than in today's design: about 30 hours after a failed build, against about 6. That is still well inside 30 days.
* **Proving the alarm (T7-1):** the owner's choice (owner decision 7).

### Z8-4. The gap between steps 4 and 7: ship the daily job with step 4 - Severity: Major
* **Raised by:** Z5-1 (its third part), D7-7 and T7-7.
* **Affected Scope:** lines 338-339, 586-599, 884-895, 945-947, 1118, 1324 and 1524-1528.
* **Discrepancy Description:**
  * Step 4 puts YouTube data live and deletes `/api/channel`.
  * The daily rebuild and the heartbeat arrive only at step 7, after two owner sign-offs.
  * In between, a new upload reaches the site only through a push. That is the November failure again.
* **One change** (the first option in both D7-7 and T7-7): move the deploy hook, `/api/refresh`, the schedule's move to `/api/refresh` and the heartbeat into step 4. Step 7 keeps only the deliberate failure.
  * None of these pieces depends on steps 5 or 6.
  * This applies the design's own reason for the order to the refresh too: "once the lists are generated production needs real data" (591-592).
* **Cost:** no code change and no renumbering. About six text edits:
  * the order list and the step table;
  * exit-check rows 946-947, which move to step 4;
  * the owner's three settings, which move to "before step 4";
  * the step labels in files 6 and 26.
* The other two proposed answers break existing decisions; see Z8-11.

### Z8-5. The privacy note and YouTube's other policy sections: one paragraph and two lines of copy - Severity: Major
* **Raised by:** Z5-4, C6-7, D7-3 and T7-8, with Z5-3 alongside.
* **Affected Scope:** lines 168-172, 330-339, 535-536, 864-865, 1041 and 1530-1536; `index.html` 403-415.
* **Discrepancy Description:**
  * Section III.A of the policy asks for three things:
    * a link to YouTube's Terms of Service;
    * a privacy policy that says the site uses YouTube API Services and links Google's Privacy Policy;
    * agreement before use.
  * The reviewers also raise:
    * attribution under III.F;
    * the Made For Kids lookup;
    * a disclosure for figures that do not come from YouTube.
* **What Stage 5 missed:**
  * The site is already an API client today. `/api/channel` calls the Data API, and the gimbal embeds YouTube's player, which the policy treats as part of the services.
  * So these duties come before this design. No change of route removes them, and they are not a reason to reopen the facts route.
* **Rationale:** The note's text is fixed in this design (1530-1536). Without these items, the site still misses rules in the same policy the design cites to choose its route.
* **One change:** add one short "YouTube's other rules" paragraph after the storage rule, naming the reading the owner adopts. Then:
  1. **The note.**
     * It gains one sentence with two links, using the wording in Z5-4 or D7-3.
     * Goal 8 drops "three sentences".
     * The note stays in the footer, because a privacy page would be a fifth page (non-goal, line 212).
  2. **The nameplate's sub line** (`index.html` 403, today "as of October 2026") names the source. For example: "YouTube figures as of {{facts.buildMonth}}; the shop figures are Shane's". That one line covers four findings:
     * Z5-3's label for the video drum;
     * the plate's own figures, which sit beside YouTube's statistics and fall under the same disclosure clause (missed by Stage 5): 17,342 lb, 0.6 s, 8 cameras and 5 patents;
     * III.F's "make clear YouTube is the source";
     * the "accurately in context of time" clause.
  3. **The view figure.** Keep Z5-3's change from "people" to "views".
* **Cost:** one paragraph and two lines of copy. Agreement before use, Made For Kids and III.F are the owner's to decide (owner decisions 2-4).

### Z8-6. The `@media (scripting)` move: keep the one-line script and allow it by hash - Severity: Major
* **Raised by:** Z5-5, C6-22, D7-6, T7-2 (its first bullet) and T7-3.
* **Affected Scope:** lines 175-177, 488-490, 527-533, 1199-1200, 1375-1376 and 1431-1432.
* **Discrepancy Description:**
  * Browsers without the `scripting` feature skip both blocks. With scripts running, they lose the scripted rules (`page.css` 60-63, 207, 303-304, 374; `about.css` 10, 12):
    * the CNC heading's text shows under the cut;
    * the gantry stays hidden;
    * About shows the photo instead of the painting canvas;
    * the slip's rows show before they are fed.
  * The only gain the design claims for the move is "needs no hash" (530-531).
* **Rationale:** The Home hero is the first thing every visitor sees, and the Chromium-only audit cannot catch this.
* **One change:** keep `<script>document.documentElement.classList.add('js')</script>` and add its hash to `script-src`.
  * The script is the same, byte for byte, on all five pages (`index.html` 19, `about.html` 19, `ideas.html` 19, `log.html` 16, `404.html` 10), so one hash covers them all.
  * Step 3 writes its new scripts-off rules in the existing `html:not(.js)` form (`page.css` 403-407, `about.css` 48-51) and moves no rule.
* **What it closes:**
  * all five findings, plus T7-10's "described twice";
  * work in step 3 and in files 14-18, 31 and 32;
  * the need for a Risks row, because it works in every browser.
* **Cost:**
  * One `'sha256-…'` source.
  * If anyone edits the one-liner, the policy blocks it and the page shows its scripts-off look while the machines run. The step 8 sweep reports that as a policy message.
  * The move to `@media (scripting)` goes into Alternatives, with its reason for rejection.
* **Nothing broken:**
  * Owner decision 2 was "the content security policy now", not "no inline script".
  * Goal 9 still holds.
  * A hash is not the nonce that line 203 rules out.

## What Stage 5 missed

### Z8-7. The local classification run: delete it rather than specify it - Severity: Major
* **Raised by:** C6-1, T7-4 and T7-16; Open Question 3.
* **Affected Scope:** lines 225-227, 277-281, 356-360, 609, 819-821, 889 and 938-939.
* **Discrepancy Description:** C6-1 and T7-4 propose a long list of additions:
  * a new subsection;
  * an exit check;
  * an owner task;
  * an API key on a developer's computer;
  * rewording CUJ 5 and lines 819-821.
* **Why the run is not needed:**
  * Step 4 files all 42 known videos (1071-1073), and a filed upload is kept whatever its length (356). So the 180-second rule only decides uploads nobody has filed.
  * Step 4's own exit checks already catch a wrong decision: "facts: 42 videos" and "every total shows 42" (938-939).
  * A Short or a stream that slips through makes the total read 43. The owner adds its id to `ignore` and pushes. The site is not launched, so a few minutes of a wrong count cost nothing.
* **Suggested fix:**
  * Delete the run.
  * Have the production build print one line for each unfiled upload, with its id and verdict (kept, short, live or ignored). Print ids, not titles, so the host's logs hold as little YouTube data as possible.
  * This also gives T7-16 its check, which `FACTS_FIXTURE=new` can show.
  * Answer Open Question 3 from the first production build's log.
  * CUJ 5 and lines 819-821 stay true.
* **Cost:** one log line, and possibly a brief wrong count on a site nobody has seen yet.

### Z8-8. Scripts off: one rule instead of a list - Severity: Major
* **Raised by:** C6-5 and D7-5; T7-1, where it concerns Goal 7.
* **Affected Scope:** lines 160-164, 288-289, 491-494, 930 and 1380-1383.
* **Discrepancy Description:** The list of hidden controls misses about twenty buttons that need scripts, and the exit check is narrower than Goal 7.
* **Rationale:** The step 3 check would pass while Goal 7 fails.
* **Suggested fix:**
  * Write the hidden list as one rule. With scripts off, hide:
    * every `button`;
    * every `input`;
    * `#signForm`;
    * `.tag`;
    * `.lock__cyl`.
  * Make one exception, `.drawer__front`, which should read as a heading.
  * The step 3 check becomes "no visible button or input except drawer fronts".
* **Cost:** the rule is shorter than the present list and keeps Goal 7 as written. Narrowing the goal instead would leave dead buttons on four pages.

### Z8-9. No last resort, and one removed video freezes the site - Severity: Major
* **Raised by:** D7-4; C6-3 (its first half); Z5-1's point about the key.
* **Affected Scope:** lines 258-273, 350-352, 368-370 and 601-613.
* **Discrepancy Description:**
  * By design, production cannot build without YouTube and the key (368-370), and there is no fallback.
  * One filed video removed from the channel stops every build until the owner deletes its entry.
  * A withdrawn key stops every deploy, including fixes unrelated to videos.
  * The only exit is to remove the production deployment, and the design never says so.
* **Rationale:** If the owner is away for weeks, the live pages pass 30 days old.
* **Suggested fix:** add one Risks row for any long failure, whether a removed video, a revoked key or YouTube being down. Its mitigation: "the heartbeat alarm, then a fix within the 30 days. If that is impossible, the owner removes the production deployment before day 30."
* **Cost:** one row, which answers C6-3, D7-4 and Z5-1's key point together. Whether to add D7-4's threshold is the owner's call (owner decision 5).

### Z8-10. Stage 5's "checked and found sound" overstated the contract - Severity: Nit
* **Affected Scope:** lines 410-416, 1023-1031, 403-404, 562-563 and 1415.
* **Discrepancy Description:**
  * Z5 said `odometer.ts` matches the hand-written list. But the list never names `[data-odo]`, and five token rows name only the drum's text (C6-4, T7-14).
  * Optional tokens clash with the rule that an unfilled token fails the build (C6-6).
  * The 640 px still is 4:3 with black bars, while the preview box is 16:9 (T7-14).
* **Suggested fix:**
  * Make the text edits that C6-4 and C6-6 give.
  * The sorter half of C6-4 needs one sentence and no new check: the bins' `data-family` values in `about.html` 170-175 already equal the `DRAWERS` keys, and `validateHand` rejects unknown families (971-972).
  * For the 640 px still, add `object-fit: cover` to the preview image rather than a new fallback chain.

## Fixes that break something, or that nobody needs

### Z8-11. Proposed fixes that break a goal, a non-goal or a decision - Severity: Major
1. **D7-7, "keep `/api/channel` until step 7".**
   * The nameplate would roll to YouTube's live count while the lists, headings and latest video stay as built.
   * That repeats the nine-day mismatch in the Problem section, and the two writers that Alternative L and owner decision 3 reject.
   * It would also delay Z5-2's deletions.
   * **Drop it**, and use Z8-4.
2. **Z5-1's "rebuild at least every 30 days" and T7-7's "at least one push a week".**
   * Both rely on someone remembering, which is why Alternative E was rejected.
   * New uploads would stay off the site until a push, against Goal 3 and CUJ 1.
   * **Drop them**, and use Z8-4.
3. **D7-3, "fail the build if the latest video is Made For Kids".** It stops the update that CUJ 1 promises, which is exactly why Alternative I was rejected. **Drop that branch.**
4. **D7-6, "key the About hero swap on a class that `about.ts` adds".**
   * Module scripts run after the page is parsed, so the photo would show first and then swap to the canvas.
   * Today the swap happens before the first paint.
   * **Drop it**, and use Z8-6.
5. **D7-9, "escape every token value", applied to the `privacyNote` token (535, 1041).**
   * Once Z8-5 adds two links, escaping the note prints its `<a>` tags as text.
   * **Fix:** escape the values that come from YouTube and from the hand-kept file, and insert the note's repository text as written. Or write the note straight into the four footers, since it is not a fact. Say which.
6. **C6-1 and T7-4, rewording CUJ 5 and lines 819-821 to allow a key on a developer's computer.** This weakens a stated security property, and Z8-7 avoids the need.

### Z8-12. Fixes built for a need nobody has - Severity: Nit
* **D7-13, hashing only the IPv6 prefix: drop.**
  * The vote is a tally capped at fifty a day.
  * Node has no built-in way to expand compressed IPv6 addresses, so this means hand-written parsing plus tests.
* **C6-9's allow-list: replace it** with a choice about the audit's scope (owner decision 6).
* **S7-11's new goal: drop.** Renumbering goals 8-12 touches several lines. Widen Goal 7's headline instead.
* **T7-2's "at least one Risks row per package": drop the quota.**
  * The `scripting` row goes away with Z8-6.
  * The fonts already get an audit run at step 2.
  * The owner has accepted the still's page weight.
  * Add rows only for Z8-2 (if the host has no setting) and Z8-9.
* **D7-1's retention for previews: drop.** Previews hold made-up data.
* **The Terms table:**
  * Add rows only for terms used across sections: "presence check", "house size", "launch" and "fixed controls".
  * Define single-use names in a few words where they appear: the slip, detail D, `#reel`, `cams` and "homing run".

## Owner decisions (options and costs; the reviewer did not pick)

1. **If the host has no retention setting (Z8-2):**
   * (a) Record that the host's deployment history is the host's copy, not the site's store. Change Alternative C's reason to "a token that can write `main` sits on the host". Cost: a sentence. A strict reader may disagree.
   * (b) Delete old deployments by hand each month. Cost: a recurring chore, the weakness that sank Alternative E.
   * (c) Move to a paid plan that has the setting. Cost: money.
2. **Agreeing before use (III.A):**
   * (a) A footer sentence saying that using the site means accepting YouTube's Terms of Service. Cost: a sentence. It is weak under a strict reading.
   * (b) A click-through before the site opens. Costs:
     * new UI;
     * a new stored choice, which the note must then list;
     * it cannot work with scripts off (Goal 7);
     * it would be the first thing Shane meets.
3. **Made For Kids:**
   * (a) Record that the owner checked the channel, and accept the risk that a future video is marked. Cost: a sentence.
   * (b) Read `status` in the existing batched request, at no extra quota. If the latest video is marked, show a link instead of the player. Cost: one field, one branch where the gimbal is mounted, and one test.
4. **Attribution (III.F):** each option costs a sentence or a caption.
   * (a) State that the "on YouTube" links and the player's own branding are the attribution.
   * (b) Add "from YouTube" under the stills.
5. **A removed video (D7-4):**
   * (a) Keep today's rule, where one missing id fails the build. Cost: up to a day or two of a frozen site showing the removed video.
   * (b) The threshold: leave the video out, and fail only if more than one id is missing. Costs:
     * it reverses the decision at 350-352;
     * it changes CUJ 3 and CUJ 4;
     * it needs its own tests;
     * "more than one" is an arbitrary line.
6. **The audit's new checks (C6-9):**
   * (a) Limit them to the headings this plan changes, so a failure elsewhere cannot block steps 5, 6 and 9.
   * (b) Run them across the whole site, and fix whatever they find.
7. **Proving the heartbeat alarm (T7-1):**
   * (a) Use the monitor's test alert. Cost: minutes.
   * (b) Leave the deliberate failure in place for two days. Cost: a two-day wait, but it proves the whole path.

## Where every earlier finding goes

* **Merged into one change:**
  * **Z8-2:** Z5-1 (deployments), C6-3 (second half), D7-1, T7-5, and D7-10 (F and G).
  * **Z8-3:** Z5-1 (rollback), C6-2, D7-2, T7-6, T7-11 (diagram), and S7-1 (the Goal 4 parts).
  * **Z8-4:** Z5-1 (gap), D7-7 and T7-7.
  * **Z8-5:** Z5-3, Z5-4, C6-7, D7-3 and T7-8.
  * **Z8-6:** Z5-5, C6-22, D7-6, T7-2 (first bullet) and T7-3.
  * **Z8-7:** C6-1, T7-4 and T7-16.
  * **Z8-8:** C6-5, D7-5, and T7-1 (the Goal 7 parts).
  * **Z8-9:** D7-4 and C6-3 (first half).
* **Kept as proposed (text edits or one-line changes):**
  * **From Stage 5:** Z5-2, Z5-6, Z5-7, and Z5-1's sentence on screenshots.
  * **From the comprehension test:**
    * C6-4 and C6-6;
    * C6-8: say that the text wins on the placard, and leave the sketch as it is;
    * C6-10 together with T7-12;
    * C6-11, C6-12 and C6-13;
    * C6-14 together with S7-3;
    * C6-17, C6-18, C6-19, C6-20 and C6-23;
    * one line pointing to the step and file numbering, which covers C6-21, T7-9 and S7-5.
  * **From the design critic:**
    * D7-8;
    * D7-9, with the exception in Z8-11;
    * D7-10 together with S7-10, for Alternative Y;
    * D7-11 and D7-12.
  * **From the structure critic:**
    * T7-1's other checks: the step 1 error text, the step 8 `/assets/` header, and the step 9 log card;
    * T7-10, T7-13 and T7-15;
    * T7-14, using `object-fit: cover`;
    * T7-17.
  * **From the style critic:** S7-2, S7-4, S7-6, S7-7, S7-8, S7-9 and S7-12.
* **Dropped, or handed to the owner:**
  * D7-7's second option;
  * the rules for regular pushes in Z5-1 and T7-7;
  * D7-3's branch that fails the build;
  * D7-6's About class;
  * D7-13;
  * C6-9's allow-list;
  * S7-11;
  * T7-2's quota;
  * D7-1's retention for previews;
  * the Terms rows for single-use names;
  * D7-4's threshold, which goes to the owner.

## Not checked by the reviewer

None of the host's behaviour was checked:
* the retention setting, and anything it exempts;
* how far back rollback reaches on the free plan;
* whether old deployments can be reached at their own addresses;
* whether the host gives a function the production address.

Z8-2 and Z8-3 depend on the owner confirming these in the dashboard. After Z8-6, the step 8 sweep is the only guard on the script hash.
