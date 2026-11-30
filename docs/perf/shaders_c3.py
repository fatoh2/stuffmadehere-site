"""Shader programs on the C3 page: how many are linked per section, how many are duplicates of each other, and how long
the main thread waits on each link (three.js's first getProgramParameter after linkProgram blocks until the GPU process has
compiled). Then, at each section in turn, a 4 s CPU profile attributed to the nearest app file on the stack.
Run twice against one browser profile dir to compare a first visit with a repeat visit (warm GPU shader cache).
argv: url, profile dir, label, WxH"""
import sys, json, time
from collections import defaultdict
from playwright.sync_api import sync_playwright

URL, PROFILE_DIR, LABEL = sys.argv[1:4]
W, H = (int(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "1440x900").split("x"))
INIT = """
(() => {
  const S = window.__sh = { links: [], src: new Map() };
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    const ss = proto.shaderSource, ap = proto.attachShader, lp = proto.linkProgram, gp = proto.getProgramParameter;
    proto.shaderSource = function (sh, src) { sh.__src = src; return ss.call(this, sh, src); };
    proto.attachShader = function (pr, sh) { (pr.__srcs ||= []).push(sh.__src || ''); return ap.call(this, pr, sh); };
    proto.linkProgram = function (pr) {
      const key = (pr.__srcs || []).join('\\u0000');
      let h = 0; for (let i = 0; i < key.length; i += 7) h = (h * 31 + key.charCodeAt(i)) | 0;
      pr.__h = h + ':' + key.length;
      const cv = this.canvas, s = cv && cv.closest && cv.closest('[id]');
      pr.__sec = s ? s.id : '?'; pr.__waited = false;
      return lp.call(this, pr);
    };
    proto.getProgramParameter = function (pr, p) {
      if (pr && !pr.__waited) {
        pr.__waited = true;
        const t = performance.now(); const r = gp.call(this, pr, p);
        S.links.push([pr.__sec, pr.__h, Math.round(performance.now() - t), Math.round(t)]);
        return r;
      }
      return gp.call(this, pr, p);
    };
  }
})();
"""

with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(PROFILE_DIR, headless=True, channel="chrome", viewport={"width": W, "height": H},
                                               device_scale_factor=1, args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx.add_init_script(INIT)
    pg = ctx.pages[0] if ctx.pages else ctx.new_page()
    t0 = time.time()
    pg.goto(URL, wait_until="commit")
    last, n = time.time(), -1
    while time.time() - t0 < 90:
        k = pg.evaluate("window.__sh ? window.__sh.links.length : 0")
        if k != n:
            n, last = k, time.time()
        elif time.time() - last > 5:
            break
        pg.wait_for_timeout(500)
    links = pg.evaluate("window.__sh.links")
    per = defaultdict(lambda: [0, 0])
    for sec, h, ms, at in links:
        per[sec][0] += 1
        per[sec][1] += ms
    uniq = len({h for _, h, _, _ in links})
    print(f"[{LABEL}] programs linked {len(links)}, distinct sources {uniq}, main thread waited {sum(l[2] for l in links)/1000:.1f} s on links, last link at {max((l[3] for l in links), default=0)/1000:.1f} s", flush=True)
    print("  per section (programs, ms waited):", dict(sorted(((k, v) for k, v in per.items()), key=lambda kv: -kv[1][1])), flush=True)
    print("  slowest links (section, ms, at ms):", sorted([[s, ms, at] for s, _, ms, at in links], key=lambda x: -x[1])[:8], flush=True)

    if LABEL.startswith("first"):
        cdp = ctx.new_cdp_session(pg)
        cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 500})
        ids = pg.evaluate("[...document.querySelectorAll('main section[id], body > section[id], body > header[id]')].map(s => s.id)")
        for sid in ids:
            pg.evaluate(f"document.getElementById('{sid}').scrollIntoView({{block: 'start'}})")
            pg.wait_for_timeout(2500)
            cdp.send("Profiler.start")
            frames = pg.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 4000) requestAnimationFrame(f); else r(n / ((t - t0) / 1000)); }; requestAnimationFrame(f); })")
            prof = cdp.send("Profiler.stop")["profile"]
            nodes = {x["id"]: x for x in prof["nodes"]}
            parent = {c: x["id"] for x in prof["nodes"] for c in x.get("children", [])}
            owner_t = defaultdict(float)
            for sid2, dt in zip(prof["samples"], prof["timeDeltas"]):
                k, owner = sid2, None
                fn = nodes[sid2]["callFrame"]["functionName"]
                if fn in ("(idle)",):
                    continue
                while k in nodes:
                    u = nodes[k]["callFrame"]["url"]
                    if "/assets/" in u:
                        owner = u.rsplit("/", 1)[-1].split("-")[0]
                        break
                    k = parent.get(k)
                owner_t[owner or ("(gc/program)" if fn.startswith("(") else "three/other")] += dt / 1000
            busy = sum(owner_t.values()) / 4000
            top = ", ".join(f"{k} {v/4000*100:.0f}%" for k, v in sorted(owner_t.items(), key=lambda kv: -kv[1])[:6])
            print(f"  #{sid}: {frames:.0f} fps, main thread {busy*100:.0f}% busy: {top}", flush=True)
    ctx.close()
