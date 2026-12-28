// TOP5 short video for TikTok / Reels / Shorts (per David 2026-12-28: "틱톡 무료 홍보" — he only downloads and posts).
// Every night after the TOP5 card: today's TOP5 (Japanese: data/xposts.json "card"; English: data/fbposts.json "card")
// as a 12-second 1080x1920 video with KREELZ's own BGM (assets/top5-bgm.m4a — synthesized by Claude, no third-party
// music) → out/top5-ja.mp4, out/top5-en.mp4 (+ out/top5video.json). The workflow pushes them to the "media" branch
// (one commit, force-pushed, so the repo doesn't grow) and the admin's Instagram section shows them with a download
// button. Text only — no thumbnails or photos of the artists (copyright / likeness), no channel names, no Hangul.
// Needs Chromium (playwright), the Noto fonts from npm and ffmpeg (FFMPEG env, ffmpeg-static, or ffmpeg on PATH).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const req = createRequire(import.meta.url), css = [];
for (const f of ["noto-sans-jp", "noto-sans-kr"]) for (const w of [500, 700, 800, 900]) { try { css.push(pathToFileURL(req.resolve(`@fontsource/${f}/${w}.css`)).href); } catch (e) {} }
let FF = process.env.FFMPEG || ""; if (!FF) { try { FF = req("ffmpeg-static"); } catch (e) { FF = "ffmpeg"; } }

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
const clean = t => String(t || "")
  .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, "")
  .replace(/#\S+/g, "").replace(/ l /g, " | ")
  .replace(/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]+/g, "")      // no Korean text on the JP / EN side
  .replace(/\(\s*\)|（\s*）|\[\s*\]/g, "").replace(/(\s*[+|·&,]\s*){2,}/g, " + ").replace(/^\s*[+|·&,:-]\s*|\s*[+|·&,:-]\s*$/g, "")
  .replace(/\s{2,}/g, " ").trim();

const read = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
const X = read("data/xposts.json"), FB = read("data/fbposts.json");
const jobs = [];
const rowsOf = c => (c && c.rows || []).map(r => ({ t: clean(r.t), v: +r.v || 0 })).filter(r => r.t && !HANGUL.test(r.t)).slice(0, 5);
if (X && X.card) { const rows = rowsOf(X.card); if (rows.length >= 3) jobs.push({ ed: "ja", date: X.card.date, rows, day: X.date }); }
if (FB && FB.card) { const rows = rowsOf(FB.card); if (rows.length >= 3) jobs.push({ ed: "en", date: FB.card.date, rows, day: FB.date }); }
if (!jobs.length) { console.log("top5video: no card today"); process.exit(0); }

const T = {
  ja: { brand: "KREELZ JAPAN", sub: "韓国で今日いちばん見られている", end1: "全部見るなら", tag: "Clips Korea watches. Now yours.", url: "kreelz.com/jp", free: "無料・登録不要", wrap: "char" },
  en: { brand: "KREELZ", sub: "What Korea is watching today", end1: "Watch them all", tag: "Clips Korea watches. Now yours.", url: "kreelz.com", free: "Free · No sign-up", wrap: "word" },
};
const FPS = 30, DUR = 12, W = 1080, H = 1920;

const page = `<!doctype html><meta charset="utf-8">${css.map(h => `<link rel="stylesheet" href="${h}">`).join("")}
<body style="margin:0;background:#fff"><canvas id="c" width="${W}" height="${H}"></canvas><script>
const W=${W},H=${H},g=document.getElementById("c").getContext("2d");
const F='"Noto Sans JP","Noto Sans KR",sans-serif', AC="#E8445A", INK="#111318", MU="#7A808C", PUR="#6B4EFF", PUR2="#9C88FF";
const cl=x=>Math.max(0,Math.min(1,x)), eo=x=>1-Math.pow(1-cl(x),3), ph=(t,a,d)=>eo((t-a)/d);
const font=(w,s)=>g.font=w+" "+s+"px "+F;
function lines(t,max,mode){ const out=[]; let cur="";
  const toks = mode==="word" ? t.split(" ") : (()=>{ const a=[]; for(const w of t.split(/(\\s+)/)) { if(!w) continue; if(/^\\s+$/.test(w)||g.measureText(w).width<=max) a.push(w); else a.push(...w) } return a })();
  const sep = mode==="word" ? " " : "";
  for(const k of toks){ const n = cur ? cur+sep+k : k.trimStart(); if(g.measureText(n).width>max && cur){ out.push(cur.trim()); cur=k.trimStart() } else cur=n }
  if(cur.trim()) out.push(cur.trim());
  if(out.length>2){ let l=out[1]; while(l.length && g.measureText(l+"…").width>max) l=l.slice(0,-1); return [out[0], l+"…"] }
  return out }
function rr(x,y,w,h,r){ g.beginPath(); g.roundRect(x,y,w,h,r) }
function logo(cx,cy,s,a){ g.save(); g.globalAlpha=a; g.translate(cx-32*s,cy-32*s); g.scale(s,s);
  rr(0,0,64,64,14); g.fillStyle=INK; g.fill(); g.translate(13,13); g.scale(.38,.38);
  rr(8,8,24,84,3); g.fillStyle="#fff"; g.fill();
  g.beginPath(); g.moveTo(38,45); g.lineTo(69,8); g.lineTo(95,8); g.lineTo(64,45); g.closePath(); g.fillStyle=PUR; g.fill();
  g.beginPath(); g.moveTo(38,55); g.lineTo(64,55); g.lineTo(95,92); g.lineTo(69,92); g.closePath(); g.fillStyle=PUR2; g.fill(); g.restore() }
window.frame=(J,t)=>{
  const L=J.L;
  g.globalAlpha=1; g.fillStyle="#fff"; g.fillRect(0,0,W,H);
  const lg=g.createLinearGradient(0,0,W,0); lg.addColorStop(0,AC); lg.addColorStop(1,PUR); g.fillStyle=lg; g.fillRect(0,0,W,14);
  const out = ph(t, 8.6, .6);              // list fades out for the ending
  const la = 1 - out;
  // header
  let a=ph(t,0,.5)*la; g.globalAlpha=a; g.textBaseline="middle";
  logo(104,206,1.05,a); g.globalAlpha=a; g.fillStyle=INK; font(800,44); g.textAlign="left"; g.fillText(L.brand,152,208);
  g.fillStyle=MU; font(700,40); g.textAlign="right"; g.fillText(J.date,W-70,208); g.textAlign="left";
  a=ph(t,.2,.6)*la; g.globalAlpha=a; g.textBaseline="alphabetic"; g.fillStyle=INK; font(900,176); g.fillText("TOP 5",62,420+(1-a)*40);
  a=ph(t,.5,.6)*la; g.globalAlpha=a; g.fillStyle=AC; font(800,50); g.fillText(L.sub,70,500);
  // rows, revealed 5 -> 1
  const n=J.rows.length, top=560, rh=220, gap=16;
  for(let i=n-1;i>=0;i--){ const order=n-1-i, st=1.3+order*1.15; const p=ph(t,st,.45); if(p<=0) continue;
    const y=top+i*(rh+gap), x=60+(1-p)*120, w=W-60-60;
    g.globalAlpha=p*la; rr(x,y,w,rh,34); g.fillStyle = i===0 ? "rgba(232,68,90,.10)" : "#F5F6F8"; g.fill();
    if(i===0){ g.lineWidth=4; g.strokeStyle=AC; g.stroke() }
    // rank
    const pop = i===0 ? 1+0.25*Math.sin(Math.PI*cl((t-st)/.45)) : 1;
    g.save(); g.translate(x+82,y+rh/2); g.scale(pop,pop); g.fillStyle = i===0 ? AC : INK; font(900,104); g.textAlign="center"; g.textBaseline="middle"; g.fillText(String(i+1),0,6); g.restore();
    g.textAlign="left"; g.textBaseline="alphabetic";
    const tx=x+170, maxw=w-170-120;   // keep clear of TikTok's right-side buttons
    font(800,44); const ls=lines(J.rows[i].t,maxw,L.wrap);
    const vy = ls.length>1 ? y+76 : y+104;
    g.fillStyle=INK; ls.forEach((s,k)=>g.fillText(s,tx,vy+k*56));
    if(J.rows[i].v>0){ g.fillStyle=MU; font(700,32); g.fillText(J.vfmt[i], tx, y+rh-26) }
  }
  // ending
  if(out>0){ g.globalAlpha=1;
    const e1=ph(t,8.9,.5), e2=ph(t,9.3,.5), e3=ph(t,9.7,.5), e4=ph(t,10.1,.5);
    logo(W/2,700,3.0*(.85+.15*e1),e1);
    g.globalAlpha=e1; g.fillStyle=INK; g.textAlign="center"; font(900,110); g.fillText(L.brand,W/2,930);
    g.globalAlpha=e2; g.fillStyle=MU; font(500,46); g.fillText(L.tag,W/2,1010);
    g.globalAlpha=e3; g.fillStyle=INK; font(800,56); g.fillText(L.end1,W/2,1150);
    const bw=700, by=1190+(1-e3)*30; rr(W/2-bw/2,by,bw,140,70); g.fillStyle=AC; g.fill();
    g.fillStyle="#fff"; font(900,66); g.fillText(L.url,W/2,by+93);
    g.globalAlpha=e4; g.fillStyle=INK; font(700,44); g.fillText(L.free,W/2,1420);
    g.textAlign="left" }
  g.globalAlpha=1;
  return document.getElementById("c").toDataURL("image/jpeg",0.92);
};
</script>`;

const fmtV = (ed, v) => ed === "ja"
  ? (v >= 1e8 ? (v / 1e8).toFixed(1).replace(/\.0$/, "") + "億回再生" : v >= 1e4 ? Math.round(v / 1e4).toLocaleString() + "万回再生" : v.toLocaleString() + "回再生")
  : (v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M views" : v >= 1e3 ? Math.round(v / 1e3) + "K views" : v + " views");

const outDir = "out"; fs.mkdirSync(outDir, { recursive: true });
const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const pg = await b.newPage({ viewport: { width: W, height: H } });
const tmp = path.join(os.tmpdir(), "kz-top5video.html"); fs.writeFileSync(tmp, page);
await pg.goto(pathToFileURL(tmp).href);
const allText = JSON.stringify(jobs) + JSON.stringify(T) + "TOP 50123456789万回再生億 views…";
await pg.evaluate(async t => { for (const f of ["Noto Sans JP", "Noto Sans KR"]) for (const w of [500, 700, 800, 900]) await document.fonts.load(`${w} 40px "${f}"`, t); await document.fonts.ready; }, allText);
const meta = { built: new Date().toISOString(), items: [] };
const only = process.argv.find(a => a.startsWith("--still="));   // --still=SECONDS: write a few JPEGs instead (for checking)
for (const j of jobs) {
  const J = { L: T[j.ed], date: j.date, rows: j.rows, vfmt: j.rows.map(r => fmtV(j.ed, r.v)) };
  if (only) {
    for (const s of only.slice(8).split(",").map(Number)) {
      const d = await pg.evaluate(([J, t]) => window.frame(J, t), [J, s]);
      fs.writeFileSync(`${outDir}/still-${j.ed}-${s}.jpg`, Buffer.from(d.split(",")[1], "base64"));
    }
    continue;
  }
  const file = `${outDir}/top5-${j.ed}.mp4`, part = file + ".part.mp4";
  const ff = spawn(FF, ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-",
    "-i", "assets/top5-bgm.m4a", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast",
    "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", "-movflags", "+faststart", part], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", c => c === 0 ? res() : rej(new Error("ffmpeg exit " + c))));
  for (let k = 0; k < FPS * DUR; k++) {
    const d = await pg.evaluate(([J, t]) => window.frame(J, t), [J, k / FPS]);
    if (!ff.stdin.write(Buffer.from(d.split(",")[1], "base64"))) await new Promise(r => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await done; fs.renameSync(part, file);
  const caption = j.ed === "ja"
    ? `韓国で今日いちばん見られているK動画TOP5（${j.date}）🇰🇷\n全部見るならプロフィールのリンクから👆\n#KPOP #韓国 #韓国ドラマ #KREELZ`
    : `What Korea is watching today — Top 5 (${j.date}) 🇰🇷\nWatch them all at kreelz.com 👆\n#kpop #kdrama #korea #kpopfyp #KREELZ`;
  meta.items.push({ ed: j.ed, date: j.date, day: j.day, file: path.basename(file), bytes: fs.statSync(file).size, caption });
  console.log("top5video:", file, fs.statSync(file).size, "bytes");
}
await b.close();
if (!only) fs.writeFileSync(`${outDir}/top5video.json`, JSON.stringify(meta, null, 1) + "\n");
