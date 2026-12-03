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
<div class="mast"><span>${avatar ? '<img class="avatar" src="' + String(avatar).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) + '" alt="">' : fox} GITLAB WRAPPED</span><button id="leave" aria-label="Close story">×</button></div>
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
  let timer;
  let remaining = 9000;
  let startedAt = 0;
  function element(tag, value, cls) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function countUp(node, target) {
    const text = String(target);
    if (!/^\d[\d,]*(?:\.\d+)?$/.test(text) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const finalValue = Number(text.replaceAll(',', ''));
    const decimals = (text.split('.')[1] ?? '').length;
    const started = performance.now();
    const duration = 1100;
    node.textContent = new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals }).format(0);
    function tick(now) {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      node.textContent = new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals })
        .format(finalValue * eased);
      if (progress < 1) requestAnimationFrame(tick);
      else node.textContent = text;
    }
    requestAnimationFrame(tick);
  }
  function show() {
    clearTimeout(timer);
    remaining = 9000;
    const slide = slides[index];
    reel.dataset.kind = slide.kind;
    reel.dataset.variant = slide.label.toLowerCase().replace(/[^a-z]+/g, '-');
    bars.replaceChildren(...slides.map((_, n) => element('i', '', n < index ? 'done' : n === index ? 'playing' : '')));
    const body = element('div', '', 'body');
    if (slide.kind === 'intro') {
      const badge = avatar ? element('img', '', 'badge') : reel.querySelector('.mast svg').cloneNode(true);
      if (avatar) { badge.src = avatar; badge.alt = 'GitLab profile avatar'; }
      badge.classList.add('badge');
      body.append(badge);
    }
    if (slide.kind === 'commits') body.append(element('div', ('git commit ').repeat(14), 'marquee'));
    body.append(element('small', slide.label), element('h2', slide.title));
    if (slide.value != null) {
      const value = element('strong', slide.value);
      body.append(value);
      countUp(value, slide.value);
    }
    if (slide.note) body.append(element('p', slide.note));
    if (slide.blocks) {
      const blocks = element('div', '', 'blocks');
      for (let n = 0; n < slide.blocks; n++) {
        const block = element('i', '', 'block');
        block.style.animationDelay = (120 + n * 70) + 'ms';
        blocks.append(block);
      }
      body.append(blocks);
    }
    if (slide.chart) {
      const chart = element('div', '', 'month-chart');
      const peak = Math.max(1, ...slide.chart);
      slide.chart.forEach((value, month) => {
        const column = element('div', '', 'month-column');
        column.setAttribute('aria-label', `${value} actions in month ${month + 1}`);
        const height = Math.round(value / peak * 8);
        for (let cell = 0; cell < 8; cell++) {
          const square = element('i', '', cell < height ? 'month-cell active' : 'month-cell');
          square.style.animationDelay = (100 + month * 35 + cell * 55) + 'ms';
          column.append(square);
        }
        chart.append(column);
      });
      body.append(chart);
    }
    if (slide.rows) {
      const list = element('ol', '', 'rows');
      for (const [label, value, active] of slide.rows) {
        const row = element('li', '', active ? 'active' : '');
        row.style.animationDelay = (140 + list.children.length * 85) + 'ms';
        row.append(element('b', label), element('small', value));
        list.append(row);
      }
      body.append(list);
    }
    body.append(element('footer', slide.footer || ''));
    scene.replaceChildren(body);
    previous.disabled = !index;
    next.setAttribute('aria-label', index === slides.length - 1 ? 'View report' : 'Next story');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) startTimer();
  }
  function startTimer() {
    bars.querySelector('.playing')?.classList.remove('paused');
    startedAt = Date.now();
    if (index < slides.length - 1) timer = setTimeout(() => { index++; show(); }, remaining);
  }
  function pauseTimer() {
    clearTimeout(timer);
    remaining = Math.max(0, remaining - (Date.now() - startedAt));
    bars.querySelector('.playing')?.classList.add('paused');
  }
  function resumeTimer() {
    if (!bars.querySelector('.playing')?.classList.contains('paused')) return;
    if (remaining <= 0 && index < slides.length - 1) { index++; show(); return; }
    startTimer();
  }
  function open() { index = 0; reel.showModal(); show(); }
  previous.onclick = () => { if (index) { index--; show(); } };
  next.onclick = () => {
    if (index < slides.length - 1) { index++; show(); }
    else { reel.close(); document.querySelector('#share')?.scrollIntoView(); }
  };
  reel.querySelector('#leave').onclick = () => reel.close();
  reel.onclose = () => clearTimeout(timer);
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
  open();
}

export function intro(name, year) {
  return { kind: 'intro', label: '', title: 'Hey, ' + name + '.', note: "You pushed a lot of code this year. Let’s rewind it.", footer: year + ' edition' };
}

export function commitSlide(commits, start, cutoff) {
  const days = 1 + (Date.parse(cutoff) - Date.parse(start)) / 86400000;
  return { kind: 'commits', label: 'Total commits', title: '', value: commits.toLocaleString('en-US'),
    note: "Typing, clicking, shipping. That’s " + (commits / days).toFixed(1) + " commits a day.",
    footer: "That’s a lot of code shipped" };
}
