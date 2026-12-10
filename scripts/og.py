"""Share cards: render each page's first screen at 1200x630 after its machine has settled, into public/og/.
Run against a served production build (the 3D look):  npx vite build, then node docs/perf/serve-dist.mjs dist 4173,
then  python -I scripts/og.py http://localhost:4173
Needs Playwright (python) and an installed Chrome with a GPU (the machines are WebGL)."""
import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'og')
os.makedirs(OUT, exist_ok=True)
PAGES = [
    ('home', '/', "() => window.__hero?.state().state === 'done'", 60),
    ('about', '/about.html', "() => window.__painterLook?.state().done", 90),
    ('ideas', '/ideas.html', "() => window.__flapLook && window.__flapLook.state().moving === 0", 30),
]
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for name, path, ready, limit in PAGES:
        page = browser.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
        page.goto(BASE + path)
        page.wait_for_load_state('networkidle')
        t0 = time.time()
        while time.time() - t0 < limit:
            try:
                if page.evaluate(ready):
                    break
            except Exception:
                pass
            page.wait_for_timeout(200)
        page.wait_for_timeout(600)
        print(name, 'ready' if page.evaluate(ready) else f'not ready after {limit} s')
        # the fixed chrome (lock, servo rail and panel, back-to-top) does not belong on a card; the rail's gutter goes too
        page.add_style_tag(content='.lock, .lock3d, .servo-panel, .servo-rail, .servo-tag, .servo-scope, .totop, .replay { visibility: hidden !important; }')
        page.evaluate("document.documentElement.classList.remove('proto-servo-gutter')")
        page.wait_for_timeout(1000)
        out = os.path.join(OUT, f'{name}.jpg')
        page.screenshot(path=out, type='jpeg', quality=82, clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
        print('wrote', out, os.path.getsize(out) // 1024, 'KB')
        page.close()
    browser.close()
