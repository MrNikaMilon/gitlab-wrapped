import { interactive } from './story.mjs';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const number = new Intl.NumberFormat('en-US');

function escape(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, match => entities[match]);
}

export function render(report) {
  const { year, totals, calendar, demo, cutoff, tz, name, longest } = report;
  const count = Object.values(calendar).reduce((sum, value) => sum + value, 0);
  const days = Object.values(calendar).filter(Boolean).length;
  const peak = Math.max(...report.months);
  const firstDay = new Date(report.start).getUTCDay();
  const blanks = '<i aria-hidden="true"></i>'.repeat((firstDay + 6) % 7);
  const cells = Object.entries(calendar).map(([date, value]) => {
    const level = date > cutoff ? 'future' : Math.min(4, value);
    return '<i class="c' + level + '" title="' + date + ' · ' + value + '"></i>';
  }).join('');
  const bars = report.months.map((value, i) => '<div class="month"><span>' + (value || '') +
    '</span><b style="--percent:' + (peak ? 100 * value / peak : 0) + '%"></b><small>' + months[i] +
    '</small></div>').join('');
  const stat = (value, label) => '<div class="stat"><strong>' + number.format(value) +
    '</strong><span>' + label + '</span></div>';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GitLab Wrapped · ${year}</title>
<style>
:root{color-scheme:dark;--bg:#0b100f;--ink:#f2f7f1;--muted:#a6b8ad;--mint:#a4f5c2;--line:#304139;--panel:#131d19}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(ellipse at 50% 0%,#1b2b23 0%,var(--bg) 580px);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
a{color:inherit}header,main,footer{max-width:1080px;margin:auto;padding-inline:clamp(16px,5vw,52px)}
header{height:74px;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.73rem;font-family:ui-monospace,monospace;font-weight:750;letter-spacing:.1em;color:var(--muted)}
header span:first-child{color:var(--mint)}main{display:grid;gap:16px}
.hero{position:relative;overflow:hidden;padding:clamp(24px,6vw,65px);border:1px solid #496052;border-radius:26px;background:linear-gradient(130deg,#1d3429,#10201b 57%,#152722);isolation:isolate}
.hero::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(circle,#9ee8bb70 1px,transparent 1.5px) 0 0/14px 14px;mask-image:linear-gradient(105deg,transparent 45%,#000)}
.eyebrow{font:700 .76rem ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--mint);overflow-wrap:anywhere}
h1{font-size:clamp(39px,8vw,95px);font-weight:780;letter-spacing:-.08em;line-height:1;margin:18px 0 12px}
h1 em{font-weight:500;font-style:normal;color:var(--mint)}.hero p{margin:0 0 24px;color:var(--muted)}
.hero a{width:max-content;text-decoration:none;padding:9px 16px;border:1px solid #496052;border-radius:9px;background:#1a2b23;font-weight:650}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.stat,.panel{border:1px solid var(--line);border-radius:16px;background:var(--panel)}
.stat{display:flex;flex-direction:column;padding:clamp(13px,3vw,24px);gap:5px}
.stat strong{font-size:clamp(28px,5vw,55px);line-height:1;letter-spacing:-.065em;font-variant-numeric:tabular-nums;color:var(--mint)}
.stat span,footer,.sub{color:var(--muted)}
.panel{padding:clamp(17px,4vw,30px);min-width:0}h2{font-size:clamp(22px,4vw,32px);letter-spacing:-.045em;line-height:1.15;margin:0 0 6px}
.sub{margin:0 0 18px}.heat{display:grid;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:clamp(1px,.35vw,4px)}
.heat i,.legend i{aspect-ratio:1;border-radius:3px}.c0{background:#26382d}.c1{background:#315c41}.c2{background:#407d55}.c3{background:#5db278}.c4{background:#a4f5c2}.cfuture{background:#17251d}
.legend{display:flex;align-items:center;gap:5px;justify-content:flex-end;color:var(--muted);font-size:.73rem;margin-top:12px}.legend i{width:11px}
.charts{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.bars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;padding-top:12px}
.month{min-width:0;height:150px;display:grid;grid-template-rows:22px 1fr 20px;align-items:end;text-align:center;font-size:.66rem;color:var(--muted)}
.month span{align-self:start}.month b{height:var(--percent);min-height:2px;background:linear-gradient(var(--mint),#38765b);border-radius:4px 4px 0 0}.month small{font-size:inherit}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px 4px;border-bottom:1px solid var(--line);font-size:.85rem}th:first-child{text-align:left;overflow-wrap:anywhere;max-width:160px}thead th{color:var(--muted);font-weight:500}
footer{padding-block:26px 40px;font-size:.82rem}summary{cursor:pointer}footer p{max-width:80ch}
.hero .hero-actions{display:flex;flex-wrap:wrap;gap:10px}
button,select{font:inherit;border:1px solid var(--line);border-radius:9px;padding:8px 14px;background:#1d2b24;color:var(--ink)}
button{cursor:pointer;font-weight:700}button:disabled{opacity:.5;cursor:default}
.hero button,#png{background:var(--mint);color:#112219;border-color:transparent}
.share-layout{display:grid;grid-template-columns:minmax(170px,1fr) minmax(0,2fr);gap:24px;padding-top:16px}
.controls{display:grid;align-content:start;gap:12px}.controls label{display:grid;gap:4px;color:var(--muted)}
canvas{display:block;width:auto;height:auto;max-width:100%;max-height:680px;margin:auto;border-radius:12px}
dialog{background:radial-gradient(ellipse at top right,#28543d,#13211c 70%);color:var(--ink);border:1px solid #496052;border-radius:24px;width:min(760px,calc(100% - 24px));padding:clamp(16px,5vw,44px)}
dialog::backdrop{background:#07110de0}.story-top,.story-actions{display:flex;align-items:center;justify-content:space-between;gap:16px}
progress{width:100%;accent-color:var(--mint)}.slide{min-height:320px;display:grid;align-content:center;overflow-wrap:anywhere}
.slide h2{color:var(--muted);font-size:clamp(16px,3vw,24px);letter-spacing:-.02em}
.slide strong{font-size:clamp(28px,8vw,82px);line-height:1.04;color:var(--mint)}.slide p{color:var(--muted)}
@media(prefers-reduced-motion:no-preference){dialog[open] .slide{animation:appear .24s ease-out}@keyframes appear{from{opacity:0;transform:translateY(8px)}}}
@media(max-width:540px){.share-layout{grid-template-columns:1fr}}
@media(max-width:770px){.charts{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,1fr)}.hero{min-height:350px}.heat i{border-radius:1px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}

:root{--bg:#090909;--panel:#101010;--ink:#faf8ed;--muted:#bcbab2;--line:#393939;--mint:#d6ff37;--pink:#ff51ab;--orange:#ff7025;--violet:#c6a9ff;--blue:#3542ed}
body{background:#090909;font-family:Arial,Helvetica,sans-serif}
body::before{content:attr(data-year);position:fixed;top:15vh;left:50%;transform:translateX(-50%);font:1000 min(43vw,720px)/1 Arial,sans-serif;letter-spacing:-.09em;color:transparent;-webkit-text-stroke:2px #28532b;pointer-events:none;z-index:-1}
header,main,footer{max-width:980px}
main{padding:clamp(14px,3vw,30px);border:1px solid #444;border-radius:28px;background:#0b0b0b;box-shadow:9px 10px 0 #39cb54}
header span:first-child{color:#faf8ed}.hero{background:#0b0b0b;border:0;border-radius:0;padding:14px 6px 20px;min-height:auto}.hero::before{display:none}
h1,.hero em{font-weight:950;font-style:normal;color:var(--ink)}h1{font-size:clamp(56px,11vw,120px);margin:7px 0}
.eyebrow,.stat span,.slide h2,.controls label,header,.legend,footer,.sub{font-family:ui-monospace,Menlo,monospace}
.hero p{margin-bottom:18px}.hero a,button,select{background:#171717;border-color:#494949}
.hero button,#png{background:var(--mint);color:#101010}.hero a{color:var(--ink)}
.summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.stat{border:0;border-radius:20px;flex-direction:column-reverse;align-items:flex-start;justify-content:space-between;min-height:145px;background:var(--mint)}
.stat:nth-child(2){background:var(--pink)}.stat:nth-child(3){background:var(--orange)}.stat:nth-child(4){background:var(--violet)}
.stat strong,.stat span{color:#0a0a0a}.stat strong{font:950 clamp(50px,7vw,88px)/.95 Arial,sans-serif;letter-spacing:-.07em}
.stat span,.controls label,.slide h2{text-transform:uppercase;letter-spacing:.075em;font-weight:750}
.panel{border-radius:20px}.charts>.panel:first-child{background:var(--violet);color:#101010;border:0}
.charts>.panel:first-child .sub,.month{color:#21152c}.month b{background:#231333}
.charts>.panel:last-child{background:var(--blue);color:white;border:0}.charts>.panel:last-child .sub,.charts th{color:#fff}.charts th,.charts td{border-color:#ffffff55}
h2{font-weight:900}.heat .c0,.legend .c0{background:#17251a}.c4{background:#53d568}
.share{border:2px solid #efeada;background:#0a0a0a}.controls label{font-size:.77rem}.controls select{font:600 .96rem Arial,sans-serif}
dialog{background:#090909;border:2px solid #666;box-shadow:8px 8px #43cb55}.slide{margin:16px 0;padding:clamp(15px,4vw,36px);background:var(--slide-color,var(--mint));border-radius:22px}
.slide h2,.slide strong,.slide p{color:#0a0a0a}.slide strong{font-weight:950;letter-spacing:-.065em}.slide p{font-family:ui-monospace,monospace}
@media(max-width:1030px){main{margin-inline:16px 24px}}@media(max-width:540px){.stat{min-height:115px}.charts{gap:12px}.hero{min-height:0}}
</style>
</head>
<body data-year="${year}">
<header><span>GITLAB WRAPPED</span><span>${demo ? 'DEMO DATA' : year + ' · YEAR IN REVIEW'}</span></header>
<main>
<section class="hero">
<div class="eyebrow">${escape(name)}</div>
<h1>My <em>${year}</em></h1>
<p>${number.format(count)} actions · ${days} active days</p>
<div class="hero-actions"><button id="play" type="button">Play my story →</button><a href="#summary">See stats ↓</a></div>
</section>
<section class="summary" id="summary" aria-label="Year in review">
${stat(totals.merged, 'Merged MRs')}${stat(totals.opened, 'Opened MRs')}${stat(totals.pushes, 'Pushes')}${stat(totals.commits, 'Commits')}
</section>
<section class="panel">
<h2>Activity calendar</h2>
<p class="sub">${days} active days · ${longest} days in the longest streak</p>
<div class="heat" aria-hidden="true">${blanks}${cells}</div>
<div class="legend" aria-hidden="true">Less <i class="c0"></i><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i> More</div>
</section>
<div class="charts">
<section class="panel"><h2>Monthly activity</h2>
<p class="sub">${peak ? 'Best month · ' + months[report.months.indexOf(peak)] : 'No activity this year'}</p>
<div class="bars" role="img" aria-label="${months.map((month, i) => month + ' ' + report.months[i]).join(', ')}">${bars}</div>
</section>
<section class="panel"><h2>Top repositories</h2>
<p class="sub">By commits in your recorded pushes</p>
${report.topRepositories.length ? '<table><thead><tr><th scope="col">Repository</th><th scope="col">Commits</th></tr></thead><tbody>' +
  report.topRepositories.map(repo => '<tr><th scope="row">' + escape(repo.name) + '</th><td>' + number.format(repo.commits) + '</td></tr>').join('') +
  '</tbody></table>' : '<p>No recorded commits for this period.</p>'}
</section>
</div>
${interactive(report)}
</main>
<footer><details><summary>How the numbers are counted</summary>
<p>${year}-01-01 — ${cutoff} · ${escape(tz)}. Counts include your MR openings and merges, pushes and ${totals.events} other GitLab events. Opening and merging one MR count as two actions. Commits are summed from available push event counts. Repeated pushes may include the same commit, and pushed commits can have other authors. Coverage depends on event retention and account permissions.</p>
</details></footer>
</body></html>`;
}
