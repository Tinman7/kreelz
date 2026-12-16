// Same clip re-uploaded under new titles (per David 2026-12-15: "같은 썸네일·같은 내용이 두 개 있으면 안 돼"):
// some fan channels post one compilation again and again with a new title and the same thumbnail.
// For each channel listed below, shorts in its length band (and, with "re", with that title) count as one clip: only the most viewed
// ("keep": how many, default 1) stays,
// the others go and are added to data/dropped_shorts.txt.gz so they don't come back.
// usage: node scripts/dupshorts.mjs index.html [--dry]
import fs from "fs"; import zlib from "zlib";
export const REUPLOADERS = [
  // BTS ARIRANG concert "funny moments" compilation, 44-55 s, posted 9+ times with different titles (2026-12-15)
  { ch: "Jungkook Vibes", min: 40, max: 60 },
  // a Brazilian cover team's many near-identical covers of one song: only the 2 most viewed stay (per David 2026-12-16)
  { ch: "Moonrise Dance Group", re: /bloody ?paradise/i, keep: 2 },
  { ch: "Moonrise Dance Group", re: /sun ?kiss/i, keep: 2 },
  // ILLIT 'Pop' dance covers by two overseas dancers: only the 2 most viewed each stay (per David 2026-12-17)
  { ch: "Mai Linhi", re: /^(?=.*illit)(?!.*tick.?tack).*(?<!k[- ]?)\bpop\b/i, keep: 2 },
  { ch: "lislax", re: /^(?=.*illit)(?!.*tick.?tack).*(?<!k[- ]?)\bpop\b/i, keep: 2 },
];
const site = process.argv[2] || "index.html", dry = process.argv.includes("--dry");
let h = fs.readFileSync(site, "utf8");
const vm = JSON.parse(zlib.gunzipSync(fs.readFileSync("data/vmeta.json.gz")));
let views = {}; try { views = JSON.parse(fs.readFileSync("data/views.json", "utf8")).v || {} } catch {}
const m = h.match(/const SHORTS = "([^"]*)";/), s = m[1];
const ids = []; for (let i = 0; i + 16 <= s.length; i += 16) ids.push(s.slice(i, i + 11));
// views: data/views.json, or the count packed in the page when a clip is not in that file (2026-12-16)
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", packed = {};
for (let i = 0; i + 16 <= s.length; i += 16) { const c = B64.indexOf(s[i + 12]) * 64 + B64.indexOf(s[i + 13]); packed[s.slice(i, i + 11)] = c === 4095 ? 0 : Math.round(Math.pow(1.006, c) - 1); }
const vw = id => Math.max((views[id] || [0])[0] || 0, packed[id] || 0);
const drop = new Set();
for (const r of REUPLOADERS) {
  const g = ids.filter(id => { const v = vm[id]; return v && v[2] === r.ch && (!r.re || r.re.test(v[0])) && v[6] >= (r.min || 0) && v[6] <= (r.max || 1e9) });
  const n = r.keep || 1; if (g.length <= n) continue;
  // most viewed stays; with no view count, the one placed highest
  const keep = g.slice().sort((a, b) => (vw(b) - vw(a)) || ids.indexOf(a) - ids.indexOf(b)).slice(0, n);
  for (const id of g) if (!keep.includes(id)) drop.add(id);
  console.log(r.ch, "kept", keep.join(" "), "dropped", g.length - n);
}
if (!drop.size || dry) { console.log([...drop].join(" ")); process.exit(0) }
let keepS = ""; for (let i = 0; i + 16 <= s.length; i += 16) if (!drop.has(s.slice(i, i + 11))) keepS += s.slice(i, i + 16);
h = h.replace(m[0], () => `const SHORTS = "${keepS}";`); fs.writeFileSync(site, h);
const D = "data/dropped_shorts.txt.gz", old = fs.existsSync(D) ? zlib.gunzipSync(fs.readFileSync(D)).toString() : "";
const have = new Set(old.split(/\s+/)), add = [...drop].filter(x => !have.has(x));
if (add.length) fs.writeFileSync(D, zlib.gzipSync(old.replace(/\s*$/, "\n") + add.join("\n") + "\n"));
try { const l = fs.readFileSync("live.js", "utf8"); const L = JSON.parse(l.replace(/^window\.LIVE=/, "").replace(/;\s*$/, ""));
  const n = (L.s || []).length; L.s = (L.s || []).filter(x => !drop.has(x[0]));
  if (L.s.length < n) fs.writeFileSync("live.js", "window.LIVE=" + JSON.stringify(L) + ";\n") } catch {}
