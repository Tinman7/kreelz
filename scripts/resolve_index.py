"""Settle a publish-time conflict in index.html (per David 2026-12-15: the 12/14 night's 650 videos + 1,300 shorts were lost
because index.html was also pushed during the day while the nightly ran, and the publish stopped on that conflict).
usage (during `git pull --rebase`): python3 scripts/resolve_index.py index.html
In a rebase, 'ours' (<<<<<<<) is what is on main now, 'theirs' (>>>>>>>) is the night's commit.
  - data lines (const FEED/SHORTS/PRIO_… = "…";, window.… = …): the night's version — the nightly filters run again on it every night
  - anything else (page code, wording, settings pushed during the day): main's version, so the day's edits stay
Exits 1 if markers are malformed, so the publish still stops rather than publish a broken page."""
import re, sys
p = sys.argv[1]
src = open(p, encoding="utf-8").read().split("\n")
DATA = re.compile(r'^\s*(const [A-Z0-9_]+ = "|window\.[A-Za-z_]+ ?=)')
out, i, n_data, n_code = [], 0, 0, 0
while i < len(src):
    if not src[i].startswith("<<<<<<< "):
        out.append(src[i]); i += 1; continue
    ours, theirs, side, i = [], [], "ours", i + 1
    while i < len(src) and not src[i].startswith(">>>>>>> "):
        l = src[i]
        if l.startswith("||||||| "): side = "base"
        elif l == "=======": side = "theirs"
        elif side == "ours": ours.append(l)
        elif side == "theirs": theirs.append(l)
        i += 1
    if i >= len(src): sys.exit("unterminated conflict")
    i += 1
    lines = [l for l in ours + theirs if l.strip()]
    if lines and all(DATA.match(l) or len(l) > 20000 for l in lines): out += theirs; n_data += 1
    else: out += ours; n_code += 1
txt = "\n".join(out)
if re.search(r"^(<<<<<<<|=======|>>>>>>>)( |$)", txt, re.M): sys.exit("markers left")
open(p, "w", encoding="utf-8").write(txt)
print(f"index.html conflict settled: {n_data} data part(s) from the night, {n_code} other part(s) from main")
