# Goldfish Review Report: Stage 8, Intermediate Zoom Out

**Target:** `docs/designs/production-readiness-design.md` (lines 1-1319, full file, unedited since Stage 5)
**Standard:** `zoom-out-standard.md`
**Inputs:** the Stage 5, 6 and 7 reports; the four mechanism files supplied by the owner; the review, the brief and the repository files the design names.

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

**Verdict:** revise. 1 Blocker, 6 Major, 3 Nits. The reviewer did not repeat earlier findings; it says how they interact, which to drop, and what all three stages missed.

## Conflicts between earlier findings, and what they missed

### Z8-1. Decide the facts route before applying any Stage 7 fix to it - Severity: Blocker
* **Concerns:** Z5-1; K7-1, K7-3, K7-4, K7-6, K7-8; C6-5. Design lines 105-109, 239-244, 365-403, 585-599, 747-759.
* **Discrepancy Description:** K7-1 (Stage 7's design Blocker), K7-4's ping sent by each build, K7-6's "blocks all deploys", K7-8's rollback during an outage, and C6-5's "add `npm run facts` to CUJ 2" all assume production builds keep fetching from YouTube after a deploy-hook call. Under Z5-1 (the daily function fetches and commits `facts.json` through GitHub's API) production builds are offline and the repository is always current: K7-1's "fail when the key is missing in production" becomes wrong; the "remove the key" escape and the YouTube-dependent revert disappear; the refresh script and C6-5's step disappear; K7-6's mismatch blocks only the refresh; most of K7-3's risk table disappears. Z5-1 meets all five fixed decisions, but reopens owner answers 2-4 (the identical daily rebuild, where "before" lives, pushes failing while YouTube is down) and changes goal 4's wording.
* **Rationale & Recommendation:** Put the route to the owner now, as one question that also covers Z8-3's audit gap and Z8-4's costs. Steps 1 to 6 are the same under both routes. Whichever route wins, keep K7-1's "apply the hand-kept floor to `facts.json` on every build" and K7-8's "turn off cron in project settings" as the kill switch.

### Z8-2. The alert path depends on the route, and both proposed alerts fail as written - Severity: Major
* **Concerns:** Z5-1 (the function opens a GitHub issue); K7-4 (a heartbeat pinged by each successful production build); goal 4; open questions on the failure email and the unseen cron (lines 185-188).
* **Discrepancy Description:** (a) Under Z5-1 no build runs on unchanged days, so a heartbeat pinged by builds raises a false alarm most days. (b) An issue opened with the owner's own token is authored by the owner, and GitHub does not notify people of their own activity, so that alert likely reaches nobody (platform knowledge, not verified). (c) On either route, the host's failed-build email does not cover a schedule that never fires.
* **Rationale & Recommendation:** The ping belongs to whatever runs every day: under Z5-1, `/api/refresh` pings `HEARTBEAT_URL` on success and the monitor's fail address on a caught error; under the hook route, K7-4 as written. The host's failed-deployment email covers build failures. Drop the GitHub-issue idea. Keep K7-4's order: the deliberate failure before the schedule moves.

### Z8-3. Under the current route, even pushes are not audited against what ships - Severity: Major (missed by all three stages)
* **Concerns:** Lines 548-555, 239-244, 401-403.
* **Discrepancy Description:** The design admits only that the daily rebuilds go unaudited. But CI builds with no key from `facts.json`, while the production build of the same push fetches from YouTube, and `facts.json` falls behind by design. After any upload, every push ships a latest-video block, list and counts the audit never rendered. "The audit runs on every push" covers the committed copy, not production.
* **Rationale & Recommendation:** Add this to the owner's comparison in Z8-1; it is the strongest argument for Z5-1, where production data equals committed data and every data change is an audited push. If the hook route stays, rewrite line 553 to say no production build is audited for its data.

### Z8-4. Z5-1 has costs it does not list - Severity: Major (missed)
* **Concerns:** Z5-1; NFR security (725-731); K7-42.
* **Discrepancy Description:** A deploy-hook address can only rebuild code already on `main`; a token that writes repository contents can push anything to `main`, which deploys automatically to a site carrying a real person's name and portrait, so a leaked environment or a stray log line becomes a defacement path. A token with an expiry date stops the refresh on that date. Every data commit adds a dated snapshot of YouTube figures to a public history, sharpening K7-42's storage-policy question. On commit days the owner's local `main` falls behind, and a push is refused until they pull.
* **Rationale & Recommendation:** If chosen: a fine-grained token for this repository only, Contents read and write, nothing else; the written path fixed in code; the expiry date written down, with the heartbeat catching a stop; K7-42 answered before choosing; and, per K7-8, a token change takes effect only on the next deployment.

### Z8-5. Deleting `/api/channel` (Z5-2) conflicts with an owner decision that rests on a false sentence - Severity: Nit
* **Concerns:** Z5-2; Alternative H (657-660); brief question 7; file 17 (1049-1050).
* **Discrepancy Description:** Keeping the endpoint is owner answer 7, so Z5-2 cannot be applied alone. Alternative H's reason, "no other part of the page states" subscribers and views, is wrong: About's sheet states both and file 17 makes them build tokens, so Home shows live figures while About shows build figures.
* **Rationale & Recommendation:** Correct the sentence. If Z8-1's question goes to the owner, re-ask question 7 with the correct premise; otherwise keep the endpoint.

### Z8-6. Other recommendations that cancel each other - Severity: Nit
* **Z5-5 against C6-6(a) and K7-40:** take Z5-5 and delete the README check; what survives of K7-40 is "take the totals out of the README"; line 1248's "Why" goes with it.
* **Z5-7 against C6-11 and K7-39:** moot; the Elephant confirmed Vite already serves clean links locally.
* **Z5-6, or Z8-11's deferral, against C6-13:** either makes C6-13 moot.
* **K7-14 against fixed decisions:** the MIT licence is a fixed decision, moving the sliders is owner answer 9, self-hosted fonts are the review's own recommendation. One line pointing to the brief replaces three new Alternatives entries.
* **K7-36 against owner answer 11:** keep the store token as the HMAC key; take only the wording fix, "a one-day pseudonym".

## Additions to drop or shrink

### Z8-7. K7-5's build-fail rule for long headings breaks CUJ 1 - Severity: Major
* **Concerns:** K7-5; lines 114-117, 204-213 ("Nobody edited anything"), 346-353, 828-830.
* **Discrepancy Description:** Failing the build on a heading beyond the proven length means a legitimate upload with a long title stops the site until the owner writes a headline. A 100-wide-glyph fixture tests a title the channel has never used.
* **Rationale & Recommendation:** Make the hard guarantee CSS: `overflow-wrap: anywhere` and a line clamp on the heading; this also replaces the generator's longest-word computation and cap (349-353). Keep the size steps and the committed worst-case fixture as the visual check; under Z5-1 every new real title is audited on its own commit. Drop K7-5's build-fail rule and 100-glyph fixture.

### Z8-8. Smaller additions to drop - Severity: Nit
* **K7-10 (load the large still after a row settles):** drop; weight is a non-goal and the review sets no target. Correct the sentence at 743-745. Optional owner choice: the 480 px `hqdefault` with `object-fit: cover` would remove the `still` field, `data-still` and K7-35's fallback, at the cost of a softer image at about 750 px; sketch A was approved with the large still.
* **K7-11 (report endpoint, required WebKit sweep):** drop the endpoint (new tooling, a non-goal, no visitors to report from) and the word "period"; run one sweep with the host toolbar off.
* **K7-7 ("duplicate id" as a named failure):** cannot be detected; `videos` in the hand file is an object keyed by id and `JSON.parse` silently keeps the last duplicate. Keep only Z5-12 (unknown drawer fails); "filed and ignored" is one optional line.
* **K7-9 (list readable with scripts off):** the design puts this on the second list on purpose (1255-1256). Fix the claims in CUJ 6 and Alternative A; at most add two CSS rules (`.ledger` and `.drawer__slot` at full height), with no new screenshot criterion.
* **K7-26 (a CUJ for package 4):** goal 11's sign-off already is the acceptance check.

### Z8-9. Documentation additions to shrink - Severity: Nit
* **K7-3 risk table:** write it after Z8-1 is decided; a short list of risk, mitigation and check is enough.
* **C6-4 token table:** keep name and source; drop "every place it is used", a hand copy of the HTML that will drift, while the plugin already fails on unknown or unfilled tokens.
* **C6-3 and K7-7 selector inventory:** with Z5-4 applied, the generator emits only repeated children inside hand-written containers, so the contract has three rows: `.row` with `data-id` and `data-views`, `.row__title` and the year separators; the children of each drawer's bin; `.sort__card` with `data-family`. Container selectors stay hand-written.
* **C6-2 and K7-18 glossary:** only terms used in Goals and CUJs; link the site design document for the rest.

## A smaller shape that still meets the twelve goals

### Z8-10. Offline builds, one daily function, facts stored at the precision the site shows - Severity: Major
* **Concerns:** Technical Plan section 1 (283-403); Alternative E (623-630); files 1, 3, 6-9, 11, 14, 28.

```text
Vercel cron 05:00 UTC -(CRON_SECRET)-> /api/refresh
   1 store keep-alive: totals() from api/_store.ts, shared with /api/vote (Z5-8)
   2 YouTube: uploads list until nextPageToken runs out (no reported-total comparison, K7-6),
     then lengths, views, live status, still sizes, channel totals
   3 rule (> 180 s, not live or upcoming, not ignored)
   4 check(facts, hand): the same function the build uses (floor, titles, drawer)
   5 new facts.json text differs from main's? -> PUT through GitHub's contents API (GITHUB_TOKEN)
   6 heartbeat ping (success or fail)
         | push to main
         +-> Vercel Git deployment: an OFFLINE build
         +-> GitHub audit workflow (committed facts + fixture), same data as production

Build (local, CI, preview, production alike)
   facts.json + videos.hand.json + machines.json -> factsPlugin: check(), three list markers, text and attribute tokens

Browser: machines read the DOM as today (Z5-3, no virtual module); /api/channel kept for subscribers and views (owner answer 7)
```

* **The refinement that removes the compare code:** store `facts.json` at the precision the site shows: per-video views to two significant figures (as `videos.ts` already does; the camshaft uses them only for cam height via a square root), the latest video's views to 0.1 million, subscribers to 0.01 million, total views to 1 million. "Changed" is then one string comparison, with no compare step and no published file, which removes both reasons Alternative E was rejected. Expect a commit every few days to weeks, not 365 empty builds.
* **What disappears:** the deploy hook and `DEPLOY_HOOK_URL`; the fetch in the build and its key-or-no-key branch; `scripts/facts.mjs`; `virtual:facts` and `src/facts.d.ts`; the README check; the plugin's URL mapping; the post-build hash check (via Z5-6 or Z8-11); `scripts/icons.py` (make the two PNGs once); the reported-total guard; the longest-word logic (Z8-7); K7-1's production key guard; the gap where production runs ahead of the repository.
* **What it adds:** `api/_store.ts`, `GITHUB_TOKEN`, `HEARTBEAT_URL`.
* **Goals:** 1, 2, 5, 7, 8, 10, 11, 12 unchanged. Goal 3: the fixture build plus one real scheduled run seen in the host's log, ending in a commit or "unchanged". Goal 4 reworded: an unusable answer fails the refresh, nothing is committed, the live site is unchanged, the heartbeat tells the owner; checked by one forced failed refresh. Goal 6: the CSS guarantee, the fixture, and an audit of every data commit. Goal 9 shrinks if Z8-11 is taken.
* **Unverified prerequisites:** that the host deploys a commit pushed through the API; K7-42, the YouTube storage policy.
* **If the owner keeps the hook route, the minimum set is:** K7-1's floor on `facts.json` and its production key guard; K7-4 as written; K7-8's kill switch; Z5-8; the corrected line 553 (Z8-3).

### Z8-11. The content security policy costs the most of what remains and could be deferred under goal 1 - Severity: Major (missed)
* **Concerns:** Goal 9 (131-137); lines 450-458, 754-756, 840-842, 1151; step 8; Z5-6, K7-11, C6-13.
* **Discrepancy Description:** The site puts no visitor input into HTML (the sign text is filtered to a few characters and drawn on a canvas, `pantograph.ts:344`; `hoop.ts:263` writes only numbers; titles are escaped at build), loads no third-party script, and `X-Frame-Options` already covers framing. Before launch the policy protects almost nothing, yet it is the step the design calls riskiest, and it brings the inline script's hash, the post-build hash check, a report-only phase with nowhere to report to, a hand sweep, and three earlier findings.
* **Rationale & Recommendation:** Offer the owner a deferral to launch, with that reason, in goal 1's written deferral list; step 8 shrinks to the four simple headers and the cache rule. If the owner keeps the policy: take Z5-6 so no hash exists (browser floor Safari 17), drop "report-only period", run one sweep, add no report endpoint.

## Not checked by the reviewer

That the host deploys commits pushed through GitHub's API; that GitHub sends no notification for self-authored issues; whether fine-grained tokens must expire; the YouTube storage policy; how a line clamp interacts with the audit's new "headings are not clipped" check. It ran nothing. The route decision in Z8-1 changes goal 4, CUJs 3-5, the rollout and rollback section, and Stage 7's Blocker; those edits should wait for the owner's answer.
