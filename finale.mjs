import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./assets/finale.css', import.meta.url), 'utf8');

function summary(calendar, commits, commitWeekdays) {
  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  let active = 0, longest = 0, streak = 0;
  for (const [date, count] of Object.entries(calendar)) {
    if (count) active++;
    streak = count ? streak + 1 : 0;
    longest = Math.max(longest, streak);
    months[Number(date.slice(5, 7)) - 1] += count;
    weekdays[new Date(date).getUTCDay()] += count;
  }
  const peak = values => Math.max(...values) ? values.indexOf(Math.max(...values)) : null;
  return { commits, longest, active, month: peak(months), day: peak(commitWeekdays.some(Boolean) ? commitWeekdays : weekdays) };
}

export function finale(report, languages) {
  const prior = report.previous;
  const data = {
    name: report.name, year: report.year, cutoff: report.cutoff, priorCutoff: prior.cutoff,
    now: summary(report.calendar, report.totals.commits, report.weekdayCommits),
    then: summary(prior.calendar, prior.commits, prior.weekdays),
    activity: Object.values(report.calendar), offset: (new Date(report.start).getUTCDay() + 6) % 7,
    languages: languages.map(([name]) => name), merges: report.totals.merged
  };
  return `<style>${css}</style><section id="finale" aria-label="Your Wrapped card">
  <div class="final-tools"><span class="final-brand"><i aria-hidden="true"></i> GITLAB WRAPPED</span><button id="back-story">← Back to story</button></div>
  <p class="final-eyebrow">ONE YEAR. ONE CARD.</p>
  <div class="preview"><button id="prev-style" aria-label="Previous style">←</button>
  <canvas id="poster" width="720" height="1280" aria-label="Year in review card"></canvas>
  <button id="next-style" aria-label="Next style">→</button></div>
  <div class="chooser-label">STYLE</div><div id="styles" aria-label="Card styles"></div>
  <strong id="style-name" aria-live="polite"></strong>
  <div class="chooser-label palette-label">PALETTE</div><div id="swatches" aria-label="Card colors"></div>
  <button id="save-card"><span>Download card</span><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 2v10m-4-4 4 4 4-4"/></svg></button>
  <div class="final-tools"><button id="play">↻ Replay</button><button id="compare">You vs ${prior.year} ↑</button></div>
  </section><dialog id="comparison" aria-labelledby="compare-title"><form method="dialog"><button aria-label="Close comparison">×</button></form>
  <h2 id="compare-title">You vs ${prior.year}</h2><p>${prior.cutoff} → ${report.cutoff} · year to date</p>
  <table><thead><tr><th>Metric</th><th>${prior.year}</th><th>${report.year}</th><th>Change</th></tr></thead><tbody></tbody></table>
  <small>Based on available GitLab history for the same period in each year.</small></dialog>
  <script>(${gallery.toString()})(${JSON.stringify(data).replace(/</g,'\\u003c')});</script>`;
}

function gallery(data) {
  const byId = id => document.getElementById(id);
  const canvas = byId('poster');
  const ctx = canvas.getContext('2d');
  const styles = ['Bento','Poster','Headline','OG'];
  const colors = ['#d6ff37','#39d34e','#ff51ab','#c9b3ff','#ff813d'];
  const names = ['Lime','Green','Pink','Lilac','Orange'];
  let style = 0, palette = 0;
  function label(key, value) {
    if (value == null) return '—';
    if (key === 'month' || key === 'day') {
      const month = key === 'month';
      const date = new Date(Date.UTC(2023, month ? value : 0, month ? 1 : value + 1));
      return new Intl.DateTimeFormat('en', { [month ? 'month' : 'weekday']: 'long', timeZone:'UTC' }).format(date);
    }
    return value.toLocaleString('en');
  }
  const metrics = [['commits','Commits'],['longest','Longest streak'],['active','Active days'],['month','Best month'],['day','Best day']];
  const comparison = byId('comparison');
  for (const [key, name] of metrics) {
    const row = comparison.querySelector('tbody').insertRow();
    const before = data.then[key], after = data.now[key];
    const numeric = ['commits','longest','active'].includes(key);
    const change = numeric && before ? Math.round((after-before)/before*100) : null;
    const delta = change == null ? (numeric && after ? 'New' : '—') : (change > 0 ? '+' : '') + change + '%';
    for (const text of [name,label(key,before),label(key,after),delta]) row.insertCell().textContent = text;
    if (change) row.lastChild.className = change > 0 ? 'gain' : 'loss';
  }
  byId('compare').onclick = () => comparison.showModal();
  function box(x,y,w,h,color,radius=18) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.roundRect(x,y,w,h,radius); ctx.fill();
  }
  function text(value,x,y,size,color,weight=750,max=620,mono=false) {
    ctx.fillStyle=color; ctx.font=weight+' '+size+'px '+(mono?'JetBrainsMono, monospace':'Archivo, sans-serif');
    ctx.fillText(String(value),x,y,max);
  }
  function heat(y, ink) {
    data.activity.forEach((value,i) => {
      const n = data.offset+i;
      ctx.globalAlpha=value ? Math.min(1,.35+value*.14) : .13;
      box(48+Math.floor(n/7)*11.5,y+(n%7)*12,9,9,ink,1);
    });
    ctx.globalAlpha=1;
  }
  function draw() {
    const accent=colors[palette], paper='#f5f2ea', black='#111112';
    const poster=style===1, glass=style===3;
    const ink=poster?black:paper;
    box(0,0,720,1280,poster?accent:glass?'#20242c':black,0);
    text(data.name,48,88,36,ink,850,460);
    text(data.year,560,86,26,ink,600,110,true);
    const fields=[...metrics.slice(1).map(([k,n])=>[n,label(k,data.now[k])]),['Top language',data.languages[0]??'—'],['Merged MRs',data.merges]];
    if (poster) {
      text('My '+data.year,48,235,96,black,900);
      heat(302,black);
      text('TOP LANGUAGES',48,470,23,black,600,600,true);
      text(data.languages.join(' · ') || '—',48,532,38,black);
      [['Commits',data.now.commits],...fields.slice(0,2)].forEach(([k,v],i)=>{
        const y=685+i*145;box(48,y-70,620,2,black,0);text(k,48,y,30,black);text(v,398,y,70,black,900,260);
      });
    } else {
      if(glass){
        for(let x=0;x<720;x+=48)box(x,0,1,1280,'#343940',0);
        text('Year in code',48,180,52,paper);heat(245,accent);
      } else {
        text(style===2?'This year I shipped':'Year in code',48,197,47,paper);
        if(style===0)box(44,238,630,234,accent,35);
        text(label('commits',data.now.commits),55,394,145,style===0?black:accent,900);
        text('commits',58,450,42,style===0?black:paper);
      }
      const tiles=glass?[['Commits',data.now.commits],...fields]:fields;
      tiles.forEach(([k,v],i)=>{
        const x=44+i%2*323,y=(glass?390:530)+Math.floor(i/2)*148;
        const colored=style===0 || (style===2 && i%5===0);
        box(x,y,308,130,colored?(style===0?[accent,'#c9b3ff','#fe80ac','#ff945f'][i%4]:accent):glass?'#343a42':'#282828');
        text(k.toUpperCase(),x+18,y+40,19,colored?black:paper,600,273,true);
        text(v,x+18,y+100,47,colored?black:paper,850,274);
      });
      if(!glass)heat(1035,accent);
    }
    text('GITLAB WRAPPED',48,1215,23,ink,600,600,true);
    byId('style-name').textContent=styles[style];
    canvas.setAttribute('aria-label',styles[style]+' · '+data.year+' · '+data.now.commits+' commits');
    for(const [id,index] of [['styles',style],['swatches',palette]])
      Array.from(byId(id).children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
  }
  for(const [id,items] of [['styles',styles],['swatches',names]]) {
    items.forEach((name,i)=>{
      const btn=document.createElement('button');btn.setAttribute('aria-label',name);btn.title=name;
      if(id==='styles')btn.textContent=name;
      else btn.style.backgroundColor=colors[i];
      btn.onclick=()=>{if(id==='styles')style=i;else palette=i;draw()};byId(id).append(btn);
    });
  }
  function move(delta){style=(style+styles.length+delta)%styles.length;draw();}
  byId('prev-style').onclick=()=>move(-1);byId('next-style').onclick=()=>move(1);
  let start;
  canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointercancel=()=>{start=undefined};
  canvas.onpointerup=e=>{if(Math.abs(e.clientX-start)>32)move(e.clientX<start?1:-1);start=undefined};
  byId('finale').onkeydown=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)};
  byId('save-card').onclick=()=>{
    const a=document.createElement('a');a.download='gitlab-wrapped-'+data.year+'-'+styles[style]+'-'+names[palette]+'.png';
    a.href=canvas.toDataURL('image/png');a.click();
  };
  draw();
  window.addEventListener('load',()=>document.fonts.ready.then(draw));
}
