"""How often a C3 machine redraws while nobody touches it. One machine at a time (?only=<key>), scrolled into view,
then for `secs` seconds: the share of animation frames that issued any WebGL draw call, per 2 s window, plus the
whole window's fps. A machine that has settled should draw in 0% of frames (its canvas keeps the last picture).
argv: base url, WxH, sections (miss,putt,...), seconds
e.g. MSYS_NO_PATHCONV=1 python -I docs/perf/idle_c3.py http://127.0.0.1:4173 1440x900 miss,putt,now 20"""
import sys
from playwright.sync_api import sync_playwright

BASE, SIZE, SECS, T = sys.argv[1:5]
W, H = (int(v) for v in SIZE.split("x"))
T = int(T)
KEY = {"top": "hero", "miss": "hoop", "putt": "putt", "now": "now", "all": "all", "drawers": "drawers", "method": "method", "numbers": "numbers", "about": "about"}
COUNT = """
(() => {
  window.__dc = 0;
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype])
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = proto[fn]; if (!o) continue;
      proto[fn] = function (...a) { window.__dc++; return o.apply(this, a); };
    }
})();
"""
# per animation frame: did any draw call happen since the last one; bucketed in 2 s windows
WATCH = """(T) => new Promise((r) => {
  const out = []; let n = 0, drew = 0, last = window.__dc; const t0 = performance.now(); let w0 = t0;
  const f = (t) => {
    n++; if (window.__dc !== last) drew++; last = window.__dc;
    if (t - w0 >= 2000) { out.push(Math.round((100 * drew) / n)); n = drew = 0; w0 = t; }
    if (t - t0 < T * 1000) requestAnimationFrame(f); else r(out);
  };
  requestAnimationFrame(f);
})"""

with sync_playwright() as p:
    for sec in SECS.split(","):
        b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        ctx = b.new_context(viewport={"width": W, "height": H}, is_mobile=W < 600, has_touch=W < 600)
        ctx.add_init_script(COUNT)
        pg = ctx.new_page()
        pg.goto(f"{BASE}/?only={KEY[sec]}", wait_until="commit")
        pg.wait_for_selector(f"#{sec}", state="attached")
        pg.evaluate(f"document.getElementById('{sec}').scrollIntoView({{block: 'start'}})")
        pg.wait_for_function("window.__dc > 0", timeout=90000, polling=500)
        shares = pg.evaluate(WATCH, T)
        print(f"{sec:8} % of frames drawn, per 2 s from the first picture: {shares}", flush=True)
        b.close()
