import { readFileSync } from 'node:fs';

const asset = name => readFileSync(new URL('./assets/' + name, import.meta.url));
export const fox = asset('gitlab.svg').toString().trim();
export const favicon = 'data:image/svg+xml,' + encodeURIComponent(fox);
const fonts = ['Archivo', 'Inter', 'JetBrainsMono'].map(name =>
  "@font-face{font-family:" + name + ";font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64," +
  asset(name + '.woff2').toString('base64') + ") format('woff2');font-display:swap}").join('');
const css = asset('player.css').toString();

export function storyPlayer(slides, avatar) {
  return `<style>${fonts}${css}</style>
<dialog id="reel" aria-label="GitLab Wrapped story"><article class="frame">
<div class="segments" aria-hidden="true"></div>
<div class="mast"><span>${avatar ? '<img class="avatar" src="' + String(avatar).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) + '" alt="">' : fox} GITLAB WRAPPED</span><div class="mast-actions"><button id="language" type="button" aria-label="Switch language to Russian">RU</button><button id="leave" aria-label="Close story">×</button></div></div>
<div class="scene" aria-live="polite"></div></article>
<button class="nav prev" aria-label="Previous story">←</button><button class="nav next" aria-label="Next story">→</button></dialog>
<script>(${play.toString()})(${JSON.stringify(slides).replace(/</g, '\\u003c')},${JSON.stringify(avatar ?? '')});</script>`;
}

function play(slides, avatar) {
  const reel = document.querySelector('#reel');
  const scene = reel.querySelector('.scene');
  const bars = reel.querySelector('.segments');
  const previous = reel.querySelector('.prev');
  const next = reel.querySelector('.next');
  let index = 0;
  let language = 'en';
  let timer;
  let progressAnimation;
  const slideDuration = 10000;
  let remaining = slideDuration;
  let transitioning = false;
  let anchorSide = 'bottom';
  let revealTimers = [];
  function element(tag, value, cls) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function countUp(node, target, delay = 240, duration = 2300) {
    const text = String(target);
    const numeric = text.match(/^(\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!numeric || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const finalValue = Number(numeric[1].replaceAll(',', ''));
    const suffix = numeric[2];
    const decimals = (numeric[1].split('.')[1] ?? '').length;
    const counterFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals, useGrouping: true });
    node.textContent = counterFormat.format(0);
    const timerId = setTimeout(() => {
      const started = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - started) / duration);
        const eased = 1 - Math.pow(1 - progress, 4);
        node.textContent = counterFormat.format(finalValue * eased) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
        else node.textContent = counterFormat.format(finalValue) + suffix;
      }
      requestAnimationFrame(tick);
    }, delay);
    revealTimers.push(timerId);
  }
  function sequence(tag, phrases, className, step) {
    const node = element(tag, '', 'copy-sequence ' + className);
    node.dataset.sequenceStep = String(step);
    phrases.forEach((phrase, index) => {
      const line = element('span', phrase, 'sequence-line');
      line.dataset.sequenceIndex = String(index);
      node.append(line);
    });
    return node;
  }
  function show(preserveProgress = false, fromSticker = false) {
    const savedRemaining = remaining;
    clearTimeout(timer);
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    progressAnimation?.cancel();
    remaining = preserveProgress ? savedRemaining : slideDuration;
    const slide = slides[index];
    const copy = language === 'ru' && slide.ru ? slide.ru : slide;
    reel.dataset.kind = slide.kind;
    reel.dataset.language = language;
    reel.dataset.layout = slide.layout ?? slide.kind;
    reel.dataset.anchor = anchorSide;
    reel.dataset.variant = copy.label.toLowerCase().replace(/[^a-zа-яё]+/gi, '-');
    bars.replaceChildren(...slides.map((_, n) => {
      const segment = element('i', '', n < index ? 'done' : n === index ? 'active' : '');
      segment.append(element('b', '', 'track'));
      segment.append(element('b', '', n < index ? 'fill done' : n === index ? 'fill playing' : 'fill'));
      return segment;
    }));
    const body = element('div', '', 'body');
    if (slide.kind === 'cover') {
      const year = element('div', '', 'cover-year');
      [String(slide.year).slice(0, 2), String(slide.year).slice(2)].forEach((part, partIndex) => {
        const digits = element('span', part);
        digits.style.animationDelay = (120 + partIndex * 170) + 'ms';
        year.append(digits);
      });
      body.append(year);
      const art = element('div', '', 'cover-art');
      const grid = element('div', '', 'cover-grid');
      (slide.tiles ?? []).forEach((value, tileIndex) => {
        const tile = element('i', '', 'cover-tile level-' + (value ? Math.min(4, Math.ceil(Math.log2(value + 1))) : 0));
        tile.style.animationDelay = (250 + tileIndex * 310) + 'ms';
        grid.append(tile);
      });
      const sticker = element('i', '', 'cover-sticker');
      art.append(grid, sticker);
      body.append(art, element('p', copy.title), element('footer', copy.footer));
    } else {
    if (slide.kind === 'intro') {
      const badge = avatar ? element('img', '', 'badge') : reel.querySelector('.mast svg').cloneNode(true);
      if (avatar) { badge.src = avatar; badge.alt = 'GitLab profile avatar'; }
      badge.classList.add('badge');
      body.append(badge);
    }
    if (slide.kind === 'stars') {
      const sparkles = element('div', '', 'sparkles');
      sparkles.setAttribute('aria-hidden', 'true');
      const starPath = 'M50 0 C57 34 66 43 100 50 C66 57 57 66 50 100 C43 66 34 57 0 50 C34 43 43 34 50 0 Z';
      for (const shape of ['sparkle-xl', 'sparkle-pink', 'sparkle-white', 'sparkle-purple']) {
        const star = element('span', '', 'sparkle ' + shape);
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', starPath);
        path.setAttribute('fill', 'currentColor');
        svg.append(path);
        star.append(svg);
        sparkles.append(star);
      }
      body.append(sparkles);
    }
    if (slide.kind === 'commits') {
      const marquee = element('div', '', 'marquee');
      for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
        const row = element('div', ('git commit   ').repeat(8), 'marquee-row row-' + rowIndex);
        marquee.append(row);
      }
      body.append(marquee);
    }
    body.append(element('small', copy.label));
    if (copy.titleSequence?.length) {
      const step = slide.layout === 'languages' ? 1000 : slide.kind === 'month' ? 1550 : 1800;
      body.append(sequence('h2', copy.titleSequence, 'sequence-title', step));
    } else body.append(element('h2', copy.title));
    if (copy.lead) body.append(element('h2', copy.lead, 'lead-copy'));
    if (slide.value != null) {
      const value = element('strong', slide.value);
      if (String(slide.value).replace(/\D/g, '').length >= 4) value.classList.add('compact-value');
      body.append(value);
      if (slide.kind === 'commits') value.style.animationDelay = '2350ms';
      if (slide.kind === 'stars') value.style.animationDelay = '2600ms';
      if (!preserveProgress) countUp(value, slide.value,
        slide.kind === 'commits' ? 2350 : slide.kind === 'stars' ? 2600 : 240,
        slide.kind === 'commits' ? 1500 : slide.kind === 'stars' ? 1700 : 2300);
    }
    if (slide.kind === 'month' && copy.resultName) {
      const result = element('div', '', 'month-result');
      result.style.animationDelay = '2200ms';
      result.append(element('b', copy.resultName, 'month-result-name'));
      const sentence = element('p', '', 'month-result-copy');
      const number = element('span', String(copy.resultValue ?? 0), 'month-result-number');
      sentence.append(number, document.createTextNode(copy.resultSuffix ?? ''));
      result.append(sentence);
      body.append(result);
      if (!preserveProgress) countUp(number, String(copy.resultValue ?? 0), 2250, 900);
    }
    if (copy.note) {
      const note = element('p', copy.note);
      if (slide.kind === 'commits') note.style.animationDelay = '4050ms';
      if (slide.kind === 'stars') note.style.animationDelay = '4500ms';
      body.append(note);
    }
    if (slide.blocks) {
      const blocks = element('div', '', 'blocks');
      for (let n = 0; n < slide.blocks; n++) {
        const block = element('i', '', 'block');
        block.style.animationDelay = (180 + n * 280) + 'ms';
        blocks.append(block);
      }
      body.append(blocks);
    }
    if (copy.chart) {
      const chart = element('div', '', 'month-chart');
      const peak = Math.max(1, ...copy.chart);
      const heights = copy.chart.map(value => value > 0 ? Math.max(1, Math.round(value / peak * 8)) : 0);
      const lastCellAnimationEnd = heights.reduce((latest, height, month) => {
        for (let cell = 0; cell < height; cell++) {
          latest = Math.max(latest, 180 + month * 480 + cell * 210 + 800);
        }
        return latest;
      }, 0);
      const peakCapDelay = lastCellAnimationEnd + 160;
      copy.chart.forEach((value, month) => {
        const column = element('div', '', 'month-column');
        column.setAttribute('aria-label', `${value} actions in month ${month + 1}`);
        const stack = element('div', '', 'month-stack');
        const height = heights[month];
        for (let cell = 0; cell < 8; cell++) {
          const isActive = cell < height;
          if (!isActive) continue;
          const isPeakCap = isActive && month === copy.peakIndex && cell === height - 1;
          const square = element('i', '', 'month-cell active' + (isPeakCap ? ' peak-cap' : ''));
          square.style.animationDelay = (isPeakCap ? peakCapDelay : 180 + month * 480 + cell * 210) + 'ms';
          stack.append(square);
        }
        column.append(stack, element('small', copy.chartLabels?.[month] ?? '', 'month-label'));
        chart.append(column);
      });
      body.append(chart);
    }
    if (copy.rows) {
      const list = element('ol', '', 'rows');
      for (const [label, value, active, rank, animateValue] of copy.rows) {
        const row = element('li', '', slide.kind === 'weekday' ? 'weekday-row' : active ? 'active' : '');
        if (slide.kind === 'weekday' && active) row.dataset.winner = 'true';
        const rowDelay = slide.kind === 'weekday' ? 240 + list.children.length * 250 : rank != null
          ? rank === 1 ? 2550 : 2900 + (rank - 2) * 400
          : slide.layout === 'repositories'
            ? list.children.length === 0 ? 1500 : 1900 + (list.children.length - 1) * 500
            : 240 + list.children.length * 250;
        row.style.animationDelay = rowDelay + 'ms';
        if (rank != null) row.append(element('strong', rank, 'rank'));
        row.append(element('b', label));
        const detail = element('small', value);
        row.append(detail);
        if (rank != null || animateValue) countUp(detail, value, rowDelay + 250, 700);
        list.append(row);
      }
      body.append(list);
    }
    body.append(element('footer', copy.footer || ''));
    }
    if (fromSticker) body.classList.add('from-sticker');
    [...body.children].forEach((child, childIndex) => {
      if (!child.classList.contains('marquee')) {
        if (!child.style.animationDelay) child.style.animationDelay = slide.kind === 'weekday' && child.tagName === 'FOOTER'
          ? '5200ms' : slide.kind === 'stars' && child.tagName === 'FOOTER'
            ? '6500ms' : ['languages','repositories'].includes(slide.layout) && child.tagName === 'FOOTER'
              ? '5200ms' : slide.kind === 'commits' && child.tagName === 'FOOTER'
                ? '6000ms' : (140 + childIndex * 220) + 'ms';
      }
    });
    scene.replaceChildren(body);
    body.querySelectorAll('.copy-sequence').forEach(sequenceNode => {
      const lines = [...sequenceNode.querySelectorAll('.sequence-line')];
      const step = Number(sequenceNode.dataset.sequenceStep) || 1000;
      lines.forEach((line, lineIndex) => {
        const reveal = setTimeout(() => {
          lines.forEach(item => item.classList.remove('active'));
          line.classList.add('active');
        }, lineIndex * step);
        revealTimers.push(reveal);
      });
    });
    if (slide.kind === 'weekday') {
      const rows = [...body.querySelectorAll('.weekday-row')];
      const sweepStart = 3200;
      const sweepStep = 180;
      rows.forEach((row, rowIndex) => {
        const passing = setTimeout(() => {
          row.classList.add('passing');
          const clear = setTimeout(() => row.classList.remove('passing'), 260);
          revealTimers.push(clear);
        }, sweepStart + rowIndex * sweepStep);
        revealTimers.push(passing);
      });
      const winner = rows.find(row => row.dataset.winner === 'true');
      const settle = setTimeout(() => winner?.classList.add('active'), sweepStart + rows.length * sweepStep + 120);
      revealTimers.push(settle);
    }
    previous.disabled = !index;
    next.setAttribute('aria-label', index === slides.length - 1 ? 'View report' : 'Next story');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) startTimer();
  }
  function startTimer() {
    if (progressAnimation?.playState === 'paused') progressAnimation.play();
    else {
      const active = bars.querySelector('.playing');
      progressAnimation = active?.animate(
        [{ transform: `scaleX(${(slideDuration - remaining) / slideDuration})` }, { transform: 'scaleX(1)' }],
        { duration: remaining, easing: 'linear', fill: 'forwards' });
    }
    timer = setTimeout(() => next.click(), remaining);
  }
  function pauseTimer() {
    clearTimeout(timer);
    progressAnimation?.pause();
    remaining = Math.max(0, slideDuration - Number(progressAnimation?.currentTime ?? 0));
  }
  function resumeTimer() {
    if (progressAnimation?.playState !== 'paused') return;
    if (remaining <= 0 && index < slides.length - 1) { navigate(index + 1); return; }
    startTimer();
  }
  function navigate(nextIndex, after) {
    if (transitioning) return;
    clearTimeout(timer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (after) after();
      else { index = nextIndex; show(false, true); }
      return;
    }
    anchorSide = nextIndex > index ? 'bottom' : 'right';
    reel.dataset.anchor = anchorSide;
    const body = scene.querySelector('.body');
    if (!body) return;
    transitioning = true;
    progressAnimation?.pause();
    body.animate([
      { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' },
      { opacity: 0, transform: 'scale(.06)', filter: 'blur(7px)' },
    ], { duration: 720, easing: 'cubic-bezier(.7,0,.84,0)', fill: 'forwards' }).onfinish = () => {
      if (after) after();
      else { index = nextIndex; show(false, true); }
      transitioning = false;
    };
  }
  function open() {
    index = 0;
    document.body.classList.add('story-open');
    reel.showModal();
    show();
  }
  previous.onclick = () => { if (index) navigate(index - 1); };
  next.onclick = () => {
    if (index < slides.length - 1) navigate(index + 1);
    else navigate(index, () => { reel.close(); document.querySelector('#save-card')?.focus(); });
  };
  reel.querySelector('#leave').onclick = () => navigate(index, () => reel.close());
  const languageButton = reel.querySelector('#language');
  languageButton.onclick = () => {
    if (transitioning) return;
    language = language === 'en' ? 'ru' : 'en';
    languageButton.textContent = language === 'en' ? 'RU' : 'EN';
    languageButton.setAttribute('aria-label', language === 'en' ? 'Switch language to Russian' : 'Switch language to English');
    remaining = Math.max(0, slideDuration - Number(progressAnimation?.currentTime ?? 0));
    show(true);
  };
  reel.onclose = () => {
    document.body.classList.remove('story-open');
    clearTimeout(timer);
    revealTimers.forEach(clearTimeout);
    progressAnimation?.pause();
  };
  reel.querySelector('.frame').onpointerdown = event => {
    if (event.target.closest('button')) return;
    pauseTimer();
  };
  reel.querySelector('.frame').onpointerup = resumeTimer;
  reel.querySelector('.frame').onpointercancel = resumeTimer;
  scene.onclick = event => {
    if (event.clientX < window.innerWidth / 2) previous.click();
    else next.click();
  };
  reel.onkeydown = event => {
    if (event.key === 'ArrowLeft') previous.click();
    if (event.key === 'ArrowRight') next.click();
  };
  document.querySelector('#play')?.addEventListener('click', open);
  document.querySelector('#back-story')?.addEventListener('click', () => {
    open();
    index = slides.length - 1;
    show();
  });
  open();
}

export function intro(name, year) {
  return { kind: 'intro', label: '', title: 'Hey, ' + name + '.', note: "You pushed a lot of code this year. Let’s rewind it.", footer: year + ' edition' };
}

export function commitSlide(commits, start, cutoff) {
  const days = 1 + (Date.parse(cutoff) - Date.parse(start)) / 86400000;
  return { kind: 'commits', label: 'Total commits', title: '', lead: "You've been busy…", value: commits.toLocaleString('en-US'),
    note: "Typing, clicking, shipping. That’s " + (commits / days).toFixed(1) + " commits a day.",
    footer: "That’s a lot of code shipped" };
}
