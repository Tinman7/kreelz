// "Updated today · N new clips" under the Shorts title (per David 2026-12-15): how many clips on the page now were not there at the
// last refresh, after every filter of the night. usage: node scripts/newcount.mjs index.html [git ref of the last refresh, default HEAD]
// writes const FEED_NEW = "day|global edition|/jp" into the page; the page shows it only on that day
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [p = "index.html", ref = "HEAD"] = process.argv.slice(2);
let h = fs.readFileSync(p, "utf8");
const build = (h.match(/const FEED_BUILT = "([^"]*)"/) || [, ""])[1];
const old = new Set(execFileSync("git", ["show", `${ref}:stats/known.txt`], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\n"));
const jpOnly = new Set(fs.existsSync("data/jp_only.json") ? JSON.parse(fs.readFileSync("data/jp_only.json", "utf8")) : []);
const fresh = new Set();
for (const n of ["SHORTS", "FEED"]) { const s = h.match(new RegExp(`const ${n} = "([^"]*)";`))[1];
  for (let i = 0; i + 16 <= s.length; i += 16) { const id = s.slice(i, i + 11); if (!old.has(id)) fresh.add(id); } }
const en = old.size > 1000 ? [...fresh].filter(id => !jpOnly.has(id)).length : 0, jp = old.size > 1000 ? fresh.size : 0;   // no list to compare with: no number
const line = `const FEED_NEW = "${build}|${en}|${jp}";`;
h = /const FEED_NEW = "[^"]*";/.test(h) ? h.replace(/const FEED_NEW = "[^"]*";/, () => line) : h.replace(/const FEED_BUILT = "[^"]*";/, m => m + "\n" + line);
fs.writeFileSync(p, h);
console.log(line);
