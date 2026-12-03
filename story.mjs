export function interactive(report) {
  const format = new Intl.NumberFormat('en-US');
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
  const dateLabel = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  let length = 0;
  let best = 0;
  let start;
  let range = '';
  for (const [date, count] of Object.entries(report.calendar)) {
    weekdays[new Date(date).getUTCDay()] += count;
    if (!count) {
      length = 0;
      continue;
    }
    if (!length) start = date;
    length++;
    if (length > best) {
      best = length;
      range = dateLabel.format(new Date(start)) + ' — ' + dateLabel.format(new Date(date));
    }
  }
  const peakMonth = Math.max(...report.months);
  const peakWeekday = Math.max(...weekdays);
  const month = peakMonth ? label.format(new Date(Date.UTC(report.year, report.months.indexOf(peakMonth)))) : '—';
  const day = peakWeekday ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekdays.indexOf(peakWeekday)] : '—';
  const data = {
    name: report.name, year: report.year, demo: report.demo, month, day,
    mergedMonths: report.mergedMonths, activity: Object.values(report.calendar),
    offset: (new Date(report.start).getUTCDay() + 6) % 7,
    activeDays: format.format(Object.values(report.calendar).filter(Boolean).length),
    metrics: [
      [format.format(report.totals.merged), 'Merged MRs'],
      [format.format(report.totals.opened), 'Opened MRs'],
      [format.format(report.totals.commits), 'commits'],
      [format.format(best), 'days in a row'],
    ],
    slides: [
      ['Merge requests', format.format(report.totals.merged), report.totals.opened + ' merge requests opened this year'],
      ['Commits', format.format(report.totals.commits), 'In recorded pushes'],
      ['Push events', format.format(report.totals.pushes), 'Across the available GitLab history'],
      ['Longest streak', best ? best + ' days' : '—', range],
      ['Best month', month, peakMonth ? peakMonth + ' actions' : ''],
      ['Most active weekday', day, peakWeekday ? peakWeekday + ' actions this year' : ''],
    ],
  };
  return `
<section class="panel share" id="share">
  <h2>Your Wrapped card</h2>
  <div class="share-layout">
    <div class="controls">
      <label>Style<select id="style"><option value="grid">Bento</option><option value="type">Headline</option><option value="bands">Stripes</option><option value="editorial">Editorial</option></select></label>
      <label>Palette<select id="palette"><option value="mint">Neon</option><option value="iris">Iris</option><option value="dusk">Sunset</option><option value="blue">Cobalt</option><option value="sand">Sand</option></select></label>
      <label>Format<select id="ratio"><option value="wide">Wide · 1200 × 630</option><option value="square" selected>Square · 1080 × 1080</option><option value="story">Story · 1080 × 1920</option></select></label>
      <button type="button" id="png">Download PNG</button>
    </div>
    <canvas id="card" role="img" aria-label="Wrapped card preview"></canvas>
  </div>
</section>
<dialog id="story" aria-labelledby="slide-title">
  <div class="story-top"><progress id="progress"></progress><button id="close-story" type="button" aria-label="Close">×</button></div>
  <div class="slide" aria-live="polite">
    <h2 id="slide-title"></h2><strong id="slide-value"></strong><p id="slide-note"></p>
  </div>
  <div class="story-actions"><button id="previous" type="button">← Back</button><button id="next" type="button">Next →</button></div>
</dialog>
<script>(${browser.toString()})(${JSON.stringify(data).replace(/</g, '\\u003c')});</script>`;
}

function browser(data) {
  const get = id => document.getElementById(id);
  const dialog = get('story');
  let step = 0;
  function show() {
    dialog.style.setProperty('--slide-color', ['#d6ff37','#ff51ab','#c6a9ff','#ff7025','#94a1ff','#d6ff37'][step]);
    const [title, value, note] = data.slides[step];
    get('slide-title').textContent = title;
    get('slide-value').textContent = value;
    get('slide-note').textContent = note;
    get('progress').max = data.slides.length;
    get('progress').value = step + 1;
    get('previous').disabled = step === 0;
    get('next').textContent = step === data.slides.length - 1 ? 'See my card ↓' : 'Next →';
  }
  get('play').onclick = () => { step = 0; show(); dialog.showModal(); };
  get('close-story').onclick = () => dialog.close();
  get('previous').onclick = () => { if (step > 0) { step--; show(); } };
  get('next').onclick = () => {
    if (step < data.slides.length - 1) { step++; show(); return; }
    dialog.close();
    get('style').focus();
    get('share').scrollIntoView();
  };
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') get('previous').click();
    if (event.key === 'ArrowRight') get('next').click();
  });

  const canvas = get('card');
  const ctx = canvas.getContext('2d');
  const colors = {
    iris: ['#231342', '#fff1fd', '#f7a8ec'],
    mint: ['#121d18', '#f2fff8', '#a4f5c2'],
    dusk: ['#442016', '#fff1e0', '#ffac72'],
    blue: ['#152851', '#ecfaff', '#92ceff'],
    sand: ['#f4e4c4', '#2a2119', '#84391e'],
  };
  const sizes = { wide: [1200, 630], square: [1080, 1080], story: [1080, 1920] };
  const tileColors = {
    mint: ['#cafa45', '#d2adff', '#ff6b40', '#faf4e1', '#fb60a8'],
    iris: ['#e9adff', '#b0b3ff', '#ff95cf', '#fdf1ff', '#caff98'],
    dusk: ['#ffb666', '#ff8e9f', '#ffcd70', '#fff0d6', '#ffd799'],
    blue: ['#8cecff', '#b7c3ff', '#84baff', '#f1f8ff', '#a8ffd7'],
    sand: ['#ffe2a6', '#ffbd97', '#efc3ab', '#fff3d8', '#d8dbaa'],
  };

  function bento(w, h, palette) {
    const [lime, violet, orange, paper, pink] = tileColors[palette];
    const black = '#101112';
    const mono = '"DejaVu Sans Mono", "SFMono-Regular", monospace';
    const heavy = 'Arial, "DejaVu Sans", sans-serif';
    function box(x, y, width, height, radius, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fill();
    }
    function text(value, x, y, size, color, max, font = heavy) {
      ctx.font = '900 ' + size + 'px ' + font;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y, max);
    }
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    ctx.font = '900 ' + Math.round(w * .47) + 'px ' + heavy;
    ctx.strokeStyle = lime + '55';
    ctx.lineWidth = 2;
    ctx.strokeText(String(data.year), 14, h * .82, w - 28);

    const wide = w > h;
    const tall = h > w;
    const inset = tall ? 38 : 52;
    const width = w - inset * 2;
    const height = h - inset * 2;
    box(inset + 11, inset + 11, width, height, 28, lime);
    box(inset, inset, width, height, 28, '#1a1b1d');
    const x = inset + 27;
    const y = inset + 27;
    const inner = width - 54;
    text('GITLAB / WRAPPED', x, y + 22, 19, lime, inner, mono);
    text(String(data.year), x + inner - 95, y + 22, 23, paper, 95, mono);
    text(data.name, x, y + (wide ? 79 : 104), wide ? 51 : 74, paper, inner);
    if (data.demo) text('DEMO', x, y + (wide ? 105 : 140), 17, paper, inner, mono);

    const [merged, opened, commits, streak] = data.metrics.map(metric => metric[0]);
    const gap = 14;
    const top = y + (wide ? 126 : tall ? 190 : 155);
    const big = tall ? 490 : wide ? 186 : 278;
    const small = tall ? 270 : wide ? 89 : 157;
    const mainWidth = Math.round(inner * .58);
    const sideWidth = inner - mainWidth - gap;
    const thin = (inner - gap) / 2;
    function tile(tx, ty, tw, th, color, label, value, large) {
      box(tx, ty, tw, th, 21, color);
      text(label, tx + 17, ty + (large ? 34 : 26), large ? 20 : 16, black, tw - 34, mono);
      text(value, tx + 17, ty + (large ? th * .66 : th - 15),
        large ? Math.min(154, th * .48) : Math.min(76, th * .47), black, tw - 34);
    }
    tile(x, top, mainWidth, big, lime, 'MERGED MRs', merged, true);
    tile(x + mainWidth + gap, top, sideWidth, big, violet, 'DAY STREAK', streak, true);
    const chartWidth = (mainWidth - 37) / 12;
    const max = Math.max(1, ...data.mergedMonths);
    data.mergedMonths.forEach((value, i) => {
      const bar = Math.max(3, value / max * big * .19);
      box(x + 17 + i * chartWidth, top + big - 16 - bar, chartWidth - 4, bar, 2,
        value === max ? black : '#10111266');
    });
    text(data.activeDays + ' active days', x + mainWidth + gap + 17,
      top + big - 17, wide ? 18 : 30, black, sideWidth - 34);

    const row = top + big + gap;
    tile(x, row, thin, small, pink, 'OPENED MRs', opened, false);
    tile(x + thin + gap, row, thin, small, orange, 'COMMITS', commits, false);
    const calendarY = row + small + (wide ? 14 : 49);
    if (!wide) text('BEST MONTH  /  ' + data.month.toUpperCase(), x, calendarY, 20, paper, inner, mono);
    const cell = Math.min(inner / 54, wide ? 8 : 20);
    const gridY = calendarY + (wide ? 0 : 20);
    const dark = ['#292c2b', '#4b5a35', '#7b993f', '#b0d854', lime];
    data.activity.forEach((count, i) => {
      const index = i + data.offset;
      box(x + Math.floor(index / 7) * cell, gridY + (index % 7) * cell,
        cell - 2, cell - 2, 2, dark[Math.min(4, count)]);
    });
    if (!wide) {
      text('PEAK WEEKDAY', x, h - inset - 39, 19, lime, inner / 2, mono);
      text(data.day, x + inner / 2, h - inset - 38, 29, paper, inner / 2);
    }
  }

  function draw() {
    const [w, h] = sizes[get('ratio').value];
    const [bg, ink, accent] = colors[get('palette').value];
    const style = get('style').value;
    canvas.width = w;
    canvas.height = h;
    if (style === 'grid') {
      bento(w, h, get('palette').value);
      return;
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * .85, h * .1, 0, w * .85, h * .1, w * .88);
    glow.addColorStop(0, accent + '36');
    glow.addColorStop(1, accent + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.globalAlpha = .25;
    if (style === 'bands') {
      for (let x = w / 2; x < w * 2; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - h / 2, h); ctx.stroke();
      }
    } else if (style === 'type') {
      ctx.strokeRect(28, 28, w - 56, h - 56);
    } else {
      ctx.beginPath(); ctx.moveTo(64, 106); ctx.lineTo(w - 64, 106); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const font = style === 'editorial' ? 'Georgia, serif' : 'system-ui, sans-serif';
    function write(value, x, y, size, color, max = w - x - 60) {
      ctx.font = 'bold ' + size + 'px ' + font;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y, max);
    }
    const wide = w > h;
    const headline = wide ? 208 : Math.round(h * .24);
    write('GITLAB WRAPPED / ' + data.year + (data.demo ? ' / DEMO' : ''), 64, 78, 27, accent);
    write(data.name, 64, headline, style === 'type' ? 110 : 90, ink);
    const startY = wide ? 350 : h * .41;
    const gap = wide ? 118 : h * .17;
    const columns = wide || h === w ? 2 : 1;
    data.metrics.forEach(([value, name], index) => {
      const x = 64 + (index % columns) * (w / 2 - 22);
      const y = startY + Math.floor(index / columns) * gap;
      write(value, x, y, wide ? 61 : 78, accent, columns === 2 ? w / 2 - 90 : w - 128);
      write(name, x, y + 38, 26, ink);
    });
    write('Peak: ' + data.month + ' · ' + data.day, 64, h - 58, 25, ink);
  }
  for (const id of ['style', 'palette', 'ratio']) get(id).onchange = draw;
  get('png').onclick = () => canvas.toBlob(blob => {
    if (!blob) return;
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.download = 'gitlab-wrapped-' + data.year + '-' + get('ratio').value + '.png';
    anchor.href = href;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }, 'image/png');
  draw();
}
