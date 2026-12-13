// Screen tab, both editions (per David 2026-12-13): the talked-about, most-viewed clips of the dramas in
// scripts/screenmix.json, taken in turn on the first screen. Writes PRIO_MIX = "until|" + (id + drama number) …, each
// drama's clips most viewed first (only clips whose title names the drama; drama and film clips of the site).
// usage: node scripts/screenmix.mjs index.html [--dry]
import fs from "fs";
import zlib from "zlib";
const site = process.argv[2] || "index.html", dry = process.argv.includes("--dry");
const cfg = JSON.parse(fs.readFileSync("scripts/screenmix.json", "utf8"));
let h = fs.readFileSync(site, "utf8");
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const vm = JSON.parse(zlib.gunzipSync(fs.readFileSync("data/vmeta.json.gz")));
const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", dec2 = s => B.indexOf(s[0]) * 64 + B.indexOf(s[1]);
const RX = cfg.dramas.map(d => new RegExp(d.rx, "i")), NOT = new RegExp(cfg.not || "^$", "i");
const by = cfg.dramas.map(() => new Map());
if (cfg.on && cfg.until >= today) for (const name of ["FEED", "SHORTS"]) {
  const m = h.match(new RegExp(`const ${name} = "([^"]*)";`)); if (!m) continue; const s = m[1];
  for (let i = 0; i + 16 <= s.length; i += 16) {
    if (!"df".includes(s[i + 11].toLowerCase())) continue;   // dramas and films (Screen tab)
    const id = s.slice(i, i + 11), v = vm[id], t = (v && v[0]) || ""; if (!t || NOT.test(t)) continue;
    const k = RX.findIndex(r => r.test(t)); if (k < 0) continue;
    const vc = dec2(s.slice(i + 12, i + 14)), views = vc === 4095 ? 0 : Math.round(Math.pow(1.006, vc) - 1);
    if (!by[k].has(id) || by[k].get(id).views < views) by[k].set(id, { id, views, t, ch: v[2] });
  }
}
const lists = by.map(m => [...m.values()].sort((a, b) => b.views - a.views).slice(0, cfg.per_drama || 30));
lists.forEach((l, k) => { console.log(`${cfg.dramas[k].name}: ${l.length}`); l.slice(0, 5).forEach(c => console.log(`  ${c.id} ${c.views} ${c.ch} | ${c.t.slice(0, 60)}`)); });
const body = lists.map((l, k) => l.map(c => c.id + k).join("")).join("");
const tiers = cfg.dramas.map(d => d.tier || 1).join("");   // drama k's tier (1 = shown twice as often as 2)
const line = `const PRIO_MIX = "${body ? cfg.until + "|" + (cfg.first || 18) + "|" + tiers + "|" + body : ""}";`;
if (!dry) {
  if (/const PRIO_MIX = "[^"]*";/.test(h)) h = h.replace(/const PRIO_MIX = "[^"]*";/, () => line);
  else { const m = h.match(/const FEED_BUILT = "[^"]*";/); h = h.replace(m[0], () => m[0] + "\n" + line); }
  fs.writeFileSync(site, h);
}
