"""Where the C3 load time goes: a CPU profile of the first N seconds, self time by function and by source file.
argv: url, seconds, WxH"""
import sys, json
from collections import defaultdict
from playwright.sync_api import sync_playwright

URL, SECS = sys.argv[1], int(sys.argv[2])
W, H = (int(v) for v in (sys.argv[3] if len(sys.argv) > 3 else "1440x900").split("x"))
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel="chrome", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Profiler.enable")
    cdp.send("Profiler.setSamplingInterval", {"interval": 1000})
    cdp.send("Profiler.start")
    pg.goto(URL, wait_until="commit")
    pg.wait_for_timeout(SECS * 1000)
    prof = cdp.send("Profiler.stop")["profile"]
    ctx.close(); b.close()

nodes = {n["id"]: n for n in prof["nodes"]}
parent = {}
for n in prof["nodes"]:
    for c in n.get("children", []):
        parent[c] = n["id"]
dts = prof["timeDeltas"]
self_t = defaultdict(float)
for sid, dt in zip(prof["samples"], dts):
    self_t[sid] += dt / 1000

def name(n):
    cf = n["callFrame"]
    u = cf["url"].rsplit("/", 1)[-1].split("?")[0]
    return f"{cf['functionName'] or '(anon)'} @ {u}"

by_fn = defaultdict(float)
by_file_incl = defaultdict(float)  # attribute each sample to the first app file (a *-look or bay module) on its stack
for nid, t in self_t.items():
    by_fn[name(nodes[nid])] += t
    k, owner = nid, None
    while k in nodes:
        u = nodes[k]["callFrame"]["url"]
        if "/assets/" in u or "/src/" in u:
            owner = u.rsplit("/", 1)[-1].split("?")[0]
        k = parent.get(k)
    by_file_incl[owner or "(no app frame)"] += t
total = sum(self_t.values())
print(f"total sampled {total/1000:.1f} s")
print("top self time:")
for k, v in sorted(by_fn.items(), key=lambda kv: -kv[1])[:25]:
    print(f"  {v/1000:6.2f} s  {k}")
print("by outermost app file on the stack:")
for k, v in sorted(by_file_incl.items(), key=lambda kv: -kv[1])[:20]:
    print(f"  {v/1000:6.2f} s  {k}")

# stacks under the heaviest self-time function
top = max(by_fn, key=by_fn.get)
chains = defaultdict(float)
for nid, t in self_t.items():
    if name(nodes[nid]) != top:
        continue
    cf = nodes[nid]["callFrame"]
    k, path = parent.get(nid), []
    while k in nodes and len(path) < 7:
        path.append(f"{nodes[k]['callFrame']['functionName'] or '(anon)'}:{nodes[k]['callFrame']['url'].rsplit('/',1)[-1].split('?')[0]}:{nodes[k]['callFrame']['lineNumber']}:{nodes[k]['callFrame']['columnNumber']}")
        k = parent.get(k)
    chains[f"{cf['url']}:{cf['lineNumber']}:{cf['columnNumber']} <- " + " <- ".join(path)] += t
for k, v in sorted(chains.items(), key=lambda kv: -kv[1])[:6]:
    print(f"{v/1000:6.2f} s  {k}")
