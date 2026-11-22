# Critique of the machines and visuals, 2026-11-22

Method: dual-agent (A: independent design review in headless Chrome · B: Impeccable detector and in-page overlay)

Target: the four pages and the 404 (`index.html`, `about.html`, `ideas.html`, `log.html`, `404.html`) on the local dev server, at 1440x900 and 390x844. Written as the starting evidence for the brainstorm "take every machine 10x further". Mode: Experience (a showcase the visitor is inside), so heuristics 7 and 10 are scored n/a.

## Design Health Score

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Visibility of system status | 2 | Stat lines are good ("24 of 24 placed · 719 edges compared"), but the hoop's scoreboard sits under the fixed lock on desktop (only "ht" of "caught" shows) and missed phone flicks are counted with no reason. |
| 2 | Match system / real world | 3 | Real units and shop language; readouts like "pace ×0.6" and "fix error ±5 px" suit Shane more than a casual visitor. |
| 3 | User control and freedom | 2 | Replay controls and Escape work, but the first wheel notch moves 12 px and springs back, Fire jumps two sections and starts a video, and idle motion (pitching machine, camshaft) cannot be stopped. |
| 4 | Consistency and standards | 2 | The machine and video counts contradict each other across pages; four different "watch" actions; the launcher's button turns into a status line. |
| 5 | Error prevention | 2 | Dragging on the hoop's text selects it in red instead of throwing; the engraving runs off the pantograph plate; votes stack without limit. |
| 6 | Recognition rather than recall | 3 | Placards and ghost hands work; the lock pins are nine unlabelled 8 px bars, three of them not drawn on Home. |
| 7 | Flexibility and efficiency | n/a | A showcase, not a repeated-task tool. |
| 8 | Aesthetic and minimalist design | 2 | A strong direction undercut by defects: the hoop placard slab, fixed chrome over content, texture seams, machines small in empty canvases, each instruction written two or three times. |
| 9 | Error recovery | 3 | Failure copy is honest and specific ("11,892 N at the handle, limit 11,000: the bat failed"); the hoop and table do not explain a miss unless the controller overlay is on. |
| 10 | Help and documentation | n/a | Placards and ghost hands are the help. |
| **Total** | | **19/32** | **Acceptable (59%)** |

## Design Specificity Verdict

**Independent review.** The concept belongs to this subject and no other: every section is tied to one of his videos, the physics is real rather than keyframed (the hoop caught 8 of 8 varied desktop throws, the jigsaw puts a piece back for lack of evidence, the bow misses by a measured 211 px and then corrects, the trebuchet converges in 3 shots), and "fail first, then fix" follows how his videos are told. The execution is about 60% specific. Several sections are familiar web patterns with a metal texture on top: the parts drawers are an accordion, the nameplate a 5x2 stat block, the ledger a thumbnail list, the log index a card grid, WATCH the giant call-to-action word, the split-flap a known web effect. And most machines are drawn as small line diagrams inside large empty boxes, beside photoreal renders, so the site reads as a gallery of canvases more than a shop.

**Deterministic scan.** `impeccable detect` exited 2 with five `organic-clip-path` warnings (about.html, ideas.html ×2, log.html, 404.html). They come from two sawtooth tear edges: the printer slip (`page.css:295`, 43 points) and the tape log (`ideas.css:124`, 31 points). These are regular zigzags imitating torn paper, not organic blobs, so they are false positives in kind, and on pages with no slip they are false positives outright. The CLI missed `index.html`, the one page whose slip actually renders.

**In-page overlay.** The detector ran inside four pages at 1440x900 and once on Home at 390x844. It found:
- low contrast on the gimbal's "Use tilt" (2.0:1), "Run it again" on red (3.1:1), the wordmark's "not the official one" (about 3.7:1, computed by hand), and the footer link and legal line on every page (4.2:1, one shared opacity of .86);
- an overshoot easing on the Fire cartridge (`cubic-bezier(0.17, 1.4, 0.45, 1)`, `page.css:130`), which reads as a mechanical spring and is probably deliberate;
- tight leading on the phone About paragraph (1.2, `page.css:458`);
- three captions ending on a lone "(2026)." or "(2020)." line.

The overlay markers are in a browser-pane tab titled "[Human] Stuff Made Here"; the pane was hidden during the run, and their positions may be stale until the page reloads, which removes them.

## Overall impression

The machines are honest engineering and the opening is a real signature: the bar is cut into letters and a cotton buffing wheel rolls over them, then Fire sends a ball into the hoop and lands you on the latest video. The biggest gap between this and "10x" is not the physics. It is how the machines are shown: small schematic drawings in empty fields, endings that barely land, and fixed controls laid over the work.

## What's working

1. **Real, honest physics.** The hoop's predictor, the jigsaw's unique-fit rule, the bow's calibration miss and fix, the trebuchet's secant method. Someone who builds machines, Shane first, will feel that none of it is faked.
2. **The opening.** Bar, roughing, finishing, buffing wheel: an authored sequence, and the stencil face reads as a cut part.
3. **One shop vocabulary for "you can touch this".** A riveted placard on every control, ghost hands, "Run it again", and "Show the controller" overlays that draw the maths on the machine the way his videos do.

## Priority issues

**[P0] The hoop section looked broken on desktop.** Fixed on 2026-11-22.
- What: the "Drag anywhere and let go to throw" placard rendered as a 610x511 px milled slab over the heading, because `.miss > :not(.miss__rig) { position: relative }` (`page.css:100`) outranked `.tag { position: absolute }`.
- Why it matters: it is the second screen and the site's thesis, the first thing Shane would throw at.
- Fix applied: the rule now reads `.miss > :not(.miss__rig, .tag)`. Still open in the same section: the scoreboard sits under the fixed lock, and pressing on the heading or lead selects text in red instead of throwing.
- Suggested command: `$impeccable polish`

**[P1] The machines are drawn too small, as diagrams in empty fields.** This is the main lever for "looks 10x".
- What: the bat is about 60 px in a 770x560 canvas; the trebuchet is a 150 px stick linkage; the bow's arrow is never visible; the sorter's gates are invisible over an empty band; the mocap cameras are about 20 px in a black box; the Geneva wheel is about 30 px; the CNC cutter is a dot with no spindle or gantry; the balance table mixes a top-down plate with side-on servos; the pantograph uses the left 40% of its strip. Photoreal renders sit beside 2 px flat strokes.
- Why it matters: the owner likes the mechanics, but on screen they read as schematics, not machines.
- Fix: frame each machine so the mechanism fills about 60-70% of its canvas; draw the missing machine bodies (CNC gantry and spindle, sorter chutes and flapping gates, the bat's chamber and flash, the arrow in flight); give renders and drawn parts one light model (one key-light direction, contact shadows).
- Suggested command: `$impeccable overdrive`

**[P1] The payoffs are thin or never seen.**
- What: the apple peel is tied to scroll position and finishes while the detent scroll is still seating the section, and its skin is the page colour, so it never reads as peel. A basket has no visible celebration on desktop (the score is hidden). A sunk putt prints "dropped" in 10 px type. A dropped table ball just vanishes. The launcher's first shot misses on purpose and answers "313 px low. Again" before the visitor knows that is the joke.
- Why it matters: each machine's ending is its reason to exist, and the peak-end rule says endings carry the memory.
- Fix: time-driven peel (about 3 s from the section seating) with a coloured skin and a falling curl; an authored success beat for every machine (net ripple and rim rattle, ball rattling into the cup, table ball bouncing on the floor); say "the first shot calibrates" before the launcher fires.
- Suggested command: `$impeccable animate`, then `$impeccable delight`

**[P1] The fixed controls collide with content, and the lock under-draws its pins.**
- What: the servo and sound tabs sit fixed on the right edge over the pitching machine, the gimbal video, About's paragraph and the jigsaw and putter text. The lock cylinder is drawn for 6 pins, so on Home pins 7-9 (Numbers, About, Watch) are not drawn and their buttons wrap into an invisible second row; About's 7th pin is the same. Keyboard Tab reaches these unlabelled pins first.
- Why it matters: the menu is the most-seen machine on the site, and here it reads as a bug.
- Fix: the production-readiness plan already moves the servo sliders into the lock door (its step 3). Still needed: size the cylinder from the section count, and name the current section beside the key.
- Suggested command: `$impeccable layout`

**[P2] The counts contradict each other, and Shane is the first reader.**
- What: Home's hero says "eight from his videos and six he has not built yet"; Building now says six and six; the footer says six, six and six more; Ideas says "the twelve on the home page" and "Six machines" beside a 5-row vote; the Log says "seven rounds" and shows "All 41".
- Why it matters: an engineer will notice his own numbers disagreeing, and it undercuts the credibility of the real physics.
- Fix: the production-readiness plan generates every count at build time (its step 4).
- Suggested command: `$impeccable clarify`

## Persona red flags

**Jordan (first visit).**
- The first mouse-wheel notch moves the page 12 px and springs back; it takes three notches to move on.
- Dragging on "WON'T LET YOU MISS" selects the text in red.
- Fire carries the page past "Bad aim, good putt" to a video section that is still being assembled.
- "Fire a random one" answers the first press with "313 px low. Again".
- The same 42 videos appear three times (ledger, drawers, About's sorter) with no reason given.
- The ledger moves by itself while being read.

**Riley (stress tester).**
- Signing "STUFF MADE HERE" engraves past the plate, and "HERE" is cut off.
- Drawing off the small pad gives no feedback, and its placard sits about 150 px from the pad.
- Votes stack without limit while the copy says "a vote cannot be taken back", next to a reset.
- A moderate flick beat "Won't let it fall".
- The ledger's placard covers the last visible row's family and year.
- When open, the P/I/D panel covers the WATCH word.

**Casey (one-handed phone).**
- 3 of 5 flicks from the ball rack fell short; gentle thumb flicks under about 1000 px/s never reach the rig, and the only feedback is "4 of 7 caught".
- The rack sits mid-left, a stretch for a right thumb.
- The menu door's items take about 1.5 s to finish stepping in.
- "Use tilt" is faint grey on dark.
- The empty landing slot reads as a broken image.
- The inline "Watch the channel." link is 22 px tall and the footer links 24 px.

## Minor observations

- The milled texture shows tile seams on the nameplate, the vote panel, the cabinet and the placards.
- `::selection` uses the red accent, so any text selection looks like an error.
- The launcher's preview and the landing slot show the same thumbnail twice.
- The plotter's notes overlap labels on phones, and "SHIP IT" is red on black.
- The egg cracks about 220 px above the heading it feeds.
- The gimbal ring is clipped at the right edge at 1440.
- Under reduced motion the printer head is an empty black bar.
- The odometer drums briefly show partial figures, reset to 0, then roll.
- The bat and bow readouts are about 10 px text in a canvas corner.
- The footer's shared .86 opacity puts every footer link and legal line at 4.2:1.
- Three captions end on a lone "(year)." line; `text-wrap: pretty` on figcaptions fixes it.

## Questions to consider

- If Shane sees only one screen, which is it? Should the hoop lead, with the CNC cut as its scoreboard?
- Are 28 machines at depth 1 worth more than 8 at depth 10? The drawers, the sorter and the nameplate retell the same 42 videos three times; cutting some would buy depth for the hoop, putter and launcher.
- What does a made basket feel like here? Today it is a hidden counter.
- Why do the machines live in separate empty boxes rather than one continuous shop with one light and one floor?
- When the site fails on purpose (launcher, bow), is the visitor in on the joke before it happens or after?
- Should the scroll ever resist a first-time visitor?

## Per-machine notes

| Machine | What holds back the look | What holds back the work | Single biggest lift |
|---|---|---|---|
| CNC hero cut and buffing wheel | The cutter is a dot: no spindle, gantry, coolant or chips | Runs well, about 9 s; other headings get only a fast cut | Draw the spindle and gantry from above with a moving shadow and a chip plume |
| Hoop rig and pitching machine | Placard slab (fixed); score hidden under the lock | 8 of 8 on desktop; gentle phone flicks fall short; drag on text selects it | Move the score clear of the lock, then a net-ripple and rim "made" beat |
| Fire cartridge | The gauge is a thin bar; the recoil is faint | Works, then jumps two sections and starts the video | Show the round chambering, a flash, and the ball leaving the button |
| Putter | A flat striped rectangle; tiny club; no fringe or slope | Corrects well; "dropped" is the whole payoff | Bigger club, the ball rattling into the cup, a distance ladder |
| Pick-and-place gantry | Small head and cup; parts dangle | Still assembling when Fire lands you there | Place the video frame first when you arrive by Fire; a bigger gantry |
| Gimbal player | Ring clipped at the right edge; correction barely visible | A 3° disturbance; the lag is hard to read | Exaggerate the base disturbance and show the level line |
| Camshaft ledger | Lobes and followers tiny; rows 11-12 px | Idles while being read; placard over the last row | One big cam with a readable lobe; no idling while hovered |
| Auto-aim launcher | Reads as a camera mount; the card lands over the lock | First shot fails by design; the button becomes a status line | A flywheel launcher, and say "the first shot calibrates" first |
| Parts drawers | An accordion with texture; no depth | Opens fine; repeats All 42 | Drawer fronts in perspective with pulls, or cut the section |
| Egg cracker | Small egg far above the title | Works; the yolk as a full stop is charming | Crack a larger egg on the heading line itself |
| Geneva and pen plotter | Geneva about 30 px; the arm a thick line across the text | 13 s feed with the left half empty; notes overlap labels | A large Geneva beside the slip; the arm parks clear |
| Odometer nameplate | Seams, black boxes, 10 figures | Rolls once, then static | 4-6 figures; drums that click under the cursor |
| Apple peel | The skin is the page colour | Effectively never seen | Time-driven, red skin, a curl that falls |
| Servo scroll | Rotated labels over content | First notch strains and returns; feels heavy | Move on the first deliberate notch; sliders inside the lock door |
| Lock menu | Pins unlabelled; 3 not drawn on Home | Hidden hit targets; door items take 1.5 s | Size the cylinder to the sections; name the current one |
| Painter (About) | Small portrait; stray red dots on the face | Works, about 12 s | Bigger portrait, slower final pass, clean registration |
| Mocap pan heads | Cameras about 20 px; the shop is black with text | Heads follow; the payoff is a red label | Draw the shop and its tools; a lock-on reticle |
| Sorter line | Belt a dashed line; gates invisible | Works, about 10 s; stacks tiny | Visible flapping diverters and chutes into bins |
| Jigsaw | Edge reading not shown; starts as a blank box | The flip reveal is a real payoff | Draw the edge-signature scan per piece |
| Explosive bat | Bat about 60 px; ball a dot; no flash | Physics good; the ball leaves the canvas; tiny readout | Fill the canvas; slow-motion flash and fracture; track the carry |
| Camera-aimed bow | The arrow is never seen; targets are dots | Miss then hit works | Show the arrow's flight and a large error ellipse |
| Split-flap board | A familiar departure-board effect | Works | Sound and wheel inertia, or machine it like the other titles |
| Balance table | Mixed projections; tilt not visible | A moderate flick drops the ball, which just vanishes | Plate tilting in three-quarter view; a fall you can see |
| Pantograph | Uses 40% of its canvas; text overflows the plate | Off-pad drawing gives no feedback | Fit the text to the plate; a larger pad; placard on the pad |
| Trebuchet | A stick figure; no arc trails | Converges in 3 shots; the learning lives only in the text log | Draw each shot's arc and landing mark |
| Escapement clock | Good renders | Works | A louder, bigger tick |
| Ratchet tallies | Ratchet about 20 px | Unlimited votes; the reset contradicts the copy | Enlarge the ratchet; one vote per idea |
| Projector (Log) | No beam; small film gate | "Next frame" works | Project onto a screen with flicker during the advance |
| 404 pick-and-place | The gantry is gone by the final frame | Layout correct | Show the gantry returning empty-handed |

Not seen running: the sound cues (headless), device tilt, live `/api` figures and the server vote, the projector crank drag, and dragging the camshaft directly.

## Limits of this review

Headless Chrome only, with synthetic touch; no frame-rate or slow-CPU measurement; 768, 1920 and 375x667 not tested; no screen-reader or full keyboard pass; reduced motion spot-checked on two sections. The per-machine "look" lines are judgement from stills and short frame sequences; the P0 and the lock findings were measured.
