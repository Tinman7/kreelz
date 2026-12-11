// BTS on the first screen (per David 2026-12-11: "BTS 해외 투어 직캠이나 그 팬 계정에서 뷰수 높은 것들은 꼭 그 쇼츠나 그 동영상 앞
//   첫 화면들 … 한 2개씩 정도는 배치해. 비하인드도 괜찮고 자기네들끼리 라이브 방송도 괜찮고"):
//   node scripts/btsfan.mjs index.html — the BTS clips on the site that are tour / concert fancams, clips of fan accounts,
//   behind-the-scenes or their own live broadcasts (Weverse live …), most viewed first → const PRIO_BTSFAN (ids).
//   The app (btsUp) puts them at the top of All and Music (shorts places 1, 3, 6, 9; videos 1, 3, 5), ahead of every other pin —
//   both editions, a different pair each day from the best ones. New ones come in every night through the konbini group
//   "bts_tour_fan" (and during the day through live.js; the app spots those by title).
import fs from "node:fs";
import zlib from "node:zlib";
import { ARTISTS, JP_ARTISTS } from "./hybe.mjs";
import { MEDIA } from "./fanedit.mjs";

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const dec2 = s => B.indexOf(s[0]) * 64 + B.indexOf(s[1]);
const views = c => c >= 4095 ? 0 : Math.round(Math.pow(1.006, c) - 1);
const BTS = JP_ARTISTS.find(a => a[0] === "BTS"), OFFICIAL = new Set(BTS[1]);
// kinds David asked for: tour / concert fancams, behind the scenes, their own live broadcasts
export const BTS_RX = BTS[2];
export const BTS_KIND = /직캠|직찍|fan ?cam|focus ?cam|stage ?cam|세로캠|콘서트|concert|\btour\b|투어|arirang|아리랑|stadium|스타디움|soundcheck|사운드 ?체크|encore|앵콜|ファンカム|ツアー|公演|behind|비하인드|making|메이킹|bangtan ?bomb|방탄 ?밤|vlog|브이로그|run ?bts|달려라 ?방탄|in ?the ?soop|인더숲|ビハインド|weverse|위버스|위라|브이라이브|vlive|라이브 ?방송|인스타 ?라이브|instagram ?live|ライブ配信|\blive\b(?! ?(stage|performance|clip|ver|viewing))|\b2[56][01]\d[0-3]\d\b/i;
// not: news and rumours, reactions, lyrics / audio / MV uploads, full re-uploads, promos, AI and rankings
export const BTS_NOT = /뉴스|news|논란|열애|사건|해명|충격|이유|速報|来日|決定|reaction|reacts?\b|리액션|반응|lyrics?|가사|\bmv\b|m\/v|music video|official (audio|video)|audio\b|karaoke|노래방|sped ?up|slowed|nightcore|instrumental|playlist|full ?(ver|version|concert|show)|풀버전|풀영상|trailer|preview|live ?viewing|\bspot\b|\bai\b|ranking|순위|\bvs\b|tutorial|mirror|dance cover|커버|cach[êe]|faturar|prank|challenge|챌린지|behind the scenes ?\(bts\)|unfair|treatment|falta de respeito|군경|현지 ?매체|떠난|사망|추모/i;
const NEWS_CH = /pop ?buzz|cnn|kimmel|\buol\b|kscoop|koreaboo|allkpop|soompi|reacts?\b|tv\b|fofoca|news/i;
/** a BTS clip of the kind David wants up front? (title, channel id, channel name, tags) — BTS and the kind named in the title
 *  itself (a "#bts" hashtag alone is often "behind the scenes" or bait), from a fan account or BTS's own channel */
export const isBtsFan = (title, chId, chName, tags) => {
  const t = String(title || ""), bare = t.replace(/#[^\s#]+/g, " "), cn = String(chName || "");
  if (!BTS_RX.test(bare) || !BTS_KIND.test(bare) || BTS_NOT.test(t)) return false;
  return OFFICIAL.has(chId) || !(MEDIA.test(cn) || NEWS_CH.test(cn));
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const site = process.argv[2] || "index.html", DAYS = +(process.env.BTSFAN_DAYS || 120), TOP = +(process.env.BTSFAN_TOP || 40);
  let h = fs.readFileSync(site, "utf8");
  let vm = {}; try { vm = JSON.parse(zlib.gunzipSync(fs.readFileSync("data/vmeta.json.gz"))); } catch (e) {}
  const out = [], n = {};
  for (const name of ["SHORTS", "FEED"]) { const s = (new RegExp(`const ${name} = "([^"]*)"`).exec(h) || [])[1] || "", rows = [];
    for (let i = 0; i + 16 <= s.length; i += 16) { const id = s.slice(i, i + 11), m = vm[id], days = dec2(s.slice(i + 14, i + 16));
      if (!m || days > DAYS || "dfk".includes(s[i + 11].toLowerCase())) continue;
      if (isBtsFan(m[0], m[1], m[2], m[5])) rows.push({ id, v: views(dec2(s.slice(i + 12, i + 14))) }); }
    rows.sort((a, b) => b.v - a.v); const top = [...new Map(rows.map(r => [r.id, r])).values()].slice(0, TOP);
    n[name] = rows.length; out.push(...top.map(r => r.id)); }
  const line = `const PRIO_BTSFAN = "${[...new Set(out)].join("")}";`;
  if (/const PRIO_BTSFAN = "[^"]*";/.test(h)) h = h.replace(/const PRIO_BTSFAN = "[^"]*";/, () => line);
  else { console.log("btsfan: no PRIO_BTSFAN in", site); process.exit(0); }
  fs.writeFileSync(site, h); console.log("btsfan:", JSON.stringify({ shorts: n.SHORTS, videos: n.FEED, kept: new Set(out).size }));
}
