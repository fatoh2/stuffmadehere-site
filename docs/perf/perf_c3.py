"""C3 prototype vs today's site: load, GPU contexts, main-thread blocking, input delay during load, fps per section.
argv: base url, page path ('/' or '/about' ...), query ('' = C3 on a preview build, 'variant=A' = today's), size WxH,
      dpr, cpu throttle (1 = none), label. Prints one JSON line at the end."""
import sys, json, time
from collections import defaultdict
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE, PATH, QUERY, SIZE, DPR, CPU, LABEL = sys.argv[1:8]
W, H = (int(v) for v in SIZE.split("x"))
DPR, CPU = float(DPR), float(CPU)
MOBILE = W < 600

INIT = """
(() => {
  const t0 = performance.now();
  window.__perf = { ctx: 0, lost: 0, first: [], long: [], events: [] };
  const P = window.__perf;
  const og = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = og.call(this, type, ...a);
    if (c && /webgl/.test(type) && !this.__counted) { this.__counted = 1; P.ctx++; this.addEventListener('webglcontextlost', () => P.lost++); }
    return c;
  };
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = proto[fn]; if (!o) continue;
      proto[fn] = function (...a) {
        const cv = this.canvas;
        if (cv && !cv.__drawn) {
          cv.__drawn = 1;
          const s = cv.closest && cv.closest('section[id], header[id], nav[id], [id]');
          P.first.push([Math.round(performance.now()), s ? s.id : '?']);
        }
        return o.apply(this, a);
      };
    }
  }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) P.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) P.events.push([e.name, Math.round(e.startTime), Math.round(e.duration), Math.round(e.processingStart - e.startTime)]); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
})();
"""

out = {"label": LABEL}
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=DPR, is_mobile=MOBILE, has_touch=MOBILE)
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Network.enable")
    cdp.send("Performance.enable")
    if CPU > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU})
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)[:200]))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:200]))
    reqs, done = {}, []
    cdp.on("Network.requestWillBeSent", lambda e: reqs.__setitem__(e["requestId"], e["request"]["url"]))
    cdp.on("Network.loadingFinished", lambda e: done.append((reqs.get(e["requestId"], "?"), e["encodedDataLength"], e["timestamp"])))
    t0 = time.time()
    pg.goto(f"{BASE}{PATH}{'?' + QUERY if QUERY else ''}", wait_until="commit")
    # input delay during load: a harmless key every 300 ms for the first 15 s
    while time.time() - t0 < 15:
        try:
            pg.keyboard.press("Shift")
        except Exception:
            pass
        pg.wait_for_timeout(300)
    # wait until no new GPU canvas has drawn for 4 s (max 60 s)
    last, n = time.time(), -1
    while time.time() - t0 < 60:
        k = pg.evaluate("window.__perf.first.length")
        if k != n:
            n, last = k, time.time()
        elif time.time() - last > 4:
            break
        pg.wait_for_timeout(500)
    P = pg.evaluate("window.__perf")
    nav = pg.evaluate("(() => { const n = performance.getEntriesByType('navigation')[0]; const f = performance.getEntriesByName('first-contentful-paint')[0]; return { fcp: f ? Math.round(f.startTime) : null, load: Math.round(n.loadEventEnd) }; })()")
    by = defaultdict(lambda: [0, 0])
    for url, size, ts in done:
        h = urlparse(url).hostname or "?"
        h = "self" if h in ("127.0.0.1", "localhost") else h
        by[h][0] += 1
        by[h][1] += size
    out["fcp_ms"], out["load_ms"] = nav["fcp"], nav["load"]
    out["transfer_kB"] = {h: [c, round(s / 1024)] for h, (c, s) in sorted(by.items(), key=lambda kv: -kv[1][1])}
    out["total_kB"] = round(sum(s for _, s, _ in done) / 1024)
    out["webgl_contexts"], out["contexts_lost"] = P["ctx"], P["lost"]
    out["gpu_first_draws"] = P["first"]
    lt = [d for s, d in P["long"]]
    out["long_tasks"] = {"count": len(lt), "blocking_ms": sum(max(0, d - 50) for d in lt), "longest_ms": max(lt) if lt else 0,
                         "top5": sorted(P["long"], key=lambda x: -x[1])[:5]}
    kd = [e for e in P["events"] if e[0] == "keydown"]
    out["keydown_over16ms"] = {"count": len(kd), "worst_ms": max((e[2] for e in kd), default=0), "worst_delay_ms": max((e[3] for e in kd), default=0),
                               "list": [[s, d] for _, s, d, _ in kd][:30]}
    ids = pg.evaluate("[...document.querySelectorAll('main section[id], body > section[id], body > header[id]')].map(s => s.id)")
    # machines that mount as their section comes near: visit each once, then wait until no new canvas draws for 3 s (max 40 s),
    # counting what blocks the main thread meanwhile
    w0 = pg.evaluate("performance.now()")
    for sid in ids:
        pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{block: 'start'}})")
        pg.wait_for_timeout(1200)
    t1, last, n = time.time(), time.time(), -1
    while time.time() - t1 < 40:
        k = pg.evaluate("window.__perf.first.length")
        if k != n:
            n, last = k, time.time()
        elif time.time() - last > 3:
            break
        pg.wait_for_timeout(500)
    P2 = pg.evaluate("window.__perf")
    lt2 = [d for s, d in P2["long"] if s >= w0]
    out["scroll_through"] = {"blocking_ms": sum(max(0, d - 50) for d in lt2), "longest_ms": max(lt2, default=0), "webgl_contexts": P2["ctx"], "contexts_lost": P2["lost"],
                             "first_draws": [x for x in P2["first"] if x[0] >= w0]}
    # fps and main-thread share per section
    fps = {}
    for sid in ids:
        pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{block: 'start'}})")
        pg.wait_for_timeout(1800)
        m0 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
        r = pg.evaluate("""() => new Promise(res => { let n = 0, worst = 0, prev = performance.now(); const t0 = prev;
            const f = (t) => { n++; worst = Math.max(worst, t - prev); prev = t; if (t - t0 < 4000) requestAnimationFrame(f); else res([n / ((t - t0) / 1000), worst]); };
            requestAnimationFrame(f); })""")
        m1 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
        busy = (m1["TaskDuration"] - m0["TaskDuration"]) / max(1e-6, m1["Timestamp"] - m0["Timestamp"])
        fps[sid] = [round(r[0]), round(r[1]), round(busy, 2)]
    out["fps_worstframe_busy"] = fps
    # interaction latency on the hoop: drag the ball area, then report event durations
    if PATH == "/" and pg.locator("#miss").count():
        pg.evaluate("document.getElementById('miss').scrollIntoView({block: 'start'})")
        pg.wait_for_timeout(1500)
        cx, cy = W * 0.5, H * 0.6
        pg.mouse.move(cx, cy); pg.mouse.down()
        for i in range(12):
            pg.mouse.move(cx + i * 8, cy - i * 14); pg.wait_for_timeout(16)
        pg.mouse.up()
        pg.wait_for_timeout(1500)
        ev = pg.evaluate("window.__perf.events.filter(e => e[0] !== 'keydown')")
        out["pointer_events_over16ms"] = ev[:20]
    out["errors"] = errors[:10]
    out["wall_s"] = round(time.time() - t0)
    ctx.close()
    b.close()
print("RESULT " + json.dumps(out), flush=True)
