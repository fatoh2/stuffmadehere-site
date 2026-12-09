"""Takes the stills lib/posters.ts shows until a section's 3D has drawn: each page at three widths, every section whose
machines draw, only the canvases (text, pictures and the fixed side parts hidden), as WebP with see-through. Writes
public/proto/posters/<page>/<size>/<section>.webp and src/data/posters.ts. Run it again whenever a machine's look changes.
usage (from the repo, a C3 build served: VERCEL_ENV=preview npx vite build, then node docs/perf/serve-dist.mjs dist 4173):
  python -I docs/perf/posters.py http://localhost:4173 [page,page] [size,size]"""
import sys, os, io, json
from PIL import Image
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
PAGES = {"home": "/", "about": "/about", "ideas": "/ideas", "log": "/log"}
SIZES = {"phone": (390, 844, 2), "tablet": (820, 1180, 1), "desk": (1440, 900, 1)}  # lib/posters.ts: under 768, under 1024
pick = lambda i, d: {k: d[k] for k in sys.argv[i].split(",")} if len(sys.argv) > i else d
PAGES, SIZES = pick(2, PAGES), pick(3, SIZES)
OUT = "public/proto/posters"
HIDE = """html, body { background: transparent !important; }
body *:not(canvas) { color: transparent !important; background: transparent !important; border-color: transparent !important;
  box-shadow: none !important; text-shadow: none !important; outline-color: transparent !important; text-decoration-color: transparent !important; }
body img, body svg, body video, body *::before, body *::after, [data-cap-hide], .cnc * { opacity: 0 !important; }"""
# the machines that draw in each section; a milled heading (.cnc) is text the page shows anyway, so it is left out
WATCH = """window.__shownIn = {}; addEventListener('machineshown', (e) => { const s = e.target.closest('section');
  if (s && !e.target.closest('.cnc')) (__shownIn[s.id] ??= new Set()).add(e.target); }, true);"""
found = json.load(open("docs/perf/posters.json")) if os.path.exists("docs/perf/posters.json") else {}  # a run for some pages keeps the rest

with sync_playwright() as p:
    for page, path in PAGES.items():
        for size, (w, h, dpr) in SIZES.items():
            b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
            mob = w < 1024
            pg = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=mob, has_touch=mob).new_page()
            pg.on("pageerror", lambda e: print("  page error:", str(e)[:160]))
            pg.add_init_script(WATCH)
            pg.goto(f"{BASE}{path}?noposters", wait_until="load", timeout=90000)
            pg.wait_for_timeout(4000)
            ids = pg.evaluate("[...new Set([...document.querySelectorAll('section[id]')].filter((s) => !s.parentElement.closest('section[id]')).map((s) => s.id))]")
            for sid in ids:  # every machine mounts and draws as its section comes by
                pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{ block: 'start' }})")
                pg.wait_for_timeout(2500)
            got = {}
            for sid in ids:
                pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{ block: 'start' }})")
                try:
                    pg.wait_for_function(f"(() => {{ const s = document.getElementById('{sid}'); return __shownIn['{sid}'] && ![...s.querySelectorAll('canvas[data-pending]')].some((c) => !c.closest('.cnc')); }})()", timeout=25000, polling=250)
                except Exception:
                    continue  # no 3D drawn here
                pg.wait_for_timeout(1500)
                pg.evaluate("for (const e of document.querySelectorAll('body *')) if (getComputedStyle(e).position === 'fixed') e.dataset.capHide = ''")
                tag = pg.add_style_tag(content=HIDE)
                png = pg.locator(f"#{sid}").screenshot(omit_background=True)
                tag.evaluate("(t) => t.remove()")
                im = Image.open(io.BytesIO(png))
                os.makedirs(f"{OUT}/{page}/{size}", exist_ok=True)
                f = f"{OUT}/{page}/{size}/{sid}.webp"
                im.save(f, "WEBP", quality=62, method=6)
                got[sid] = pg.evaluate(f"__shownIn['{sid}'].size")
                print(f"{page:6s} {size:6s} {sid:10s} {im.size[0]}x{im.size[1]} {os.path.getsize(f) // 1024} KB, {got[sid]} machines", flush=True)
            found.setdefault(page, {})[size] = got
            b.close()

json.dump(found, open("docs/perf/posters.json", "w"), indent=1)
open("src/data/posters.ts", "w", encoding="utf-8").write(
    "// PROTOTYPE: written by docs/perf/posters.py. The sections with a still of their machines, by page and width.\n"
    "// page -> width -> section -> how many machines draw there (the still stays until they all have)\n"
    f"export const POSTERS: Record<string, Record<string, Record<string, number>>> = {json.dumps(found)};\n")
