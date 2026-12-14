// Interviews (Korean and overseas), TV / variety appearances and award shows of the priority idols (scripts/hybe.mjs), most viewed first.
// usage: YT_API_KEY=... node scripts/idol_shows.mjs idol_shows.json
// Award-show stages and speeches go to Music; interviews and TV / variety appearances go to Shows (Entertainment).
// Not taken: full re-uploads of MVs/broadcasts/episodes, lyric or audio-only uploads, long compilations,
// anything the uploader doesn't allow to embed, and videos without a thumbnail.
import fs from "node:fs"; import zlib from "node:zlib";
import { ARTISTS as ACTORS } from "./hybe.mjs";
import { classify, channelPriors, koreanChannels } from "./classify.mjs";
import { hasThumb } from "./thumbs.mjs";
const KEY = process.env.YT_API_KEY; if (!KEY) { console.error("YT_API_KEY missing"); process.exit(1); }
const outPath = process.argv[2] || "idol_shows.json";
const SEARCHES = +(process.env.IDOL_SHOW_SEARCHES || 10);   // 100 quota units each
const MIN_VIEWS = +(process.env.IDOL_SHOW_MIN_VIEWS || 30000);
const SINCE = +(process.env.IDOL_SHOW_SINCE_DAYS || 0);   // only the last n days (what is taking off now, per David 2026-11-02); 0 = any time
const KO = { "BTS": "방탄소년단", "CORTIS": "코르티스", "LE SSERAFIM": "르세라핌", "ILLIT": "아일릿", "Stray Kids": "스트레이키즈", "TWICE": "트와이스", "TUIDE": "튜이드",
  "TXT": "투모로우바이투게더", "TWS": "투어스", "ENHYPEN": "엔하이픈", "ATEEZ": "에이티즈", "KATSEYE": "캣츠아이", "SEVENTEEN": "세븐틴" };
// Lisa: Korean-only searches only (per David 2026-12-15) — Korean TV / variety / Korean-titled clips that fans in the
// Philippines and abroad can't find by searching in English; her English fan re-uploads stay off (scripts/noidol.mjs)
const KO_ONLY = [["Lisa", [], /리사|lisa|lalisa/i]];
KO["Lisa"] = "블랙핑크 리사";
const ARTS = [...ACTORS, ...KO_ONLY];
const KINDS = [a => `${a[0]} interview`, a => `${KO[a[0]] || a[0]} 인터뷰`, a => `${KO[a[0]] || a[0]} 예능`,
               a => `${KO[a[0]] || a[0]} 시상식`, a => `${a[0]} award show`, a => `${a[0]} talk show`, a => `${KO[a[0]] || a[0]} 출연`];
// Korean-only clips (per David 2026-12-14): Korean broadcasters' idol variety clips, behind-the-scenes, the idols' own live
// broadcasts and their own content, searched in Korean from Korea, Korean titles only — the clips English searches don't find
const KO_KINDS = [a => `${KO[a[0]] || a[0]} 비하인드`, a => `${KO[a[0]] || a[0]} 라이브 방송`, a => `${KO[a[0]] || a[0]} 자컨`,
                  a => `${KO[a[0]] || a[0]} 예능 레전드`, a => `${KO[a[0]] || a[0]} 대기실`];
const BEHIND = /비하인드|behind|라이브 ?방송|위버스 ?라이브|weverse ?live|자컨|자체 ?콘텐츠|브이로그|vlog|대기실|메이킹|making|bangtan ?bomb|it'?s ?live|본보야지|bon voyage|달려라|run ?bts|고잉 ?세븐틴|going ?seventeen|슼즈|skz ?code/i;
const AWARD = /시상식|award|어워즈|어워드|\bmama\b|골든디스크|golden ?disc|\bmma\b|melon music|\baaa\b|asia artist|seoul music|서울가요대상|grammy|\bvma\b|\bama\b|billboard music|대상|daesang|수상|wins?\b|winner|acceptance/i;
const SHOW = /인터뷰|interview|예능|토크|talk ?show|tonight show|late show|fallon|corden|kimmel|ellen|zach sang|billboard|good morning america|\bgma\b|today show|radio|라디오|방송|출연|아는 ?형님|런닝맨|놀라운 ?토요일|유퀴즈|유 ?퀴즈|전지적|나 혼자|주간아이돌|weekly idol|knowing bros|running man|\bshow\b|variety|behind|비하인드|reaction|q&a|vlive|라이브|live/i;
const EXCLUDE = /full ?(ver|version|episode|ep|show|movie)|풀버전|풀영상|전편|다시보기|eng ?sub|1080p|\[?mv\]?\b|m\/v|music video|lyrics?|가사|\b1 ?hour|1시간|playlist|karaoke|노래방/i;
const API = "https://www.googleapis.com/youtube/v3/", DAY = 864e5;
let used = 0;
async function call(ep, params, cost) {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(API + ep + "?" + new URLSearchParams({ ...params, key: KEY }));
    const d = await r.json().catch(() => ({}));
    if (!d.error) { used += cost; return d; }
    if (/quota/i.test(JSON.stringify(d.error))) throw new Error("quota");
    await new Promise(s => setTimeout(s, 2000 * (t + 1)));
  }
  return { items: [] };
}
const dur = s => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || ""); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
// every (query type x artist) pair, rotated by day so all of them get their turn
const jobs = [], kjobs = []; KINDS.forEach(k => ACTORS.forEach((a, ai) => jobs.push({ q: k(a), artist: ai })));
KO_KINDS.forEach(k => ARTS.forEach((a, ai) => kjobs.push({ q: k(a), artist: ai, ko: true })));
// half of the night's searches are the Korean-only ones (per David 2026-12-14)
const day = Math.floor(Date.now() / DAY), nk = Math.ceil(SEARCHES / 2), no = SEARCHES - nk;
const today = [...Array.from({ length: Math.min(nk, kjobs.length) }, (_, i) => kjobs[(day * nk + i) % kjobs.length]),
               ...Array.from({ length: Math.min(no, jobs.length) }, (_, i) => jobs[(day * no + 3 + i) % jobs.length])];
const koJob = {};
const found = {};   // id -> artist index
try {
  for (const j of today) {
    const d = await call("search", { part: "id", q: j.q, type: "video", order: "viewCount", videoEmbeddable: "true", maxResults: 50,
      ...(j.ko ? { relevanceLanguage: "ko", regionCode: "KR" } : {}),
      ...(SINCE ? { publishedAfter: new Date(Date.now() - SINCE * DAY).toISOString() } : {}) }, 100);
    for (const x of d.items || []) if (x.id?.videoId && !(x.id.videoId in found)) { found[x.id.videoId] = j.artist; if (j.ko) koJob[x.id.videoId] = 1; }
  }
} catch (e) { console.log("search stopped:", e.message); }
const h = fs.readFileSync("index.html", "utf8");
const onSite = new Set(); for (const n of ["SHORTS", "FEED"]) { const s = h.match(new RegExp(`const ${n} = "([^"]*)";`))[1]; for (let i = 0; i + 16 <= s.length; i += 16) onSite.add(s.slice(i, i + 11)); }
const ids = Object.keys(found).filter(id => !onSite.has(id));
const VMETA = "data/vmeta.json.gz";
const vmeta = fs.existsSync(VMETA) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(VMETA))) : {};
const keep = [];
for (let i = 0; i < ids.length; i += 50) {
  const d = await call("videos", { part: "snippet,statistics,contentDetails,status,topicDetails", id: ids.slice(i, i + 50).join(","), maxResults: 50 }, 1);
  for (const v of d.items || []) {
    const s = v.snippet || {}, st = v.status || {}, secs = dur((v.contentDetails || {}).duration), views = +((v.statistics || {}).viewCount || 0);
    const meta = [s.title || "", s.channelId || "", s.channelTitle || "", s.categoryId || "", ((v.topicDetails || {}).topicCategories || []).map(u => u.split("/").pop()), (s.tags || []).slice(0, 12), secs];
    const text = meta[0] + " " + meta[5].join(" ");
    const a = ARTS[found[v.id]];
    const ok = st.uploadStatus === "processed" && st.privacyStatus === "public" && st.embeddable !== false && (s.liveBroadcastContent || "none") === "none"
      && views >= MIN_VIEWS && secs > 0 && secs <= 40 * 60 && (a[1].includes(meta[1]) || a[2].test(text)) && !EXCLUDE.test(meta[0])
      && (AWARD.test(text) || SHOW.test(text) || BEHIND.test(text)) && (!koJob[v.id] || /[가-힣]/.test(meta[0]));   // Korean-only searches: Korean titles only
    if (!ok) continue;
    vmeta[v.id] = meta;
    keep.push({ id: v.id, meta, views, days: Math.max(0, Math.floor((Date.now() - new Date(s.publishedAt)) / DAY)), short: secs <= 180 && (/#shorts?\b/i.test(text) || secs <= 60) });
  }
}
const good = new Set(), q = keep.map(k => k.id);
await Promise.all(Array.from({ length: 16 }, async () => { while (q.length) { const id = q.pop(); if (await hasThumb(id, "v")) good.add(id); } }));
const known = Object.values(vmeta), prior = channelPriors(known), kch = koreanChannels(known, []);
const out = { videos: {}, shorts: {} };
for (const k of keep) {
  if (!good.has(k.id)) continue;
  // overseas interviews are in English, so no Korean-only filter here: the priority idol's name is already required
  const text = k.meta[0] + " " + k.meta[5].join(" ");
  const cat = AWARD.test(text) || (BEHIND.test(text) && !SHOW.test(text)) ? "m" : "e";   // behind-the-scenes and live broadcasts go to K-pop, variety to Shows
  if (k.short) out.shorts[k.id] = [cat, k.views, 0, k.days]; else out.videos[k.id] = [cat, k.views, k.days, 0];
}
fs.writeFileSync(VMETA, zlib.gzipSync(JSON.stringify(vmeta)));
fs.writeFileSync(outPath, JSON.stringify(out));
console.log(JSON.stringify({ searches: today.length, found: Object.keys(found).length, new: ids.length, kept: Object.keys(out.videos).length + Object.keys(out.shorts).length, videos: Object.keys(out.videos).length, shorts: Object.keys(out.shorts).length, quota_used: used }));
