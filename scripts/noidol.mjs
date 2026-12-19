// Idols kept off the site (per David 2026-12-14: "리사는 빼줘. 리사나 로제 이런 애들은 빼주기 바래"):
// BLACKPINK Lisa and Rosé. Any clip (Lisa: Korean-made clips excepted, 2026-12-15) whose title or channel is about either of them is dropped from both editions,
// including Lisa clips that also show BTS. Jennie, Jisoo and BLACKPINK group clips are not touched.
// usage: node scripts/noidol.mjs index.html [--dry]   (drops matching ids from FEED and SHORTS using the t/o title shards,
//        and from live.js and nclip.js). noeat.mjs calls idolBlocked() inside eatBlocked(), so every collector that
//        already keeps eating shows out (daytime, konbini/live, naverclip, catgate, the nightly) keeps these out too.
import fs from "fs";

// channels that are about Lisa / Rosé only
export const IDOL_CH = /^(lisavevo|lisa|lalisa|rosé|rose|roses_are_rosie|lloud)$/i;
const IDOL_CTX = /blackpink|블랙핑크|블핑|ブラックピンク|blink|블링크|\bapt\b|아파트|bruno|브루노|number ?one ?girl|toxic ?till|rockstar|money|lalisa|lloud/i;
const LISA = /\blisa\b|lalisa|(?<![가-힣])리사(?!이클|이틀|이즈|이징|이드|이언)/i;
// not her: j-hope 'MONA LISA', the Japanese singer LiSA, CUTIE STREET Risa Furusawa (후루사와 리사), beauty creator 리사 Lisalog
const LISA_NOT = /mona ?lisa|모나 ?리사|후루사와|furusawa|cutie ?street|큐티 ?스트릿|lisalog|lisa ?yo\b/i, LISA_JP = /\bLiSA\b/;
// 로제 / rosé is also a cream-tomato sauce (로제떡볶이, 로제불닭, rosé wine): food titles without an idol word are kept
const ROSE = /ros[eé]\b|rosé|(?<![가-힣])로제|(?<![ァ-ヶー・])ロゼ(?![ァ-ヶー])/i;
const ROSE_FOOD = /메이크업|makeup|メイク|립|\blip|컬러|colou?r|섀도|shadow|블러셔|blush|떡볶이|떡볶|불닭|파스타|소스|크림|라면|찜닭|치킨|마라|짬뽕|볶음|닭갈비|리조또|우동|부대|순두부|쫄면|레시피|만들기|요리|맛집|tteok|pasta|sauce|recipe|wine|와인|ワイン|トッポ|パスタ|ブルダック|cook|料理|flower|꽃|장미/i;
// plain English "rose" only counts with a BLACKPINK / Rosé word next to it
const ROSE_PLAIN = /\brose\b/i;

// A2O (A2O LITE / MAY / SOUL / WORLD, A2O Entertainment): never on the site unless David asks (per David 2026-12-19)
const A2O = /(?<![A-Za-z0-9])A2O(?![A-Za-z0-9])|에이투오/i;
export function idolBlocked(title, channel) {
  const t = String(title || ""), c = String(channel || "").trim();
  if (A2O.test(t + " " + c)) return true;
  if (IDOL_CH.test(c.replace(/\s+/g, ""))) return true;
  const text = t + " " + c;
  // Korean-made Lisa clips stay (per David 2026-12-15): Korean TV clips, Korean-titled fancams — what English searches don't find.
  // Off: the English fan re-uploads. "Korean" = Hangul is most of the title's Hangul + Latin letters.
  const ko = (t.match(/[가-힣]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length;
  const koreanMade = ko >= 4 && ko >= la;
  if (LISA.test(text) && !LISA_NOT.test(text) && !koreanMade && !(LISA_JP.test(t) && !/\blisa\b/.test(t) && !/\bLISA\b/.test(t) && !/\bLisa\b/.test(t))) return true;
  // other idols covering her songs stay (BOYNEXTDOOR, ifeye ... "toxic till the end - ROSÉ | Covered by ...")
  if (/cover(ed)?\b|커버/i.test(t) && !IDOL_CH.test(c.replace(/\s+/g, ""))) return false;
  // Rosé: title only (a fan channel named 로제🌹 posting other stars' fancams stays)
  if (/rosé|로제|ロゼ/i.test(t) && !(ROSE_FOOD.test(t) && !IDOL_CTX.test(t))) return true;
  if (ROSE_PLAIN.test(t) && IDOL_CTX.test(t)) return true;
  return false;
}

if (process.argv[1] && process.argv[1].endsWith("noidol.mjs")) {
  const site = process.argv[2] || "index.html", dry = process.argv.includes("--dry");
  let h = fs.readFileSync(site, "utf8");
  const shard = {};
  const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const sh = id => ((B.indexOf(id[0]) * 64 + B.indexOf(id[1])) % 256).toString(16).padStart(2, "0");
  const load = (d, k) => { const key = d + k; if (!(key in shard)) { try { shard[key] = JSON.parse(fs.readFileSync(`t/${d}/${k}.json`, "utf8")) } catch { shard[key] = {} } } return shard[key] };
  const T = id => { const k = sh(id), o = load("o", k)[id]; if (!o) return o; const ja = load("ja", k)[id]; return [o[0] + (ja ? " " + ja : ""), o[1]] };
  const bad = new Set(), shown = [];
  for (const name of ["FEED", "SHORTS"]) {
    const m = h.match(new RegExp(`const ${name} = "([^"]*)";`)); const s = m[1]; let keep = "", n = 0;
    for (let i = 0; i + 16 <= s.length; i += 16) {
      const id = s.slice(i, i + 11), e = T(id);
      if (e && idolBlocked(e[0], e[1])) { bad.add(id); n++; if (shown.length < 60) shown.push(`${name} ${id} | ${e[0].slice(0, 70)} | ${e[1]}`); continue }
      keep += s.slice(i, i + 16);
    }
    console.log(name, n, "blocked idol clips removed (Lisa / Rosé / A2O)");
    h = h.replace(m[0], () => `const ${name} = "${keep}";`);
  }
  console.log(shown.join("\n"));
  if (!dry) {
    fs.writeFileSync(site, h);
    try {
      let l = fs.readFileSync("live.js", "utf8"); const m = l.match(/^window\.LIVE=(.*);?\s*$/s);
      if (m) { const L = JSON.parse(m[1].replace(/;\s*$/, "")); let n = 0;
        for (const k of ["v", "s"]) if (Array.isArray(L[k])) L[k] = L[k].filter(x => { const b = bad.has(x[0]) || idolBlocked(x[6], x[7]); n += b; return !b });
        if (n) { fs.writeFileSync("live.js", "window.LIVE=" + JSON.stringify(L) + ";\n"); console.log("live.js", n, "removed") } }
    } catch (e) { console.log("live.js skipped:", e.message) }
    try {
      const raw = fs.readFileSync("nclip.js", "utf8"); const N = JSON.parse(raw.replace(/^window\.NCLIP=/, "").replace(/;\s*$/, ""));
      const before = N.items.length; N.items = N.items.filter(x => !idolBlocked(x[2], x[3]));
      if (N.items.length < before) { fs.writeFileSync("nclip.js", "window.NCLIP=" + JSON.stringify(N) + ";\n"); console.log("nclip.js", before - N.items.length, "removed") }
    } catch (e) { console.log("nclip.js skipped:", e.message) }
  }
}
