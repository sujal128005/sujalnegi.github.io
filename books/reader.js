// sujalnegi.tech/books: the reader. A book opens over the page, loads only the pages you look at,
// and remembers where you stopped. Any link with data-read="python" or data-read="dbms:484" opens it.
// Address: #read-python-12 (the 12th page of the PDF), so a page can be shared and Back closes the book.
(() => {
  'use strict';
  const SN = (window.SN = window.SN || {});
  if (!window.HTMLDialogElement) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PW = 504, PH = 720, CROP = { x: 36, w: 432, y: 12, h: 692 };       // the empty margins are hidden, so the text is bigger
  const once = (fn) => { let p; return () => (p = p || fn().catch((e) => { p = null; throw e; })); };
  const load = once(() => import('/books/pdfjs/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = '/books/pdfjs/pdf.worker.min.mjs'; return m; }));
  const info = once(() => fetch('/books/books.json?v=1').then((r) => { if (!r.ok) throw new Error(`books.json ${r.status}`); return r.json(); }));
  const store = {
    get: (s) => { try { return +localStorage.getItem(`book-${s}`) || 0; } catch (_) { return 0; } },
    set: (s, v) => { try { localStorage.setItem(`book-${s}`, v); } catch (_) { /* private mode */ } },
  };
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

  const dlg = document.createElement('dialog');
  dlg.className = 'rd'; dlg.setAttribute('aria-label', 'Book reader');
  dlg.innerHTML = `
    <div class="rd-top">
      <button type="button" class="rd-x" aria-label="Close book">${ic('M6 6l12 12M18 6L6 18')}</button>
      <button type="button" class="rd-toc-btn" aria-expanded="false" aria-label="Chapters">${ic('M4 6h16M4 12h16M4 18h10')}<span>Chapters</span></button>
      <p class="rd-name"></p>
      <button type="button" class="rd-snd"></button>
      <button type="button" class="rd-fs" aria-label="Full screen" title="Full screen (F)" hidden></button>
      <button type="button" class="rd-dl">${ic('M12 4v11M7 11l5 5 5-5M5 20h14')}Download</button>
    </div>
    <div class="rd-mid">
      <div class="rd-stage" tabindex="0" role="group" aria-label="Pages"><div class="rd-book"><div class="rd-slot rd-l"></div><div class="rd-slot rd-r"></div></div></div>
      <button type="button" class="rd-side rd-prev" aria-label="Previous page">${ic('M15 5l-7 7 7 7')}</button>
      <button type="button" class="rd-side rd-next" aria-label="Next page">${ic('M9 5l7 7-7 7')}</button>
      <div class="rd-lens" role="button" tabindex="0" aria-pressed="false" aria-label="Magnifying glass" title="Drag me onto the page">
        <i class="rd-handle"></i><canvas></canvas>${ic('M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.3 15.3L20 20M10.5 7.8v5.4M7.8 10.5h5.4')}
        <button type="button" class="rd-lens-x" tabindex="-1" aria-label="Put the magnifying glass away">${ic('M7 7l10 10M17 7L7 17')}</button>
      </div>
      <div class="rd-tools" role="toolbar" aria-label="Mark the page">
        <button type="button" data-tool="h" aria-pressed="false" aria-label="Highlighter" title="Highlighter">${ic('M9 14l-2 4h5l1.5-1.5M9 14l7.5-9.5 4 3.2L13.5 16.5zM4 21h16')}</button>
        <button type="button" data-tool="p" aria-pressed="false" aria-label="Pen" title="Pen">${ic('M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14 6.5l3.5 3.5')}</button>
        <button type="button" data-tool="e" aria-pressed="false" aria-label="Eraser" title="Eraser">${ic('M8.5 19.5L4 15l10-10.5 6 6-8.5 9zM9 10l6 6M8.5 19.5H20')}</button>
        <span class="rd-more" hidden><span class="rd-cols"></span><button type="button" class="rd-undo" aria-label="Undo" title="Undo">${ic('M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-4')}</button></span>
        <span class="rd-saved" role="status"></span>
      </div>
      <nav class="rd-toc" aria-label="Chapters"></nav>
      <div class="rd-ask" role="alertdialog" aria-labelledby="rd-ask-t" aria-describedby="rd-ask-p" hidden><div>
        <h3 id="rd-ask-t"></h3><p id="rd-ask-p" role="status"></p>
        <div class="rd-ask-b"><button type="button" class="rd-with">With my marks</button><button type="button" class="rd-plain"></button><button type="button" class="rd-no">Cancel</button></div>
      </div></div>
      <div class="rd-err" role="alert" hidden><p>The book didn’t load. Check your connection and try again.</p><button type="button" class="rd-retry">Try again</button></div>
    </div>
    <div class="rd-bot">
      <button type="button" class="rd-turn rd-prev2" aria-label="Previous page">${ic('M15 5l-7 7 7 7')}</button>
      <form class="rd-go"><input type="text" aria-label="Page number" autocomplete="off" enterkeyhint="go"><span></span></form>
      <span class="rd-chap"></span>
      <input type="range" min="1" value="1" aria-label="Move through the book">
      <button type="button" class="rd-mode"></button>
      <button type="button" class="rd-out" aria-label="Zoom out">${ic('M5 12h14')}</button>
      <button type="button" class="rd-zin" aria-label="Zoom in">${ic('M5 12h14M12 5v14')}</button>
      <button type="button" class="rd-turn rd-next2" aria-label="Next page">${ic('M9 5l7 7-7 7')}</button>
    </div>`;
  document.body.append(dlg);
  const $ = (s) => dlg.querySelector(s);
  const stage = $('.rd-stage'), book = $('.rd-book'), L = $('.rd-l'), R = $('.rd-r'), toc = $('.rd-toc'), range = $('input[type=range]'), num = $('.rd-go input'), err = $('.rd-err');

  let slug = '', meta = null, pdf = null, task = null, n = 1, two = false, pick = null, zoom = 1, pw = 0, small = false;
  let cache = new Map(), session = 0, pushed = false, busy = false, queued = null, flat = [], opener = null;

  // page 33 of the PDF is printed as page 1; the pages before it are i, ii, iii...
  const roman = (x) => [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, r]) => { while (x >= v) { s += r; x -= v; } return s; }, '');
  const label = (i) => (i <= meta.front ? roman(i) : String(i - meta.front));
  const clamp = (i) => Math.max(1, Math.min(meta.n, i));
  const left = (i) => (i % 2 ? i - 1 : i);                                  // a spread is (even, odd); the cover is alone
  const shown = () => (two ? [left(n), left(n) + 1] : [n]).filter((i) => i >= 1 && i <= meta.n);

  // ---- marks: kept in this browser, as points on the page. { page: [{ t: 'h' or 'p', c: colour, d: [x, y, x, y...] }] } ----
  const COLORS = { h: ['#ffe14d', '#8df0a0', '#ff9ecb', '#8fd3ff'], p: ['#d92d20', '#1d4ed8', '#111111', '#12803c'] }, WIDTH = { h: 13, p: 1.8 };
  const NS = 'http://www.w3.org/2000/svg';
  let marks = {}, tool = '', color = { h: COLORS.h[0], p: COLORS.p[0] }, undo = [], stroke = null;
  const readMarks = (s) => { try { return JSON.parse(localStorage.getItem(`marks-${s}`)) || {}; } catch (_) { return {}; } };
  const inkLayers = (i) => ['h', 'p'].map((k) => {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${PW} ${PH}`); s.setAttribute('class', `rd-ink ${k}`); s.setAttribute('aria-hidden', 'true'); s.dataset.page = i; return s;
  });
  // a smooth line through the points, as move / line / curve steps (used on screen, in the glass and in the PDF)
  const steps = (d) => {
    const out = [['M', d[0], d[1]]];
    if (d.length < 6) { out.push(['L', d[d.length - 2] + (d.length < 4 ? .01 : 0), d[d.length - 1]]); return out; }
    let x = d[0], y = d[1];
    for (let i = 2; i < d.length - 2; i += 2) {
      const cx = d[i], cy = d[i + 1], last = i === d.length - 4, ex = last ? d[i + 2] : (cx + d[i + 2]) / 2, ey = last ? d[i + 3] : (cy + d[i + 3]) / 2;
      out.push(['C', x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3, ex + (cx - ex) * 2 / 3, ey + (cy - ey) * 2 / 3, ex, ey]); x = ex; y = ey;
    }
    return out;
  };
  const pathOf = (m) => steps(m.d).map(([c, ...v]) => c + v.map((x) => +x.toFixed(2)).join(' ')).join('');
  const inkDraw = (e) => {
    const list = (marks[e.i] || []).concat(stroke && stroke.i === e.i && stroke.m ? [stroke.m] : []);
    e.ink.forEach((svg, k) => svg.replaceChildren(...list.filter((m) => (m.t === 'h') === !k).map((m) => {
      const q = document.createElementNS(NS, 'path'); q.setAttribute('d', pathOf(m)); q.setAttribute('stroke', m.c); q.setAttribute('stroke-width', WIDTH[m.t]); return q;
    })));
  };

  const inkPaint = (c, i, x, y, k) => {                                      // the same marks, on a canvas
    if (!marks[i]) return;
    c.save(); c.translate(x, y); c.scale(k, k); c.lineCap = c.lineJoin = 'round';
    ['h', 'p'].forEach((t) => marks[i].forEach((m) => { if (m.t !== t) return; c.globalCompositeOperation = t === 'h' ? 'multiply' : 'source-over'; c.strokeStyle = m.c; c.lineWidth = WIDTH[t]; c.stroke(new Path2D(pathOf(m))); }));
    c.restore();
  };

  // ---- pages ----
  const coverK = () => Math.min(pw / PW, zoom * (stage.clientHeight - 28) / PH);
  const place = (e) => {
    const cover = e.i === 1, crop = !meta.wide.includes(e.i), k = cover ? coverK() : crop ? pw / CROP.w : pw / PW, s = e.inner.style;
    e.k = k;
    s.width = `${PW * k}px`; s.height = `${PH * k}px`;
    s.left = cover ? `${two ? 0 : (pw - PW * k) / 2}px` : crop ? `${-CROP.x * k}px` : '0px';
    s.top = cover ? '0px' : crop ? `${-CROP.y * k}px` : `${(CROP.h * pw / CROP.w - PH * k) / 2}px`;
    s.setProperty('--total-scale-factor', k);
  };
  const entry = (i) => {
    let e = cache.get(i);
    if (e) { cache.delete(i); cache.set(i, e); return e; }
    const el = document.createElement('div'), inner = document.createElement('div');
    el.className = `rd-page wait ${i === 1 ? 'front' : i % 2 ? 'odd' : 'even'}`; inner.className = 'rd-in'; el.append(inner);
    if (i === 1) { const im = new Image(); im.src = `/books/img/${slug}-cover.webp`; im.alt = ''; inner.append(im); el.classList.remove('wait'); }
    e = { i, el, inner, at: 0, job: null, jobAt: 0, ink: inkLayers(i) }; inner.append(...e.ink); cache.set(i, e); place(e); inkDraw(e);
    for (const [k, o] of cache) { if (cache.size <= (small ? 6 : 10)) break; if (!o.el.isConnected && k !== i) cache.delete(k); }
    return e;
  };
  const draw = async (e, want, ses) => {
    const stale = () => ses !== session || want !== pw;
    const lib = await load(), page = await pdf.getPage(e.i);
    if (stale()) return;
    // draw more pixels than the screen needs, so text stays crisp (with a ceiling, to be kind to memory)
    const dpr = window.devicePixelRatio || 1, d = small ? Math.min(3.5, dpr * 2, Math.max(2.5, dpr * 1.25)) : dpr < 2 ? dpr * 2 : dpr * 1.25;
    const vp = page.getViewport({ scale: Math.min(e.k * d, Math.sqrt((small ? 7e6 : 9e6) / (PW * PH))) });
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await page.render({ canvas: cv, viewport: vp }).promise;
    if (stale()) return;
    const text = document.createElement('div'); text.className = 'textLayer';
    e.inner.replaceChildren(cv, text, ...e.ink); e.el.classList.remove('wait'); e.at = want;
    const base = page.getViewport({ scale: e.k });
    page.getTextContent().then((t) => new lib.TextLayer({ textContentSource: t, container: text, viewport: base }).render()).catch(() => {});
    page.getAnnotations().then((as) => {                                      // links inside the book
      if (e.at !== want || stale()) return;
      as.forEach((a) => {
        if (a.subtype !== 'Link' || !(a.dest || a.url)) return;
        const [x1, y1, x2, y2] = a.rect, b = document.createElement('a');
        b.className = 'rd-link'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
        b.style.cssText = `left:${x1 / PW * 100}%;top:${(PH - y2) / PH * 100}%;width:${(x2 - x1) / PW * 100}%;height:${(y2 - y1) / PH * 100}%`;
        if (a.url) { b.href = a.url; b.target = '_blank'; b.rel = 'noopener'; }
        else b.onclick = async () => { const to = typeof a.dest === 'string' ? await pdf.getDestination(a.dest) : a.dest; if (to) go((await pdf.getPageIndex(to[0])) + 1); };
        e.inner.append(b);
      });
    }).catch(() => {});
  };
  const render = (i) => {
    const e = entry(i);
    if (!pdf || e.at === pw) return Promise.resolve();
    if (e.job && e.jobAt === pw) return e.job;
    const want = pw, ses = session;
    e.jobAt = want;
    e.job = draw(e, want, ses)
      .catch((x) => { if (ses === session && want === pw && shown().includes(i)) fail(x); })
      .finally(() => { if (e.jobAt === want) e.job = null; });
    return e.job;
  };
  const ahead = async () => {                                                // get the next pages ready, then the previous ones
    const at = n, ses = session, v = shown(), a = v[0], z = v[v.length - 1];
    await Promise.all(v.map(render));
    for (const i of two ? [z + 1, z + 2, a - 1, a - 2, z + 3, z + 4] : [z + 1, z + 2, a - 1]) {
      if (at !== n || ses !== session || !meta) return;
      if (i >= 1 && i <= meta.n) await render(i);
    }
  };
  const fail = (x) => { console.error(x); err.hidden = false; };

  // ---- layout ----
  const shift = () => {
    const a = left(n);
    book.classList.toggle('cover', n === 1);
    book.style.height = `${Math.round(n === 1 ? PH * coverK() : pw * CROP.h / CROP.w)}px`;
    book.style.transform = two && a < 1 ? `translateX(${-PW * coverK() / 2}px)` : two && a + 1 > meta.n ? 'translateX(25%)' : '';
  };
  const put = () => {
    const a = two ? left(n) : 0, b = two ? a + 1 : n;
    L.replaceChildren(...(a >= 1 ? [entry(a).el] : [])); R.replaceChildren(...(b <= meta.n ? [entry(b).el] : [])); shift();
  };
  const layout = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    small = innerWidth <= 820;
    two = !small && (pick === null ? W >= 1000 && W > H * 1.25 : pick === 2);
    if (two) pw = Math.min((W - 130) / 2, 760) * zoom;                        // fills the width; scroll down for the rest of the page
    else pw = (small ? Math.min(W, 720) : Math.min(W - 130, 760)) * zoom;
    pw = Math.round(pw);
    book.className = `rd-book ${two ? 'two' : 'one-up'}`;
    book.style.width = `${two ? pw * 2 : pw}px`;
    cache.forEach(place); put(); ui(); ahead();
    $('.rd-mode').textContent = two ? 'One page' : 'Two pages';
    $('.rd-out').disabled = zoom <= .6; $('.rd-zin').disabled = zoom >= 2.4;
  };
  const chapter = (i) => { let c = null; for (const x of flat) { if (x.p > i) break; c = x; } return c; };
  const ui = () => {
    const v = shown(), z = v[v.length - 1], c = chapter(z);
    if (document.activeElement !== num) num.value = label(n);
    $('.rd-go span').textContent = `of ${meta.n - meta.front}`;
    range.value = n; range.setAttribute('aria-valuetext', `Page ${label(n)}`);
    $('.rd-chap').textContent = c ? c.t : '';
    toc.querySelectorAll('button').forEach((b) => b.classList.toggle('on', !!c && +b.dataset.p === c.p));
    dlg.querySelectorAll('.rd-prev, .rd-prev2').forEach((b) => { b.disabled = v[0] <= 1; });
    dlg.querySelectorAll('.rd-next, .rd-next2').forEach((b) => { b.disabled = z >= meta.n; });
  };

  // ---- turning ----
  const save = () => { store.set(slug, n); history.replaceState(history.state, '', `#read-${slug}-${n}`); };
  const flip = async (a, b, dir) => {                                         // one sheet turns over the spine
    const f = document.createElement('div'), front = document.createElement('div'), back = document.createElement('div');
    f.className = 'rd-flip'; f.append(front, back);
    const el = (i) => (i >= 1 && i <= meta.n ? [entry(i).el] : []);
    if (dir > 0) { f.style.left = '50%'; f.style.transformOrigin = '0 50%'; front.append(...el(a + 1)); back.append(...el(b)); R.replaceChildren(...el(b + 1)); }
    else { f.style.left = 0; f.style.transformOrigin = '100% 50%'; front.append(...el(a)); back.append(...el(b + 1)); L.replaceChildren(...el(b)); }
    book.append(f); shift();
    const anim = f.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-180 * dir}deg)` }], { duration: 700, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
    await Promise.race([anim.finished.catch(() => {}), new Promise((r) => setTimeout(r, 900))]);   // a hidden tab never finishes animations
    if (meta) put();
    f.remove();
  };
  // the picture on one side of the turning sheet (0 = plain paper)
  const face = (i, ph) => {
    const d = Math.min(2, window.devicePixelRatio || 1, 4000 / ph), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.round(pw * d); c.height = Math.round(ph * d); x.scale(d, d); x.imageSmoothingQuality = 'high';
    if (i !== 1) { x.fillStyle = i ? '#fff' : '#f6f4ee'; x.fillRect(0, 0, pw, ph); }
    if (!i || i > meta.n) return c;
    const e = entry(i), im = e.inner.querySelector('canvas, img'), l = parseFloat(e.inner.style.left), t = parseFloat(e.inner.style.top);
    if (im && (im.tagName !== 'IMG' || im.complete)) x.drawImage(im, l, t, PW * e.k, PH * e.k);
    inkPaint(x, i, l, t, e.k);
    if (two && i !== 1) {                                                     // the dip near the spine, as on the page itself
      const s = i % 2, g = x.createLinearGradient(s ? 0 : pw, 0, s ? pw * .07 : pw * .93, 0); g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, pw, ph);
    }
    return c;
  };
  const turn = async (from, to, dir) => {                                     // a real sheet of paper, see turn.js; false if this browser can't
    if (!SN.turnPage) return false;
    const a = left(from), b = left(to), ph = Math.round(pw * CROP.h / CROP.w), host = $('.rd-mid');
    const front = face(two ? (dir > 0 ? a + 1 : a) : dir > 0 ? from : 0, ph), back = face(two ? (dir > 0 ? b : b + 1) : dir > 0 ? 0 : to, ph);
    const job = SN.turnPage({
      host, front, back, dir, fast: () => queued !== null,
      place: () => { const m = host.getBoundingClientRect(), k = book.getBoundingClientRect(); return { x: k.left - m.left + (two ? pw : 0), y: k.top - m.top, w: pw, h: ph }; },
      under: () => {
        const el = (i) => (i >= 1 && i <= meta.n ? [entry(i).el] : []);
        if (!two) { if (dir > 0) put(); return; }
        if (dir > 0) R.replaceChildren(...el(b + 1)); else L.replaceChildren(...el(b));
        shift();
      },
    });
    if (!job) return false;
    const done = await job;
    if (meta) put();
    done();
    return true;
  };
  const go = async (to) => {
    if (!meta) return;
    if (busy) { queued = to; return; }                                        // a fast second click turns next, it is not lost
    to = clamp(to);
    const from = n, dir = to > from ? 1 : -1, ses = session;
    if (to === from) { ui(); return; }
    n = to; save(); ui();
    if (two && left(to) === left(from)) return;
    busy = true;
    try {
      await Promise.race([Promise.all(shown().map(render)), new Promise((r) => setTimeout(r, 260))]);
      if (ses !== session) return;
      stage.scrollTo({ top: 0, behavior: 'auto' });
      if (reduce) put();
      else if (await turn(from, to, dir)) { /* turned */ }
      else if (two) await flip(left(from), left(to), dir);
      else { put(); R.animate([{ transform: `translateX(${dir * 46}px)`, opacity: .25 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.7,.1,1)' }); }
    } finally { busy = false; }
    if (ses !== session || !meta) return;
    if (queued !== null) { const q = queued; queued = null; go(q); } else ahead();
  };
  const next = () => { if (!meta) return; const v = shown(); if (v[v.length - 1] < meta.n) go(v[v.length - 1] + 1); };
  const prev = () => { if (!meta) return; const v = shown(); if (v[0] > 1) go(two ? Math.max(1, v[0] - 2) : v[0] - 1); };

  // ---- open and close ----
  const fly = (src) => {                                                     // the cover you clicked flies in and becomes the book
    const page = R.firstChild || L.firstChild;
    if (!src || !page || reduce) return;
    const r = src.getBoundingClientRect(), t = (n === 1 ? page.firstChild : page).getBoundingClientRect();
    if (!r.width || !t.width) return;
    const im = new Image(); im.src = `/books/img/${slug}-cover.webp`; im.alt = ''; im.className = 'rd-fly';
    im.style.cssText = `left:${t.left}px;top:${t.top}px;width:${t.width}px;height:${t.height}px`;
    dlg.append(im); book.style.opacity = 0;
    im.animate([{ transform: `translate(${r.left - t.left}px,${r.top - t.top}px) scale(${r.width / t.width},${r.height / t.height})` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3,.8,.2,1)' });
    setTimeout(() => { book.style.opacity = ''; im.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }); }, 610);
    setTimeout(() => im.remove(), 880);
  };
  const reset = () => { session++; cache.forEach((e) => e.el.remove()); cache = new Map(); if (task) task.destroy().catch(() => {}); task = null; pdf = null; busy = false; queued = null; };
  const show = () => { if (!dlg.open) { dlg.classList.remove('still'); dlg.showModal(); document.documentElement.classList.add('rd-lock'); stage.focus({ preventScroll: true }); } };
  const start = async (s, page, src) => {
    reset(); err.hidden = true;
    const ses = session;
    load().catch(() => {});
    let all;
    try { all = await info(); } catch (x) { if (ses === session) { show(); fail(x); } return; }
    if (ses !== session || !all[s]) return;
    slug = s; marks = readMarks(s); undo = []; stroke = null; pick2(''); ask.hidden = true; meta = all[s]; n = clamp(page || store.get(s) || 1); zoom = 1;
    flat = meta.parts.flatMap(([, cs]) => cs.map(([k, t, p]) => ({ k, t, p })));
    dlg.style.setProperty('--acc', meta.color);
    $('.rd-name').textContent = meta.title; range.max = meta.n;
    $('.rd-dl').title = `PDF, ${meta.mb} MB`;
    toc.replaceChildren(...meta.parts.flatMap(([name, cs]) => {
      const h = document.createElement('h3'); h.textContent = name;
      return [h, ...cs.map(([k, t, p]) => { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; b.dataset.p = p; i.textContent = k; b.append(i, t); return b; })];
    }));
    show(); book.style.transition = 'none'; layout(); fly(src); save();
    requestAnimationFrame(() => { book.style.transition = ''; });
    try {
      const lib = await load();
      if (ses !== session) return;
      task = lib.getDocument({ url: `/books/${meta.pdf}?v=${meta.v}`, disableAutoFetch: true, disableStream: true, rangeChunkSize: 131072 });
      const doc = await task.promise;
      if (ses !== session) return;
      pdf = doc; ahead();
    } catch (x) { if (ses === session) fail(x); }
  };
  const menu = (on) => {
    toc.classList.toggle('on', on); $('.rd-toc-btn').setAttribute('aria-expanded', on);
    if (on) { const c = toc.querySelector('.on'); if (c) toc.scrollTop = c.offsetTop - toc.clientHeight / 2; }
  };
  // "Read online" becomes "Continue reading" once you have started
  const names = () => document.querySelectorAll('[data-continue]').forEach((b) => { b.textContent = store.get(b.dataset.read) > 1 ? 'Continue reading' : 'Read online'; });
  const hide = () => {
    if (!dlg.open) { session++; return; }
    menu(false); lensOff(); pick2(''); ask.hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); dlg.close(); document.documentElement.classList.remove('rd-lock'); reset(); meta = null; names();
    L.replaceChildren(); R.replaceChildren(); if (opener) opener.focus({ preventScroll: true });
  };
  const close = () => { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', location.pathname); hide(); };
  SN.openBook = (spec, src, from) => {
    const [s, p] = spec.split(':'); opener = from || null;
    history.pushState(null, '', `#read-${s}-${p || store.get(s) || 1}`); pushed = true; start(s, +p, src);
  };
  const sync = () => {
    const m = location.hash.match(/^#read-([a-z]+)(?:-(\d+))?$/);
    if (!m) { pushed = false; hide(); } else if (!dlg.open || m[1] !== slug) start(m[1], +m[2]); else if (+m[2]) go(+m[2]);
  };
  window.addEventListener('popstate', sync);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-read]');
    if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); SN.openBook(a.dataset.read, document.querySelector(`[data-cover="${a.dataset.read.split(':')[0]}"]`), a);
  });
  names();

  // ---- the magnifying glass: rests in the corner; drag it (or tap it) and it shows that spot at twice the size ----
  const lens = $('.rd-lens'), lcv = $('.rd-lens canvas'), mid = $('.rd-mid'), MAG = 2;
  let lensOn = false, lx = 0, ly = 0, grab = null, hi = new Map();
  const sharp = (e) => {                                                     // a sharper copy of the page, only for the glass
    const had = hi.get(e.i);
    if (had && had.pw === pw && had.ses === session) return had.cv;
    const h = { pw, ses: session, cv: null }; hi.set(e.i, h);
    for (const k of hi.keys()) if (!shown().includes(k)) hi.delete(k);
    (async () => {
      const page = await pdf.getPage(e.i), vp = page.getViewport({ scale: Math.min(e.k * MAG * (window.devicePixelRatio || 1), 3200 / PH) }), cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      await page.render({ canvas: cv, viewport: vp }).promise; h.cv = cv;
    })().catch(() => {});
    return null;
  };
  const look = () => {
    if (!lensOn) return;
    requestAnimationFrame(look);
    if (!meta) return;
    const d = window.devicePixelRatio || 1, s = lcv.clientWidth, c = lcv.getContext('2d'), px = Math.round(s * d);
    if (lcv.width !== px) { lcv.width = px; lcv.height = px; }
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#0b0d14'; c.fillRect(0, 0, s, s); c.imageSmoothingQuality = 'high';
    const m = mid.getBoundingClientRect(), cx = m.left + lx, cy = m.top + ly;
    for (const i of shown()) {
      const e = cache.get(i);
      if (!e || !e.el.isConnected || e.el.closest('.rd-flip')) continue;
      const src = (!busy && pdf && e.at === pw && sharp(e)) || e.inner.querySelector('canvas, img');
      if (!src || (src.tagName === 'IMG' && !src.complete)) continue;
      const b = e.inner.getBoundingClientRect();
      const ox = s / 2 + (b.left - cx) * MAG, oy = s / 2 + (b.top - cy) * MAG;
      c.drawImage(src, ox, oy, b.width * MAG, b.height * MAG);
      inkPaint(c, i, ox, oy, b.width * MAG / PW);
    }
  };
  const lensAt = (x, y) => { lx = Math.max(0, Math.min(mid.clientWidth, x)); ly = Math.max(0, Math.min(mid.clientHeight, y)); lens.style.left = `${lx}px`; lens.style.top = `${ly}px`; };
  const lensGo = (x, y) => { if (!lensOn) { lensOn = true; lens.classList.add('on'); lens.setAttribute('aria-pressed', 'true'); requestAnimationFrame(look); } lensAt(x, y); };
  const lensOff = () => { lensOn = false; grab = null; hi = new Map(); lens.classList.remove('on', 'drag'); lens.setAttribute('aria-pressed', 'false'); lens.style.left = lens.style.top = ''; };
  lens.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.rd-lens-x')) return;
    e.preventDefault(); lens.focus({ preventScroll: true }); lens.setPointerCapture(e.pointerId);
    grab = { x: e.clientX, y: e.clientY, lx, ly, was: lensOn, moved: false };
  });
  lens.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.moved && Math.hypot(dx, dy) < 5) return;
    if (!grab.moved) {
      grab.moved = true; lens.classList.add('drag');
      if (!grab.was) {                                                       // picked up by its handle, so your finger never covers the glass
        const m = mid.getBoundingClientRect(), off = e.pointerType === 'mouse' ? 0 : small ? 78 : 100;
        grab.lx = grab.x - m.left - off; grab.ly = grab.y - m.top - off;
      }
    }
    lensGo(grab.lx + dx, grab.ly + dy);
  });
  lens.addEventListener('pointerup', () => { if (grab && !grab.moved && !grab.was) lensGo(mid.clientWidth / 2, mid.clientHeight * .4); grab = null; lens.classList.remove('drag'); });
  lens.addEventListener('pointercancel', () => { grab = null; lens.classList.remove('drag'); });
  $('.rd-lens-x').onclick = lensOff;
  lens.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (e.target !== lens) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (lensOn) lensOff(); else lensGo(mid.clientWidth / 2, mid.clientHeight * .4); }
    else if (step && lensOn) { e.preventDefault(); e.stopPropagation(); lensAt(lx + step[0], ly + step[1]); }
  });

  // ---- highlighter, pen, eraser ----
  const tools = $('.rd-tools'), more = $('.rd-more'), cols = $('.rd-cols'), saved = $('.rd-saved');
  const pick2 = (k) => {
    tool = k; stage.classList.toggle('marking', !!k); stage.dataset.tool = k;
    tools.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === k));
    more.hidden = !k; $('.rd-undo').disabled = !undo.length; saved.textContent = '';
    cols.replaceChildren(...(COLORS[k] || []).map((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('aria-label', (k === 'h' ? ['Yellow', 'Green', 'Pink', 'Blue'] : ['Red', 'Blue', 'Black', 'Green'])[i]); b.setAttribute('aria-pressed', color[k] === c);
      b.onclick = () => { color[k] = c; pick2(k); cols.children[i].focus(); }; return b;
    }));
  };
  const keep = (i, before) => {                                              // save after every change
    if (before) undo.push([i, before]); if (undo.length > 100) undo.shift();
    if (marks[i] && !marks[i].length) delete marks[i];
    $('.rd-undo').disabled = !undo.length;
    try { localStorage.setItem(`marks-${slug}`, JSON.stringify(marks)); saved.textContent = 'Saved on this device'; clearTimeout(keep.t); keep.t = setTimeout(() => { saved.textContent = ''; }, 2500); } catch (_) { clearTimeout(keep.t); saved.textContent = 'Not saved: this browser’s storage is full or off'; }
  };
  const spot = (e, ev) => { const b = e.inner.getBoundingClientRect(), k = PW / b.width, f = (v, m) => Math.round(Math.max(0, Math.min(m, v)) * 10) / 10; return [f((ev.clientX - b.left) * k, PW), f((ev.clientY - b.top) * k, PH)]; };
  const near = (m, x, y) => {                                                // is the eraser touching this mark?
    const d = m.d, lim = WIDTH[m.t] / 2 + 5;
    for (let i = 0; i < d.length; i += 2) {
      const j = i + 2 < d.length ? i + 2 : i, vx = d[j] - d[i], vy = d[j + 1] - d[i + 1], l = vx * vx + vy * vy, u = l ? Math.max(0, Math.min(1, ((x - d[i]) * vx + (y - d[i + 1]) * vy) / l)) : 0;
      if (Math.hypot(x - d[i] - u * vx, y - d[i + 1] - u * vy) < lim) return true;
    }
    return false;
  };
  const rub = (e, ev) => { const [x, y] = spot(e, ev), was = marks[e.i] || [], now = was.filter((m) => !near(m, x, y)); if (now.length !== was.length) { marks[e.i] = now; inkDraw(e); } };
  stage.addEventListener('pointerdown', (ev) => {
    const svg = tool && ev.target.closest('.rd-ink');
    if (!svg || ev.button || busy || stroke || !meta) return;
    const e = cache.get(+svg.dataset.page); if (!e) return;
    ev.preventDefault(); stage.setPointerCapture(ev.pointerId);
    stroke = { i: e.i, e, id: ev.pointerId, before: (marks[e.i] || []).slice(), m: null, pts: spot(e, ev) };
    if (tool === 'e') rub(e, ev); else { stroke.m = { t: tool, c: color[tool], d: stroke.pts.slice() }; inkDraw(e); }
  });
  stage.addEventListener('pointermove', (ev) => {
    if (!stroke || ev.pointerId !== stroke.id) return;
    const { e, m, pts } = stroke, evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
    (evs.length ? evs : [ev]).forEach((v) => {
      if (!m) { rub(e, v); return; }
      const [x, y] = spot(e, v); if (Math.hypot(x - pts[pts.length - 2], y - pts[pts.length - 1]) >= .8) pts.push(x, y);
    });
    if (!m) return;
    const x = pts[pts.length - 2], flatLine = m.t === 'h' && Math.abs(x - pts[0]) > 12 && pts.every((v, i) => !(i % 2) || Math.abs(v - pts[1]) < 11);
    m.d = flatLine ? [pts[0], pts[1], x, pts[1]] : pts.slice();               // a highlight along a line of text stays straight
    inkDraw(e);
  });
  const lift = (ev, drop) => {
    if (!stroke || ev.pointerId !== stroke.id) return;
    const { e, i, m, before } = stroke; stroke = null;
    if (drop) { if (before.length) marks[i] = before; else delete marks[i]; } else if (m) (marks[i] = marks[i] || []).push(m);
    if (!drop && (m || (marks[i] || []).length !== before.length)) keep(i, before);
    inkDraw(e);
  };
  stage.addEventListener('pointerup', (ev) => lift(ev, false));
  stage.addEventListener('pointercancel', (ev) => lift(ev, true));            // two fingers: that was a pinch, not a mark
  tools.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tool]'); if (b && meta) pick2(tool === b.dataset.tool ? '' : b.dataset.tool); });
  $('.rd-undo').onclick = () => {
    const u = undo.pop(); if (!u) return;
    marks[u[0]] = u[1]; keep(u[0]); const e = cache.get(u[0]); if (e) inkDraw(e);
    if (!shown().includes(u[0])) go(u[0]);
  };

  // ---- download: always ask once; offer the marks only if there are some ----
  const ask = $('.rd-ask'), askP = $('#rd-ask-p'), withB = $('.rd-with'), plainB = $('.rd-plain');
  const saveAs = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; dlg.append(a); a.click(); a.remove(); };
  const askOff = () => { ask.hidden = true; $('.rd-dl').focus(); };
  $('.rd-dl').onclick = () => {
    if (!meta) return;
    const k = Object.keys(marks).length;
    $('#rd-ask-t').textContent = k ? 'Download with your marks?' : 'Download this book?';
    askP.textContent = k ? `You have marked ${k} ${k === 1 ? 'page' : 'pages'}. You can keep your marks in the PDF or get a clean copy.` : `${meta.title}, PDF, ${meta.mb} MB.`;
    withB.hidden = !k; plainB.textContent = k ? 'Without marks' : 'Download'; plainB.classList.toggle('main', !k); withB.disabled = plainB.disabled = false;
    menu(false); ask.hidden = false; (k ? withB : plainB).focus();
  };
  $('.rd-no').onclick = askOff;
  ask.addEventListener('keydown', (e) => {                                   // keep Tab inside the question
    e.stopPropagation(); if (e.key !== 'Tab') return;
    const b = [...ask.querySelectorAll('button')].filter((x) => !x.hidden && !x.disabled), i = b.indexOf(document.activeElement);
    e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
  });
  plainB.onclick = () => { saveAs(`/books/${meta.pdf}?v=${meta.v}`, meta.pdf); askOff(); };
  const withMarks = async (m, all) => {
    const [lib, bytes] = await Promise.all([import('/books/pdfjs/pdf-lib.esm.min.js'), fetch(`/books/${m.pdf}?v=${m.v}`).then((x) => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); })]);
    const doc = await lib.PDFDocument.load(bytes, { updateMetadata: false }), pages = doc.getPages();
    for (const [i, list] of Object.entries(all)) {
      const pg = pages[i - 1]; if (!pg) continue;
      const mul = pg.node.newExtGState('Mark', doc.context.obj({ Type: 'ExtGState', BM: 'Multiply' })), ops = [];
      list.slice().sort((a, b) => (a.t === b.t ? 0 : a.t === 'h' ? -1 : 1)).forEach((k) => {
        const [R1, G1, B1] = [1, 3, 5].map((j) => parseInt(k.c.slice(j, j + 2), 16) / 255);
        ops.push(lib.pushGraphicsState(), ...(k.t === 'h' ? [lib.setGraphicsState(mul)] : []), lib.setStrokingRgbColor(R1, G1, B1), lib.setLineWidth(WIDTH[k.t]), lib.setLineCap(1), lib.setLineJoin(1));
        steps(k.d).forEach(([c, ...v]) => { const q = v.map((x, j) => (j % 2 ? PH - x : x)); ops.push((c === 'M' ? lib.moveTo : c === 'L' ? lib.lineTo : lib.appendBezierCurve)(...q)); });
        ops.push(lib.stroke(), lib.popGraphicsState());
      });
      pg.pushOperators(...ops);
    }
    return new Blob([await doc.save({ objectsPerTick: 400, updateFieldAppearances: false })], { type: 'application/pdf' });
  };
  withB.onclick = async () => {
    const m = meta, ses = session; withB.disabled = plainB.disabled = true; $('.rd-no').focus(); askP.textContent = 'Adding your marks to the PDF. This can take a few seconds.';
    try {
      const blob = await withMarks(m, marks);
      if (ses !== session || ask.hidden) return;                             // closed or cancelled meanwhile
      const url = URL.createObjectURL(blob); saveAs(url, m.pdf.replace('.pdf', '-with-my-marks.pdf')); setTimeout(() => URL.revokeObjectURL(url), 60000); askOff();
    } catch (x) { console.error(x); if (ses === session) { askP.textContent = 'Your marks could not be added. Try again, or download without marks.'; withB.disabled = plainB.disabled = false; } }
  };

  // ---- page sound on or off ----
  const snd = $('.rd-snd'), sndIcon = () => {
    const off = SN.quiet && SN.quiet(), name = off ? 'Turn page sound on' : 'Turn page sound off';
    snd.innerHTML = ic(off ? 'M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5' : 'M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11'); snd.setAttribute('aria-label', name); snd.title = name;
  };
  snd.hidden = !SN.quiet; sndIcon(); snd.onclick = () => { SN.quiet(!SN.quiet()); sndIcon(); };

  // ---- full screen (iPhones don't allow it, so the button stays hidden there) ----
  const fsb = $('.rd-fs'), fsIcon = () => {
    const on = !!document.fullscreenElement, name = on ? 'Exit full screen' : 'Full screen';
    fsb.innerHTML = ic(on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'); fsb.setAttribute('aria-label', name); fsb.title = `${name} (F)`;
  };
  const full = () => { if (!document.fullscreenEnabled) return; (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); };
  fsb.hidden = !document.fullscreenEnabled; fsIcon(); fsb.onclick = full;
  document.addEventListener('fullscreenchange', () => {
    fsIcon();
    if (!document.fullscreenElement || !dlg.open) return;
    dlg.classList.add('still'); dlg.close(); dlg.showModal(); stage.focus({ preventScroll: true });   // the full-screen page lands on top of the book; lift the book back up
  });

  // ---- controls ----
  const setZoom = (z) => { zoom = Math.max(.6, Math.min(2.4, Math.round(z * 10) / 10)); layout(); stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2; };
  $('.rd-x').onclick = close;
  $('.rd-toc-btn').onclick = () => menu(!toc.classList.contains('on'));
  toc.onclick = (e) => { const b = e.target.closest('button'); if (b) { menu(false); stage.focus({ preventScroll: true }); go(+b.dataset.p); } };
  stage.addEventListener('pointerdown', () => menu(false));
  dlg.querySelectorAll('.rd-prev, .rd-prev2').forEach((b) => { b.onclick = prev; });
  dlg.querySelectorAll('.rd-next, .rd-next2').forEach((b) => { b.onclick = next; });
  $('.rd-mode').onclick = () => { if (!meta || busy) return; pick = two ? 1 : 2; zoom = 1; layout(); stage.scrollTop = 0; };
  $('.rd-out').onclick = () => { if (meta && !busy) setZoom(zoom - .2); };
  $('.rd-zin').onclick = () => { if (meta && !busy) setZoom(zoom + .2); };
  $('.rd-retry').onclick = () => { const m = location.hash.match(/^#read-([a-z]+)-(\d+)$/); if (m) start(m[1], +m[2]); };
  range.oninput = () => { if (!meta) return; const i = +range.value, c = chapter(i); num.value = label(i); $('.rd-chap').textContent = c ? c.t : ''; };
  range.onchange = () => go(+range.value);
  num.onfocus = () => num.select();
  num.onblur = () => { if (meta) num.value = label(n); };
  $('.rd-go').onsubmit = (e) => {
    e.preventDefault(); if (!meta) return;
    const t = num.value.trim().toLowerCase(); let to = /^\d+$/.test(t) ? Math.max(1, +t) + meta.front : 0;
    if (!to) for (let i = 1; i <= meta.front; i++) if (roman(i) === t) to = i;
    stage.focus({ preventScroll: true }); if (to) go(to);
  };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (!ask.hidden) askOff(); else if (toc.classList.contains('on')) menu(false); else if (tool) pick2(''); else close(); });
  dlg.addEventListener('close', () => { if (meta && !dlg.open) close(); });                // some browsers force a close on a second Esc
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); full(); return; }
    const end = stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 4;
    if (e.key === 'ArrowRight' || (e.key === 'PageDown' && end) || (e.key === ' ' && !e.shiftKey && end && e.target === stage)) { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft' || (e.key === 'PageUp' && stage.scrollTop < 4)) { e.preventDefault(); prev(); }
  });
  let t0 = null;
  stage.addEventListener('touchstart', (e) => {
    const plain = (!window.visualViewport || visualViewport.scale < 1.05) && stage.scrollWidth <= stage.clientWidth + 2;
    t0 = e.touches.length === 1 && plain && !tool ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!t0 || e.touches.length) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6 && !String(getSelection())) (dx < 0 ? next : prev)();
  }, { passive: true });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (dlg.open && meta) { layout(); if (lensOn) lensAt(lx, ly); } }, 140); });

  // have the reader ready before anyone clicks
  if (location.hash.startsWith('#read-')) sync();
  else if (!(navigator.connection && navigator.connection.saveData)) window.addEventListener('load', () => setTimeout(() => { info().catch(() => {}); load().catch(() => {}); }, 1200));
})();
