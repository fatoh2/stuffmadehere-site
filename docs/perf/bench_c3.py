"""Steady per-machine frame cost on the C3 prototype, to check whether a bigger change would actually help.
One machine at a time (?only=<key>, the rest of the page stays flat), scrolled into view, left to settle, then 6 s of
frames: fps, main-thread ms per frame, draw calls per frame. Each case runs `repeats` times; medians are printed.
Variants: base; nomerge (?nomerge: the merged still parts off); nophone (?nophone: the phone tier off); dpr1.5 / dpr1
(devicePixelRatio forced lower); noaa (WebGL antialiasing forced off); noao (the putter's and launcher's GTAO pass off).
Repeats run the variants in turn (A, B, A, B...), so this laptop's drift (heat, power) falls on all of them alike.
argv: base url, WxH, device pixel ratio, cpu slowdown, repeats, sections (miss,putt,...), variants (base,merge,...)
e.g. MSYS_NO_PATHCONV=1 python -I docs/perf/bench_c3.py http://127.0.0.1:4173 1440x900 1 1 3 putt,all base,merge"""
import sys, json, statistics
from playwright.sync_api import sync_playwright

BASE, SIZE, DPR, CPU, REP, SECS, VARS = sys.argv[1:8]
W, H = (int(v) for v in SIZE.split("x"))
DPR, CPU, REP = float(DPR), float(CPU), int(REP)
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
DPR_FORCE = "Object.defineProperty(window, 'devicePixelRatio', { get: () => %s, configurable: true });"
NO_AA = """
(() => { const g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, a) { return g.call(this, t, /webgl/.test(t) ? { ...(a || {}), antialias: false } : a); }; })();
"""


def run(p, sec, var):
    b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=DPR, is_mobile=W < 600, has_touch=W < 600)
    ctx.add_init_script(COUNT)
    if var.startswith("dpr"):
        ctx.add_init_script(DPR_FORCE % var[3:])
    if var == "noaa":
        ctx.add_init_script(NO_AA)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Performance.enable")
    if CPU > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU})
    pg.goto(f"{BASE}/?only={KEY[sec]}{'&' + var if var in ('nomerge', 'nophone') else ''}", wait_until="commit")
    pg.wait_for_selector(f"#{sec}", state="attached")
    pg.evaluate(f"document.getElementById('{sec}').scrollIntoView({{block: 'start'}})")
    pg.wait_for_function("window.__dc > 0", timeout=90000, polling=500)
    if var == "noao":  # the putter's and the launcher's ambient-occlusion pass off
        pg.evaluate("window.__putter?.ao?.(false); window.__launcher?.ao?.(false)")
    pg.wait_for_timeout(6000)
    m0 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    pg.evaluate("window.__dc = 0")
    fr = pg.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 6000) requestAnimationFrame(f); else r([n, t - t0]); }; requestAnimationFrame(f); })")
    dc = pg.evaluate("window.__dc")
    m1 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    b.close()
    n, ms = fr
    busy = (m1["TaskDuration"] - m0["TaskDuration"]) * 1000
    return {"fps": n / (ms / 1000), "ms_main": busy / n, "draws": dc / n}


out = {}
with sync_playwright() as p:
    for sec in SECS.split(","):
        vs = VARS.split(",")
        runs = {v: [] for v in vs}
        for _ in range(REP):
            for var in vs:
                runs[var].append(run(p, sec, var))
        for var in vs:
            rs = runs[var]
            med = {k: round(statistics.median(r[k] for r in rs), 1) for k in ("fps", "ms_main", "draws")}
            med["spread_fps"] = [round(r["fps"]) for r in rs]
            out[f"{sec}/{var}"] = med
            print(f"{sec:8s} {var:7s} fps {med['fps']:6.1f} {med['spread_fps']}  main {med['ms_main']:5.1f} ms/frame  draws {med['draws']:6.1f}/frame", flush=True)
print("RESULT " + json.dumps({"size": SIZE, "dpr": DPR, "cpu": CPU, "cases": out}))
