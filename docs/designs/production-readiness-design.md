# Production readiness for the Stuff Made Here fan site

*   **Author:** fatoh2
*   **Status:** In Review (revised after the review of 2026-11-11)
*   **Date:** 2026-11-15

--------------------------------------------------------------------------------

## Overview

The site is a fan-made concept about the YouTube channel Stuff Made Here. It has
four pages and a 404, and every section is a working simulated machine. It is
live at `stuffmadehere.vercel.app` and has not been launched. Its first real
reader is meant to be Shane Wighton, who runs the channel. In this document
"the owner" means the site's author, who holds the repository and host
accounts. Shane is always called Shane.

Three documents lead here. A production review on 10 November 2026
([`docs/review/2026-11-10-production-review.md`](../review/2026-11-10-production-review.md))
found the site not ready to be called production. Six reviewers then tested a
plan to close that gap ([the brief](production-readiness.md)) and found it could
not be built as written. This design answered both, and a five-stage review of
it ([consolidated report](production-readiness-review/consolidated_review_report.md))
led to the revision below, with six decisions taken by the owner on
15 November.

It covers four packages of work in one document:

1.  **Facts.** The site's video facts are fetched from YouTube when the site is
    built, once a day, and nothing from YouTube's API is kept in the
    repository.
2.  **Fixed controls.** The fixed controls stay clear of the content, and the
    pages work with scripts off.
3.  **Setup and policy.** Visitor data, security headers, caching, the site's
    own typefaces, a privacy note, icons and a licence.
4.  **The "All videos" section.** Its phone defects are closed and its desktop
    layout is rebuilt to sketch A, chosen by the owner.

Nothing here launches the site. Search engines stay off until Shane has seen it,
and the address does not change.

## Terms

The site's own names, used throughout. The
[site design document](../superpowers/specs/2026-10-24-stuffmadehere-site-design.md)
describes each machine in full.

| Term | What it is | Where |
| --- | --- | --- |
| Nameplate | A riveted plate of figures on rolling drums (`.plate`, `odometer.ts`) | Home, "The numbers" |
| Video drum | The nameplate drum that shows the number of videos (`[data-key="videos"]`) | Home |
| Ledger | The scrolling list of every video (`#ledger`, rows `.row`) | Home, "All videos" |
| Camshaft | The drawn shaft beside the ledger; turning it scrolls the list (`camshaft.ts`) | Home, "All videos" |
| Lifted video | The ledger row the camshaft has raised; its still shows in the preview | Home, "All videos" |
| Launcher, flying card | A machine that throws a random video's card into the preview or the landing slot | Home, "All videos" |
| Landing slot | The space above the launcher where the card lands below 64em (`#landing`) | Home, "All videos" |
| Drawers | Six pull-out drawers, one per family of video (`#cabinet`, `drawers.ts`) | Home |
| Sorter | The belt and gates that sort all videos into six bins (`sorter.ts`) | About, "What he builds" |
| Gantry, carried part | The overhead machine that assembles the latest-video section part by part (`pickplace.ts`); a carried part is one it is moving | Home, "Building now" |
| Gimbal | The mount that holds the latest video's still and player (`gimbal.ts`) | Home, "Building now" |
| Still | A video's picture as YouTube serves it at `i.ytimg.com` | Everywhere |
| Menu key, menu door | The deadbolt control at the top right and the panel it opens (`#lockMenu`, `#lockList`) | Every page |
| Pin cylinder | The row of pins beside the menu key on desktop, one per section (`.lock__cyl`) | Every page, desktop |
| Placard | A small riveted label on a control (`.tag`) | Every page |
| Servo scroll | The page's own scrolling, which settles on each section; its three tuning sliders | Every page, pointer devices |
| Watch note | The line above the closing "WATCH" band (`.watch__note`) | Every page |
| Drawing sheet | The title block of figures on About (`.sheet__block`) | About |
| Days-since counter | The escapement that counts time since the latest upload | Ideas |
| Build log | A page that tells how the site was built | `log.html` |

**Sizes.** The layout audit checks eight sizes: 375x667, 390x844 and 430x932
(the phones, below 48em), 768x1024 (the tablet), 1024x768, 1366x768, 1440x900
and 1920x1080. "Desktop" means 64em and wider. Sign-off screenshots use seven
of them: the three phones, the tablet, and 1366, 1440 and 1920 wide.

## The Problem

**The site says things that stop being true.** The channel published its 42nd
video on 1 November. For nine days the nameplate said 42 while the headings,
lists and descriptions said 41, and a Home section presented an older video as
"the latest". Nobody noticed. On 10 November the new video was added by hand. It
took edits in four hand-typed copies of the video list and in about twenty
sentences that state the total, and the first headline written for it ran under
the menu key on phones while the layout audit still passed. The same work, with
the same risks, comes back at every upload, roughly every two months. The wrong
latest video was shown to the one reader most likely to check it.

**"Ready" has no test.** The production review was a hand session. The one
script in the repository, `scripts/audit.mjs`, checks section height, sideways
scroll and console errors, and decides none of the review's open items.

**The setup a public site needs was never done.** There are no security headers
beyond the one the host adds. Every static file is revalidated on every visit.
The typefaces load from Google on every page. The vote's daily limit stores each
voter's IP address in a record name, and can leave it there with no expiry.
There is no privacy note, no icon beyond an inline drawing, and no licence on a
public repository that holds a real person's portrait and titles.

**Fixed controls collide with content, and the pages fail without scripts.** Two
vertical tabs on the right edge overlap body text on desktop. With scripts off
the fallback navigation lands on the hero title on two pages and is invisible on
the other two. There is no skip link, each internal link goes through a
redirect, and the footer links are 24 px tall on phones.

**"All videos" has measured defects.** On phones the lifted video's preview is
cut off by the ledger's window, the "Scroll or swipe the list" placard sits on
it, and the landing slot shows an empty outlined box until a card lands. On
desktop at 1440 wide the heading is 26 px, the ledger is 640 px wide and the
preview 300 px wide, in a 1440 px section.

## The Proposed Answer

The site's video facts are fetched from YouTube when the production site is
built, once a day, and combined with two small hand-kept files: one says which
drawer each video belongs in, the other lists the site's machines. Every list,
count and the latest-video section are generated from them, so nothing is typed
twice. Nothing fetched from YouTube's API is committed. "Ready" gets a
checkable meaning: each open review item is closed by a named check or deferred
in a written list. The fixed controls, the setup and the "All videos" layout
follow, with the content security policy late in the order because it can stop
a machine from loading.

## Goals

Each goal names how it is checked. A goal with no passing check is not met.

1.  **Every open item of the production review is closed or deferred in
    writing.** The items are those under "Open, in order of weight" in the
    production review: items 1 to 8, and each bullet of item 9. Each has a
    closing check that passes, or an entry with its reason in a deferral list
    kept in the review file. Findings from a second run of the review go on a
    new list and do not reopen this one. *Check:* the table "Open review items"
    in the Detailed Implementation Plan has a passing check or a deferral entry
    on every row.
2.  **No hand-typed copy of the video list or of any figure drawn from it
    remains.** The ledger rows, the drawers and their counts, the sorter cards,
    every sentence that states a total, the nameplate's figures and the
    latest-video section are generated at build time. The build log's dated
    history is exempt. *Check:* a build with `FACTS_FIXTURE=new` adds one video
    and changes every generated place with no other edit.
3.  **The build may change facts; only a person writes about a video.** The
    build changes the list, the counts, the view figures and the latest video's
    title, still, link, date and length. A video's drawer, its one-sentence
    description and an optional headline come from the hand-kept file. A new
    video with no entry goes into "Everything else" and shows its title with no
    description. *Check:* the `FACTS_FIXTURE=new` build above, plus one
    scheduled production build seen in the host's log.
4.  **An unusable answer from YouTube changes nothing on the live site.** A
    production build that cannot get a usable answer fails with a named cause,
    the last good version stays live, and the owner is told by the host's
    failure notice and by the heartbeat monitor. A production build without the
    API key fails the same way. *Check:* the deliberate failure in step 7.
5.  **Every figure on every page comes from the build.** No page reads a figure
    from a run-time source. *Check:* `api/channel.ts` and `src/lib/live.ts` no
    longer exist, and no file in `src` calls `fetch` except the vote counter.
6.  **The latest-video heading fits any title.** It wraps at any point, is
    clamped to three lines, takes a size step by length, and never runs under
    the menu key. *Check:* the layout audit with `FACTS_FIXTURE=worst` at the
    eight sizes, including the two new checks.
7.  **Fixed controls stay clear of content, and the pages work without
    scripts.** The side tabs are gone and the servo sliders are in the menu
    door. With scripts off the navigation is readable and reaches every page,
    every video title is readable, and no control that needs scripts shows. A
    skip link moves focus to the main content. Internal links do not redirect.
    Footer links are at least 44 px tall below 48em. A part the gantry carries
    hides what it passes over, and the play button is visible on any still.
    *Check:* the step 3 exit checks.
8.  **The vote stores no address, its record always expires, and it refuses
    posts from other sites.** No endpoint returns an internal error string. A
    privacy note in the footer says what the browser keeps, how the vote's limit
    works, and which companies see a visitor's address. *Check:* the step 1 exit
    checks, and the note on all four pages.
9.  **The site serves its own typefaces, caches hashed files, and sends four
    simple headers and an enforced content security policy, without breaking a
    machine.** *Check:* the step 8 sweep in Chrome reports no policy message,
    and the step 2 and step 8 exit checks pass. WebKit is not tested; that is a
    stated limit.
10. **The repository says what may be reused, and the layout audit runs on every
    push.** An MIT licence covers the code and a second file lists by path what
    it does not cover. PNG and touch icons exist, the build log has its own
    share card, the README states no video total, and the audit workflow runs on
    every push to `main`. *Check:* the step 9 exit checks.
11. **The "All videos" section is right at every size.** Below 64em the lifted
    video's still shows whole in the landing slot, no placard covers it, and the
    landing slot always shows the lifted video's still. From 64em the section
    matches sketch A. *Check:* owner sign-off on screenshots at the seven
    sign-off sizes.
12. **Search stays off.** Every response carries `X-Robots-Tag: noindex` until
    the owner lifts it after Shane has seen the site. It is in force now; no step
    may remove it. *Check:* the response header on the four pages after the last
    deploy.

## Non-Goals

*   Launching the site, lifting `noindex`, or moving to another address.
*   A sitemap, structured data and canonical links. They do nothing while search
    is off; they wait for launch.
*   A `robots.txt` that disallows everything. It would stop crawlers from
    seeing the `noindex`.
*   A web manifest.
*   Committing data fetched from the YouTube API to the repository.
*   Rendering the video list in the browser from a live endpoint.
*   Hashing the files in `public/`, a nonce-based policy, Trusted Types, and
    `Cross-Origin-Embedder-Policy`.
*   Cutting image weight beyond two free changes: lazy loading for the
    latest-video still and re-encoding two textures at the same pixel size. The
    production review rates load times healthy and sets no target.
*   Hosting YouTube's stills on the site. The privacy note discloses them
    instead.
*   The 11 px labels on the sorter's bins. The site design document records them
    as a limit of that layout.
*   New machines, new image renders, a fifth page, and new tooling for links,
    headers or Lighthouse.
*   Rewriting the build log's captions and screenshots that say 41. They are
    dated history.
*   Anything a second run of the production review finds that the first did not.

## Open Questions

1.  **Does the first version of `src/data/machines.json` give the numbers the
    owner wants the site to state?** Answered by the owner's review of the file,
    before step 4 goes live.
2.  **Should the drawer names also leave the ledger on phones?** They are gone
    from 64em up. Answered by the owner at the step 6 sign-off.
3.  **Do Shorts, streams or premieres appear in this channel's uploads list, and
    is any known video 180 seconds or shorter?** Answered by the local
    classification run at the start of step 4.
4.  **Does a failed build started by the deploy hook send the owner a notice?**
    Answered by the deliberate failure in step 7.
5.  **How far back does the host's instant rollback reach on the free plan?**
    Answered by the owner in the host's dashboard before step 4.

Decisions already taken are listed under "Decisions that cross packages" and at
the start of the Technical Plan.

## Critical User Journeys (CUJs)

### CUJ 1: The channel uploads a video

*   **Given**: The site is live, the API key is set, and the hand-kept file has
    no entry for the new video.
*   **When**: The daily job runs at 05:00 UTC.
*   **Then**: The production site is rebuilt. The video is the last ledger row,
    in the "Everything else" drawer and on the sorter. The total and the
    "Everything else" count each rise by one; no other count changes. The
    latest-video section shows its title, still, link, date, length and view
    figure, with no description, and the heading fits at every size. Nobody
    edited anything.

### CUJ 2: The owner files the new video

*   **Given**: CUJ 1 has happened.
*   **When**: The owner adds one entry to the hand-kept file, with a drawer, a
    one-sentence description and, if wanted, a headline, and pushes it.
*   **Then**: The production build moves the video to its drawer, shows the
    sentence, and uses the headline in place of the title.

### CUJ 3: YouTube gives an unusable answer

*   **Given**: A production build with the API key.
*   **When**: The build gets a timeout, a quota error, an empty title, or a list
    missing a video the hand-kept file names.
*   **Then**: The build fails with a message naming the cause. The previous
    version stays live. The host's failure notice reaches the owner, and the
    heartbeat monitor raises an alarm if no build has succeeded for 30 hours.

### CUJ 4: A video is removed from the channel

*   **Given**: The hand-kept file names a video that YouTube no longer returns.
*   **When**: Any production build runs, scheduled or pushed.
*   **Then**: The build fails and names the video. The owner deletes its entry,
    and the next build passes without it. Until then nothing on the live site
    changes.

### CUJ 5: A build outside production

*   **Given**: A developer's computer, the layout audit, a preview deployment or
    a fork. None of them has the API key.
*   **When**: The site is built.
*   **Then**: The build makes no network call and uses made-up facts generated
    from the hand-kept file, the same every time.

### CUJ 6: A visitor with scripts off

*   **Given**: A browser that runs no scripts.
*   **When**: The visitor opens any of the four pages.
*   **Then**: The navigation sits above the title, is readable, and reaches every
    page. Every video title in the ledger and the drawers is readable. No
    control that needs scripts is shown.

### CUJ 7: A visitor votes

*   **Given**: The Ideas page in a browser.
*   **When**: The visitor taps a counter.
*   **Then**: The tap is counted, and the store keeps a one-day pseudonym, never
    the address.

### CUJ 8: Another website posts to the vote

*   **Given**: A page on another site.
*   **When**: It sends a POST to `/api/vote`.
*   **Then**: The post is refused with `403 {"ok":false,"reason":"origin"}` and
    nothing is counted.

### CUJ 9: A desktop visitor reads and adjusts the servos

*   **Given**: A 1440 px wide window with a mouse.
*   **When**: The visitor reads any section, then opens the menu door.
*   **Then**: Nothing fixed overlaps the text. The door holds the pages, this
    page's sections, the sound switch and the three servo sliders, and scrolls
    with the mouse wheel.

### CUJ 10: A keyboard visitor

*   **Given**: Any page, focus at the top.
*   **When**: The visitor presses Tab once and then Enter.
*   **Then**: A skip link appears, and focus moves to the page's `<main>`.

## Technical Plan (Architecture)

Six owner decisions of 15 November shape this section: the facts route (no
YouTube data in the repository), the content security policy now, deleting
`/api/channel`, a heading that absorbs long titles, a build-time module for the
scripts, and the 1280 px still. Three earlier ones also stand: sketch A for "All
videos", one hand-kept list of machines, and the audit on every push. The
rejected options are under Alternatives Considered.

### 1. Facts: one fetch, two hand-kept files, one daily job

#### YouTube's storage rule

YouTube's developer policies limit how long an API client may keep what the API
returns. Section III.E.4.b says a client "must not store statistics retrieved
as Non-Authorized Data for more than 30 days", and III.E.4.d limits other
non-authorized data to 30 calendar days before it is deleted or refreshed. So
nothing fetched from the API is committed. The production build fetches what it
needs and writes it only into the pages it deploys. Those pages are rebuilt
every day, so the live site holds data at most a day old for as long as the
daily job runs. The heartbeat monitor reports when it stops.

#### The hand-kept files

*   `src/data/videos.hand.json` holds, for each video id, the drawer it belongs
    in, and optionally a one-sentence description and a headline. It also holds
    a list of upload ids that are not videos and must be ignored. It is the only
    place a person writes about a video. Entries are listed oldest first.
*   `src/data/machines.json` lists the site's machines, described under
    "Decisions that cross packages".

Every id in the hand-kept file must come back from YouTube with a title. That is
the guard against a video vanishing. Deleting an entry is how the owner accepts
a removal.

#### What counts as a video

An upload is kept when it is filed in the hand-kept file, or when it is longer
than 180 seconds, is not a live or upcoming broadcast, and is not on the ignore
list. Uploads 180 seconds or shorter are treated as Shorts. A finished live
stream is kept like any video. The local classification run at the start of
step 4 checks this rule against the 42 known videos.

#### The generator

A Vite plugin, loaded from `vite.config.ts`. It is a plugin, not a script run
before the build, because the layout audit calls Vite's build directly and would
skip a separate script.

*   **In production** (`VERCEL_ENV` is `production`): with `YOUTUBE_API_KEY` set,
    the plugin fetches the facts. Without it, the build fails with "production
    build needs the YouTube API key". It never uses made-up facts.
*   **Everywhere else**: the plugin makes no network call. It generates made-up
    facts from the hand-kept file: one video per hand-kept id, with titles of
    realistic length and dates spaced from March 2020. `FACTS_FIXTURE=new` adds
    one unfiled video; `FACTS_FIXTURE=worst` adds one unfiled video with a
    100-character title containing one 30-character word.
*   **After a successful production build**, the plugin pings `HEARTBEAT_URL`.

#### The fetch pipeline

1.  Read the channel's uploads list, following `nextPageToken` until it is
    absent.
2.  Read each video's length, views, live status and still sizes, and the
    channel's subscriber and view totals, in batches of fifty.
3.  Keep the videos that count (the rule above). The date is
    `contentDetails.videoPublishedAt`.
4.  Check that every hand-kept id is present and every title is non-empty.
5.  Merge with the hand-kept files and fill the pages.

Any failed or timed-out request stops the build with the request named. The
pipeline does not compare its count with a total reported by YouTube: such
totals include uploads the list does not return, and a standing mismatch would
block every build.

#### The contract between the build and the pages

*   **Blocks** stand where a list repeats. In the HTML they are written
    `<!-- facts:ledger -->...<!-- /facts:ledger -->`, `facts:drawer:<key>` for
    each drawer's contents, and `facts:sorter`. The build replaces the contents
    between the markers.
*   **Tokens** stand for single values, written `{{facts.name}}`. They work in
    text and inside attribute values, and are replaced before Vite's own `%ENV%`
    pass. A numeric token takes `.words` for lower-case words and `.Words` for a
    capitalised word. An unknown token, an unknown block or a token left unfilled
    fails the build. The full list is in file 1.
*   **What blocks emit.** The ledger block emits `.ledger__year` separators and
    `.row` anchors carrying `data-id`, `data-views` and `data-still`, each
    holding `.row__title`, `.row__kind` and `.row__year`. Each drawer block
    emits that drawer's `.drawer__part` items. The sorter block emits
    `.sort__card` anchors carrying `data-family` and `aria-label="Title (Year)"`.
*   **What stays hand-written.** Every container a machine reads: `.drawer`,
    `.drawer__front`, `.drawer__slot`, `.drawer__bin`, `.drawers__head`,
    `.ledger__roll`, `.sort__bin`, `.sort__count`, the gimbal's
    `.gimbal__ring`, `.gimbal__frame`, `.gimbal__play` and `.gimbal__tilt`, and
    every `[data-part]` element the gantry assembles. The latest-video section
    and the days-since block are hand-written containers holding tokens, so
    nothing a machine reads is generated outside the three lists.
*   Titles are third-party input. The build escapes them for HTML text and for
    attribute values.

#### One name per drawer

The same drawer is called "Shop" in the ledger, "Everything else" in the drawers
and "The rest" on the sorter today. One table in the generator gives each of the
six drawers a key, a long name and a short name. Ledger rows and drawer fronts
use the long name. Sorter bins use the long name at 48em and wider and the short
name below.

#### The latest-video section

*   The heading is the hand-written headline when there is one, and the title
    when there is not. It wraps at any point, is clamped to three lines, and
    takes one of three size steps by length. Below 48em its width stops short of
    the menu key. It is one part for the gantry.
*   The sentence under it is assembled from facts: the date, the length in
    minutes, the description if there is one, and the view figure.
*   The still, the link, the play label and the Fire button's link come from the
    same video.

#### One writer

Every figure comes from the build. `/api/channel` and its client are deleted.
The scripts that need the latest video or the total read them from a small
module the build provides, `virtual:facts`, typed by `src/facts.d.ts`. The
camshaft's label counts its own rows.

#### The daily job

One function, `/api/refresh`, called by the existing 05:00 UTC schedule in place
of `/api/vote`. It reads the vote totals to keep the store active, then posts to
the deploy hook.

```text
05:00 UTC schedule ──(CRON_SECRET)──▶ /api/refresh
   1  totals() from api/_kv.ts              keeps the vote store active
   2  POST DEPLOY_HOOK_URL ──▶ production build on the host

production build
   no YOUTUBE_API_KEY ──▶ fails: "production build needs the YouTube API key"
   YOUTUBE_API_KEY ──▶ YouTube Data API ──▶ read ─▶ keep ─▶ check ──fail──▶ build fails,
                                                      │                  last good stays live,
                                                      ok                 host's failure notice
                                                      ▼
            facts in memory + videos.hand.json + machines.json
                 ──▶ blocks, tokens, virtual:facts ──▶ deploy ──▶ ping HEARTBEAT_URL

any other build (developer, CI, preview)
   made-up facts from videos.hand.json ──▶ the same generator, no network
```

The store is read before the hook is called, so the keep-alive holds even when
the hook fails. A rebuild runs every day whether or not anything changed;
identical output is accepted. Every push to `main` also builds in production, so
a push fails while YouTube is unreachable.

#### What the audit sees

The audit on every push builds with made-up facts, never with production's
data. What protects production's layout is the heading's clamp and size steps,
proven with the worst-case title, and the guard.

### 2. Fixed controls

*   **The right edge.** The two vertical tabs are removed. The sound switch
    already lives in the menu door. The three servo sliders move into the door
    as a third group under their own placard, shown where they are shown today:
    on devices with a pointer, and not under reduced motion. The door scrolls
    with the mouse wheel.
*   **Scripts off.** The pages stop using a script to mark themselves as
    scripted; they use the CSS media feature `scripting` instead (see the
    content security policy below). With scripts off, the menu door becomes an
    ordinary block above the title on a paper ground in ink, readable over any
    hero. The menu key, the pin cylinder, placards, replay buttons, the tilt
    button, the servo group and the sound switch are hidden. The ledger and the
    drawers open to full height so every title is readable.
*   **Skip link.** The first element in each page's body, visible on focus,
    pointing at `<main>`, which takes `tabindex="-1"`.
*   **Clean links.** Internal links point at `/about`, `/ideas` and `/log`. The
    host already serves these, and Vite's development and preview servers
    already map them to the `.html` files.
*   **Footer links.** At least 44 px tall below 48em.
*   **The gantry.** A part the gantry is carrying takes the section's background
    colour and sits above the placed parts, so it hides what it passes over.
    Today a carried paragraph is see-through and prints across the placed ones.
*   **The play button.** A paper-coloured triangle on an ink disc, in place of a
    dark triangle drawn straight on the still.

### 3. Setup and policy

*   **The vote.** The record that limits a visitor to fifty votes a day is named
    `rl:` plus the first 32 hex characters of an HMAC-SHA256 of the address and
    the UTC date, keyed with the store's existing token. The store holds a one-day
    pseudonym, not the address. The record is incremented and given its one-day
    expiry in one atomic script, so it cannot exist without an expiry. A POST
    whose `Origin` header is missing or names another host is refused. Every
    error returns a fixed reason.
*   **Typefaces.** The two families are served from the site under their present
    names, "Chivo" and "Saira Stencil One", because canvas code names them and
    three machines wait for them to load. The files sit with the hashed assets,
    so they are cached for a year.
*   **Caching.** Only `/assets/`, whose file names carry a hash, is marked
    cacheable for a year and immutable. Pages and the files in `public/` keep
    revalidating, or the daily rebuild would never reach a returning visitor.
*   **Simple headers.** `X-Content-Type-Options`, `Referrer-Policy`,
    `X-Frame-Options` and a `Permissions-Policy` that turns off only camera,
    microphone, geolocation, payment and USB. Motion sensors, autoplay and
    fullscreen stay allowed: the tilt control and the video player use them.
*   **Content security policy.** The inline script that marks a page as scripted
    is removed from the five pages, and every rule that depended on it moves into
    `@media (scripting: enabled)` or `@media (scripting: none)` (supported from
    Safari 17). With no inline script, the policy allows scripts from the site
    only and needs no hash. It allows inline style attributes, images from the
    site, `data:` and `i.ytimg.com`, fonts from the site, frames from
    `www.youtube-nocookie.com` and connections to the site. It ships report-only
    on a preview deployment for one sweep, then is enforced.
*   **Privacy note.** Three sentences in each page's footer, inserted by a token,
    approved by the owner before step 9 ships.
*   **Icons and cards.** A 32 px PNG and a 180 px touch icon rendered from the
    inline icon. The share-card script gains the build log, and all four cards are
    made again.
*   **Licence.** An MIT licence for the code, and a second file listing by path
    what it does not cover. The typefaces carry their own licence beside them.
*   **The production review file.** It gains the deferral list from goal 1 and a
    second list for findings outside this plan.

### 4. The "All videos" section

*   **Below 64em.** The lifted video's still moves out of the scrolling ledger
    into the landing slot above the launcher. That one change answers the three
    phone defects: nothing is cut off by the ledger's window, no placard sits on
    a still, and the slot always shows the lifted video. The same arrangement
    serves the tablet.
*   **From 64em.** Sketch A, chosen by the owner from three sketches made on the
    live section, with the drawer names removed from the ledger
    ([sketch](assets/all-videos-sketch-a.jpg), shown at four widths: 1024, 1366,
    1440 and 1920).
    *   Two columns in the proportion 7 to 5, bottoms aligned.
    *   Left: the heading at the house size on two lines, the note under it, then
        the ledger with the camshaft in a 110 px gutter on its left. Rows are
        taller and the ledger wider. Each row shows the title and the year.
    *   Right: the lifted video's still at the full column width, its title under
        it in bold, then the launcher, which scales with the window.
    *   The still is YouTube's 1280 px picture where one exists, falling back to
        the 640 px and then the 320 px one.
    *   The "Scroll or swipe the list" placard moves out of the ledger to the line
        between the note and the ledger, at the right.
    *   The flying card takes the preview's width.

    The sketch was checked at its four widths: one viewport tall, no sideways
    scroll, a two-line heading, nothing under the pin cylinder or the menu key.
    Its styles are the starting point for file 31.

### Decisions that cross packages

*   **What counts as a machine.** `src/data/machines.json` lists every machine
    with the phrase that names it in a sentence, the page it is on, whether it
    comes from one of Shane's videos or is new, and whether it counts toward the
    numbers the site states. Machines on every page, such as the menu key, count
    toward no page's number. The generator fills every machine count from this
    list. The README points at the list instead of stating counts. The first
    version is written from the README's rows and reviewed by the owner before
    any sentence reads from it.
*   **When the layout audit runs.** On every push to `main`, and by hand. It runs
    twice, on the plain made-up facts and with `FACTS_FIXTURE=worst`. It reports
    after the host has deployed, so it tells the owner about a break and does not
    prevent one.
*   **Order.**
    1.  The vote, the one item exposed today.
    2.  Typefaces, then an audit run on that change alone, since font metrics
        feed the audit's one-pixel tolerance.
    3.  Fixed controls.
    4.  The generator, with the production fetch, because once the lists are
        generated production needs real data.
    5.  The latest-video section and the audit's new checks.
    6.  "All videos".
    7.  The daily job and the deliberate failure.
    8.  Headers, caching and the content security policy.
    9.  Icons, cards, the privacy note, the licence, the README, the audit on
        every push.
    10. The production review's checks run again on production.

## Risks and Mitigations

| Risk | Mitigation | Check |
| --- | --- | --- |
| YouTube is unreachable during a production build | The build fails and the last good version stays live; pushes wait, or the host's instant rollback is used | Step 7 deliberate failure |
| The daily job stops, so live data ages past YouTube's 30-day rule | The heartbeat monitor emails the owner after 30 hours without a successful production build | The monitor shows the first ping after step 7 |
| A hook-started build fails without a notice | The heartbeat covers it whether or not the host sends one | Step 7 deliberate failure |
| The audit never sees production's data | The heading's clamp and size steps, proven with the worst-case title; the guard | Step 5 exit checks |
| The first production fetch at step 4 breaks the site | A failed build leaves the previous version live; the local classification run comes first | Step 4 exit checks |
| A new video with no hand entry is never flagged | It shows in "Everything else" with its title; the owner files it when they see it | CUJ 1 |
| The host's free plan limits builds | One scheduled build a day plus pushes | The host's usage page after a week |
| Preview deployments show made-up data | Previews are for checks only; the policy sweep needs no real data | None needed |
| A machine loads something the policy forgot | The report-only sweep before enforcement | Step 8 exit checks |

## Alternatives Considered

The licence, the servo sliders and self-hosted typefaces were settled in the
[brief](production-readiness.md) and are not weighed again. Each entry below
gives the option, what speaks for and against it, and the con that decided it.

### Alternative A: Render the video list in the browser from a live endpoint

*   **Pros**: No rebuild is needed; a new video shows within the endpoint's cache
    time.
*   **Cons**: There is no build to fail, so an unusable answer has no last good
    version to fall back to and nobody is told. With scripts off the list is
    absent. The layout would depend on data arriving after the page.
*   **Reason for Rejection**: It cannot keep the last good version live.

### Alternative B: Keep a real copy of the facts in the repository, refreshed by hand

*   **Pros**: Builds without the key show real data. Developers and the audit see
    what production sees, as of the last refresh.
*   **Cons**: The copy is YouTube API data kept in the repository, and it goes
    past the 30-day limit whenever nobody refreshes it. A production build that
    falls back to it ships stale facts without notice.
*   **Reason for Rejection**: It breaks YouTube's storage rule unless someone
    remembers to refresh it.

### Alternative C: The daily function commits the facts through GitHub's API

*   **Pros**: Every build works offline. Every data change is a push, so the
    audit sees production's data. The previous commit is the "before" for the
    guard.
*   **Cons**: The public history keeps every past copy of YouTube's data, which a
    strict reading of the 30-day rule counts as storage. A token that can write
    the repository sits on the host; leaked, it can push anything to `main`. The
    refresh stops when the token expires.
*   **Reason for Rejection**: The public history of YouTube data.

### Alternative D: A scheduled GitHub workflow that commits a data file

*   **Pros**: As Alternative C, with no token on the host.
*   **Cons**: GitHub switches a schedule off after 60 days without activity in
    the repository, and uploads are about that far apart. It shares
    Alternative C's history problem.
*   **Reason for Rejection**: The silent switch-off, for a job meant to run
    unattended.

### Alternative E: Refresh by hand after each upload

*   **Pros**: Nothing scheduled and no secrets.
*   **Cons**: It depends on someone noticing. The site was wrong for nine days in
    November before anyone did.
*   **Reason for Rejection**: Nobody noticed last time.

### Alternative F: Keep "before" in a facts file published by each build

*   **Pros**: Each build compares against what the last one published, so a video
    with no hand entry cannot vanish unnoticed.
*   **Cons**: Every build reads the live site over the network. Removals need
    their own list. The published file would itself be stored YouTube data.
*   **Reason for Rejection**: It adds state between builds that the hand-kept
    guard does not need.

### Alternative G: Rebuild only when a fact has changed

*   **Pros**: Far fewer builds, and fewer chances for a failure.
*   **Cons**: It needs compare code and somewhere to keep the last facts, which
    is stored YouTube data.
*   **Reason for Rejection**: It needs stored data that the daily rebuild avoids.

### Alternative H: Two layouts for the latest video, one curated and one fallback

*   **Pros**: A video with a headline keeps the present hand-set look exactly.
*   **Cons**: Two layouts double what the audit covers, and the fallback would be
    seen only on the day of an upload.
*   **Reason for Rejection**: The least tested layout would show at the moment
    that matters most.

### Alternative I: Stop the build when a title is too long for the heading

*   **Pros**: A cramped heading is never shown.
*   **Cons**: A legitimate long title leaves the site on the old latest video
    until the owner writes a headline.
*   **Reason for Rejection**: It stops the update that CUJ 1 promises.

### Alternative J: A script that runs before the build, in place of a plugin

*   **Pros**: Simpler to write and to read.
*   **Cons**: The layout audit calls the build directly and would skip it.
*   **Reason for Rejection**: The audit would test pages the generator never
    touched.

### Alternative K: Scripts read the latest video and the total from the page

*   **Pros**: One route from build to browser, as every existing machine already
    reads its data; two fewer files.
*   **Cons**: A misspelled attribute shows only at run time.
*   **Reason for Rejection**: The build-time module's values are typed and
    checked by the compiler.

### Alternative L: Keep `/api/channel` for subscribers and total views

*   **Pros**: The nameplate's two figures are at most an hour old.
*   **Cons**: About's drawing sheet states the same figures from the build, so the
    two pages can disagree for up to a day. A YouTube call runs in the browser.
*   **Reason for Rejection**: Two writers for the same figures.

### Alternative M: The 480 px still in the desktop preview

*   **Pros**: Every video has it; no size to record, no fallback, weight close to
    today's.
*   **Cons**: Visibly soft at about 750 px wide, and sketch A was approved with
    the sharp one.
*   **Reason for Rejection**: Softness at the size the sketch shows.

### Alternative N: A separate secret to key the vote's pseudonym

*   **Pros**: Independent of the store's token.
*   **Cons**: One more secret to create and keep.
*   **Reason for Rejection**: Whoever can read the records already holds the
    store's token, so a second secret adds nothing.

### Alternative O: One daily vote cap for everyone

*   **Pros**: Nothing about any visitor is kept.
*   **Cons**: One visitor can use up the day's votes for all.
*   **Reason for Rejection**: One visitor could block everyone else.

### Alternative P: Split this design into several documents

*   **Pros**: Smaller reviews; a blocker in one package would not hold the
    others.
*   **Cons**: The order between packages would be spread over documents, and
    shared files planned more than once.
*   **Reason for Rejection**: The cross-package order is the riskiest part.

### Alternative Q: Defer the "All videos" desktop layout, or sketch it during the build

*   **Pros**: Less work before approval.
*   **Cons**: The review would test a layout that does not exist.
*   **Reason for Rejection**: An untested layout in an approved plan.

### Alternative R: Sketch B, the picture leads

*   **Pros**: The largest still of any option.
*   **Cons**: The heading drops below the house size, and the list becomes a
    narrow index.
*   **Reason for Rejection**: The heading below the house size.

### Alternative S: Sketch C, a one-line banner title

*   **Pros**: The widest ledger.
*   **Cons**: The heading leaves the container the flying card measures from, and
    the title stops fitting one line at 1366 wide if the wording grows.
*   **Reason for Rejection**: It moves an element a machine measures.

### Alternative T: No machine counts in the copy

*   **Pros**: Nothing to keep true.
*   **Cons**: The site loses the line that says how much is Shane's and how much
    is invented, and the Ideas page's "six" stays hand-kept.
*   **Reason for Rejection**: A hand-kept count would remain.

### Alternative U: Machine counts stated once in a small file

*   **Pros**: One place to edit.
*   **Cons**: No list stands behind the numbers.
*   **Reason for Rejection**: Nothing could show the numbers are wrong.

### Alternative V: Run the layout audit by hand only

*   **Pros**: No workflow minutes.
*   **Cons**: Nothing unattended is ever checked.
*   **Reason for Rejection**: Breaks would wait for someone to look.

### Alternative W: Audit the live site daily

*   **Pros**: The only option that sees what a scheduled build produced.
*   **Cons**: GitHub switches a schedule off after 60 quiet days.
*   **Reason for Rejection**: The silent switch-off.

### Alternative X: A `robots.txt` that disallows everything

*   **Pros**: One file.
*   **Cons**: A crawler that may not fetch a page never sees its `noindex`, so
    the page can still be listed from links.
*   **Reason for Rejection**: It weakens the `noindex`.

### Alternative Y: Two scheduled jobs, one for the store and one for the refresh

*   **Pros**: Each job does one thing.
*   **Cons**: It relies on the host allowing two daily jobs.
*   **Reason for Rejection**: Reading the store first in one job keeps the
    keep-alive working even when the hook fails.

### Alternative Z: A policy with per-request nonces and no inline styles

*   **Pros**: The strictest policy.
*   **Cons**: The pages are static files with 41 inline style attributes;
    removing them is a rewrite this plan does not need.
*   **Reason for Rejection**: The cost of the rewrite before launch.

## Non-Functional Requirements

### Security and privacy

*   Four secrets, all in the host's production settings and none in the
    repository: `YOUTUBE_API_KEY` (exists), `CRON_SECRET`, `DEPLOY_HOOK_URL` and
    `HEARTBEAT_URL` (new). No code logs or returns any of them.
*   `/api/refresh` refuses every request with 401 when `CRON_SECRET` is unset or
    does not match, so its public address cannot start builds.
*   Video titles are third-party input. The build escapes them for HTML text and
    attribute values, and a unit test feeds it a title holding a tag and a quote.
*   The vote stores a one-day pseudonym, never an address, always with a one-day
    expiry.
*   Nothing fetched from the YouTube API is committed.

### Performance and cost

*   A production build makes about four YouTube requests per fifty videos, a few
    units of a daily quota of 10,000.
*   One scheduled build a day on the host, 365 a year, plus pushes.
*   Moving the typefaces to the site removes a render-blocking request to another
    origin and two connections.
*   Desktop previews load the 1280 px still where YouTube has one, often
    100-250 kB against about 20 kB today, so scrolling the ledger downloads more.
    The owner accepted this. Nothing else in this plan changes page weight.

### Rollout and rollback

*   Each step is its own commit. Steps 7 and 8 each need more than one
    deployment: the deliberate failure and its revert, and the policy as
    report-only and then enforced.
*   Steps 4 to 7 build on each other; only the most recent step can be undone by
    reverting one commit.
*   The kill switch for the daily job is turning off cron jobs in the project's
    settings, or deleting the deploy hook in the dashboard. Neither needs a
    build.
*   Rollback is the host's instant rollback, which needs no build. It pauses the
    promotion of later builds until undone.
*   Turning the policy from report-only to enforced, or back, is a change to one
    header's name.

## Additional Resources

*   [The production review](../review/2026-11-10-production-review.md)
*   [The brief and the owner's answers](production-readiness.md)
*   [The review of this design](production-readiness-review/consolidated_review_report.md),
    with one report per stage and the resolution in the same folder
*   [Sketch A for "All videos"](assets/all-videos-sketch-a.jpg)
*   [The site design document](../superpowers/specs/2026-10-24-stuffmadehere-site-design.md)
*   [YouTube API Services developer policies](https://developers.google.com/youtube/terms/developer-policies),
    section III.E.4

## Future Improvements

*   **At launch**: canonical links, a sitemap and structured data, and lifting
    `noindex`.
*   **Auditing production's data**: an audit run against the live site after each
    production deployment.
*   **A stricter policy**: moving the 41 inline style attributes into stylesheets
    would let the policy forbid inline styles.
*   **Drawer names on phones**: removing them below 64em too (Open Question 2).

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The work is ten steps, done in order. Each file below is listed once, with what
changes in it and at which step.

| Step | What it does |
| --- | --- |
| 1 | The vote: no address stored, an atomic expiry, the origin check, fixed error reasons; the shared store helper |
| 2 | Typefaces served from the site, then a layout audit run on that change alone |
| 3 | Fixed controls: side tabs removed, sliders in the menu door, scripts-off styling, skip link, internal links without redirects, 44 px footer links, an opaque carried part, a visible play button |
| 4 | The generator: the local classification run, the production fetch and guard, made-up facts elsewhere, the three blocks, every token, drawer names, machine counts, `virtual:facts`; `/api/channel` deleted |
| 5 | The latest-video section: wrapping, clamp and size steps; the worst-case fixture; the audit's two new checks and two new sizes; a second look at the gantry and the play button |
| 6 | "All videos": the landing slot below 64em and sketch A from 64em |
| 7 | The daily job: the deploy hook, the secrets, the heartbeat, the deliberate failure, then the schedule moves to `/api/refresh` |
| 8 | Four simple headers, the cache rule, the policy report-only, the sweep, then enforced |
| 9 | Icons, share cards, the privacy note, the licence, the README, the audit on every push |
| 10 | The production review's checks run again on production; the deferral list and the second list written |

### Open review items

The items under "Open, in order of weight" in the production review, each with
the goal, step and check that closes it, or its deferral.

| Item | Goal | Step | Closing check or deferral |
| --- | --- | --- | --- |
| 1 Facts no longer true | 2, 3, 4, 5 | 4, 5, 7 | Step 4 and step 7 exit checks |
| 2 Side tabs over text | 7 | 3 | `.servo-panel` absent; audit at eight sizes |
| 3 Crawlers and share previews | 10, 12 | 9 | Icons and the build log's card exist. Deferred to launch with reason "search is off": sitemap, structured data, canonical links, manifest |
| 4 Security headers | 8, 9 | 1, 8 | Step 1 and step 8 exit checks |
| 5 Caching, fonts, weight | 9 | 2, 8, 9 | Step 2 and step 8 exit checks; textures re-encoded. Deferred with reason "no target set": further weight cuts |
| 6 Privacy | 8 | 1, 9 | Step 1 exit checks; the note on four pages |
| 7 "All videos" composition | 11 | 6 | Owner sign-off at seven sizes |
| 8 Navigation with scripts off | 7 | 3 | Scripts-off screenshots of the four pages |
| 9 Internal links through redirects | 7 | 3 | Every internal link returns 200 with no redirect |
| 9 No skip link | 7 | 3 | Tab then Enter focuses `#main` on four pages |
| 9 Footer links 24 px; bin labels 11 px | 7 | 3 | Footer links at least 44 px. Deferred with reason "a limit of the sorter's layout": bin labels |
| 9 Gantry overlap | 7 | 3, 5 | A carried part has an opaque background |
| 9 Dark play triangle | 7 | 3, 5 | The triangle is paper on an ink disc |
| 9 No licence | 10 | 9 | `LICENSE` and `LICENSE-EXCLUSIONS.md` exist |
| 9 Audit by hand only | 10 | 9 | The workflow runs on a push |

### Exit checks by step

| Step | Exit check | Pass when |
| --- | --- | --- |
| 1 | POST to `/api/vote` with `Origin: https://example.com`, and with no `Origin` | Both return 403 with reason `origin` |
| 1 | One test vote, then list the store's records named `rl:*` and their time to live | Every name is `rl:` plus 32 hex characters, each with a time to live of at most 86400 s |
| 2 | `node scripts/audit.mjs --channel chrome` | Exit code 0 |
| 2 | Home's requests in a browser | None to `fonts.googleapis.com` or `fonts.gstatic.com` |
| 3 | The audit | Exit code 0 |
| 3 | `document.querySelector('.servo-panel')` on each page | `null` |
| 3 | Screenshots of the four pages with scripts off | The navigation above the title; every ledger and drawer title visible; no slider, replay button, placard or sound switch |
| 3 | Each internal link requested on production | 200, no redirect |
| 3 | Footer links at 390x844 | Each at least 44 px tall |
| 3 | Tab then Enter on each page | `document.activeElement.id` is `main` |
| 3 | Wheel over the open door at 1366x768 | The door scrolls, the page does not |
| 3 | During the gantry's assembly, any element with `is-carried` | Computed background colour is not transparent |
| 4 | `npm test` | Exit code 0 |
| 4 | `npm run build` with `FACTS_FIXTURE=new`, then search `dist` | The new video is the last `.row`, in the "Everything else" drawer and on the sorter; every total shows 43; no `{{` remains |
| 4 | The first production build's log | "facts: 42 videos from YouTube" and no error |
| 4 | Production pages | Every total shows 42; `/api/channel` returns 404 |
| 5 | The audit with `FACTS_FIXTURE=worst` | Exit code 0, with the two new checks, at eight sizes |
| 5 | Screenshots of the latest-video section with the worst-case title at the three phones | Owner sign-off |
| 5 | The step 3 gantry and play-button checks, repeated on the new section | Pass |
| 6 | The audit | Exit code 0 at eight sizes |
| 6 | Screenshots of "All videos" at the seven sign-off sizes | Owner sign-off |
| 7 | The deliberate failure (procedure in file 6) | The build fails naming the id; the live latest video is unchanged; the host's notice arrives for the pushed build and for the hook-started build |
| 7 | The heartbeat monitor after the next scheduled build | One ping received |
| 7 | The host's request log after the next 05:00 run | `/api/refresh` returned 200 and a production deployment followed |
| 8 | `curl -sI` on Home | The four simple headers and the policy header are present |
| 8 | The sweep on the report-only preview in Chrome: scroll each page, press play, open a drawer, fire the launcher, load Ideas, download the plate | No console message mentioning `Content-Security-Policy` |
| 8 | The same sweep on production after enforcement | No such message |
| 9 | The files in file 9 and file 10 | They exist |
| 9 | `README.md` | States no video total |
| 9 | The audit workflow on the step's push | Both runs pass |
| 10 | The checks listed under "How it was checked" in the production review, run against production | Results written into the review file, with the deferral list and the second list |

### Target Files to Create/Modify

#### 1. `build/facts.mjs` (Create)

*   **Type / Scope**: Build plugin and facts logic, plain JavaScript, so that
    `vite.config.ts` and the tests import it without a type package.
*   **Proposed Changes**:
    *   Step 4. `loadFacts(env)`:
        *   In production with the API key, it runs `fetchFacts`.
        *   In production without the key, it throws "production build needs the
            YouTube API key".
        *   Everywhere else it returns `fixtureFacts(hand, env.FACTS_FIXTURE)`.
    *   Step 4. `fetchFacts(key, { fetch, timeoutMs = 20000 })` runs the
        pipeline in the Technical Plan. The fetch is injectable so the timeout
        test does not wait.
    *   Step 4. `isVideo(item, hand)` applies the rule. `validateHand(hand,
        machines)` fails on an unknown `family`, `page` or `from`, and on an id
        both filed and ignored. `checkFacts(facts, hand)` fails on a missing hand
        id or an empty title.
    *   Step 4. `fixtureFacts(hand, variant)` makes one video per hand id, oldest
        first, with titles cycling through lengths of 20, 31, 44, 52 and 67
        characters and dates spaced evenly from 2020-03-04. `new` adds an unfiled
        video titled with 60 characters. `worst` adds an unfiled video whose
        title is 100 characters and contains the word
        `Antidisestablishmentarianisms0` (30 characters).
    *   Step 4. `DRAWERS`:

        | Key | Long name | Short name |
        | --- | --- | --- |
        | `cant-miss` | Can't miss | Can't miss |
        | `toolpath` | Toolpaths | Toolpaths |
        | `explosive` | Explosive | Explosive |
        | `lock` | Locks | Locks |
        | `assembly` | Assembly | Assembly |
        | `other` | Everything else | The rest |

    *   Step 4. `factsPlugin()` is the Vite plugin. Its `transformIndexHtml`
        hook runs with `order: 'pre'`, fills the blocks and replaces the tokens.
        An unknown or unfilled block or token fails the build. It serves
        `virtual:facts` exporting `latest` (`id`, `title`, `date`) and `total`.
        At the end of a successful production build it sends a GET to
        `HEARTBEAT_URL` when set.
    *   Step 4. Formatting rules:
        *   **Number words**: lower-case words from zero to ninety-nine, the figure
            from 100; `.Words` capitalises the first letter.
        *   **Minutes**: rounded half up from seconds.
        *   **Dates**: "4 March 2020" (long), "March 2020" (month), "2020-03-04"
            (ISO).
        *   **Millions**: two decimals for subscribers ("4.76"), whole for total
            views ("355").
        *   **View phrase**: from 1,000,000, "About X million people have watched
            it so far." with one decimal and a trailing ".0" dropped. From
            100,000, "About N people have watched it so far." with N rounded to
            the nearest 10,000. Below 100,000, an empty string.
        *   **Span in years**: whole years from the first video's date to the
            build date, rounded down.
        *   **Escaping**: HTML text and attribute escaping for every title.
    *   Step 4. The ledger rows carry `.row__inline` with the 320 px still;
        step 6 removes it. `data-still` is `maxres`, `sd` or `mq`, the largest
        size YouTube reports for the video, and `mq` in made-up facts.
    *   Step 4. The tokens:

        | Token | Value | Today's text | Where |
        | --- | --- | --- | --- |
        | `total` | Number of videos | 42 | Home: two meta descriptions, the door's "All 42", the section heading, "The same 42", the slip's "42 so far", the video drum's `data-odo` and text, the watch note. About: the drawing sheet, the watch note. Ideas and Log: the watch note |
        | `total.Words` | The same, capitalised words | Forty-two | About: "Forty-two videos in six years" |
        | `spanYears.words` | Span in years | six | About: "in six years" |
        | `cantMiss` | Videos in `cant-miss` | 10 | Home: the nameplate drum. About: the drawing sheet |
        | `cantMiss.Words` | The same, capitalised words | Ten | About: "Ten are machines that will not let you miss" |
        | `firstMonth` | First video's month | March 2020 | Home: "videos since March 2020" |
        | `firstIso` | First video's date | 2020-03-04 | About: "42 since 2020-03-04" |
        | `firstYear` | First video's year | 2020 | Home: the nameplate drum |
        | `buildMonth` | Build date's month | October 2026 | Home: "as of October 2026" |
        | `subscribersM` | Subscribers in millions | 4.76 | Home: the nameplate drum. About: "4.76M" |
        | `viewsM` | Total views in millions | 355 | Home: the nameplate drum. About: "355M" |
        | `mostViewed.id`, `.title`, `.viewsM` | The most-viewed video | the moving hoop, 28 | Home: the nameplate drum, label "views for his most watched video". About: detail D's still, link and caption |
        | `latest.id`, `.title`, `.headline`, `.dateLong`, `.minutes`, `.viewsPhrase`, `.description`, `.still`, `.size` | The latest video | The dog blaster | Home: the latest-video section, the Fire button's link. Ideas: the days-since block |
        | `drawer.<key>.count` | Videos in one drawer | 10, 8, 5, 2, 1, 16 | Home: drawer fronts. About: "0 of N" on each bin |
        | `drawer.<key>.long`, `.short` | Drawer names | as `DRAWERS` | Home: drawer fronts. About: bin labels |
        | `machines.home.video.words` | Home machines from Shane's videos | eight / six | Home: hero, latest-video section, footer |
        | `machines.home.new.words` | Home machines that are new | six | Home: hero, latest-video section, footer |
        | `machines.home.all.words` | All Home machines | twelve | Ideas: "The twelve on the home page" |
        | `machines.ideas.all.words`, `.Words` | Ideas machines | six, Six | Ideas: title, meta title, wordmark, lead, footer; Home: footer |
        | `machines.about.all.Words`, `.names` | About machines and their phrases | Three; "a painting robot, eight cameras, a sorting line" | About: footer |
        | `machines.ideas.names` | Ideas machine phrases | "table, pantograph, trebuchet, escapement, ratchets, split-flap" | Ideas: footer |
        | `privacyNote` | The note's text | none | Footer of the four pages |

        "Today's text" shows the hand-typed values; where they disagree today
        ("eight" and "six"), the reviewed `machines.json` decides.
*   **Why**: one place for every rule in goals 2 to 6.

#### 2. `build/facts.test.mjs` (Create)

*   **Type / Scope**: Unit tests on Node's built-in runner. No new dependency.
*   **Proposed Changes**: Step 4 onward. Each exported function has at least one
    case that passes its input and one that rejects bad input. Cases include:
    *   the rule: a 180-second upload, a filed 150-second video, an ignored id,
        an upcoming premiere, a finished live stream, an ordinary video;
    *   the checks: a missing hand id, an empty title, a timeout with an
        injected fetch;
    *   validation: an unknown family, an id both filed and ignored;
    *   `loadFacts` in production without the key;
    *   number words at 0, 42, 99 and 100, with `.Words`;
    *   the view phrase at 99,999, 100,000, 640,000 and 2,039,199;
    *   minutes at 1309, 1310 and 1350 seconds;
    *   the span in years;
    *   escaping a title with a tag and a quote;
    *   size steps at 18, 19, 40 and 41 characters;
    *   an unknown token and an unfilled block;
    *   the three fixture variants.
*   **Why**: every page depends on this logic.

#### 3. `src/data/videos.hand.json` (Create)

*   **Type / Scope**: Hand-kept data, committed.
*   **Proposed Changes**: Step 4. One entry per video, oldest first, with its
    drawer moved from `src/data/videos.ts`; the latest video also gets its
    description and headline from `index.html`.

    ```json
    {
      "ignore": [],
      "videos": {
        "BuRyQYf03xA": {
          "family": "other",
          "description": "A machine for washing a muddy dog without getting mud shaken on you.",
          "headline": "The dog blaster"
        }
      }
    }
    ```

    `family` is one of the six `DRAWERS` keys. `description` and `headline` are
    optional.
*   **Why**: the only place a person writes about a video, and the list the
    guard checks against.

#### 4. `src/data/machines.json` (Create)

*   **Type / Scope**: Hand-kept data, committed.
*   **Proposed Changes**: Step 4. One entry per machine, written from the
    README's rows and reviewed by the owner before any sentence reads from it.

    ```json
    [
      { "name": "a camshaft drum", "page": "home", "from": "new", "counts": true },
      { "name": "a moving hoop", "page": "home", "from": "video", "counts": true }
    ]
    ```

    `page` is `home`, `about`, `ideas`, `log` or `everywhere`; `everywhere`
    counts toward no page. `from` is `video` or `new`. `counts` says whether the
    entry enters the numbers.
*   **Why**: the owner's choice of one list, counted at build.

#### 5. `src/facts.d.ts` (Create)

*   **Type / Scope**: TypeScript declaration.
*   **Proposed Changes**: Step 4. Declares `virtual:facts` with
    `latest: { id: string; title: string; date: string }` and `total: number`.
*   **Why**: the type check covers `src`, and the scripts import that module.

#### 6. `api/refresh.ts` (Create)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 7. Accepts GET with `Authorization: Bearer
    <CRON_SECRET>`; any other request, or any request while `CRON_SECRET` is
    unset, gets 401. It calls `totals()` from `api/_kv.ts`, then sends a POST to
    `DEPLOY_HOOK_URL` when set. It returns `{ "store": boolean, "hook": boolean }`.

    The deliberate failure, in order:
    1.  Commit to `main` a hand-kept entry for the id `AAAAAAAAAAA`.
    2.  The pushed production build fails and names the id; check the host's
        notice and that the live latest video is unchanged.
    3.  Trigger the deploy hook once; that build fails the same way; check that a
        notice arrives for a hook-started build.
    4.  Revert the commit; the next build passes.
*   **Why**: one scheduled job for the rebuild and the store's keep-alive.

#### 7. `api/_kv.ts` (Create)

*   **Type / Scope**: Shared module. Files starting with `_` are not deployed as
    functions.
*   **Proposed Changes**: Step 1. `kv()`, `cmd()` and `totals()` move here from
    `api/vote.ts`, plus `limit(name)`, which runs one `EVAL` of
    `local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], 86400) end return n`.
*   **Why**: the store's access code lives in one file, and the keep-alive needs
    no request to the site's own address.

#### 8. `src/assets/fonts/chivo-latin.woff2`, `src/assets/fonts/saira-stencil-one-latin.woff2`, `src/assets/fonts/OFL.txt` (Create)

*   **Type / Scope**: Font files and their licence.
*   **Proposed Changes**: Step 2. The files the pages load from Google today: the
    variable Chivo covering weights 400 to 900, and Saira Stencil One, both under
    the SIL Open Font License, whose text sits beside them.
*   **Why**: goal 9. Under `src/assets` the build gives them hashed names.

#### 9. `public/icon-32.png`, `public/apple-touch-icon.png` (Create)

*   **Type / Scope**: Two images, rendered by `scripts/og.py`.
*   **Proposed Changes**: Step 9. The inline icon rendered at 32 and 180 px.
*   **Why**: goal 10, with no new Python dependency.

#### 10. `LICENSE` and `LICENSE-EXCLUSIONS.md` (Create)

*   **Type / Scope**: Licence files.
*   **Proposed Changes**: Step 9.
    *   `LICENSE` is the MIT text with the copyright line "Fathallah Haj".
    *   `LICENSE-EXCLUSIONS.md` lists what it does not cover:
        *   `src/data/portrait.ts`;
        *   `public/og/` and `public/log/`;
        *   `public/parts/`, the generated renders and textures;
        *   `docs/designs/assets/`, sketches that show Shane's stills;
        *   `src/assets/fonts/`, under its own licence.

        It states that Shane's name, titles and pictures are his.
*   **Why**: the owner's licence decision, with the boundary drawn by path.

#### 11. `public/og/log.jpg` (Create), `public/og/home.jpg`, `public/og/about.jpg`, `public/og/ideas.jpg` (Modify)

*   **Type / Scope**: Share cards, made by `scripts/og.py`.
*   **Proposed Changes**: Step 9. All four made again from the finished pages.
    The Home card today states the old machine counts.
*   **Why**: goal 10.

#### 12. `vite.config.ts` (Modify)

*   **Type / Scope**: Build configuration.
*   **Proposed Changes**: Step 4. Registers `factsPlugin()`.
*   **Why**: the generator runs wherever the build runs, including the audit.

#### 13. `package.json` (Modify)

*   **Type / Scope**: Scripts. No dependency is added.
*   **Proposed Changes**: Step 4. `"test": "node --test build/facts.test.mjs"`.
    `"build": "tsc --noEmit && node --test build/facts.test.mjs && vite build"`.
*   **Why**: a failing rule stops a deployment as a type error does.

#### 14. `index.html` (Modify)

*   **Type / Scope**: Home page.
*   **Proposed Changes**:
    *   Step 2. The three Google font lines are removed.
    *   Step 3. The inline `js` script is removed (its rules move to the
        `scripting` media feature). The servo panel and its two tabs are removed.
        The door gains `<div class="lock__servo" id="lockServo">` holding the
        three sliders, their read-outs and the reset button with their present
        ids. `#lockList` gets `data-own-wheel`. A skip link
        `<a class="skip" href="#main">` becomes the first element in the body,
        and `<main>` gets `id="main" tabindex="-1"`. Links to `/about.html`,
        `/ideas.html` and `/log.html` become `/about`, `/ideas` and `/log`.
    *   Step 4. The ledger rows, the six drawers' contents and every figure
        listed against Home in file 1's token table are replaced by blocks and
        tokens. The nameplate's label "views for the moving hoop, his most
        watched" becomes "views for his most watched video".
    *   Step 5. The latest-video heading becomes one `.line.part[data-part]`
        holding `{{facts.latest.headline}}`, with `data-size="{{facts.latest.size}}"`
        on `.now__stack`. The sentence, link, still, alt text and play label
        become tokens. The still gains lazy loading. The Fire button's link
        becomes a token.
    *   Step 6. The "Scroll or swipe the list" placard moves out of `#ledger` to
        the line between the note and the ledger. The landing slot starts with no
        image and no empty outline.
    *   Step 9. Links for the two PNG icons. The privacy note token in the
        footer.
*   **Why**: the page holds two of the four hand-typed lists and most stated
    figures.

#### 15. `about.html` (Modify)

*   **Type / Scope**: About page.
*   **Proposed Changes**: Step 2, fonts. Step 3, the inline script, the servo
    panel, the door group, `data-own-wheel`, the skip link and `<main id="main">`,
    clean links. Step 4, the sorter block, the bin labels and counts, and every
    figure listed against About in file 1's token table, including the footer.
    Step 9, icon links and the privacy note.
*   **Why**: it holds the third hand-typed list and seven stated figures.

#### 16. `ideas.html` (Modify)

*   **Type / Scope**: Ideas page.
*   **Proposed Changes**: Step 2, fonts. Step 3, the inline script, the servo
    panel, the door group, `data-own-wheel`, the skip link and `<main id="main">`,
    clean links. Step 4, the days-since block's picture, link and caption as
    tokens, and every "six" and "twelve" listed against Ideas in file 1's token
    table. Step 9, icon links and the privacy note.
*   **Why**: its counter, its link and its counts all drifted.

#### 17. `log.html` (Modify)

*   **Type / Scope**: Build log page.
*   **Proposed Changes**: Step 2, fonts. Step 3, the inline script, the servo
    panel, the door group, `data-own-wheel`, the skip link and `<main id="main">`,
    clean links. Step 4, the watch note's total. Step 9, icon links, the privacy
    note, and its share image pointing at `/og/log.jpg`. The dated captions that
    say 41 are not touched.
*   **Why**: shared chrome, one stated total, and the card it lacks.

#### 18. `404.html` (Modify)

*   **Type / Scope**: Not-found page.
*   **Proposed Changes**: Step 2, remove the three font lines. Step 3, remove the
    inline script. Step 9, add icon links. Its list of three pages goes on the
    second list.
*   **Why**: it loads the same typefaces and icon.

#### 19. `src/data/videos.ts` (Modify)

*   **Type / Scope**: TypeScript module.
*   **Proposed Changes**: Step 4. The list, the drawer names and the `Video` type
    are removed. It re-exports `latest` and `total` from `virtual:facts` and keeps
    `watchUrl` and `thumb`. `channelUrl`, which nothing imports, is removed.
*   **Why**: it stops being a copy of the list.

#### 20. `src/main.ts` (Modify)

*   **Type / Scope**: Home page entry.
*   **Proposed Changes**: Step 3. Passes `#lockServo` to `mountServo`. Step 4. The
    lock's label for the "All videos" pin reads `total`; the block that set the
    nameplate from `/api/channel` is removed. The `#top` handler stays: the skip
    link points at `#main`.
*   **Why**: one writer.

#### 21. `src/ideas.ts` (Modify)

*   **Type / Scope**: Ideas page entry.
*   **Proposed Changes**: Step 3, passes `#lockServo` to `mountServo`. Step 4,
    the days-since counter starts from `latest.date` in `virtual:facts`; the
    run-time request and the code it fed are removed.
*   **Why**: one writer.

#### 22. `src/about.ts`, `src/log.ts` (Modify)

*   **Type / Scope**: Page entries.
*   **Proposed Changes**: Step 3. Each passes `#lockServo` to `mountServo`.
*   **Why**: the panel they pass today is removed.

#### 23. `src/lib/live.ts` (Delete)

*   **Type / Scope**: Client for `/api/channel`.
*   **Proposed Changes**: Step 4. Deleted.
*   **Why**: the owner deleted the endpoint.

#### 24. `api/channel.ts` (Delete)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 4. Deleted.
*   **Why**: every figure comes from the build.

#### 25. `api/vote.ts` (Modify)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 1.
    *   It imports the store helpers from `api/_kv.ts`.
    *   The record name is `rl:` plus the first 32 hex characters of
        HMAC-SHA256(store token, address + "|" + UTC date as YYYY-MM-DD),
        counted with `limit()`.
    *   A POST whose `Origin` is missing, or whose host differs from the
        request's host, returns 403 `{"ok":false,"reason":"origin"}`.
    *   Failures return the fixed reasons `origin`, `bad request`,
        `unknown idea`, `enough for today` and `store`; the caught error's text
        is never returned.
*   **Why**: goal 8.

#### 26. `vercel.json` (Modify)

*   **Type / Scope**: Host configuration.
*   **Proposed Changes**:
    *   Step 7. The schedule's path changes from `/api/vote` to `/api/refresh`.
    *   Step 8. Headers on every response, beside `X-Robots-Tag: noindex`:
        *   `X-Content-Type-Options: nosniff`
        *   `Referrer-Policy: strict-origin-when-cross-origin`
        *   `X-Frame-Options: DENY`
        *   `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
    *   On `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`.
    *   The policy, first as `Content-Security-Policy-Report-Only` and after the
        sweep as `Content-Security-Policy`:
        `default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; font-src 'self'; frame-src https://www.youtube-nocookie.com; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`.
*   **Why**: goals 9 and 12.

#### 27. `src/mechanisms/servo.ts` (Modify)

*   **Type / Scope**: Servo scroll.
*   **Proposed Changes**: Step 3. `mountServo` takes the door's `#lockServo` in
    place of the panel. The toggle, the open state and the hide-over-the-hero
    observer are removed. Where it removed the panel on touch devices and under
    reduced motion, it removes the group.
*   **Why**: the sliders moved; the tabs are gone.

#### 28. `src/mechanisms/pickplace.ts` (Modify)

*   **Type / Scope**: The gantry.
*   **Proposed Changes**: Step 3. A part has the class `is-carried` from pick to
    drop.
*   **Why**: the style for that class makes a carried part opaque.

#### 29. `src/mechanisms/camshaft.ts` (Modify)

*   **Type / Scope**: Camshaft, ledger and launcher.
*   **Proposed Changes**: Step 4, the list's label uses `cams.length`. Step 6:
    *   Below 64em, the lifted row sets the landing slot's still, link and
        caption, and the in-list preview code is removed.
    *   From 64em, the preview asks for the size in the row's `data-still`.
    *   The flying card takes the preview's width.
    *   Still and watch addresses use `thumb()` and `watchUrl()`.
*   **Why**: production review item 7, and sketch A's larger still.

#### 30. `src/styles/tokens.css` (Modify)

*   **Type / Scope**: Design tokens.
*   **Proposed Changes**: Step 2. Two `@font-face` rules for "Chivo" (weights
    400 to 900) and "Saira Stencil One", with `font-display: swap`.
*   **Why**: the family names stay the same, so no other rule or canvas code
    changes.

#### 31. `src/styles/page.css` (Modify)

*   **Type / Scope**: Shared stylesheet.
*   **Proposed Changes**:
    *   Step 3. Every `.js` and `html:not(.js)` rule moves into
        `@media (scripting: enabled)` or `@media (scripting: none)`. The servo
        panel's rules are removed and `.lock__servo` is styled as a third group
        of the door.

        With scripts off, `.lock__list` is a block above the title on
        `var(--paper)` in `var(--ink)`. `.lock__key`, `.lock__cyl`, `.tag`,
        `.replay`, `.gimbal__tilt`, `.lock__servo` and `.lock__sound` are
        hidden, and `.ledger` and `.drawer__slot` have auto height.

        `.skip` sits off-screen until focused. Footer links are at least 44 px
        tall below 48em. `.part.is-carried` takes the section's background
        colour and a higher stacking order. `.gimbal__play` draws a
        `var(--paper)` triangle on a `var(--ink)` disc.
    *   Step 5. `.now__stack` loses `white-space: nowrap` and gains
        `overflow-wrap: anywhere` and a three-line clamp. Its size steps:
        *   `data-size="l"` (up to 18 characters) keeps today's
            `min(7.4vw, 11svh)` and `13.6vw` below 48em;
        *   `m` (up to 40) is 70% of that;
        *   `s` (beyond 40) is 50%.

        Below 48em its width stops 7.5rem short of the right edge.
    *   Step 6. From 64em, "All videos" takes sketch A's arrangement:

        ```css
        #all { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
               column-gap: clamp(2rem, 4vw, 4rem); align-items: end; }
        #all .all__inner { margin-left: 110px; max-width: none; }
        #all .all__head { font-family: var(--font-display); font-weight: 900;
               text-transform: uppercase; letter-spacing: -0.04em; line-height: 0.92;
               font-size: var(--step-head); margin: 0 0 1rem -110px; max-width: 13ch; }
        #all .all__note { margin: 0 0 2rem -110px; font-size: 1rem; max-width: 44ch; }
        #all .ledger { height: min(44svh, 470px); }
        #all .row { grid-template-columns: 1fr 56px; height: 3rem; }
        #all .row__kind { display: none; }
        #all .ledger__year { height: 3rem; }
        #all .row__title { font-size: 1.125rem; }
        #all .all__side { min-width: 0; grid-template-columns: minmax(0, 1fr);
               gap: 1.5rem; justify-items: stretch; align-content: end; }
        #all .all__preview { width: 100%; height: auto; }
        #all .all__preview img { height: auto; aspect-ratio: 16 / 9; display: block; }
        #all .all__preview figcaption { font-size: 1.0625rem; font-weight: 700;
               color: var(--ink); }
        #all .launcher { grid-template-columns: clamp(150px, 15vw, 230px) 1fr; }
        #all .launcher canvas { width: clamp(150px, 15vw, 230px); height: auto;
               aspect-ratio: 200 / 190; }
        ```

        Below 64em the in-list preview's rules are removed. The landing slot
        shows the lifted video and has no empty outline.
    *   Step 9. The privacy note's style in the footer.
*   **Why**: most of packages 2 and 4 is styling.

#### 32. `src/styles/about.css` (Modify)

*   **Type / Scope**: About stylesheet.
*   **Proposed Changes**: Step 3. Its `.js` and `html:not(.js)` rules move into
    the `scripting` media feature, as in file 31.
*   **Why**: the inline script is removed from every page.

#### 33. `scripts/audit.mjs` (Modify)

*   **Type / Scope**: The layout audit.
*   **Proposed Changes**: Step 5.
    *   `SIZES` gains `[1024, 768]` and `[1920, 1080]`.
    *   The build it runs passes `FACTS_FIXTURE` through from the environment.
    *   **Not clipped**: every visible `h1`, `h2`, `h3` and `.wordmark` that is
        not `.sr-only` and not inside a canvas machine fails when
        `scrollWidth > clientWidth + 1` or `scrollHeight > clientHeight + 1`.
    *   **Not under the key**: the same elements fail when a rectangle from
        `Range.getClientRects()` of their text overlaps the rectangle of
        `#lockMenu` or `.lock__cyl` by more than 1 px.
    *   A failure in a section this plan does not touch is reported and written
        on the production review's second list.
*   **Why**: goal 6, and the fault this guards against has already happened once.

#### 34. `.github/workflows/audit.yml` (Modify)

*   **Type / Scope**: Continuous integration.
*   **Proposed Changes**: Step 9. A trigger on pushes to `main` beside the manual
    one. A second run with `FACTS_FIXTURE=worst`. The comment about scarce
    minutes is replaced by "a public repository's minutes are not metered".
*   **Why**: the owner's choice of every push.

#### 35. `scripts/og.py` (Modify)

*   **Type / Scope**: Share-card and icon script.
*   **Proposed Changes**: Step 9.
    *   A fourth card for the build log, ready when `#reel` is visible, with a
        limit of 8 seconds.
    *   It also renders the inline icon at 32 and 180 px into `public/`.
*   **Why**: the build log shares the Home card today, and the icons need no new
    dependency.

#### 36. `public/parts/milled.jpg`, `public/parts/plate-blue.jpg` (Modify)

*   **Type / Scope**: Textures.
*   **Proposed Changes**: Step 9. Encoded again at the same pixel size, and kept
    only if the owner sees no difference at full size on `plate-blue.jpg` on the
    hero, and on `milled.jpg` on the hero's cut letters and on the Ideas table
    and pantograph plates.
*   **Why**: one of the two free weight savings.

#### 37. `README.md` (Modify)

*   **Type / Scope**: Documentation.
*   **Proposed Changes**: Step 9.
    *   **"Updating the videos"** is rewritten for the hand-kept file, the
        generator and the daily job.
    *   **"Live parts"** drops `/api/channel`, and adds `/api/refresh` and the
        four secrets.
    *   **Counts:** the mechanism headings stop stating counts and point at
        `src/data/machines.json`.
    *   **Stale lines** are corrected: line 20 (the audit "only when started by
        hand"), line 44 (`videos.ts`), line 118 (the escapement and the live
        endpoint) and line 121 ("the panel on the right").
    *   **Wording:** "photograph" becomes "generated texture".
    *   **"Run it"** gains `npm test`, and how to set `FACTS_FIXTURE` in
        PowerShell: `$env:FACTS_FIXTURE='worst'; npm run build`.
    *   **The file list** gains `build/` and the two hand-kept files.
    *   **A licence section** points at the two licence files.
*   **Why**: the README must not state the figures the build now owns.

#### 38. `docs/review/2026-11-10-production-review.md` (Modify)

*   **Type / Scope**: The production review.
*   **Proposed Changes**: Step 10. For each open item, the check that closed it
    and its result, or its deferral with the reason, as in the table "Open
    review items". A second list for findings outside this plan, starting with
    the not-found page's three links.
*   **Why**: goal 1.

#### 39. `docs/superpowers/specs/2026-10-24-stuffmadehere-site-design.md` (Modify)

*   **Type / Scope**: The site design document.
*   **Proposed Changes**: Step 10.
    *   A new numbered section records this round and points at this design.
    *   Its "photographed" (lines 179 and 258) becomes "generated".
    *   The textures are recorded as two generated textures, with
        `milled-680.jpg` as a resized copy.
*   **Why**: every earlier round is recorded there.

### What the owner does outside the repository

*   Before step 4: checks how far back the host's instant rollback reaches, and
    reviews `src/data/machines.json`.
*   During step 5: signs off the latest-video screenshots with the worst-case
    title at the three phones.
*   During step 6: signs off "All videos" at the seven sign-off sizes.
*   Before step 7: creates a deploy hook for `main` in the host's dashboard,
    creates a free heartbeat monitor that emails after 30 hours without a ping,
    and adds `DEPLOY_HOOK_URL`, `CRON_SECRET` and `HEARTBEAT_URL` to the
    production settings.
*   During step 7: confirms the failure notices and the heartbeat's first ping.
*   Before step 8: turns off the host's toolbar for preview deployments.
*   Before step 9 ships: approves the privacy note's text. The proposed text:
    "This site keeps three things in your browser: whether sound is on, whether
    the hoop has shown its homing run, and the votes you have cast. To limit
    votes to fifty a day, the server keeps a one-day code made from your
    address, never the address itself. Vercel, which hosts the site, and
    YouTube, when a still or the player loads, see your address as any web
    server does."

### Verification Plan

*   **Compilation/Build**: `npm run build`, which type-checks, runs the unit tests
    and builds with made-up facts. In PowerShell, set a fixture first with
    `$env:FACTS_FIXTURE='new'`.
*   **Unit Tests**: `npm test`, the cases under file 2.
*   **Static Analysis & Linting**: the type check in the build. No linter is
    added.
*   **Test Coverage Requirement**: every exported function of `build/facts.mjs`
    has a case that passes its input and a case that rejects bad input.
*   **E2E/Integration**: `node scripts/audit.mjs --channel chrome`, plain and with
    `FACTS_FIXTURE=worst`, at the eight sizes with the two new checks; then the
    exit checks of each step, in the table "Exit checks by step".

--------------------------------------------------------------------------------

*Drafted with the Elephant-Goldfish Model (EGM) review process.*
