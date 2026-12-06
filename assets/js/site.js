/*
  Chrisamol Global: shared script for every page.
  Navigation and motion kit from the free "Kitfell" template by 8B (MIT): https://8b.com/templates/kitfell/
  Each scene checks that its section exists, so one file serves all pages.
*/

/* ---------- Navigation: hide on scroll down, full-screen menu on phones ---------- */
(() => {
  const nav = document.getElementById('navigation');
  if (!nav) return;
  const toggle = nav.querySelector('.nav-menu');
  const panel = document.getElementById('nav-links');
  let lastY = window.scrollY;
  let travel = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const delta = y - lastY;
    lastY = y;
    if (nav.classList.contains('is-open')) return;
    if (y < 80) { nav.classList.remove('is-hidden'); travel = 0; return; }
    if (delta > 0) { travel = Math.max(0, travel) + delta; if (travel > 24) nav.classList.add('is-hidden'); }
    else if (delta < 0) { travel = 0; nav.classList.remove('is-hidden'); }
  }, { passive: true });
  const setOpen = open => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', toggle.dataset[open ? 'labelClose' : 'labelOpen']);
    if (open) { window.motionKit?.wheel?.stop(); panel.querySelector('a')?.focus(); }
    else window.motionKit?.wheel?.start();
  };
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  panel.addEventListener('click', event => { if (event.target.closest('a') && nav.classList.contains('is-open')) setOpen(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
  });
  nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
})();

/* ---------- Opening: pause the photo drift off screen ---------- */
(() => {
  const section = document.getElementById('opening');
  if (!section || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(entries => {
    entries.forEach(entry => section.classList.toggle('is-paused', !entry.isIntersecting));
  }).observe(section);
})();

/* ---------- Footer year ---------- */
document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

/* ---------- Enquiry form (contact): opens a pre-filled email ---------- */
(() => {
  const form = document.getElementById('enquiry-form');
  if (!form) return;
  const message = form.querySelector('.enq-msg');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.checkValidity()) { message.textContent = message.dataset.invalid; form.reportValidity(); return; }
    const d = Object.fromEntries(new FormData(form));
    const subject = `Consultation request${d.service ? ': ' + d.service : ''}`;
    const body = `Name: ${d.name}\nPhone: ${d.phone || '-'}\nEmail: ${d.email}\nService: ${d.service || '-'}\n\n${d.message}`;
    message.textContent = message.dataset.done;
    location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
})();

/* ================= Motion kit (8B) ================= */
(() => {
const live = document.documentElement.hasAttribute('data-8b-live');
const measures = new Set();
let queued = false;
const run = fn => { try { fn(); } catch (error) { console.error('[motion-kit] measure failed', error); } };
const remeasure = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; measures.forEach(run); realign(); });
};
const realign = () => document.getAnimations().forEach(animation => {
  if (animation.timeline && animation.timeline !== document.timeline && animation.playState === 'running') { animation.pause(); animation.play(); }
});
window.motionKit = {
  live,
  box(element) {
    if (!(element instanceof HTMLElement)) { const r = element.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }
    let x = 0, y = 0, node = element;
    while (node) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
  },
  set(element, vars) { for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, String(value)); },
  measure(fn) { if (!live) return; measures.add(fn); run(fn); },
  scene(id, fn) {
    if (!live) return;
    try { fn(); } catch (error) { console.error(`[motion-kit] scene ${id} failed; its section stays static`, error); }
  }
};
if (!live) { window.motionReady = Promise.resolve(); return; }
const number = () => document.querySelectorAll('[data-8b-items]').forEach(group => {
  let items;
  try { items = [...group.querySelectorAll(group.getAttribute('data-8b-items'))]; } catch { return; }
  items.forEach((item, index) => { item.style.setProperty('--i', index); item.style.setProperty('--n', items.length); });
});
number();
measures.add(number);
requestAnimationFrame(realign);
new ResizeObserver(remeasure).observe(document.body);
document.fonts?.ready.then(remeasure);
addEventListener('load', remeasure);
window.motionReady = (document.fonts?.ready ?? Promise.resolve()).then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
})();

/* smooth wheel (fine pointers only) */
(() => {
const kit = window.motionKit;
if (!kit.live || !matchMedia('(pointer: fine)').matches) return;
let target = scrollY, current = scrollY, last = 0, running = false, paused = false;
const inner = (node, dy) => {
  for (; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (!/(auto|scroll)/.test(getComputedStyle(node).overflowY) || node.scrollHeight <= node.clientHeight) continue;
    if (dy > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
  }
  return false;
};
const step = now => {
  current += (target - current) * (1 - Math.exp(-5.3 * Math.min(0.05, (now - last) / 1000)));
  last = now;
  if (Math.abs(target - current) < 0.5) current = target;
  scrollTo({ top: current, behavior: 'instant' });
  if (current !== target) requestAnimationFrame(step); else running = false;
};
addEventListener('wheel', event => {
  if (paused || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || inner(event.target, event.deltaY)) return;
  event.preventDefault();
  if (!running) target = current = scrollY;
  const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
  target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, target + event.deltaY * unit * 0.95));
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
}, { passive: false });
kit.wheel = { stop() { paused = true; }, start() { paused = false; } };
})();

/* is-in: mark [data-8b-motion] elements as they arrive */
(() => {
const kit = window.motionKit;
if (!kit.live) return;
const at = element => {
  const own = /^(\d{1,3}(?:\.\d+)?)%$/.exec((element.getAttribute('data-8b-enter') || '').trim());
  return own && +own[1] <= 100 ? own[1] / 100 : 0.88;
};
let pending = [...document.querySelectorAll('[data-8b-motion]')].map(element => ({ element, y: 0, at: at(element) }));
let queued = false;
const check = () => {
  queued = false;
  pending = pending.filter(item => {
    if (item.y > scrollY + innerHeight * item.at) return true;
    item.element.classList.add('is-in');
    return false;
  });
};
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
kit.measure(() => { pending.forEach(item => { item.y = kit.box(item.element).y; }); queue(); });
addEventListener('scroll', queue, { passive: true });
})();

/* text splitting into lines / words for rise and fill */
(() => {
const kit = window.motionKit;
if (!kit.live) return;
const sheet = new CSSStyleSheet();
sheet.replaceSync('.line{display:block;overflow:clip;padding-block:.12em;margin-block:-.12em}.line:not(:last-child){margin-bottom:0}.line+.line{margin-top:-.24em}.line+.line>.line__in{text-indent:0}:where(h1,h2,h3,h4,h5,h6,p,div,blockquote,figcaption,dd,dt):where([data-8b-split="lines"]:has(>.line)){display:flow-root}.line__in{display:block}.kit-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}');
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
const sources = new WeakMap(), widths = new WeakMap();
const span = (className, text) => { const element = document.createElement('span'); element.className = className; if (text != null) element.textContent = text; return element; };
const split = element => {
  const mode = element.getAttribute('data-8b-split');
  if (sources.has(element)) element.innerHTML = sources.get(element); else sources.set(element, element.innerHTML);
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  let index = 0;
  for (const node of texts) {
    const fragment = document.createDocumentFragment();
    for (const piece of node.data.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { fragment.append(piece); continue; }
      const word = span('w');
      word.textContent = piece;
      if (mode === 'words') word.style.setProperty('--i', index++);
      fragment.append(word);
    }
    node.replaceWith(fragment);
  }
  if (mode === 'lines') {
    const lines = [];
    let top = null;
    for (const child of [...element.childNodes]) {
      const probe = child.nodeType === 1 ? child : null;
      const at = probe ? probe.getBoundingClientRect().top : top;
      if (probe && (top === null || Math.abs(at - top) > 2)) { lines.push([]); top = at; }
      if (!lines.length) lines.push([]);
      lines.at(-1).push(child);
    }
    lines.forEach((nodes, i) => {
      const line = span('line'), inner = span('line__in');
      line.style.setProperty('--i', i);
      nodes[0].before(line);
      inner.append(...nodes);
      line.append(inner);
    });
    index = lines.length;
    widths.set(element, element.clientWidth);
  }
  element.style.setProperty('--n', index);
};
const pending = [];
let busy = false;
const drain = () => {
  if (busy) return;
  const element = pending.shift();
  if (!element) return;
  busy = true;
  setTimeout(() => { try { split(element); } catch (error) { console.error('[motion-kit] split failed', error); } busy = false; drain(); }, 0);
};
const near = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  near.unobserve(entry.target);
  pending.push(entry.target);
  drain();
}), { rootMargin: '100% 0px 100% 0px' });
(document.fonts?.ready ?? Promise.resolve()).then(() => document.querySelectorAll('[data-8b-split]').forEach(element => near.observe(element)));
kit.measure(() => document.querySelectorAll('[data-8b-split="lines"]').forEach(element => {
  if (sources.has(element) && widths.get(element) !== element.clientWidth) { pending.push(element); drain(); }
}));
})();

/* pause infinite loops while off screen */
(() => {
if (!window.motionKit.live) return;
const sheet = new CSSStyleSheet();
sheet.replaceSync('[data-8b-off],[data-8b-off]::before,[data-8b-off]::after{animation-play-state:paused!important}');
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
const watch = new IntersectionObserver(entries => entries.forEach(entry => entry.target.toggleAttribute('data-8b-off', !entry.isIntersecting)));
const watched = new WeakSet();
const scan = () => document.getAnimations().forEach(animation => {
  const element = animation.effect?.target;
  if (!element || watched.has(element) || animation.effect.getTiming().iterations !== Infinity || animation.timeline !== document.timeline) return;
  watched.add(element);
  watch.observe(element);
});
scan();
addEventListener('load', scan);
document.addEventListener('animationstart', scan, true);
})();

/* scroll progress tracker */
(() => {
const kit = window.motionKit;
kit.track = () => {};
if (!kit.live) return;
const named = { top: 0, center: 0.5, bottom: 1 };
const point = text => text.trim().split(/\s+/).map(word => named[word] ?? parseFloat(word) / 100);
kit.track = (element, start, end, fn) => {
  const [s0, v0] = point(start), [s1, v1] = point(end);
  let queued = false;
  const run = () => {
    queued = false;
    const box = element.getBoundingClientRect(), vh = innerHeight;
    const d0 = box.top + box.height * s0 - vh * v0, d1 = box.top + box.height * s1 - vh * v1;
    fn(d1 === d0 ? (d0 <= 0 ? 1 : 0) : Math.min(1, Math.max(0, -d0 / (d1 - d0))));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
  kit.measure(run);
};
})();

/* ================= Scenes ================= */

/* kit-index: shelf index of service names that follows the card in view */
motionKit.scene('kit-index', () => {
  const section = document.getElementById('kit');
  if (!section) return;
  const list = section.querySelector('.kit-cards');
  const cards = [...list.querySelectorAll(':scope > li')];
  const nav = document.createElement('nav');
  nav.className = 'kit-index';
  nav.setAttribute('aria-label', section.dataset.indexLabel || '');
  const index = document.createElement('ol');
  index.className = 'kit-index__list';
  const marker = document.createElement('span');
  marker.className = 'kit-index__marker';
  marker.setAttribute('aria-hidden', 'true');
  index.append(marker);
  const links = cards.map(card => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'kit-index__link';
    link.href = `#${card.id}`;
    const full = document.createElement('span');
    full.className = 'kit-index__full';
    full.textContent = card.querySelector('.kit-card__title').textContent;
    const short = document.createElement('span');
    short.className = 'kit-index__short';
    short.textContent = card.dataset.short || full.textContent;
    link.append(full, short);
    item.append(link);
    index.append(item);
    return link;
  });
  nav.append(index);
  section.querySelector('.kit-grid').append(nav);
  let wide = true, stops = [], first = 0, last = 0, active = -1;
  motionKit.measure(() => {
    wide = matchMedia('(min-width: 761px)').matches;
    stops = links.map(link => wide ? link.parentElement.offsetTop : link.parentElement.offsetLeft);
    motionKit.set(marker, { width: wide ? '' : `${links[0].parentElement.offsetWidth}px` });
    const top = motionKit.box(list).y, centre = card => { const box = motionKit.box(card); return box.y + box.h / 2 - top; };
    first = centre(cards[0]);
    last = centre(cards[cards.length - 1]);
  });
  motionKit.track(list, 'top 50%', 'bottom 50%', progress => {
    const middle = progress * list.offsetHeight;
    const at = Math.min(1, Math.max(0, last > first ? (middle - first) / (last - first) : 0)) * (stops.length - 1);
    const from = Math.max(0, Math.min(stops.length - 2, Math.floor(at)));
    const position = stops[from] + ((stops[from + 1] ?? stops[from]) - stops[from]) * (at - from);
    motionKit.set(marker, { translate: wide ? `0 ${position}px` : `${position}px 0` });
    const current = Math.round(at);
    if (current !== active) {
      links.forEach((link, i) => link.classList.toggle('is-active', i === current));
      active = current;
    }
  });
});

/* packs-deal: product cards start in one pile */
motionKit.scene('packs-deal', () => {
  const grid = document.querySelector('#packs .packs-grid');
  if (!grid) return;
  const cards = [...grid.querySelectorAll(':scope > .pack')];
  motionKit.measure(() => cards.forEach(card => motionKit.set(card, {
    '--packs-translate-x': `${grid.offsetWidth / 2 - (card.offsetLeft + card.offsetWidth / 2)}px`,
    '--packs-translate-y': `${grid.offsetHeight / 2 - (card.offsetTop + card.offsetHeight / 2)}px`
  })));
});

/* care-track: pinned panels travel sideways, ticks swell */
motionKit.scene('care-track', () => {
  const section = document.getElementById('care');
  if (!section) return;
  const pin = section.querySelector('.care-pin');
  const track = section.querySelector('.care-track');
  const panels = [...track.querySelectorAll('.care-panel')];
  const ticks = panels.map(panel => panel.querySelector('.care-tick'));
  let distance = 0, run = 0, lefts = [];
  motionKit.measure(() => {
    const style = getComputedStyle(pin);
    distance = Math.max(0, track.scrollWidth - (pin.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)));
    run = Math.max(distance * 1.1, innerHeight * 0.5);
    motionKit.set(section, { '--care-distance': `${distance}px`, '--care-run': `${run}px` });
    lefts = panels.map(panel => motionKit.box(panel).x);
  });
  motionKit.track(section, 'top 100%', 'bottom 0%', () => {
    const progress = run ? Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run)) : 0;
    const travel = progress * distance;
    ticks.forEach((tick, i) => {
      const from = lefts[i] - innerWidth * 0.96, to = lefts[i] - innerWidth * 0.7;
      const at = distance > 0 ? Math.min(1, Math.max(0, (travel - from) / (to - from))) : Math.min(1, progress * 2 + 0.2 - i * 0.15);
      motionKit.set(tick, { '--care-tick': 1 - (1 - Math.max(0, at)) ** 3 });
    });
  });
});

/* testimonials: carousel arrows (home) and sector filter (testimonials page) */
(() => {
document.querySelectorAll('[data-carousel]').forEach(track => {
  const section = track.closest('section');
  const prev = section?.querySelector('[data-carousel-prev]');
  const next = section?.querySelector('[data-carousel-next]');
  if (!prev || !next) return;
  const step = () => {
    const card = track.querySelector('li');
    const gap = parseFloat(getComputedStyle(track).columnGap) || 20;
    return card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
  };
  const update = () => {
    prev.disabled = track.scrollLeft <= 4;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  };
  const go = dir => { track.scrollBy({ left: dir * step(), behavior: 'smooth' }); setTimeout(update, 450); };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  track.addEventListener('scrollend', update);
  track.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); next.click(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); prev.click(); }
  });
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
});

const list = document.querySelector('[data-filter-list]');
if (!list) return;
const chips = [...document.querySelectorAll('[data-filter]')];
const cards = [...list.querySelectorAll('[data-sector]')];
const count = document.querySelector('.reviews-count');
chips.forEach(chip => chip.addEventListener('click', () => {
  const filter = chip.dataset.filter;
  chips.forEach(other => other.setAttribute('aria-pressed', String(other === chip)));
  let shown = 0;
  cards.forEach(card => {
    const show = filter === 'all' || card.dataset.sector === filter;
    card.hidden = !show;
    if (show) shown++;
  });
  const label = count?.dataset.countLabel || 'testimonials';
  if (count) count.textContent = filter === 'all' ? `Showing all ${shown} ${label}` : `Showing ${shown} of ${cards.length} ${label}`;
}));
})();

/* projects page: photo viewer */
(() => {
const box = document.querySelector('.pj-lightbox');
if (!box) return;
const img = box.querySelector('.pj-lightbox__img');
const text = box.querySelector('.pj-lightbox__text');
const counter = box.querySelector('.pj-lightbox__count');
const openers = [...document.querySelectorAll('[data-lightbox]')];
let list = [], index = 0, opener = null;
const show = i => {
  index = (i + list.length) % list.length;
  const src = list[index].querySelector('img');
  img.src = src.currentSrc || src.src;
  img.alt = src.alt;
  text.textContent = src.alt;
  counter.textContent = `${index + 1} / ${list.length}`;
};
openers.forEach(btn => btn.addEventListener('click', () => {
  list = openers.filter(b => !b.closest('[hidden]'));
  opener = btn;
  show(list.indexOf(btn));
  box.showModal();
}));
box.addEventListener('click', e => {
  const act = e.target.closest('[data-lb]')?.dataset.lb;
  if (act === 'close' || e.target === box) box.close();
  else if (act === 'prev') show(index - 1);
  else if (act === 'next') show(index + 1);
});
box.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') show(index - 1);
  if (e.key === 'ArrowRight') show(index + 1);
});
box.addEventListener('close', () => opener?.focus());
})();
