"""What the C3 hero waits for on a phone network: the home page under emulated network conditions, with when each
origin's files finish, how many requests and bytes each origin sends, and when the hero's first 3D picture is up.
Profiles: slow4g = 1.6 Mbps down, 750 kbps up, 150 ms latency (Lighthouse's mobile setting); fast4g = 9 Mbps down,
1.5 Mbps up, 60 ms latency. Then, after a scroll through the page, each WebGL canvas's drawing-buffer size.
argv: base url, profile, WxH, dpr, cpu slowdown"""
import sys, json, time
from collections import defaultdict
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE, PROF, SIZE, DPR, CPU = sys.argv[1:6]
W, H = (int(v) for v in SIZE.split("x"))
DPR, CPU = float(DPR), float(CPU)
NET = {"slow4g": (1.6e6, 750e3, 150), "fast4g": (9e6, 1.5e6, 60)}[PROF]
INIT = """
const __g = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = __g.call(this, t, ...a); if (c && /webgl/.test(t)) this.__gl = c; return c; };
new MutationObserver((_, mo) => { const m = document.getElementById('heroMark');
  if (m && m.classList.contains('is-live')) { window.__heroLive = performance.now(); mo.disconnect(); } })
  .observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=DPR, is_mobile=W < 600, has_touch=W < 600)
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    down, up, lat = NET
    cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": lat, "downloadThroughput": down / 8, "uploadThroughput": up / 8})
    if CPU > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU})
    req, fin = {}, {}
    cdp.on("Network.requestWillBeSent", lambda e: req.setdefault(e["requestId"], (e["request"]["url"], e["timestamp"])))
    cdp.on("Network.loadingFinished", lambda e: fin.__setitem__(e["requestId"], (e["timestamp"], e["encodedDataLength"])))
    pg.goto(f"{BASE}/", wait_until="commit")
    t_end = time.time() + 120
    while time.time() < t_end and not pg.evaluate("window.__heroLive || 0"):
        pg.wait_for_timeout(500)
    live = pg.evaluate("window.__heroLive || null")
    fcp = pg.evaluate("(performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || null")
    pg.wait_for_timeout(3000)
    t0 = min(t for _, t in req.values())
    by = defaultdict(lambda: {"n": 0, "kB": 0, "last_s": 0})
    files = []
    for rid, (url, ts) in req.items():
        if rid not in fin:
            continue
        te, size = fin[rid]
        h = urlparse(url).hostname or "?"
        h = "self" if h in ("127.0.0.1", "localhost") else h
        by[h]["n"] += 1
        by[h]["kB"] += round(size / 1024)
        by[h]["last_s"] = max(by[h]["last_s"], round(te - t0, 2))
        files.append((round(ts - t0, 2), round(te - t0, 2), round(size / 1024), url.split("?")[0][-60:]))
    # every section once, then the drawing buffers of every live WebGL canvas
    for sid in pg.evaluate("[...document.querySelectorAll('main section[id], body > section[id], body > header[id]')].map(s => s.id)"):
        pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{block: 'start'}})")
        pg.wait_for_timeout(2500 if CPU == 1 else 6000)
    canv = pg.evaluate("""[...document.querySelectorAll('canvas')].map(c => { const g = c.__gl; return g && !g.isContextLost() ? [c.width, c.height, g.getContextAttributes().antialias] : null; }).filter(Boolean)""")
    b.close()
print(f"[{PROF} {SIZE} dpr {DPR} cpu {CPU}] first text {fcp and round(fcp / 1000, 1)} s, hero 3D up {live and round(live / 1000, 1)} s")
for h, v in sorted(by.items(), key=lambda kv: -kv[1]["last_s"]):
    print(f"   {h:22s} {v['n']:3d} requests {v['kB']:6d} kB  last done at {v['last_s']:5.1f} s")
for f in sorted(files, key=lambda f: -f[1])[:8]:
    print("   slowest:", f)
mb = [w * h * (4 + 4 + (32 if aa else 0)) / 2**20 for w, h, aa in canv]  # colour + depth-stencil, plus 4x MSAA colour and depth
print(f"   live WebGL canvases {len(canv)}, drawing buffers about {sum(mb):.0f} MB (largest {max(mb, default=0):.0f} MB)")
print("RESULT " + json.dumps({"prof": PROF, "size": SIZE, "fcp": fcp, "hero_live": live, "hosts": by, "canvases": canv}))
