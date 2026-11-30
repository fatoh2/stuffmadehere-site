"""Per-frame cost on the C3 page once loaded: at each section, draw calls per frame by canvas (which canvases still draw
while off screen), the canvas sizes, the time the main thread waits on shader info calls, and the top self-time functions.
argv: url, WxH, cpu throttle, sections (comma list)"""
import sys
from collections import defaultdict
from playwright.sync_api import sync_playwright

URL = sys.argv[1]
W, H = (int(v) for v in sys.argv[2].split("x"))
CPU = float(sys.argv[3])
SECS = sys.argv[4].split(",")
INIT = """
(() => {
  const D = window.__draw = { calls: {}, info: {} };
  const sec = (cv) => { const s = cv && cv.closest && cv.closest('[id]'); return (s ? s.id : '?') + (cv && cv.className ? '.' + String(cv.className).split(' ')[0] : ''); };
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = proto[fn]; if (!o) continue;
      proto[fn] = function (...a) { const k = sec(this.canvas); D.calls[k] = (D.calls[k] || 0) + 1; return o.apply(this, a); };
    }
    for (const fn of ['getProgramInfoLog', 'getShaderInfoLog', 'getProgramParameter', 'getShaderParameter']) {
      const o = proto[fn];
      proto[fn] = function (...a) { const t = performance.now(); const r = o.apply(this, a); const d = performance.now() - t;
        if (d > 1) { const k = sec(this.canvas); D.info[k] = (D.info[k] || 0) + d; } return r; };
    }
  }
})();
"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    pg.goto(URL, wait_until="commit")
    pg.wait_for_timeout(70000)
    info = pg.evaluate("window.__draw.info")
    print("main thread blocked in shader status calls during load (s):", {k: round(v / 1000, 1) for k, v in sorted(info.items(), key=lambda kv: -kv[1]) if v > 200}, flush=True)
    cv = pg.evaluate("""[...document.querySelectorAll('canvas')].filter(c => c.width * c.height > 40000).map(c => {
        const s = c.closest('[id]'); const r = c.getBoundingClientRect();
        return [(s ? s.id : '?') + (c.className ? '.' + String(c.className).split(' ')[0] : ''), c.width + 'x' + c.height, Math.round(r.width) + 'x' + Math.round(r.height)]; })""")
    print("canvases (buffer, css):", cv, flush=True)
    if CPU > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU})
    cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 500})
    for sid in SECS:
        pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{block: 'start'}})")
        pg.wait_for_timeout(2500)
        pg.evaluate("window.__draw.calls = {}")
        cdp.send("Profiler.start")
        fr = pg.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 3000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); })")
        prof = cdp.send("Profiler.stop")["profile"]
        calls = pg.evaluate("window.__draw.calls")
        self_t = defaultdict(float)
        nodes = {x["id"]: x for x in prof["nodes"]}
        for s, dt in zip(prof["samples"], prof["timeDeltas"]):
            cf = nodes[s]["callFrame"]
            if cf["functionName"] == "(idle)":
                continue
            self_t[f"{cf['functionName'] or '(anon)'}@{cf['url'].rsplit('/', 1)[-1].split('-')[0].split('?')[0]}:{cf['lineNumber']}"] += dt / 1000
        top = ", ".join(f"{k} {v/30:.0f}%" for k, v in sorted(self_t.items(), key=lambda kv: -kv[1])[:7])
        per = ", ".join(f"{k} {round(v / fr)}" for k, v in sorted(calls.items(), key=lambda kv: -kv[1]))
        print(f"#{sid} ({CPU}x cpu): {fr/3:.0f} fps | draw calls/frame: {per}\n    top self: {top}", flush=True)
    ctx.close(); b.close()
