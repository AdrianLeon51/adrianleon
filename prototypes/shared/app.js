// App shell: everything the visitor reads or operates is real DOM; the canvas (stage.js) is decoration.
import { PROJECTS, CLUSTERS, TAGS, byId, EDGES, related } from './projects.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const clamp01 = x => Math.min(1, Math.max(0, x));
const tagList = tags => tags.map(t => TAGS[t].toLowerCase()).join(', ');

export async function start(layout, { protoName = 'prototype' } = {}) {
  const root = document.documentElement, body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay = $('#projects'), intro = $('.intro'), chapters = $('.chapters'), list = $('#list');
  const baseTitle = document.title;

  /* ---------- build DOM from data ---------- */
  overlay.innerHTML = CLUSTERS.map(c => `
    <section class="cluster" aria-labelledby="h-${c.id}">
      <h2 class="cluster-label" id="h-${c.id}" data-cluster="${c.id}"><span class="cl-title">${esc(c.title)}</span><span class="cl-blurb">${esc(c.blurb)}</span></h2>
      <ul class="panes">${PROJECTS.filter(p => p.cluster === c.id).map(p => {
        const rel = related(p.id);
        return `<li><a class="pane" href="#/${p.id}" data-id="${p.id}" aria-describedby="rel-${p.id}">
          <span class="cap"><span class="cap-k">${esc(p.kicker)}</span><span class="cap-t">${esc(p.title)}</span></span></a>
          <span class="sr-only" id="rel-${p.id}">${rel.length ? 'Connected to ' + rel.map(r => `${byId[r.id].title} by ${tagList(r.tags)}`).join('; ') + '.' : 'No connections.'}</span></li>`;
      }).join('')}</ul>
    </section>`).join('');

  const stops = layout.stops;
  chapters.innerHTML = [{ id: 'top', title: 'Intro' }, ...CLUSTERS].map(c =>
    `<button class="chap" type="button" data-stop="${c.id}"><span class="chap-label">${esc(c.title)}</span><span class="chap-dot" aria-hidden="true"></span></button>`).join('');

  list.innerHTML = CLUSTERS.map(c => `
    <section class="l-cluster" aria-labelledby="l-${c.id}">
      <div class="l-head"><h2 id="l-${c.id}">${esc(c.title)}</h2><p>${esc(c.blurb)}</p></div>
      <ul class="l-grid">${PROJECTS.filter(p => p.cluster === c.id).map(p =>
        `<li><a class="l-card" href="#/${p.id}" data-id="${p.id}"><img src="${p.img}" alt="" loading="lazy"><span><small>${esc(p.kicker)}</small><b>${esc(p.title)}</b></span></a></li>`).join('')}</ul>
    </section>`).join('');

  const paneEls = new Map([...overlay.querySelectorAll('.pane')].map(a => [a.dataset.id, a]));
  const labelEls = new Map([...overlay.querySelectorAll('.cluster-label')].map(h => [h.dataset.cluster, h]));

  /* ---------- stage (WebGL). If it fails, the page is simply the List view ---------- */
  let stage = null;
  try {
    const { createStage } = await import('./stage.js');
    stage = await createStage({ canvas: $('#scene'), layout, projects: PROJECTS, edges: EDGES, reduced });
  } catch (err) {
    console.warn('WebGL stage unavailable, using list view.', err);
  }

  /* ---------- toggles ---------- */
  const btnList = $('#btn-list'), btnMotion = $('#btn-motion');
  let motionOn = !reduced;
  function setMotion(on) {
    motionOn = on; root.classList.toggle('paused', !on);
    btnMotion.setAttribute('aria-pressed', String(!on));
    stage?.setMotion(on);
  }
  btnMotion.addEventListener('click', () => setMotion(!motionOn));
  setMotion(motionOn);

  let listMode = false;
  function setList(on) {
    listMode = on; body.classList.toggle('is-list', on);
    btnList.setAttribute('aria-pressed', String(on));
    stage?.setSuspended(on);
    intro.inert = false; intro.style.opacity = '';
    scrollTo({ top: 0, behavior: 'auto' });
    onScroll();
  }
  btnList.addEventListener('click', () => setList(!listMode));
  if (!stage) {
    btnList.hidden = true; btnMotion.hidden = true; setList(true);
  }

  /* ---------- scroll -> camera progress ---------- */
  let progress = 0;
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  function onScroll() {
    if (listMode) return;
    progress = clamp01(scrollY / maxScroll());
    stage?.setProgress(progress);
    // chapter dots follow the nearest stop
    let cur = 'top', best = Infinity;
    for (const [id, p] of Object.entries(stops)) { const d = Math.abs(progress - p); if (d < best) { best = d; cur = id; } }
    if (progress < 0.07) cur = 'top';
    chapters.querySelectorAll('.chap').forEach(b => b.dataset.stop === cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  function goTo(id) {
    const top = (stops[id] ?? 0) * maxScroll();
    scrollTo({ top, behavior: motionOn ? 'smooth' : 'auto' });
  }
  chapters.addEventListener('click', e => { const b = e.target.closest('.chap'); if (b) goTo(b.dataset.stop); });
  $('#enter').addEventListener('click', () => { goTo('input'); overlay.focus({ preventScroll: true }); });
  $('.skip').addEventListener('click', () => { if (!listMode) goTo('input'); });
  $('.wordmark').addEventListener('click', e => { e.preventDefault(); if (listMode) setList(false); goTo('top'); });

  /* ---------- pointer / hover / focus ---------- */
  addEventListener('pointermove', e => stage?.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)), { passive: true });
  paneEls.forEach((el, id) => {
    el.addEventListener('pointerenter', () => stage?.setHover(id));
    el.addEventListener('pointerleave', () => stage?.setHover(null));
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { stage?.setFocus(id); } });
    el.addEventListener('blur', () => { stage?.setFocus(null); });
    el.addEventListener('click', e => { e.preventDefault(); openProject(id, { trigger: el }); });
  });
  list.addEventListener('click', e => { const a = e.target.closest('.l-card'); if (a) { e.preventDefault(); openProject(a.dataset.id, { trigger: a }); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open) stage?.setFocus(null); });

  /* ---------- per-frame DOM sync (labels follow the panes) ---------- */
  stage?.onFrame(f => {
    const env = f.env;
    body.classList.toggle('is-intro', env < 0.5);
    const introOp = 1 - clamp01(env * 1.6);
    intro.style.opacity = introOp.toFixed(3);
    intro.inert = introOp < 0.05;

    paneEls.forEach((el, id) => {
      const r = f.panes[id]; if (!r) return;
      let { x, y, w, h } = r; const minS = 48;
      if (w < minS) { x -= (minS - w) / 2; w = minS; }
      if (h < minS) { y -= (minS - h) / 2; h = minS; }
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      el.style.width = w.toFixed(1) + 'px'; el.style.height = h.toFixed(1) + 'px';
      const visible = r.front && env > 0.2;
      el.style.opacity = visible ? '1' : '0';
      el.style.pointerEvents = visible ? 'auto' : 'none';
      const wantCap = visible && (r.w > 190 || el.matches(':hover, :focus-visible'));
      if (wantCap !== el.classList.contains('cap-on')) el.classList.toggle('cap-on', wantCap);
    });
    CLUSTERS.forEach(c => {
      const el = labelEls.get(c.id), a = f.anchors[c.id]; if (!el || !a) return;
      const t = 1 - clamp01(Math.abs(f.p - stops[c.id]) / 0.2), near = t * t * (3 - 2 * t);
      el.style.opacity = (a.front ? near * env : 0).toFixed(3);
      const ly = Math.max(a.y, 132), lx = Math.min(Math.max(a.x, 200), innerWidth - 200);
      el.style.transform = `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,0) translate(-50%,-100%)`;
    });
  });

  /* ---------- detail view ---------- */
  const dlg = $('#detail'), dText = $('#d-text'), dMedia = $('#d-media'), dDots = $('#d-dots');
  let current = null, lastTrigger = null, io = null;

  function render(id) {
    const p = byId[id], i = PROJECTS.indexOf(p), n = PROJECTS.length;
    current = id;
    document.title = `${p.title} — Adrian Leon`;
    $('#d-count').textContent = `${i + 1} / ${n}`;
    dlg.dataset.prev = PROJECTS[(i - 1 + n) % n].id; dlg.dataset.next = PROJECTS[(i + 1) % n].id;
    const rel = related(id);
    dText.innerHTML = `
      <p class="d-kicker">${esc(p.kicker)}</p>
      <h2 class="d-title" id="d-title" tabindex="-1">${esc(p.title)}<span class="d-sub">${esc(p.sub)}</span></h2>
      <hr class="d-rule">
      <section class="d-sec" id="s-overview" aria-labelledby="h-ov">
        <h3 class="d-h" id="h-ov">Overview</h3><p class="d-desc">${esc(p.desc)}</p>
        ${p.link ? `<div class="d-cta"><a class="btn-primary" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.linkLabel)} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a></div>` : ''}
      </section>
      <section class="d-sec" id="s-details" aria-labelledby="h-de">
        <h3 class="d-h" id="h-de">Details</h3>
        <dl class="d-meta">${p.meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <ul class="chips" aria-label="Input methods">${p.controls.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      </section>
      <section class="d-sec" id="s-related" aria-labelledby="h-re">
        <h3 class="d-h" id="h-re">Connected projects</h3>
        ${rel.length ? `<ul class="d-rel">${rel.map(r => `<li><a href="#/${r.id}" data-rel="${r.id}"><b>${esc(byId[r.id].title)}</b><small>${esc(tagList(r.tags))}</small></a></li>`).join('')}</ul>`
                     : '<p class="d-none">This project stands on its own.</p>'}
      </section>`;
    dText.scrollTop = 0;
    dText.setAttribute('aria-label', `${p.title}: project details`);

    dMedia.innerHTML = `<figure class="d-fig"><img src="${esc(p.img)}" alt="${esc(p.alt || '')}">
      ${p.video ? `<button class="d-play" type="button" data-video="${esc(p.video)}"><span aria-hidden="true">▶</span> Play video<span class="sr-only">: ${esc(p.title)}</span></button>` : ''}</figure>`;

    // progress dots for the text column (decorative shortcuts; headings already give structure)
    const secs = ['s-overview', 's-details', 's-related'], names = ['Overview', 'Details', 'Connected projects'];
    dDots.innerHTML = secs.map((s, k) => `<button class="d-dot" type="button" data-s="${s}" aria-label="Go to ${names[k]}"><i></i></button>`).join('');
    io?.disconnect();
    io = new IntersectionObserver(es => {
      es.forEach(en => { if (en.isIntersecting) dDots.querySelectorAll('.d-dot').forEach(b => b.dataset.s === en.target.id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); });
    }, { root: dText.scrollHeight > dText.clientHeight + 4 ? dText : null, rootMargin: '-35% 0px -55% 0px' });
    secs.forEach(s => io.observe($('#' + s)));
    dDots.querySelector('.d-dot')?.setAttribute('aria-current', 'true');
  }

  function openProject(id, { trigger, push = true } = {}) {
    if (!byId[id]) return;
    const fresh = !dlg.open;
    if (fresh) {
      lastTrigger = trigger || document.activeElement;
      if (push && location.hash !== '#/' + id) history.pushState({ detail: 1 }, '', '#/' + id);
      dlg.showModal(); root.classList.add('modal-open');
      stage?.setFocus(id);
    } else if (location.hash !== '#/' + id) {
      history.replaceState(history.state, '', '#/' + id);
    }
    render(id);
    $('#d-title').focus({ preventScroll: true });
  }

  dlg.addEventListener('close', () => {
    root.classList.remove('modal-open'); document.title = baseTitle;
    stage?.setFocus(null);
    if (/^#\/[\w-]+$/.test(location.hash)) {
      if (history.state?.detail) history.back(); else history.replaceState(null, '', location.pathname + location.search);
    }
    current = null;
    const t = lastTrigger?.isConnected ? lastTrigger : null; lastTrigger = null;
    t?.focus({ preventScroll: true });
  });
  $('#d-close').addEventListener('click', () => dlg.close());
  $('#d-prev').addEventListener('click', () => openProject(dlg.dataset.prev));
  $('#d-next').addEventListener('click', () => openProject(dlg.dataset.next));
  dDots.addEventListener('click', e => { const b = e.target.closest('.d-dot'); if (b) { const el = $('#' + b.dataset.s); if (dText.scrollHeight > dText.clientHeight + 4) dText.scrollTo({ top: el.offsetTop - 24, behavior: motionOn ? 'smooth' : 'auto' }); else el.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto' }); } });
  dText.addEventListener('click', e => { const a = e.target.closest('a[data-rel]'); if (a) { e.preventDefault(); openProject(a.dataset.rel); } });
  dMedia.addEventListener('click', e => {
    const b = e.target.closest('.d-play'); if (!b) return;
    const p = byId[current];
    dMedia.innerHTML = `<figure class="d-fig"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.video)}?autoplay=1&rel=0" title="${esc(p.title)} video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></figure>`;
    $('iframe', dMedia).focus();
  });

  function route() {
    const m = location.hash.match(/^#\/([\w-]+)$/);
    if (m && byId[m[1]]) { if (current !== m[1]) openProject(m[1], { push: false }); }
    else if (dlg.open) dlg.close();
  }
  addEventListener('hashchange', route); addEventListener('popstate', route);

  onScroll();
  route();
  window.__proto = { name: protoName, stage };
}
