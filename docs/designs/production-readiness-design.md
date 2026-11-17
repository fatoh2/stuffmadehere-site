# Production readiness for the Stuff Made Here fan site

*   **Author:** fatoh2
*   **Status:** In Review (revised after the second review, 2026-11-17)
*   **Date:** 2026-11-17

--------------------------------------------------------------------------------

## Overview

The site is a fan-made concept about the YouTube channel Stuff Made Here. It has
four pages and a 404, and every section is a working simulated machine. It is
deployed at `stuffmadehere.vercel.app`, hidden from search, and not yet
announced. Its first real reader is meant to be Shane Wighton, who runs the
channel. In this document "the owner" means the site's author, who holds the
repository and host accounts. Shane is always called Shane.

Four documents lead here. A production review on 2026-11-10
([`docs/review/2026-11-10-production-review.md`](../review/2026-11-10-production-review.md))
found the site not ready to be called production. Six reviewers then tested a
plan to close that gap ([the brief](production-readiness.md)) and found it could
not be built as written. This design answered both. A five-stage review of it
([first consolidated report](production-readiness-review/consolidated_review_report.md))
led to a revision, with six decisions taken by the owner on 2026-11-15. A second
five-stage review
([second consolidated report](production-readiness-review/round-2/consolidated_review_report.md),
[its resolution](production-readiness-review/round-2/goldfish_review_report.md))
led to the revision below, with eight more decisions taken by the owner on
2026-11-17.

It covers four packages of work in one document:

1.  **Facts.** The site's video facts are fetched from YouTube on every
    production build: once a day on a schedule, and on every push to `main`.
    Nothing from YouTube's API is kept in the repository.
2.  **Fixed controls.** The fixed controls stay clear of the content, and the
    pages work with scripts off.
3.  **Setup and policy.** Visitor data, security headers, caching, the site's
    own typefaces, a privacy note with YouTube's terms, icons and a licence.
4.  **The "All videos" section.** Its phone defects are closed and its desktop
    layout is rebuilt to sketch A, chosen by the owner.

Nothing here launches the site (see "Launch" under Terms). Search engines stay
off until Shane has seen it, and the web address does not change.

## Terms

The site's own names, used throughout. The
[site design document](../superpowers/specs/2026-10-24-stuffmadehere-site-design.md)
describes each machine in full.

| Term | What it is | Where |
| --- | --- | --- |
| Nameplate | A riveted plate of figures on rolling drums (`#nameplate`, `odometer.ts`) | Home, "The numbers" |
| Video drum | The nameplate drum for the number of uploads (`[data-key="videos"]`) | Home |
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
| Fixed controls | The controls fixed to the window: the menu key, the pin cylinder, and today the "Servo scroll" and "Sound off" tabs on the right edge | Every page |
| House size | `--step-head`, the size of the other section headings, 88 px at 1440 wide | Every page |
| Video file | `src/data/videos.hand.json`, the hand-kept file that puts each video in a drawer | The build |
| Fixture facts | The made-up facts every build outside production uses, generated from the video file | Builds outside production |
| Presence check | The build's check that every id in the video file comes back from YouTube (see "The hand-kept files") | Production builds |
| Heartbeat monitor | An outside service that emails the owner when `HEARTBEAT_URL` has had no ping for 30 hours | Outside the site |
| Launch | Lifting `noindex` and announcing the site, after Shane has seen it | Not in this plan |

**Sizes.** The layout audit checks six sizes today: 375x667, 390x844 and
430x932 (the phones, below 48em), 768x1024 (the tablet), 1366x768 and 1440x900.
Step 5 adds 1024x768 and 1920x1080, making eight. "Desktop" means 64em and
wider. Sign-off screenshots use all eight sizes.

## The Problem

**The site says things that stop being true.** The channel published its 42nd
video on 2026-11-01. For nine days the nameplate said 42 while the headings,
lists and descriptions said 41, and a Home section presented an older video as
"the latest". Nobody noticed. On 2026-11-10 the new video was added by hand. It
took edits in four hand-typed copies of the video list and in about twenty
sentences that state the total, and the first headline written for it ran under
the menu key on phones while the layout audit still passed. The same work, with
the same risks, comes back at every upload, roughly every two months.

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
desktop at 1440 wide the heading is 26 px against the house size of 88 px, and
the ledger (640 px) and preview (300 px) together use 940 of the section's
1440 px.

## The Proposed Answer

The site's video facts are fetched from YouTube on every production build: once
a day on a schedule, and on every push to `main`. They are combined with two
small hand-kept files: one says which drawer each video belongs in, the other
lists the site's machines. Every list, count and the latest-video section are
generated from them, so nothing is typed twice. Nothing fetched from YouTube's
API is committed, and the site follows YouTube's other rules for API clients.
"Ready" gets a checkable meaning: each open review item is closed by a named
check or deferred in a written list. The fixed controls, the setup and the "All
videos" layout follow, with the content security policy late in the order
because it can stop a machine from loading.

## Goals

Each goal names how it is checked. A goal with no passing check is not met.
Step numbers refer to the step table at the start of the Detailed
Implementation Plan, and file numbers to its file list.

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
    description and an optional headline come from the video file. A new video
    with no entry goes into "Everything else" and shows its title with no
    description. *Check:* the `FACTS_FIXTURE=new` build above, plus one
    scheduled production build seen in the host's log.
4.  **An unusable answer from YouTube changes nothing on the live site.** A
    production build that cannot get a usable answer fails with a named cause,
    and the last good version stays live. A production build without the API
    key fails the same way. The heartbeat monitor emails the owner once the live
    site is more than about a day old; the host's failure notice may also
    arrive. *Check:* the unit test of `loadFacts` in production without the key
    (step 4), and the deliberate failure and the monitor's test alert (step 7).
5.  **Every YouTube figure on every page comes from the build.** No page reads a
    YouTube figure from a run-time source; the vote counts are the site's own.
    *Check:* `api/channel.ts` and `src/lib/live.ts` no longer exist, and no file
    in `src` calls `fetch` except the vote counter.
6.  **The latest-video heading fits any title.** It wraps at any point, is
    clamped to three lines with the rest cut off, takes a size step by length,
    and never runs under the menu key. *Check:* the layout audit with
    `FACTS_FIXTURE=worst` at the eight sizes, including the two new checks, and
    the owner's sign-off of the cut text.
7.  **Fixed controls stay clear of content, and the pages work without
    scripts.** The side tabs are gone and the servo sliders are in the menu
    door. With scripts off the navigation is readable and reaches every page,
    every video title is readable, and no control that needs scripts shows. A
    skip link moves focus to the main content. Internal links do not redirect.
    Footer links are at least 44 px tall below 48em. A part the gantry carries
    hides what it passes over, and the play button is a paper triangle on an ink
    disc, so it does not depend on the still's colours. *Check:* the step 3 exit
    checks.
8.  **The vote stores no IP address, its record always expires, and it refuses
    posts from other sites.** No endpoint returns an internal error string. A
    privacy note in the footer says what the browser keeps, how the vote's limit
    works, which companies see a visitor's IP address, and the terms YouTube's
    API requires. *Check:* the step 1 exit checks, and the step 9 check of the
    note on all four pages.
9.  **The site serves its own typefaces, caches hashed files, and sends four
    fixed security headers and an enforced content security policy, without
    breaking a machine.** *Check:* the step 8 sweep in Chrome reports no policy
    message, and the step 2 and step 8 exit checks pass. WebKit is not tested;
    that is a stated limit.
10. **The repository states its licence, the pages have PNG icons and the build
    log its own share card, and the layout audit runs on every push.** An MIT
    licence covers the code and a second file lists by path what it does not
    cover. The README states no video total, and the audit workflow runs on
    every push to `main`. *Check:* the step 9 exit checks.
11. **The "All videos" section has no phone defects below 64em and matches
    sketch A from 64em.** Below 64em the lifted video's still shows whole in the
    landing slot, no placard covers it, and the landing slot always shows the
    lifted video's still. *Check:* owner sign-off on screenshots at the eight
    sizes.
12. **Search stays off.** Every response carries `X-Robots-Tag: noindex` until
    the owner lifts it after Shane has seen the site. It is in force now; no step
    may remove it. *Check:* the response header on the four pages after the last
    deploy.

## Non-Goals

*   Launch (lifting `noindex` and announcing the site), and moving to another
    web address.
*   A sitemap, structured data and canonical links. They do nothing while search
    is off; they wait for launch.
*   A `robots.txt` that disallows everything (see Alternative X).
*   A web manifest.
*   Committing data fetched from the YouTube API to the repository.
*   Rendering the video list in the browser from a live endpoint.
*   Hashing the files in `public/`, a nonce-based policy, Trusted Types, and
    `Cross-Origin-Embedder-Policy`.
*   Cutting image weight beyond two changes that keep every pixel size: lazy
    loading for the latest-video still and re-encoding two textures. The
    production review rates load times "healthy" and sets no target.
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
3.  **Do Shorts, streams or premieres appear in this channel's uploads list?**
    Answered by the first production build's log at step 4, which prints each
    unfiled upload with its verdict.

Decisions already taken are listed under "Decisions that cross packages", at
the start of the Technical Plan, and in the table of options the owner
rejected at the end of Alternatives Considered.

## Critical User Journeys (CUJs)

### CUJ 1: The channel uploads a video

*   **Given**: The site is live, the API key is set, and the video file has no
    entry for the new video.
*   **When**: The daily job runs at 05:00 UTC.
*   **Then**: The production site is rebuilt. The video is the last ledger row,
    in the "Everything else" drawer and on the sorter. The list totals, the
    "Everything else" count and YouTube's upload count each rise by one; no
    other count changes. The latest-video section shows its title, still, link,
    date and length, and its view figure once it passes 100,000, with no
    description, and the heading fits at every size. Nobody edited anything.

### CUJ 2: The owner files the new video

*   **Given**: CUJ 1 has happened.
*   **When**: The owner adds one entry to the video file, with a drawer, a
    one-sentence description and, if wanted, a headline, and pushes it.
*   **Then**: The production build moves the video to its drawer, shows the
    sentence, and uses the headline in place of the title.

### CUJ 3: YouTube gives an unusable answer

*   **Given**: A production build with the API key.
*   **When**: The build gets a timeout, a quota error, an empty title, or a list
    missing two or more videos the video file names.
*   **Then**: The build fails with a message naming the cause. The previous
    version stays live. The heartbeat monitor emails the owner when it has had
    no ping for 30 hours; the host's failure notice may arrive sooner.

### CUJ 4: A video is removed from the channel

*   **Given**: The video file names a video that YouTube no longer returns.
*   **When**: Any production build runs, scheduled or pushed.
*   **Then**: The build leaves the video out of every page, names it in the log,
    and goes live; the counts drop by one. The owner deletes its entry. If two or
    more filed videos are missing at once, the build fails and names them.

### CUJ 5: A build outside production

*   **Given**: A developer's computer, the layout audit, a preview deployment or
    a fork. None of them has the API key.
*   **When**: The site is built.
*   **Then**: The build makes no network call and uses fixture facts generated
    from the video file, the same every time.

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
    the IP address.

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

*   **Given**: Home, About, Ideas or Log, focus at the top.
*   **When**: The visitor presses Tab once and then Enter.
*   **Then**: A skip link appears, and focus moves to the page's `<main>`.

## Technical Plan (Architecture)

Six owner decisions of 2026-11-15 shape this section: the facts route (no
YouTube data in the repository), the content security policy now, deleting
`/api/channel`, a heading that absorbs long titles, a build-time module for the
scripts, and the 1280 px still. Three earlier ones also stand: sketch A for "All
videos", one hand-kept list of machines, and the audit on every push. Eight more
of 2026-11-17 settle the inline script, the worst-case title, YouTube's other
rules, a removed video, the audit's scope, the alarm's test, the classification
of uploads and the order of steps. The rejected options are under Alternatives
Considered.

### 1. Facts: one fetch, two hand-kept files, one daily job

#### YouTube's storage rule

YouTube's developer policies limit how long an API client may keep what the API
returns. Section III.E.4.b says a client "must not store statistics retrieved
as Non-Authorized Data for more than 30 days", and III.E.4.d limits other
non-authorized data to 30 calendar days before it is deleted or refreshed. So
nothing fetched from the API is committed. Every production build fetches what
it needs and writes it only into the files it deploys: once a day from step 7,
and on every push to `main`. While those builds succeed, the live site holds
data at most a day old. The heartbeat monitor reports when it gets older.

The host keeps copies too. On the free plan, production deployments are deleted
after at most 30 days, the plan's cap since 2026-04-29. Kept beyond that are the
last three deployments, the last three ready production deployments and the one
serving the live site; while the daily build runs, they are days old. A
deleted deployment answers 410 and can be restored for up to 30 days. Previews
hold only fixture facts. Sign-off screenshots come from fixture builds, and no
screenshot of production is committed.

#### YouTube's other rules

The site is already a YouTube API client through its figures and its player, so
the policies' other duties apply as well.

*   **Terms and privacy.** The footer note says the site uses YouTube API
    Services and that using the site means accepting YouTube's Terms of Service,
    and links them and Google's Privacy Policy.
*   **Attribution.** Every still links to its video "on YouTube", and the player
    carries YouTube's own branding.
*   **Made For Kids.** The fetch reads each video's `status.madeForKids`. The
    latest video is the only one the site embeds. When YouTube marks it, its
    play button opens the video on YouTube instead of loading the player.
*   **Figures not from YouTube.** Where the site shows YouTube's figures, it
    shows YouTube's own upload count, Shorts included. The site's own count of
    videos appears only with its lists, as the size of that list. On the
    nameplate and the drawing sheet, one line names the source: "Uploads, views
    and subscribers from YouTube as of `{{facts.buildDay}}`; the other figures
    are this site's own."

#### The hand-kept files

*   `src/data/videos.hand.json`, the video file, holds for each video id the
    drawer it belongs in, and optionally a one-sentence description and a
    headline. It also holds a list of upload ids that are not videos and must be
    ignored. It is the only place a person writes about a video. Entries are
    listed oldest first.
*   `src/data/machines.json` lists the site's machines, described under
    "Decisions that cross packages".

Every id in the video file should come back from YouTube with a title. When
exactly one does not, the build treats it as removed: it leaves that video out
of every page, prints `facts: missing <id>, left out`, and carries on; the owner
deletes the entry when they see the line. When two or more are missing, the
build fails and names them, since that points at a broken answer rather than a
removal. This is the *presence check*.

#### What counts as a video

An upload is kept when it is filed in the video file, or when it is longer than
180 seconds, is not a live or upcoming broadcast, and is not on the ignore list.
Uploads 180 seconds or shorter are treated as Shorts. A finished live stream is
kept like any video. Step 4 files every known video by hand, so the rule decides
only uploads nobody has filed. Every build prints one line per unfiled upload:
`facts: unfiled <id> "<title>" <verdict>`, where the verdict is `kept`, `short`,
`live` or `ignored`.

#### The generator

A Vite plugin, loaded from `vite.config.ts` (see Alternative J).

*   **In production** (`VERCEL_ENV` is `production`): with `YOUTUBE_API_KEY` set,
    the plugin fetches the facts. Without it, the build fails with "production
    build needs the YouTube API key". It never uses fixture facts.
*   **Everywhere else**: the plugin makes no network call. It generates fixture
    facts from the video file: one video per filed id, with titles of realistic
    length and dates spaced from 2020-03-04; file 1 gives every value.
    `FACTS_FIXTURE=new` adds one unfiled video; `FACTS_FIXTURE=worst` adds one
    unfiled video with a 100-character title containing one 30-character word.

#### The fetch pipeline

1.  Read the channel with `channels.list`
    (`part=statistics,contentDetails&forHandle=stuffmadehere`): its uploads
    playlist, and its subscriber, view and upload counts.
2.  Read the uploads list with `playlistItems.list`
    (`part=contentDetails&maxResults=50`), following `nextPageToken` until it is
    absent.
3.  Read the videos with `videos.list`, up to 50 ids per call
    (`part=snippet,contentDetails,statistics,liveStreamingDetails,status`): each
    video's title, length, views, live status, still sizes and Made For Kids
    status.
4.  Keep the videos that count (the rule above). The date is
    `contentDetails.videoPublishedAt` cut to its UTC day, and videos are sorted
    oldest first.
5.  Run the presence check, and check that every title is non-empty.
6.  Merge with the hand-kept files and fill the pages.

The key goes in the `X-Goog-Api-Key` header, never in a URL. Any failed or
timed-out request stops the build, and the error names the endpoint and page
(`videos.list, page 2`), never the URL. A video with no view count counts as 0
views; a hidden subscriber count fails the build and says so. The pipeline does
not compare its count with the channel's upload count: that count includes
uploads the site does not keep, and a standing mismatch would block every build.
The nameplate shows it as YouTube's own figure instead.

#### The contract between the build and the pages

*   **Blocks** stand where a list repeats. In the HTML they are written
    `<!-- facts:ledger -->...<!-- /facts:ledger -->`, `facts:drawer:<key>` for
    each drawer's contents, and `facts:sorter`. The build replaces the contents
    between the markers.
*   **Tokens** stand for single values, written `{{facts.name}}`, where the name
    matches `[A-Za-z0-9.-]+`. They work in text and inside attribute values, and
    are replaced before Vite's own `%ENV%` pass. A numeric token takes `.words`
    for lower-case words and `.Words` for a capitalised word. An unknown token or
    an unknown block fails the build, and so does a `{{facts.…}}` left in the
    output. An empty value is valid. The full list is in file 1
    (`build/facts.mjs`).
*   **What blocks emit.** The ledger block emits `.ledger__year` separators and
    `.row` anchors carrying `data-id`, `data-views` and `data-still`, each
    holding `.row__title`, `.row__kind` and `.row__year`; until step 6, each row
    is followed by a `figure.row__inline` holding its 320 px still. Each drawer
    block emits that drawer's `.drawer__part` items. The sorter block emits
    `.sort__card` anchors carrying `data-family` and `aria-label="Title (Year)"`.
*   **What stays hand-written.** Every container a machine reads: `.drawer`,
    `.drawer__front`, `.drawer__slot`, `.drawer__bin`, `.drawers__head`,
    `.ledger__roll`, `.sort__bin`, `.sort__count`, the gimbal's
    `.gimbal__ring`, `.gimbal__frame`, `.gimbal__play` and `.gimbal__tilt`,
    every `[data-part]` element the gantry assembles, and the nameplate's
    `[data-odo]` spans with their `data-key`. Each drum's `data-odo` holds the
    same token as its text. The `.sort__bin` elements carry `data-family` equal
    to the `DRAWERS` keys, the keys `validateHand` accepts for a video's
    `family`. The latest-video section and the days-since block are
    hand-written containers holding tokens, so nothing a machine reads is
    generated outside the three lists.
*   **Escaping.** Every inserted string from YouTube or the video file (titles,
    descriptions, headlines) is third-party input, and the build escapes it for
    the place it lands: HTML text or an attribute value. `virtual:facts` is
    written with `JSON.stringify`. The privacy note is the site's own text and
    is inserted as written. A unit test feeds the build a title holding a tag
    and a quote, and a headline holding a quote.
*   **Ownership.** File 1 defines every token at step 4. Ideas' days-since block
    uses the `latest.*` tokens from step 4; Home's latest-video section uses
    them from step 5.

#### One name per drawer

The same drawer is called "Shop" in the ledger, "Everything else" in the drawers
and "The rest" on the sorter today, and two more differ between ledger and
drawers: "Robot arm" against "Toolpaths", and "Lock" against "Locks". One table
in the generator gives each of the six drawers a key, a long name and a short
name. Ledger rows and drawer fronts use the long name. Sorter bins use the long
name at 48em and wider and the short name below.

#### The latest-video section

*   The heading is the hand-written headline when there is one, and the title
    when there is not. It wraps at any point, is clamped to three lines with the
    rest cut off, and takes one of three size steps by length. Below 48em its
    width stops short of the menu key. It is one part for the gantry.
*   The sentence under it is assembled from facts: the date, the length in
    minutes, the description if there is one, and the view figure.
*   The still, the link, the play label and the link of the hero's Fire button
    (`#fire`) come from the same video.
*   When YouTube marks the video Made For Kids, the play button opens it on
    YouTube instead of loading the player.

#### One writer

Every YouTube figure comes from the build. `/api/channel` and its client are
deleted. The page modules in `src` that need the latest video or the total read
them from a small module the build provides, `virtual:facts`, typed by
`src/facts.d.ts`. The camshaft's label counts its own rows.

#### The daily job

One function, `/api/refresh`, called by the existing 05:00 UTC schedule in place
of `/api/vote`. Once `CRON_SECRET` is set, the host's scheduler sends
`Authorization: Bearer <CRON_SECRET>` with the call itself. The function does
three things in order:

1.  It reads the vote totals with `totals()`. The store's free plan archives a
    store that receives no commands, so this daily read keeps it active.
2.  It fetches the live Home page at `https://$VERCEL_PROJECT_PRODUCTION_URL/`
    and reads the build date in its `facts-built` meta tag. When that date is
    today or yesterday in UTC, it sends a GET to `HEARTBEAT_URL`.
3.  It posts to `DEPLOY_HOOK_URL`, which starts a production build.

A ping means "the live site was built within about a day". The heartbeat monitor
emails the owner after 30 hours without one. That covers a stopped schedule, a
failed build, a failed hook, and a rollback that leaves an old build live.

```text
05:00 UTC schedule ──(CRON_SECRET)──▶ /api/refresh
   1  totals() from api/_kv.ts                keeps the vote store active
   2  GET the live Home page ──▶ is facts-built today or yesterday (UTC)?
          yes ──▶ GET HEARTBEAT_URL
          no  ──▶ no ping; the monitor emails after 30 hours without one
   3  POST DEPLOY_HOOK_URL ──▶ production build on the host

production build
   no YOUTUBE_API_KEY ──▶ fails: "production build needs the YouTube API key"
   YOUTUBE_API_KEY ──▶ YouTube Data API ──▶ read ──▶ keep ──▶ check
        check fails  ──▶ build fails; last good stays live
        check passes ──▶ facts in memory + videos.hand.json + machines.json
                         ──▶ blocks, tokens, virtual:facts ──▶ deploy

any other build (developer, CI, preview)
   fixture facts from videos.hand.json ──▶ the same generator, no network
```

The store is read before the hook is called, so the keep-alive holds even when
the hook fails. A rebuild runs every day whether or not anything changed;
identical output is accepted. Every push to `main` also builds in production, so
a push fails while YouTube is unreachable.

#### What the audit sees

The audit on every push builds with fixture facts, never with production's data.
What protects production's layout is the heading's clamp and size steps, proven
with the worst-case title, and the build's refusal of an empty title.

### 2. Fixed controls

*   **The right edge.** The two vertical tabs are removed. The sound switch
    already lives in the menu door. The three servo sliders move into the door
    as a third group under their own placard, shown where they are shown today:
    on devices with a pointer, and not under reduced motion. The door scrolls
    with the mouse wheel.
*   **Scripts off.** The pages keep the one-line script that marks them as
    scripted (`html.js`). Rules for scripts off stay keyed on `html:not(.js)`.
    With scripts off, the menu door becomes an ordinary block above the title on
    a paper ground in ink, readable over any hero: `.lock` itself becomes
    static, and `.lock__list` drops `justify-content: flex-end` and
    `max-width: 60vw`. `nav.lock` comes before the hero in the markup, so the
    navigation sits above the title. Every `button` and `input` is hidden except
    `.drawer__front`, which reads as a heading; so are `#signForm`, `.tag`,
    `.lock__cyl`, `.lock__key`, the servo group (`.lock__servo`) and the landing
    slot (`#landing`). The ledger and `.drawer__slot` open to full height so
    every title is readable.
*   **Skip link.** The first element in the body of Home, About, Ideas and Log,
    reading "Skip to content", visible on focus, pointing at `<main>`, which
    takes `id="main" tabindex="-1"`. On Home, `<main>` opens before `#miss`, so
    the skip link lands on the first section. The 404 page gets none: its three
    links sit directly under the header.
*   **Clean links.** Internal links point at `/about`, `/ideas` and `/log`. The
    host already serves these, and Vite's development and preview servers
    already map them to the `.html` files.
*   **Footer links.** At least 44 px tall below 48em.
*   **The gantry.** A part the gantry is carrying takes the section's background
    colour and sits above the placed parts, still under the gantry itself, so it
    hides what it passes over. The "Watch on YouTube" link keeps its own fill.
    Today a carried paragraph is see-through and prints across the placed ones.
*   **The play button.** A paper-coloured triangle on an ink disc, in place of a
    dark triangle drawn straight on the still, so it does not depend on the
    still's colours.

### 3. Setup and policy

*   **The vote.** The record that limits a visitor to fifty votes a day is named
    `rl:` plus the first 32 hex characters of an HMAC-SHA256 of the IP address
    and the UTC date, keyed with the store's existing token. The store holds a
    one-day pseudonym, not the IP address. The record is incremented and given
    its one-day expiry in one atomic script, so it cannot exist without an
    expiry. A POST whose `Origin` header is missing, is `null`, or names another
    host is refused. Every error returns a fixed reason.
*   **Typefaces.** The two families are served from the site under their present
    names, "Chivo" and "Saira Stencil One", because canvas code names them and
    three machines wait for them to load. The files sit with the hashed assets,
    so they are cached for a year.
*   **Caching.** Only `/assets/`, whose file names carry a hash, is marked
    cacheable for a year and immutable. Pages and the files in `public/` keep
    revalidating, or the daily rebuild would never reach a returning visitor.
*   **Fixed security headers.** `X-Content-Type-Options`, `Referrer-Policy`,
    `X-Frame-Options` and a `Permissions-Policy` that turns off only camera,
    microphone, geolocation, payment and USB. Motion sensors, autoplay and
    fullscreen stay allowed: the tilt control and the video player use them.
*   **Content security policy.** The inline script that marks a page as scripted
    stays, byte-identical on the five pages, and the policy allows it by its
    hash, `'sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo='`. It works in
    every browser. Editing that line changes its hash and the policy then blocks
    it; the step 8 sweep reports that. Beyond that one script, the policy allows
    scripts from the site only. It allows inline style attributes, images from
    the site, `data:` and `i.ytimg.com`, fonts from the site, frames from
    `www.youtube-nocookie.com` and connections to the site. It ships report-only
    on a preview deployment for one sweep, then is enforced.
*   **Privacy note.** A short note in each page's footer, inserted by a token. It
    says what the browser stores, how the vote's limit works and who sees a
    visitor's IP address, and gives YouTube's terms with links to YouTube's
    Terms of Service and Google's Privacy Policy. The owner approves its text
    before step 9 ships; the proposed text is in the owner's list.
*   **Icons and cards.** A 32 px PNG and a 180 px touch icon rendered from the
    inline icon. The share-card script gains the build log, and all four cards are
    made again.
*   **Licence.** An MIT licence for the code, and a second file listing by path
    what it does not cover. The typefaces carry their own licence beside them.
*   **The production review file.** It gains the deferral list from goal 1 and
    an out-of-scope list for findings outside this plan.

### 4. The "All videos" section

*   **Below 64em.** The lifted video's still moves out of the scrolling ledger
    into the landing slot above the launcher. That one change answers the three
    phone defects: nothing is cut off by the ledger's window, no placard sits on
    a still, and the slot always shows the lifted video. The same arrangement
    serves the tablet.
*   **From 64em.** Sketch A, chosen by the owner from three sketches made on the
    live section, with the drawer names removed from the ledger
    ([sketch](assets/all-videos-sketch-a.jpg), shown at four widths: 1024, 1366,
    1440 and 1920). The sketch's panels are not labelled. Where the sketch and
    this text differ, the text wins, including on the placard's position.
    *   Two columns in the proportion 7 to 5, bottoms aligned.
    *   Left: the heading at the house size on two lines, the note under it, then
        the ledger with the camshaft in a 110 px gutter on its left. Rows are
        taller and the ledger wider. Each row shows the title and the year.
    *   Right: the lifted video's still at the full column width, its title under
        it in bold, then the launcher, which scales with the window.
    *   The still is YouTube's 1280 px picture where one exists, falling back to
        the 640 px and then the 320 px one. The 640 px picture is 4:3, so it is
        cropped to 16:9 with `object-fit: cover`, which `.all__preview img`
        already has.
    *   The "Scroll or swipe the list" placard moves out of the ledger to the line
        between the note and the ledger, at the right.
    *   The flying card takes the preview's width.

    The sketch was checked at its four widths: one viewport tall, no sideways
    scroll, a two-line heading, nothing under the pin cylinder or the menu key.
    Its styles are the starting point for file 31 (`src/styles/page.css`).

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
    twice, on the plain fixture facts and with `FACTS_FIXTURE=worst`. It reports
    after the host has deployed, so it tells the owner about a break and does not
    prevent one.
*   **Order.** The ten steps are in the step table at the start of the Detailed
    Implementation Plan. Two reasons fix the order: the vote comes first because
    it is the one item that keeps personal data today, and the content security
    policy comes late because it can stop a machine from loading. The daily job
    ships at step 7, three steps after the generator; the owner kept this order
    on 2026-11-17, knowing that from step 4 to step 7 the figures refresh only on
    a push and nothing watches them (see Risks).

## Risks and Mitigations

| Risk | Mitigation | Check |
| --- | --- | --- |
| YouTube is unreachable during a production build | The build fails and the last good version stays live; pushes wait | Step 7 deliberate failure |
| The schedule stops, a build or the hook fails, or a rollback leaves an old build live | `/api/refresh` pings only while the live build date is today or yesterday; the monitor emails after 30 hours without a ping | The monitor's test alert, and its first ping after step 7 |
| Builds cannot succeed for weeks: a revoked key, YouTube down, or two or more filed videos gone | The heartbeat alarm, then a fix within 30 days of the last good build. If no fix is possible, the owner removes the production deployment before day 30 | The monitor's test alert |
| From step 4 until step 7, figures refresh only when someone pushes, and nothing watches them | Accepted by the owner (2026-11-17). Steps 5 and 6 each push and rebuild, and step 7 goes live within 30 days of the last production build | The date of step 7's first scheduled build, against the last push before it |
| The audit never sees production's data | The heading's clamp and size steps, proven with the worst-case title, and the build's refusal of an empty title | Step 5 exit checks |
| The first production fetch at step 4 breaks the site | A failed build leaves the previous version live | Step 4 exit checks |
| A new video with no hand entry is never flagged | It shows in "Everything else" with its title, and every build logs it as unfiled with its verdict; the owner files it when they see it | The unfiled line in a `FACTS_FIXTURE=new` build |
| The host's free plan limits builds | One scheduled build a day plus pushes | The host's usage page after a week |
| Preview deployments show fixture facts | Previews are for checks only; the policy sweep needs no real data | None needed |
| A machine loads something the policy forgot | The report-only sweep before enforcement | Step 8 exit checks |
| Someone edits the inline script | The policy blocks it and the scripted look is lost | The step 8 sweep; any later edit reruns it |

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
    audit sees production's data. The previous commit holds the last facts, so a
    build can compare against them.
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

### Alternative F: Compare each build's facts with those the last build published

*   **Pros**: Each build compares against what the last one published, so a video
    with no hand entry cannot vanish unnoticed.
*   **Cons**: Every build reads the live site over the network. Removals need
    their own list. The published file would itself be stored YouTube data.
*   **Reason for Rejection**: It adds state between builds, and a read of the
    live site, for a case the build log's unfiled-upload lines already show.

### Alternative G: Rebuild only when a fact has changed

*   **Pros**: About six builds a year, one per upload, instead of 365, and fewer
    chances for a failure.
*   **Cons**: It needs compare code and somewhere to keep the last facts, which
    is stored YouTube data.
*   **Reason for Rejection**: When nothing changes, the deployed figures age past
    30 days.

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

*   **Pros**: A plain Node script, with no plugin hooks.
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
    two pages can disagree for up to a day. Every page view depends on a run-time
    endpoint that calls YouTube.
*   **Reason for Rejection**: Two writers for the same figures.

### Alternative M: The 480 px still in the desktop preview

*   **Pros**: Every video has it; no size to record, no fallback, weight close to
    today's.
*   **Cons**: Scaled up about 1.6 times in the 750 px column; sketch A was
    approved with the 1280 px still.
*   **Reason for Rejection**: Softness at the size the sketch shows.

### Alternative N: A separate secret to key the vote's pseudonym

*   **Pros**: Independent of the store's token.
*   **Cons**: One more secret to create and keep. Whoever can read the records
    already holds the store's token.
*   **Reason for Rejection**: A second secret adds no protection.

### Alternative O: One daily vote cap for everyone

*   **Pros**: Nothing about any visitor is kept.
*   **Cons**: One visitor can use up the day's votes for all.
*   **Reason for Rejection**: One visitor could block everyone else.

### Alternative P: Split this design into several documents

*   **Pros**: Smaller reviews; a blocker in one package would not hold the
    others.
*   **Cons**: The order between packages would be spread over documents, and
    shared files planned more than once.
*   **Reason for Rejection**: The order between packages is the main constraint.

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
*   **Reason for Rejection**: One schedule does both jobs; a second adds
    configuration and nothing else.

### Alternative Z: A policy with per-request nonces and no inline styles

*   **Pros**: The strictest policy.
*   **Cons**: The pages are static files with 41 inline style attributes;
    removing them is a rewrite this plan does not need.
*   **Reason for Rejection**: The cost of the rewrite before launch.

### Options the owner rejected on 2026-11-17

The second review put eight choices to the owner. The options not taken:

| Option | What spoke for it | The con that decided it |
| --- | --- | --- |
| Remove the inline script, and re-key the rules so that only content hidden until it is revealed waits for `@media (scripting: enabled)` | No inline script, so the policy needs no hash | More CSS work; older browsers lose the entrance motion, and About's hero swap stays unsolved, since a class added by a script would flash the photo first |
| Remove the inline script and move every rule into the `scripting` media feature, as first drafted | The policy needs no hash | Safari before 17, Chrome before 120 and Firefox before 113 skip both `@media` blocks and lose the scripted look of the first screen |
| A fourth, smaller size step for very long titles | The worst-case title could show whole | The 30-character word still has to break at phone width, and the hero heading becomes much smaller |
| A click-through agreement before the site opens | Explicit agreement to YouTube's terms | It would be the first thing Shane meets, it cannot work with scripts off, and it adds a stored choice |
| "From YouTube" under every still | Attribution on every picture | The "on YouTube" links and the player's branding already attribute the pictures |
| Record that no video is marked Made For Kids, and accept the risk for future ones | No code | YouTube's policy says a client must look up the status of each video it embeds |
| Keep the site's own count of videos on the nameplate, with a disclosure | The nameplate matches the lists | A count derived by the site would sit among YouTube's figures; YouTube's own upload count needs no explanation |
| Stop the build on any missing filed video | The build never hides a change | One video that Shane removes or makes private would stop every update until the owner edits the video file |
| Run the two new audit checks on every heading of every page | Every heading is covered | They fail on headings this plan does not change, such as the egg heading, and need an exclusion list or fixes outside the plan |
| Leave the deliberate failure live for two days to prove the alarm | It proves the whole path from failure to email | Two days without updates, where the monitor's test alert takes minutes |
| A local script that runs the fetch with the owner's key from a git-ignored file | It checks the rule against the 42 known videos before step 4 | A key outside production, when step 4 files every known video by hand anyway |
| Ship the daily job with step 4 | No gap between the generator and the job that refreshes and watches its figures | It changes the order the owner approved |

## Non-Functional Requirements

### Security and privacy

*   Four secrets, all in the host's production settings and none in the
    repository: `YOUTUBE_API_KEY` (exists) and three new ones: `CRON_SECRET`,
    `DEPLOY_HOOK_URL` and `HEARTBEAT_URL`. No code logs or returns any of them.
    The API key is limited to the Production environment in the host and to the
    YouTube Data API in Google's console, and travels in a request header, never
    in a URL.
*   `/api/refresh` refuses every request with 401 when `CRON_SECRET` is unset or
    does not match, so its public URL cannot start builds.
*   The vote stores a one-day pseudonym, never an IP address, always with a
    one-day expiry.

### Performance and cost

*   A production build makes one channel request, and one list request and one
    video request per fifty videos, at one quota unit each, out of a daily quota
    of 10,000.
*   One scheduled build a day on the host, 365 a year, plus pushes.
*   Moving the typefaces to the site removes a render-blocking request to another
    origin and two connections.
*   Desktop previews load the 1280 px still where YouTube has one, often
    100-250 kB against about 20 kB today, so scrolling the ledger downloads more.
    The owner accepted this. The other weight changes are small: self-hosted
    typefaces in place of Google's, two re-encoded textures, lazy loading of the
    latest-video still, and two PNG icons.

### Rollout and rollback

*   Each step is one or more commits. Steps 7 and 8 each need more than one
    deployment: the deliberate failure and its revert, and the policy as
    report-only on a preview branch and then enforced.
*   Steps 4 to 7 build on each other; only the most recent step can be undone by
    reverting one commit.
*   The kill switch for the daily job is turning off cron jobs in the project's
    settings, or deleting the deploy hook in the dashboard. Neither needs a
    build.
*   Rollback is the host's instant rollback, which needs no build. On the free
    plan it reaches only the deployment before the live one. After a rollback
    the host stops promoting new production builds until a deployment is
    promoted by hand, so daily builds run but do not go live, and the heartbeat
    stops. A rollback restores the schedule of the deployment it returns to, so
    rolling back across step 7 restores the schedule on `/api/vote`.
*   Turning the policy from report-only to enforced, or back, is a change to one
    header's name.

## Additional Resources

*   [The production review](../review/2026-11-10-production-review.md)
*   [The brief and the owner's answers](production-readiness.md)
*   [The first review of this design](production-readiness-review/consolidated_review_report.md),
    with one report per stage and the resolution in the same folder
*   [The second review of this design](production-readiness-review/round-2/consolidated_review_report.md),
    with one report per stage and
    [the resolution](production-readiness-review/round-2/goldfish_review_report.md)
    in the same folder
*   [Sketch A for "All videos"](assets/all-videos-sketch-a.jpg)
*   [The site design document](../superpowers/specs/2026-10-24-stuffmadehere-site-design.md)
*   [YouTube API Services developer policies](https://developers.google.com/youtube/terms/developer-policies),
    sections III.A, III.E.4 and III.F

## Future Improvements

*   **At launch**: canonical links, a sitemap and structured data, and lifting
    `noindex`.
*   **Auditing production's data**: run the existing `--url` audit against
    production after each production deploy.
*   **A stricter policy**: moving the 41 inline style attributes into stylesheets
    would let the policy forbid inline styles.
*   **Drawer names on phones**: removing them below 64em too, if the owner
    decides so at the step 6 sign-off (Open Question 2).

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The work is ten steps, done in order. Each file below is listed once, with what
changes in it and at which step.

| Step | What it does |
| --- | --- |
| 1 | The vote: no IP address stored, an atomic expiry, the origin check, fixed error reasons; the shared store helper |
| 2 | Typefaces served from the site, then a layout audit run on that change alone, since font metrics feed the audit's one-pixel tolerance |
| 3 | Fixed controls: side tabs removed, sliders in the menu door, scripts-off styling, skip link, internal links without redirects, 44 px footer links, an opaque carried part, a visible play button |
| 4 | The generator: the production fetch and the presence check, fixture facts outside production, the three blocks, every token, drawer names, machine counts, `virtual:facts`; `/api/channel` deleted |
| 5 | The latest-video section: wrapping, clamp and size steps; the Made For Kids link; the worst-case fixture; the audit's two new checks and two new sizes; the step 3 gantry and play-button checks, repeated on the new section |
| 6 | "All videos": the landing slot below 64em and sketch A from 64em |
| 7 | The daily job: the deploy hook, the secrets, the heartbeat, the deliberate failure, then the schedule moves to `/api/refresh` |
| 8 | Four fixed security headers, the cache rule, the content security policy in report-only mode, the sweep, then enforcement |
| 9 | Icons, share cards, the privacy note, the licence, the README, the audit on every push |
| 10 | The production review's checks run again on production; the deferral list and the out-of-scope list written |

### Open review items

The items under "Open, in order of weight" in the production review, each with
the goal, step and check that closes it, or its deferral. Rows 9a-9g are the
bullets under item 9, "Smaller things".

| Item | Goal | Step | Closing check or deferral |
| --- | --- | --- | --- |
| 1 Facts no longer true | 2, 3, 4, 5 | 4, 5, 7 | Step 4 and step 7 exit checks |
| 2 Side tabs over text | 7 | 3 | `.servo-panel` absent; audit at six sizes |
| 3 Crawlers and share previews | 10, 12 | 9 | Icons and the build log's card exist. Deferred to launch with reason "search is off": sitemap, structured data, canonical links, manifest. `robots.txt`: rejected, see Alternative X |
| 4 Security headers | 8, 9 | 1, 8 | Step 1 and step 8 exit checks |
| 5 Caching, fonts, weight | 9 | 2, 8, 9 | Step 2 and step 8 exit checks; the step 9 texture check. Deferred with reason "no target set": further weight cuts |
| 6 Privacy | 8 | 1, 9 | Step 1 exit checks; the step 9 footer check on four pages |
| 7 "All videos" composition | 11 | 6 | Owner sign-off at the eight sizes |
| 8 Navigation with scripts off | 7 | 3 | The step 3 scripts-off check on Home, About, Ideas and Log |
| 9a Internal links through redirects | 7 | 3 | Every internal link returns 200 with no redirect |
| 9b No skip link | 7 | 3 | Tab then Enter focuses `#main` on Home, About, Ideas and Log |
| 9c Footer links 24 px; bin labels 11 px | 7 | 3 | Footer links at least 44 px. Deferred with reason "a limit of the sorter's layout": bin labels |
| 9d Gantry overlap | 7 | 3, 5 | A carried part has an opaque background |
| 9e Dark play triangle | 7 | 3, 5 | The triangle is paper on an ink disc |
| 9f No licence | 10 | 9 | `LICENSE` and `LICENSE-EXCLUSIONS.md` exist |
| 9g Audit by hand only | 10 | 9 | The workflow runs on a push |

### Exit checks by step

| Step | Exit check | Pass when |
| --- | --- | --- |
| 1 | POST to `/api/vote` with `Origin: https://example.com`, with `Origin: null`, and with no `Origin` | Each returns 403 with reason `origin` |
| 1 | POST to `/api/vote` with a body that is not JSON | 400 with reason `bad request` and no error text |
| 1 | One POST to `/api/vote` on the step's preview deployment, before merging | 200 |
| 1 | One test vote, then list the store's records named `rl:*` and their time to live | Every name is `rl:` plus 32 hex characters, each with a time to live of at most 86400 s |
| 2 | `node scripts/audit.mjs --channel chrome` | Exit code 0 |
| 2 | Home's requests in a browser | None to `fonts.googleapis.com` or `fonts.gstatic.com` |
| 3 | The audit | Exit code 0 |
| 3 | `document.querySelector('.servo-panel')` on each page | `null` |
| 3 | Home, About, Ideas and Log with scripts off | No visible `button` or `input` except drawer fronts; the navigation's bottom edge is above the `h1`'s top edge; every ledger and drawer title is visible |
| 3 | Each internal link requested on production | 200, no redirect |
| 3 | Footer links at 390x844 | Each at least 44 px tall |
| 3 | Tab then Enter on Home, About, Ideas and Log | `document.activeElement.id` is `main` |
| 3 | Wheel over the open door at 1366x768 on Home | The door scrolls, the page does not |
| 3 | During the gantry's assembly, any element with `is-carried` | Computed background colour is not transparent |
| 3 | `.gimbal__play` on Home | Its computed background is the ink colour, and its triangle is the paper colour |
| 4 | `npm test` | Exit code 0 |
| 4 | The audit | Exit code 0 |
| 4 | `npm run build` with `FACTS_FIXTURE=new`, then search `dist` | The new video is the last `.row`, in the "Everything else" drawer and on the sorter; every list total shows the fixture count plus one; no `{{` remains |
| 4 | The `FACTS_FIXTURE=new` build's log | One `facts: unfiled` line, with verdict `kept` |
| 4 | The first production build's log | `facts: N videos from YouTube` and no error, where N is the number of uploads that pass the rule on build day (42 when this plan was written) |
| 4 | Production pages | Every list total equals N; the video drum equals YouTube's upload count; `/api/channel` returns 404 |
| 5 | The audit with `FACTS_FIXTURE=worst` | Exit code 0, with the two new checks, at eight sizes |
| 5 | Screenshots of the latest-video section with the worst-case title at the three phones | Owner signs off the cut text |
| 5 | The step 3 gantry and play-button checks, repeated on the new section | A carried part's background is not transparent; the triangle is paper on an ink disc |
| 6 | The audit | Exit code 0 at eight sizes |
| 6 | Screenshots of "All videos" at the eight sizes | Owner sign-off |
| 7 | The deliberate failure (procedure under Verification Plan) | The build fails naming both ids; the live latest video is unchanged; whether the host's notice arrived is recorded |
| 7 | The monitor's test alert | The email arrives |
| 7 | The heartbeat monitor after the next scheduled run | One ping received |
| 7 | The host's request log after the next 05:00 UTC run | `/api/refresh` returned 200 and a production deployment followed |
| 8 | `curl -sI` on Home | The four fixed security headers and the policy header are present |
| 8 | `curl -sI` on one `/assets/` file, then on Home | The asset's `Cache-Control` has `immutable`; Home's does not |
| 8 | The sweep on the report-only preview in Chrome: scroll each page, press play, open a drawer, fire the launcher, load Ideas, download the pantograph's plate on Ideas | No console message mentioning `Content-Security-Policy` |
| 8 | The same sweep on production after enforcement | No such message |
| 9 | `public/icon-32.png`, `public/apple-touch-icon.png`, `LICENSE` and `LICENSE-EXCLUSIONS.md` | Each exists |
| 9 | `public/og/log.jpg` and `log.html` | The card exists, and `log.html`'s `og:image` points at it |
| 9 | The footers of the four pages | Each shows the approved note |
| 9 | The two textures | Each is smaller in bytes than before, and the owner saw no difference |
| 9 | `README.md` | States no video total |
| 9 | The audit workflow on the step's push | Both runs pass |
| 10 | The checks listed under "How it was checked" in the production review, run against production | Results written into the review file, with the deferral list and the out-of-scope list |

### Target Files to Create/Modify

#### 1. `build/facts.mjs` (Create)

*   **Type / Scope**: Build plugin and facts logic, plain JavaScript, so that
    `vite.config.ts` and the tests import it without a type package.
*   **Proposed Changes**:
    *   Step 4. `loadFacts(env)`:
        *   In production with `YOUTUBE_API_KEY` set, it runs `fetchFacts`.
        *   In production without the key, it throws "production build needs the
            YouTube API key".
        *   Everywhere else it returns `fixtureFacts(hand, env.FACTS_FIXTURE)`.
        *   From either source, it prints one line per upload that is not in the
            video file: `facts: unfiled <id> "<title>" <verdict>`.
    *   Step 4. `fetchFacts(key, hand, { fetch, timeoutMs = 20000 })` runs the
        fetch pipeline in the Technical Plan. The fetch is injectable so the
        timeout test does not wait.
        *   **Requests**, at one quota unit each: `channels.list` with
            `part=statistics,contentDetails&forHandle=stuffmadehere`, giving the
            uploads playlist and the channel's subscribers, views and upload
            count; `playlistItems.list` with `part=contentDetails&maxResults=50`,
            following `nextPageToken`; `videos.list` with up to 50 ids per call
            and `part=snippet,contentDetails,statistics,liveStreamingDetails,status`.
        *   **The key** goes in the `X-Goog-Api-Key` header. Errors name the
            endpoint and page (`videos.list, page 2`), never the URL.
        *   **Stills**: YouTube's `maxres` (1280 px) maps to `maxres`, `standard`
            (640 px) to `sd`, and `medium` (320 px) to `mq`.
        *   **Dates**: `date` is `videoPublishedAt.slice(0, 10)`, in UTC, and
            videos are sorted oldest first.
        *   **Hidden statistics**: a video with no `viewCount` counts as 0 views;
            a hidden channel subscriber count fails the build naming it.
        *   **Made For Kids**: `embed` is false when `status.madeForKids` is true.
        *   **Log**: on success it prints `facts: N videos from YouTube`.
    *   Step 4. `classify(item, hand)` applies the rule and returns the verdict:
        `kept`, `short`, `live` or `ignored`. A filed video is always `kept`.
    *   Step 4. `validateHand(hand, machines)` fails on an unknown `family`,
        `page` or `from`, and on an id both filed and ignored.
        `checkFacts(facts, hand)` runs the presence check: with a single missing
        id it prints `facts: missing <id>, left out` and returns the facts
        without it; with two or more it throws naming them. It also throws on an
        empty title.
    *   Step 4. `fixtureFacts(hand, variant)` returns these facts, the same on
        every run. Every fixture video is 1,310 s long and not marked Made For
        Kids.

        | Fact | Value |
        | --- | --- |
        | Videos | One per filed id in the video file, oldest first |
        | Titles | Lengths 20, 31, 44, 52, 67 characters in turn; `new` 60; `worst` 100, containing `Antidisestablishmentarianisms0` (30 characters) |
        | Dates | Evenly spaced from 2020-03-04 to 2026-11-01; `new` and `worst` on 2026-11-14 |
        | Views | 1,000,000 + 250,000 × i, oldest first from i = 0; the newest filed video 2,039,199; `new` and `worst` 640,000 |
        | Stills | `mq`, except the newest video at `maxres` |
        | Channel | 4,760,000 subscribers, 355,000,000 views, 61 uploads |
        | Extra ids | `FIXTURENEW1` for `new`, `FIXTUREWST1` for `worst` |
        | Build date | 2026-11-15 |

    *   Step 4. `DRAWERS`:

        | Key | Long name | Short name |
        | --- | --- | --- |
        | `cant-miss` | Can’t miss | Can’t miss |
        | `toolpath` | Toolpaths | Toolpaths |
        | `explosive` | Explosive | Explosive |
        | `lock` | Locks | Locks |
        | `assembly` | Assembly | Assembly |
        | `other` | Everything else | The rest |

        The apostrophe in "Can’t" is U+2019, as on the pages today.
    *   Step 4. `factsPlugin()` is the Vite plugin. Its `transformIndexHtml`
        hook runs with `order: 'pre'`, fills the blocks and replaces the tokens.
        An unknown block or token, or a token left unfilled in the output, fails
        the build. It serves `virtual:facts`, written with `JSON.stringify`,
        exporting `latest` (`id`, `title`, `date`, `embed`) and `total`.
    *   Step 4. Formatting rules:
        *   **Number words**: lower-case words from zero to ninety-nine, the figure
            from 100; `.Words` capitalises the first letter.
        *   **Figures**: thousands separated by commas.
        *   **Minutes**: rounded half up from seconds.
        *   **Durations**: parsed from ISO 8601: `PT21M50S` is 1310 s, `PT1H`
            3600 s, `P0D` 0 s.
        *   **Dates**: in UTC. "4 March 2020" (long), "March 2020" (month),
            "2020-03-04" (ISO).
        *   **Millions**: two decimals for subscribers ("4.76"), whole for total
            views ("355"), rounded half up.
        *   **View phrase**: the figure is rounded first, and the form is chosen
            by the rounded value. From 1,000,000, "About X million views so
            far." with one decimal, rounded half up, and a trailing ".0"
            dropped. From 100,000, "About N views so far." with N rounded to the
            nearest 10,000. Below 100,000, an empty string. So 996,000 reads
            "About 1 million views so far.", 2,039,199 reads "About 2 million
            views so far." and 640,000 reads "About 640,000 views so far."
        *   **Span in years**: whole years from the first video's date to the
            build date, rounded down.
        *   **Lengths**: a title's length, for the size steps, counts Unicode
            code points.
        *   **Escaping**: every inserted string from YouTube or the video file is
            escaped for HTML text or for an attribute value, wherever it lands.
            The privacy note is inserted as written.
    *   Step 4. The ledger rows carry `.row__inline` with the 320 px still;
        step 6 removes it. `data-still` is `maxres`, `sd` or `mq`, the largest
        size YouTube reports for the video, or the fixture's value outside
        production.
    *   Step 4. The tokens:

        | Token | Value | Today's text | Where |
        | --- | --- | --- | --- |
        | `total` | Number of videos the site lists | 42 | Home: two meta descriptions, the door's "All 42", the section heading, "The same 42", and "42 so far" on the paper slip in the method section |
        | `total.Words` | The same, capitalised words | Forty-two | About: "Forty-two videos in six years" |
        | `channelVideos` | YouTube's upload count, Shorts included (`statistics.videoCount`) | 42 | Home: the video drum's `data-odo` and text, under the label "uploads on YouTube, Shorts included". About: the drawing sheet's cell "Uploads: N on YouTube, Shorts included" |
        | `spanYears.words` | Span in years | six | About: "in six years" |
        | `cantMiss` | Videos in `cant-miss` | 10 | Home: the nameplate drum. About: the drawing sheet |
        | `cantMiss.Words` | The same, capitalised words | Ten | About: "Ten are machines that will not let you miss" |
        | `firstMonth` | First video's month | March 2020 | Home: "videos since March 2020", and `index.html:423`. About: `about.html:86` |
        | `firstYear` | First video's year | 2020 | Home: the nameplate drum |
        | `buildDay` | Build date, long | October 2026 (a month) | Home: the plate's sub line. About: the drawing sheet's source cell, in place of "Sheet: 1 of 1". Both read "Uploads, views and subscribers from YouTube as of `{{facts.buildDay}}`; the other figures are this site's own." |
        | `buildIso` | Build date in UTC, `YYYY-MM-DD` | none | Home: the `facts-built` meta tag, from step 7 |
        | `subscribersM` | Subscribers in millions | 4.76 | Home: the nameplate drum. About: "4.76M" |
        | `viewsM` | Total views in millions | 355 | Home: the nameplate drum. About: "355M" |
        | `mostViewed.id`, `.title`, `.viewsM` | The most-viewed video | the moving hoop, 28 | Home: the nameplate drum, label "views for his most watched video". About: the still, alt text and caption of detail D, About's detail of the most-watched video |
        | `latest.id`, `.title`, `.headline`, `.dateLong`, `.minutes`, `.viewsPhrase`, `.description`, `.still`, `.size` | The latest video. `headline` is the headline, or the title when there is none. `still` is the file name of the largest still: `maxresdefault.jpg`, `sddefault.jpg` or `mqdefault.jpg`. `size` is the heading's size step, `l`, `m` or `s` | The dog blaster | Home, from step 5: the latest-video section, with the still at `https://i.ytimg.com/vi/{{facts.latest.id}}/{{facts.latest.still}}`, and the link of the hero's Fire button (`#fire`). Ideas, from step 4: the days-since block, which keeps `hqdefault.jpg` with `{{facts.latest.id}}` |
        | `drawer.<key>.count` | Videos in one drawer | 10, 8, 5, 2, 1, 16 | Home: drawer fronts. About: "0 of N" on each bin |
        | `drawer.<key>.long`, `.short` | Drawer names | as `DRAWERS` | Home: drawer fronts. About: bin labels |
        | `machines.home.video.words`, `.Words` | Home machines from Shane's videos | eight / six; Six | Home: hero, latest-video section, footer; `.Words` at `index.html:139` and `:444` |
        | `machines.home.new.words`, `.Words` | Home machines that are new | six; Six | Home: hero, latest-video section, footer; `.Words` at `index.html:139` |
        | `machines.home.all.words` | All Home machines | twelve | Ideas: "The twelve on the home page" |
        | `machines.ideas.all.words`, `.Words` | Ideas machines | six, Six | Ideas: title, meta title, the two meta descriptions (`ideas.html:7` and `:11`), wordmark, lead, footer. Home: footer, and `index.html:444` |
        | `machines.about.all.Words` | About machines | Three | About: footer |
        | `machines.about.names` | About machine phrases, joined with ", " | "a painting robot, eight cameras, a sorting line" | About: footer |
        | `machines.ideas.names` | Ideas machine phrases, joined with ", " | "table, pantograph, trebuchet, escapement, ratchets, split-flap" | Ideas: footer |
        | `privacyNote` | The note's text | none | Footer of the four pages |

        "Today's text" shows the hand-typed values; where they disagree today
        ("eight" and "six"), the reviewed `machines.json` decides.
*   **Why**: one place for every rule in goals 2 to 6.

#### 2. `build/facts.test.mjs` (Create)

*   **Type / Scope**: Unit tests on Node's built-in runner. No new dependency.
*   **Proposed Changes**: Step 4 onward. Each exported function has at least one
    case with valid input that checks its output. `validateHand`, `checkFacts`,
    `loadFacts`, `fetchFacts` and the token replacement also each have a case
    with invalid input that checks the error. Cases include:
    *   the rule: a 180-second upload, a filed 150-second video, an ignored id,
        an upcoming premiere, a finished live stream, an ordinary video, each
        with its verdict;
    *   the presence check: one missing id is left out with the log line; two
        missing ids fail naming both; an empty title fails;
    *   the fetch, with an injected fetch: a timeout; the key only in the
        `X-Goog-Api-Key` header; an error naming the endpoint and page; the
        still mapping; a video with no `viewCount`; a hidden subscriber count;
        `madeForKids` giving `embed` false;
    *   durations `PT21M50S`, `PT1H` and `P0D`;
    *   validation: an unknown family, an id both filed and ignored;
    *   `loadFacts` in production without the key;
    *   number words at 0, 42, 99 and 100, with `.Words`; thousands separators;
    *   the view phrase at 99,999, 100,000, 640,000, 996,000 and 2,039,199;
    *   minutes at 1289, 1290 and 1350 seconds;
    *   the span in years;
    *   escaping a title with a tag and a quote, and a headline with a quote;
    *   size steps at 18, 19, 40 and 41 characters, counted in code points;
    *   an unknown token, an unfilled block, and an empty value;
    *   the three fixture variants, each the same on two runs.
*   **Why**: every page depends on this logic.

#### 3. `src/data/videos.hand.json` (Create)

*   **Type / Scope**: Hand-kept data, committed: the video file.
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
    presence check uses.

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
    `latest: { id: string; title: string; date: string; embed: boolean }` and
    `total: number`. `date` is `YYYY-MM-DD` in UTC.
*   **Why**: the type check covers `src`, and the page modules in `src` import
    it.

#### 6. `api/refresh.ts` (Create)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 7. Accepts GET with `Authorization: Bearer
    <CRON_SECRET>`; any other request, or any request while `CRON_SECRET` is
    unset, gets 401. Then, in order:
    1.  It calls `totals()` from `'./_kv.js'`.
    2.  It fetches `https://$VERCEL_PROJECT_PRODUCTION_URL/` and reads the
        `facts-built` meta tag. When that date is today or yesterday in UTC, it
        sends a GET to `HEARTBEAT_URL`.
    3.  It sends a POST to `DEPLOY_HOOK_URL`.

    It returns `{ "store", "fresh", "hook" }`:
    *   `store` is true when `totals()` succeeded;
    *   `fresh` is true when the live build date was today or yesterday and the
        ping was sent;
    *   `hook` is true when the hook answered 2xx.

    The status is 200 when `store` and `hook` are both true, and 502 otherwise,
    so a failure shows in the host's log.
*   **Why**: one scheduled job for the rebuild, the heartbeat and the store's
    keep-alive.

#### 7. `api/_kv.ts` (Create)

*   **Type / Scope**: Shared module. Files starting with `_` are not deployed as
    functions.
*   **Proposed Changes**: Step 1. `kv()`, `cmd()`, `totals()` and the `IDEAS`
    list move here from `api/vote.ts` and are exported, with `limit(name)`,
    which runs one `EVAL` of
    `local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], 86400) end return n`.
*   **Why**: the code that calls the store lives in one file, and the keep-alive
    needs no request to the site's own URL.

#### 8. `src/assets/fonts/chivo-latin.woff2`, `src/assets/fonts/saira-stencil-one-latin.woff2`, `src/assets/fonts/OFL.txt` (Create)

*   **Type / Scope**: Font files and their licence.
*   **Proposed Changes**: Step 2. The files the pages load from Google today,
    taken from Google Fonts in the latin subset only: the variable Chivo
    covering weights 400 to 900, and Saira Stencil One, both under the SIL Open
    Font License. `OFL.txt` holds the licence text and both families' copyright
    lines.
*   **Why**: goal 9. Under `src/assets` the build gives them hashed names.

#### 9. `public/icon-32.png`, `public/apple-touch-icon.png` (Create)

*   **Type / Scope**: Two images, rendered by `scripts/og.py`.
*   **Proposed Changes**: Step 9. The inline icon rendered at 32 and 180 px.
*   **Why**: goal 10, with no new Python dependency.

#### 10. `LICENSE` and `LICENSE-EXCLUSIONS.md` (Create)

*   **Type / Scope**: Licence files.
*   **Proposed Changes**: Step 9.
    *   `LICENSE` is the MIT text with the line
        `Copyright (c) 2026 Fathallah Haj`.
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
*   **Why**: a failing unit test stops a deployment, as a type error does.

#### 14. `index.html` (Modify)

*   **Type / Scope**: Home page.
*   **Proposed Changes**:
    *   Step 2. The three Google font lines are removed.
    *   Step 3. The servo panel and its two tabs are removed. The door gains
        `<div class="lock__servo" id="lockServo">` holding the three sliders,
        their read-outs and the reset button with their present ids.
        `#lockList` gets `data-own-wheel`, which tells the servo scroll to leave
        wheel events over it alone. A skip link
        `<a class="skip" href="#main">Skip to content</a>` becomes the first
        element in the body. `<main>` gets `id="main" tabindex="-1"` and opens
        before `#miss`. Links to `/about.html`, `/ideas.html` and `/log.html`
        become `/about`, `/ideas` and `/log`. The inline script stays.
    *   Step 4. The ledger rows, the six drawers' contents and every figure
        listed against Home in file 1's token table are replaced by blocks and
        tokens. The nameplate's `[data-odo]` spans keep their `data-key`, and
        each drum's `data-odo` holds the same token as its text. The video drum
        shows `{{facts.channelVideos}}` under the label "uploads on YouTube,
        Shorts included". The label "views for the moving hoop, his most
        watched" becomes "views for his most watched video". The plate's sub
        line becomes the source line with `{{facts.buildDay}}`. The watch note
        becomes "Opens the channel on YouTube, where every video lives."
    *   Step 5. The latest-video heading becomes one `.line.part[data-part]`
        holding `{{facts.latest.headline}}`, with `data-size="{{facts.latest.size}}"`
        on `.now__stack`. The sentence, link, still, alt text and play label
        become tokens; the still is
        `https://i.ytimg.com/vi/{{facts.latest.id}}/{{facts.latest.still}}` and
        gains lazy loading. The link of the hero's Fire button (`#fire`) becomes
        a token.
    *   Step 6. The "Scroll or swipe the list" placard moves out of `#ledger` to
        the line between the note and the ledger. `#landing` keeps
        `<img alt="" width="320" height="180">` with no `src` and without the
        `is-empty` class.
    *   Step 7. `<meta name="facts-built" content="{{facts.buildIso}}">` in the
        head.
    *   Step 9. Links for the two PNG icons. The privacy note token in the
        footer.
*   **Why**: the page holds two of the four hand-typed lists and most stated
    figures.

#### 15. `about.html` (Modify)

*   **Type / Scope**: About page.
*   **Proposed Changes**:
    *   Step 2. Remove the three Google font lines.
    *   Step 3, as in file 14. Remove the servo panel; add `#lockServo` to the
        door and `data-own-wheel` to `#lockList`; add the skip link as the first
        element in the body; give `<main>` `id="main" tabindex="-1"`; change the
        `.html` links to clean ones.
    *   Step 4. The sorter block, the bin labels and counts, and every figure
        listed against About in file 1's token table, including the footer. The
        drawing sheet's "Videos" cell becomes "Uploads:
        `{{facts.channelVideos}}` on YouTube, Shorts included", and the source
        line replaces the "Sheet: 1 of 1" cell, so the grid keeps its count. The
        watch note becomes "Opens the channel on YouTube, where every video
        lives."
    *   Step 9. Icon links and the privacy note.
*   **Why**: it holds the third hand-typed list and seven stated figures.

#### 16. `ideas.html` (Modify)

*   **Type / Scope**: Ideas page.
*   **Proposed Changes**:
    *   Step 2. Remove the three Google font lines.
    *   Step 3, as in file 15.
    *   Step 4. The days-since block's picture, link and caption as tokens, and
        every "six" and "twelve" listed against Ideas in file 1's token table,
        including the two meta descriptions. The watch note becomes "Opens the
        channel on YouTube, where every video lives."
    *   Step 9. Icon links and the privacy note.
*   **Why**: its counter, its link and its counts all drifted.

#### 17. `log.html` (Modify)

*   **Type / Scope**: Build log page.
*   **Proposed Changes**:
    *   Step 2. Remove the three Google font lines.
    *   Step 3, as in file 15.
    *   Step 4. The watch note becomes "Opens the channel on YouTube, where every
        video lives."
    *   Step 9. Icon links, the privacy note, and its share image pointing at
        `/og/log.jpg`. The dated captions that say 41 are not touched.
*   **Why**: it carries the same fonts and menu door as the other pages, states
    one total in its watch note, and has no share card of its own.

#### 18. `404.html` (Modify)

*   **Type / Scope**: Not-found page.
*   **Proposed Changes**: Step 2, remove the three font lines. Step 9, add icon
    links. It gets no skip link, since its three links sit directly under the
    header. Its links to three pages are recorded on the out-of-scope list
    (file 38).
*   **Why**: it loads the same typefaces and icon.

#### 19. `src/data/videos.ts` (Modify)

*   **Type / Scope**: TypeScript module.
*   **Proposed Changes**: Step 4. The list, the drawer names and the `Video` type
    are removed. It re-exports `latest` and `total` from `virtual:facts` and keeps
    `watchUrl` and `thumb`. `channelUrl`, which nothing imports, is removed.
*   **Why**: it stops being a copy of the list.

#### 20. `src/main.ts` (Modify)

*   **Type / Scope**: Home page entry.
*   **Proposed Changes**:
    *   Step 3. Passes `#lockServo` to `mountServo`.
    *   Step 4. The lock's label for the "All videos" pin reads `total`. The
        block that set the nameplate from `/api/channel` is removed, and
        `mountOdometers($('#nameplate'))` is called with no binding. The `#top`
        handler, which turns `#top` links into a servo scroll, stays: the skip
        link points at `#main`.
    *   Step 5. `mountGimbal` receives `latest.embed`.
*   **Why**: the build is the only source of these figures.

#### 21. `src/ideas.ts` (Modify)

*   **Type / Scope**: Ideas page entry.
*   **Proposed Changes**: Step 3, passes `#lockServo` to `mountServo`. Step 4,
    the days-since counter starts from `latest.date` in `virtual:facts`;
    `mountEscapement(…)` is called with no binding, and the run-time request and
    the code it fed are removed.
*   **Why**: the build is the only source of these figures.

#### 22. `src/about.ts`, `src/log.ts` (Modify)

*   **Type / Scope**: Page entries.
*   **Proposed Changes**: Step 3. Each passes `#lockServo` to `mountServo`.
*   **Why**: the panel they pass today is removed.

#### 23. `src/lib/live.ts` (Delete)

*   **Type / Scope**: Client for `/api/channel`.
*   **Proposed Changes**: Step 4. Deleted.
*   **Why**: its only endpoint, `/api/channel`, is deleted in file 24, at the
    owner's decision.

#### 24. `api/channel.ts` (Delete)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 4. Deleted.
*   **Why**: every YouTube figure comes from the build.

#### 25. `api/vote.ts` (Modify)

*   **Type / Scope**: Serverless function.
*   **Proposed Changes**: Step 1.
    *   It imports the store helpers and `IDEAS` from `'./_kv.js'`.
    *   The record name is `rl:` plus the first 32 hex characters of
        HMAC-SHA256(store token, client IP address + "|" + UTC date as
        YYYY-MM-DD), counted with `limit()`.
    *   A POST whose `Origin` is missing, is `null`, or names a host other than
        the request's host returns 403 `{"ok":false,"reason":"origin"}`.
    *   Failures return fixed reasons, and the caught error's text is never
        returned:
        *   403 `origin`;
        *   405 (not GET or POST) and 400 (body not JSON) `bad request`;
        *   400 `unknown idea`;
        *   429 `enough for today`;
        *   503 (no store) and 500 (store error) `store`.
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
    *   Step 8. On `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`.
    *   Step 8. The policy, first as `Content-Security-Policy-Report-Only` on a
        preview branch, and after the sweep as `Content-Security-Policy`. Only
        the enforced header merges to `main`:
        `default-src 'self'; script-src 'self' 'sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo='; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; font-src 'self'; frame-src https://www.youtube-nocookie.com; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`.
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
*   **Proposed Changes**: Step 4, the list's label uses `cams.length`, the
    number of rows in the camshaft's list. Step 6:
    *   Below 64em, the lifted row sets the landing slot's still, link and
        caption, only while the launcher is idle, and the in-list preview code
        is removed. `fire()` stops adding `is-empty`.
    *   From 64em, the preview asks for the size in the row's `data-still`.
    *   The flying card takes the preview's width.
    *   Still and watch URLs use `thumb()` and `watchUrl()`.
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
    *   Step 3. The servo panel's rules are removed and `.lock__servo` is styled
        as a third group of the door.

        With scripts off (`html:not(.js)`), `.lock` is static, and
        `.lock__list` is a block above the title on `var(--paper)` in
        `var(--ink)`, without `justify-content: flex-end` or `max-width: 60vw`.
        Every `button` and `input` is hidden except `.drawer__front`, and so are
        `#signForm`, `.tag`, `.lock__cyl`, `.lock__key`, `.lock__servo` and
        `#landing`. `.ledger` and `.drawer__slot` have auto height.

        `.skip` sits off-screen until focused. Footer links are at least 44 px
        tall below 48em. A carried part takes
        `.part.is-carried { position: relative; z-index: 2; background: var(--dark); }`,
        which keeps it under `.gantry` at 3; the "Watch on YouTube" link keeps
        its own fill. `.gimbal__play` draws a `var(--paper)` triangle on a
        `var(--ink)` disc.
    *   Step 5. `.now__stack` loses `white-space: nowrap` and keeps
        `overflow: visible`, so the gantry's carried part is never clipped. The
        clamp sits on `.now__stack .line`: `display: -webkit-box;
        -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
        overflow-wrap: anywhere`. The size steps:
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

        Below 64em the in-list preview's rules are removed, with
        `page.css:394-397`. The landing slot shows the lifted video and has no
        empty outline.
    *   Step 9. The privacy note's style in the footer.
*   **Why**: most of steps 3, 5 and 6 is styling.

#### 32. `src/mechanisms/odometer.ts`, `src/mechanisms/escapement.ts`, `src/mechanisms/gimbal.ts` (Modify)

*   **Type / Scope**: Three machines.
*   **Proposed Changes**:
    *   Step 4. `OdometerHandle` with its `set()`, and `EscapementHandle` with
        its `setSince()`, are deleted; `mountOdometers` and `mountEscapement`
        return nothing.
    *   Step 5. `mountGimbal` takes `embed: boolean`. When it is false, the play
        button opens the video's watch page in a new tab and no player loads.
*   **Why**: with `/api/channel` gone, `const plate` (`main.ts:138`) and
    `const clock` (`ideas.ts:56`) would be unused and fail the type check under
    `noUnusedLocals`, and the two handles would have no callers. The gimbal
    carries the Made For Kids rule.

#### 33. `scripts/audit.mjs` (Modify)

*   **Type / Scope**: The layout audit.
*   **Proposed Changes**: Step 5.
    *   `SIZES` gains `[1024, 768]` and `[1920, 1080]`, and the comment at
        `audit.mjs:4` loses "six sizes".
    *   `FACTS_FIXTURE` needs no change: the audit runs Vite's build in its own
        process, so a variable set in the environment already reaches the
        plugin.
    *   Two new checks run on `#now .now__stack .line` and `#all .all__head`
        only:
        *   **Not clipped**: `#all .all__head` fails when
            `scrollWidth > clientWidth + 1` or `scrollHeight > clientHeight + 1`.
            The clamped `.now__stack .line` fails when its height exceeds three
            times its computed `line-height` plus 1 px, or when
            `scrollWidth > clientWidth + 1`.
        *   **Not under the key**: take the rectangles of
            `Range.getClientRects()` over the heading's text, keep those inside
            the element's own box (which drops the lines a clamp hides), and move
            them into section coordinates by subtracting the section's
            `getBoundingClientRect().top`. Take the rectangles of `#lockMenu`
            and, where shown, `.lock__cyl` at scroll 0; they are fixed, so the
            same numbers are their place relative to any section that has
            settled at the top. A heading fails when any text rectangle overlaps
            either by more than 1 px. A rectangle counts when its width and
            height are above 0 and the element's computed `visibility` is
            `visible`.
    *   The existing checks run on every section at all eight sizes. If one
        fails at a new size in a section this plan does not touch, step 5 fixes
        it before its exit check.
    *   Every failure of any check sets exit code 1.
*   **Why**: goal 6. On 2026-11-10 the first headline written for the 42nd video
    ran under the menu key on phones while the audit passed.

#### 34. `.github/workflows/audit.yml` (Modify)

*   **Type / Scope**: Continuous integration.
*   **Proposed Changes**: Step 9. A trigger on pushes to `main` beside the manual
    one. A second run with `FACTS_FIXTURE=worst`. The comment at
    `audit.yml:3-5` is rewritten: it drops "six sizes" and the scarce minutes,
    and says "a public repository's minutes are not metered".
*   **Why**: the owner chose to run the audit on every push.

#### 35. `scripts/og.py` (Modify)

*   **Type / Scope**: Share-card and icon script.
*   **Proposed Changes**: Step 9.
    *   A fourth card for the build log, taken once
        `document.fonts.status === 'loaded'`, with a limit of 8 seconds.
    *   It also renders the inline icon at 32 and 180 px into `public/`.
*   **Why**: the build log shares the Home card today, and the icons need no new
    dependency.

#### 36. `public/parts/milled.jpg`, `public/parts/plate-blue.jpg` (Modify)

*   **Type / Scope**: Textures.
*   **Proposed Changes**: Step 9. Re-encoded with Pillow at quality 82,
    progressive, at the same pixel size, and kept only if the owner sees no
    difference at full size on `plate-blue.jpg` on the hero, and on
    `milled.jpg` on the hero's cut letters and on the Ideas table and
    pantograph plates.
*   **Why**: one of the two weight savings that keep every pixel size; the other
    is lazy loading of the latest-video still.

#### 37. `README.md` (Modify)

*   **Type / Scope**: Documentation.
*   **Proposed Changes**: Step 9.
    *   **Updating the videos**: rewritten for the video file, the generator and
        the daily job.
    *   **Live parts**: drops `/api/channel`, and adds `/api/refresh` and the
        four secrets, `YOUTUBE_API_KEY`, `DEPLOY_HOOK_URL`, `CRON_SECRET` and
        `HEARTBEAT_URL`.
    *   **Counts**: the mechanism headings stop stating counts and point at
        `src/data/machines.json`.
    *   **Stale lines**:
        *   lines 3 and 33 lose their machine counts;
        *   line 20 loses "six sizes" and "only when started by hand";
        *   line 36 loses "live channel figures";
        *   lines 66, 67 and 86 lose the video total;
        *   line 44 (`videos.ts`), line 118 (the escapement and the live
            endpoint) and line 121 ("the panel on the right") are corrected.
    *   **Wording**: "photograph" becomes "generated texture".
    *   **Run it**: gains `npm test`, how to set `FACTS_FIXTURE` in PowerShell,
        `$env:FACTS_FIXTURE='worst'; npm run build`, and how to clear it,
        `Remove-Item Env:FACTS_FIXTURE`.
    *   **The file list**: gains `build/` and the two hand-kept files.
    *   **Licence**: a new section that points at the two licence files.
*   **Why**: the README must not state the figures the build now owns.

#### 38. `docs/review/2026-11-10-production-review.md` (Modify)

*   **Type / Scope**: The production review.
*   **Proposed Changes**: Step 10. For each open item, the check that closed it
    and its result, or its deferral with the reason, as in the table "Open
    review items". An out-of-scope list for findings outside this plan,
    starting with the not-found page's links to three pages.
*   **Why**: goal 1.

#### 39. `docs/superpowers/specs/2026-10-24-stuffmadehere-site-design.md` (Modify)

*   **Type / Scope**: The site design document.
*   **Proposed Changes**: Step 10.
    *   A new numbered section records this round and points at this design.
    *   Its "photographed" (line 179) and "photograph" (line 258) become
        "generated".
    *   The textures are recorded as two generated textures, with
        `milled-680.jpg` as a resized copy.
*   **Why**: every earlier round is recorded there.

### What the owner does outside the repository

*   After step 1 deploys: deletes every `rl:*` record whose name is not `rl:`
    plus 32 hex characters, before the step's last exit check.
*   Before step 4: confirms in the host's dashboard that the project's
    deployment retention is 30 days or less; limits `YOUTUBE_API_KEY` to the
    Production environment in the host and to the YouTube Data API in Google's
    console; reviews `src/data/machines.json`.
*   During step 5: signs off the cut text in the latest-video screenshots with
    the worst-case title at the three phones.
*   During step 6: signs off "All videos" at the eight sizes.
*   Before step 7: creates a deploy hook for `main` in the host's dashboard,
    creates a free heartbeat monitor that emails after 30 hours without a ping,
    and adds `DEPLOY_HOOK_URL`, `CRON_SECRET` and `HEARTBEAT_URL` to the
    production settings.
*   During step 7: sends the monitor's test alert, records whether the host's
    failure notices arrive, and confirms the heartbeat's first ping.
*   Before step 8: turns off the host's toolbar for preview deployments, because
    its injected script would show as a policy message in the sweep.
*   Before step 9 ships: approves the privacy note's text. The proposed text:
    "This site stores three things in your browser: whether sound is on,
    whether the hoop has already run its first-visit warm-up, and the votes you
    have cast. To limit each visitor to fifty votes a day, the server stores a
    code made from your IP address and the date, never the IP address itself,
    and deletes it within 24 hours. Vercel, which hosts the site, and YouTube,
    when a video picture or the player loads, see your IP address, as any web
    server does. The videos and their figures come through the YouTube API
    Services: using this site means accepting
    [YouTube's Terms of Service](https://www.youtube.com/t/terms), and
    [Google's Privacy Policy](https://policies.google.com/privacy) covers what
    YouTube collects."

### Verification Plan

*   **Compilation/Build**: `npm run build`, which type-checks, runs the unit tests
    and builds with fixture facts. To build a fixture variant in PowerShell,
    first set `$env:FACTS_FIXTURE='new'` or `'worst'`;
    `Remove-Item Env:FACTS_FIXTURE` clears it.
*   **Unit Tests**: `npm test`, the cases under file 2.
*   **Static Analysis & Linting**: the type check in the build. No linter is
    added.
*   **Test Coverage Requirement**: the rule under file 2.
*   **E2E/Integration**: `node scripts/audit.mjs --channel chrome`, plain and with
    `FACTS_FIXTURE=worst`, at the eight sizes with the two new checks; then the
    exit checks of each step, in the table "Exit checks by step".
*   **Deliberate failure (step 7)**, in order:
    1.  Commit to `main` entries for `AAAAAAAAAAA` and `AAAAAAAAAAB`, each with
        `"family": "other"`, under `videos` in `src/data/videos.hand.json`.
    2.  The pushed production build fails and names both ids. Check that the
        live latest video is unchanged, and record whether the host's notice
        arrives.
    3.  Trigger the deploy hook once; that build fails the same way. Record
        whether a notice arrives for a hook-started build.
    4.  Revert the commit; the next build passes.

--------------------------------------------------------------------------------

*Drafted with the Elephant-Goldfish Model (EGM) review process.*
