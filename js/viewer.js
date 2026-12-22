// The reader: scrolling pages, search, side panel, mark-up, signatures and form filling.
const V = { d: null, pdf: null, pages: [], zoom: 1, rot: 0, tool: 'select', color: pref('penColor'), width: pref('penW'), size: 14, sel: null, cur: 0, hits: [], hit: -1, gen: 0 };
const TOOLS = [['select', 'Select'], ['hl', 'Highlight'], ['ul', 'Underline'], ['st', 'Strike out'], ['ink', 'Draw'], ['text', 'Add text'], ['sign', 'Sign'], ['note', 'Note'], ['image', 'Picture'], ['rect', 'Box'], ['ellipse', 'Oval'], ['arrow', 'Arrow'], ['white', 'White-out'], ['redact', 'Redact']];
const COLORS = ['#ffd84a', '#7fdc8a', '#7cc7ff', '#ff9ec4', '#e02d2d', '#1657d6', '#10223a'], NAMES = ['Yellow', 'Green', 'Sky', 'Pink', 'Red', 'Blue', 'Ink'];
const TIPS = { hl: 'Drag across the words to highlight', ul: 'Drag across the words to underline', st: 'Drag across the words to strike out', ink: 'Draw with your finger, pen or mouse', text: 'Tap where the text should go', note: 'Tap where the note should go', rect: 'Drag to draw a box', ellipse: 'Drag to draw an oval', arrow: 'Drag from tail to tip', white: 'Drag to cover an area in white. The words underneath stay in the file; use Redact to remove them', redact: 'Drag over what must go. When you save, that page becomes a picture and the covered content is removed' };
const list = i => V.d.ann[i] ||= [];
const scr = () => $('#scroller');

$('#tools').innerHTML = TOOLS.map(([k, n]) => `<button data-t="${k}" title="${n}" aria-pressed="false">${icon(k)}<span>${n}</span></button>`).join('');
$('#swatches').innerHTML = COLORS.map((c, i) => `<button data-c="${c}" style="--c:${c}" aria-label="${NAMES[i]}" aria-pressed="false"></button>`).join('');
$('#tools').onclick = e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.t); };
$('#swatches').onclick = e => { const c = e.target.dataset.c; if (!c) return; V.color = c; const a = selAnn(); if (a && a.c) { snap(); a.c = c; drawAnn(V.sel.i); changed(); } props(); };
$('#lineW').oninput = e => { V.width = +e.target.value; const a = selAnn(); if (a?.w) { a.w = V.width; drawAnn(V.sel.i); changed(); } };
$('#textS').onchange = e => { V.size = clamp(+e.target.value || 14, 6, 96); e.target.value = V.size; const a = selAnn(); if (a?.t === 'text') { snap(); a.size = V.size; drawAnn(V.sel.i); changed(); } };

function setTool(t) {
  if (t === 'sign') return signDialog(); if (t === 'image') return $('#pickPic').click();
  const old = V.tool; V.tool = t; if (t !== 'select') $('#read').classList.add('marking'); select(null); $('#pages').dataset.tool = t;
  if (t !== old) { if (['hl'].includes(t) && ![0, 1, 2, 3].includes(COLORS.indexOf(V.color))) V.color = COLORS[0]; if (['ul', 'st', 'ink', 'rect', 'ellipse', 'arrow'].includes(t) && [0, 1, 2, 3].includes(COLORS.indexOf(V.color))) V.color = pref('penColor'); if (t === 'text' && old !== 'text') V.color = COLORS[6]; if (TIPS[t]) toast(TIPS[t]); }
  props();
}
function props() {
  const k = selAnn()?.t || V.tool;
  $$('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === V.tool));
  $$('#swatches button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === (selAnn()?.c || V.color)));
  $('#swatches').hidden = ['select', 'white', 'redact', 'note', 'img'].includes(k);
  $('#lineBox').hidden = !['ink', 'rect', 'ellipse', 'arrow'].includes(k); $('#textBox').hidden = k !== 'text';
  $('#undo').disabled = !V.d?.history?.length; $('#redo').disabled = !V.d?.future?.length;
}

// ---------- open / close ----------
async function openDoc(d, tool) {
  busy.show('Opening ' + d.name);
  try {
    const pdf = await openPdf(d); closeDoc();
    Object.assign(d, { history: [], future: [], ann: d.ann || {}, form: d.form || {}, imgs: d.imgs || {} });
    Object.assign(V, { d, pdf, rot: 0, sel: null, hits: [], hit: -1, cur: 0 }); V.gen++;
    V.pages = [];
    for (let i = 1; i <= pdf.numPages; i += 40) { V.pages.push(...await Promise.all(Array.from({ length: Math.min(40, pdf.numPages - i + 1) }, (_, k) => pdf.getPage(i + k))).then(a => a.map(p => ({ p })))); await busy.set(i / pdf.numPages); }
    go('read'); $('#docName').textContent = d.name; $('#pageN').textContent = '/ ' + pdf.numPages; $('#pageI').max = pdf.numPages;
    $('#findBar').hidden = true; $('#findQ').value = '';
    $('#pages').classList.toggle('night', pref('night') && isDark()); $('#read').classList.toggle('marking', !!tool);
    build(); fitWidth(); if (pref('open') === 'page' && !tool) fitPage(); setTool(tool || 'select'); sidePanel(); pill(); wake();
    gotoPage((tool || !pref('resume') ? 1 : d.last || 1) - 1);
    d.when = Date.now(); persist();
  } catch (e) { toast(errText(e), true); } finally { busy.hide(); }
}
function closeDoc() { if (!V.pdf) return; closeFlow(); wakeLock?.release().catch(() => { }); wakeLock = null; clearTimeout(saveT); if (V.d) store.put(stripPw(V.d)); io?.disconnect(); V.pdf.destroy(); V.pdf = null; V.pages = []; $('#pages').innerHTML = ''; $('#selbar').hidden = true; V.d = null; }
const stripPw = d => { const { pw, ...r } = d; return r; };
let saveT; function persist() { clearTimeout(saveT); const d = V.d; saveT = setTimeout(() => d && store.put(stripPw(d)), 600); }
function changed() { persist(); props(); if (sideTab === 'marks') sidePanel(); }
function snap() { const d = V.d; d.history.push(JSON.stringify([d.ann, d.form])); if (d.history.length > 80) d.history.shift(); d.future = []; }
function step(from, to) { const d = V.d; if (!d || !d[from].length) return; d[to].push(JSON.stringify([d.ann, d.form])); [d.ann, d.form] = JSON.parse(d[from].pop()); select(null); V.pages.forEach((g, i) => { if (g.live) { drawAnn(i); drawForm(i); } }); changed(); }
$('#undo').onclick = () => step('history', 'future'); $('#redo').onclick = () => step('future', 'history');

// ---------- layout and drawing of pages ----------
let io;
function build() {
  $('#pages').innerHTML = V.pages.map((_, i) => `<div class="page" data-i="${i}" role="region" aria-label="Page ${i + 1}"><canvas></canvas><div class="textLayer"></div><div class="hits"></div><div class="forms"></div><svg class="marks"></svg></div>`).join('');
  $$('.page').forEach((el, i) => V.pages[i].el = el);
  io?.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { const g = V.pages[e.target.dataset.i]; if (!g) return; g.near = e.isIntersecting; e.isIntersecting ? paint(+e.target.dataset.i) : drop(g); }), { root: scr(), rootMargin: '900px 0px' });
  layout(); V.pages.forEach(g => io.observe(g.el));
}
const total = g => (g.p.rotate + V.rot) % 360;
function layout() {
  V.pages.forEach(g => { g.v1 = g.p.getViewport({ scale: 1, rotation: total(g) }); g.el.style.width = g.v1.width * V.zoom + 'px'; g.el.style.height = g.v1.height * V.zoom + 'px'; g.el.style.setProperty('--scale-factor', V.zoom); const s = $('svg', g.el); s.setAttribute('viewBox', `0 0 ${g.v1.width} ${g.v1.height}`); });
  $('#zoomV').textContent = Math.round(V.zoom * 100) + '%'; placeSel();
}
function drop(g) { g.task?.cancel(); g.task = null; g.key = ''; g.live = false; const c = $('canvas', g.el); c.width = c.height = 0; $('.textLayer', g.el).innerHTML = ''; $('.forms', g.el).innerHTML = $('.hits', g.el).innerHTML = ''; $('svg', g.el).innerHTML = ''; }
async function paint(i) {
  const g = V.pages[i], key = V.zoom + '/' + V.rot, gen = V.gen; if (!g || g.key === key) return;
  g.key = key; g.task?.cancel(); g.live = true; drawAnn(i);
  let s = V.zoom * Math.min(window.devicePixelRatio || 1, 2.5); s = Math.min(s, Math.sqrt(12e6 / (g.v1.width * g.v1.height)));
  const vp = g.p.getViewport({ scale: s, rotation: total(g) }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  try {
    g.task = g.p.render({ canvasContext: c.getContext('2d'), viewport: vp, annotationMode: pdfjsLib.AnnotationMode.ENABLE_FORMS }); await g.task.promise;
    if (g.key !== key || gen !== V.gen) return; $('canvas', g.el).replaceWith(c);
    const tl = $('.textLayer', g.el), content = await g.p.getTextContent(); if (g.key !== key) return;
    tl.innerHTML = ''; g.divs = [];
    await pdfjsLib.renderTextLayer({ textContentSource: content, container: tl, viewport: g.p.getViewport({ scale: V.zoom, rotation: total(g) }), textDivs: g.divs }).promise;
    if (g.key !== key) return; g.items = content.items.filter(t => t.str !== undefined); drawHits(i);
    g.widgets ||= (await g.p.getAnnotations()).filter(a => a.subtype === 'Widget' && !a.hidden); g.links ||= (await g.p.getAnnotations()).filter(a => a.subtype === 'Link' && (a.url || a.dest)); if (g.key === key) drawForm(i);
  } catch (e) { if (e?.name !== 'RenderingCancelledException') console.warn(e); }
}
function repaint() { V.pages.forEach((g, i) => { if (g.near) paint(i); }); }
function setZoom(z, cx, cy) {
  const s = scr(), r = s.getBoundingClientRect(); z = clamp(z, .15, 6); cx ??= r.width / 2; cy ??= r.height / 3;
  const pg = $('#pages'), at = pageAt(cy), g = V.pages[at]; if (!g) return;
  const b = g.el.getBoundingClientRect(), fx = (cx + r.left - b.left) / b.width, fy = (cy + r.top - b.top) / b.height;
  V.zoom = z; layout(); const n = g.el.getBoundingClientRect(); s.scrollTop += n.top + fy * n.height - (cy + r.top); s.scrollLeft += n.left + fx * n.width - (cx + r.left);
  clearTimeout(setZoom.t); setZoom.t = setTimeout(repaint, 120); placeSel();
}
const fitWidth = () => { const w = Math.max(...V.pages.slice(0, 50).map(g => g.p.getViewport({ scale: 1, rotation: total(g) }).width)); V.zoom = clamp((scr().clientWidth - (innerWidth < 700 ? 24 : 48)) / w, .15, innerWidth < 1000 ? 3 : 1.5); layout(); repaint(); };
const fitPage = () => { const v = V.pages[V.cur].v1; const i = V.cur; V.zoom = Math.min((scr().clientHeight - 24) / v.height, (scr().clientWidth - 24) / v.width); layout(); repaint(); gotoPage(i); };
function pageAt(y) { const top = scr().getBoundingClientRect().top + y; let lo = 0, hi = V.pages.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; V.pages[m].el.getBoundingClientRect().bottom < top ? lo = m + 1 : hi = m; } return lo; }
function gotoPage(i, y = 0) { const g = V.pages[clamp(i, 0, V.pages.length - 1)]; if (g) scr().scrollTop = g.el.offsetTop - 12 + y; }
scr().addEventListener('scroll', () => { if (!V.pdf) return; const i = pageAt(scr().clientHeight / 3); if (i !== V.cur || !$('#pageI').value) { V.cur = i; V.d.last = i + 1; persist(); pill(); $$('#sideBody .thumb').forEach(t => t.toggleAttribute('aria-current', +t.dataset.i === i)); } if (document.activeElement !== $('#pageI')) $('#pageI').value = i + 1; placeSel(); }, { passive: true });
$('#pageI').onchange = e => { gotoPage(+e.target.value - 1); e.target.blur(); };
$('#zin').onclick = () => setZoom(V.zoom * 1.2); $('#zout').onclick = () => setZoom(V.zoom / 1.2); $('#zfit').onclick = () => { const i = V.cur; fitWidth(); gotoPage(i); };
scr().addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = scr().getBoundingClientRect(); setZoom(V.zoom * Math.exp(-e.deltaY * .004), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
let pinch = null;
const two = e => { const [a, b] = e.touches, r = scr().getBoundingClientRect(); return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; };
scr().addEventListener('touchstart', e => { if (e.touches.length === 2) { cancelDraw(); pinch = { ...two(e), z: V.zoom }; } }, { passive: true });
scr().addEventListener('touchmove', e => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const t = two(e); scr().scrollLeft -= t.x - pinch.x; scr().scrollTop -= t.y - pinch.y; pinch.x = t.x; pinch.y = t.y; setZoom(pinch.z * t.d / pinch.d, t.x, t.y); }, { passive: false });
scr().addEventListener('touchend', () => { pinch = null; });

// ---------- marks ----------
const toPdf = (g, x, y) => g.v1.convertToPdfPoint(x, y);
const local = (g, e) => { const r = g.el.getBoundingClientRect(); return [(e.clientX - r.left) / V.zoom, (e.clientY - r.top) / V.zoom]; };
function markSvg(a, k) {
  const s = `stroke="${a.c}" stroke-width="${a.w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`, W = `class="a" data-k="${k}"`, B = a.p?.length === 2 && a.t !== 'ink' ? box(a) : 0, R = B && `x="${B.x}" y="${B.y}" width="${B.width}" height="${B.height}"`;
  switch (a.t) {
    case 'hl': return `<g ${W} fill="${a.c}" style="mix-blend-mode:multiply">${a.r.map(r => `<rect x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}"/>`).join('')}</g>`;
    case 'ul': case 'st': return `<g ${W}>${a.r.map(r => { const [p, q] = markLine(a, r); return `<rect x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}" fill="transparent"/><path d="M${p}L${q}" stroke="${a.c}" stroke-width="1.2"/>`; }).join('')}</g>`;
    case 'ink': { const d = inkPath(a.p); return `<g ${W}><path d="${d}" stroke="transparent" stroke-width="${a.w + 12}" fill="none"/><path d="${d}" ${s}/></g>`; }
    case 'rect': return `<g ${W}><rect ${R} stroke="transparent" stroke-width="${a.w + 12}" fill="none"/><rect ${R} ${s}/></g>`;
    case 'ellipse': return `<g ${W}><ellipse cx="${B.x + B.width / 2}" cy="${B.y + B.height / 2}" rx="${B.width / 2}" ry="${B.height / 2}" ${s}/></g>`;
    case 'arrow': { const h = arrowHead(a.p[0], a.p[1], a.w), d = `M${a.p[0]}L${a.p[1]}M${h[0]}L${a.p[1]}L${h[1]}`; return `<g ${W}><path d="${d}" stroke="transparent" stroke-width="${a.w + 12}" fill="none"/><path d="${d}" ${s}/></g>`; }
    case 'white': return `<rect ${W} ${R} fill="#fff"/>`;
    case 'redact': return `<rect ${W} ${R} fill="#000" fill-opacity=".82"/>`;
    case 'text': return `<g ${W} transform="translate(${a.x} ${a.y}) rotate(${a.rot}) scale(1 -1)"><text font-size="${a.size}" fill="${a.c}" font-family="Helvetica,Arial,sans-serif" xml:space="preserve">${a.s.split('\n').map((l, n) => `<tspan x="0" y="${n * a.size * 1.25}">${esc(l) || ' '}</tspan>`).join('')}</text></g>`;
    case 'img': return `<g ${W} transform="translate(${a.x} ${a.y}) rotate(${a.rot}) scale(1 -1)"><image x="0" y="${-a.H}" width="${a.W}" height="${a.H}" href="${esc(V.d.imgs[a.img] || '')}" preserveAspectRatio="none"/></g>`;
    case 'note': return `<g ${W} transform="translate(${a.x} ${a.y}) rotate(${a.rot || 0}) scale(1 -1)"><title>${esc(a.s)}</title><path d="M0 0h22v17h-11l-6 6v-6H0z" fill="#7a2cff"/><path d="M5 6h12M5 11h8" stroke="#fff" stroke-width="1.6"/></g>`;
  }
  return '';
}
function drawAnn(i, extra) {
  const g = V.pages[i]; if (!g?.live) return;
  $('svg', g.el).innerHTML = `<g transform="matrix(${g.v1.transform})">${[...list(i), ...(extra ? [extra] : [])].map(markSvg).join('')}</g>`;
  if (V.sel?.i === i) placeSel();
}
const selAnn = () => V.sel && V.d?.ann[V.sel.i]?.[V.sel.k];
function select(s) { V.sel = s; placeSel(); props(); const a = selAnn(); if (a?.w) $('#lineW').value = a.w; if (a?.size) $('#textS').value = a.size; }
const canSize = a => ['rect', 'ellipse', 'arrow', 'white', 'redact', 'img', 'text'].includes(a.t);
function placeSel() {
  const bar = $('#selbar'), fr = $('#selbox'), a = selAnn(), g = a && V.pages[V.sel.i], n = g?.live && $(`[data-k="${V.sel.k}"]`, g.el);
  if (!n) { bar.hidden = fr.hidden = true; return; }
  const r = n.getBoundingClientRect(), o = $('#stage').getBoundingClientRect();
  fr.hidden = bar.hidden = false; Object.assign(fr.style, { left: r.left - o.left - 4 + 'px', top: r.top - o.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
  $('#grip').hidden = !canSize(a); $('#selEdit').hidden = !['text', 'note'].includes(a.t);
  bar.style.left = clamp(r.left - o.left, 8, o.width - bar.offsetWidth - 8) + 'px'; bar.style.top = clamp(r.top - o.top - 56, 8, o.height - 56) + 'px';
}
function delSel() { const s = V.sel; if (!selAnn()) return; snap(); list(s.i).splice(s.k, 1); select(null); drawAnn(s.i); changed(); }
$('#selDel').onclick = delSel; $('#selEdit').onclick = () => editSel();
$('#selCopy').onclick = () => { const a = structuredClone(selAnn()); shift(a, 12, -12); add(V.sel.i, a); };
function add(i, a) { snap(); list(i).push(a); drawAnn(i); select(V.tool === 'select' ? { i, k: list(i).length - 1 } : null); changed(); }
function shift(a, dx, dy) { if (a.r) a.r = a.r.map(r => [r[0] + dx, r[1] + dy, r[2] + dx, r[3] + dy]); else if (a.p) a.p = a.p.map(p => [p[0] + dx, p[1] + dy]); else { a.x += dx; a.y += dy; } }
async function editSel() {
  const a = selAnn(), s = V.sel; if (!a) return;
  if (a.t === 'note') { const r = await ask({ title: 'Note', fields: [{ id: 's', label: 'Text', type: 'area', value: a.s }], ok: 'Keep' }); if (r?.s.trim()) { snap(); a.s = r.s; drawAnn(s.i); changed(); } }
  else if (a.t === 'text') typeText(s.i, a);
}
// Typing directly on the page. at = [x, y] for new text, or an existing text mark.
function typeText(i, at) {
  const g = V.pages[i], old = Array.isArray(at) ? null : at, size = old?.size || V.size, t = document.createElement('textarea'); t.className = 'typing'; t.setAttribute('aria-label', 'Text on the page'); t.rows = 1; t.value = old?.s || '';
  const p = old ? (([x, y]) => [x, y - size])(g.v1.convertToViewportPoint(old.x, old.y)) : at;
  Object.assign(t.style, { left: p[0] * V.zoom + 'px', top: p[1] * V.zoom + 'px', fontSize: size * V.zoom + 'px', color: old?.c || V.color });
  const grow = () => { t.style.width = '0'; t.style.height = '0'; t.style.width = Math.max(60, t.scrollWidth + 12) + 'px'; t.style.height = t.scrollHeight + 'px'; };
  g.el.append(t); t.oninput = grow; grow(); t.focus({ preventScroll: true }); select(null);
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') t.blur(); };
  t.onblur = () => {
    const s = t.value.trimEnd(); t.remove(); if (s === (old?.s || '')) return;
    if (old) { snap(); const k = list(i).indexOf(old); if (s) old.s = s; else list(i).splice(k, 1); drawAnn(i); changed(); return; }
    const [x, y] = toPdf(g, p[0], p[1] + size); add(i, { t: 'text', x, y, s, size, c: V.color, rot: total(g) }); setTool('select'); select({ i, k: list(i).length - 1 });
  };
}
function mergeRects(g, rs) { // screen boxes to PDF boxes, joined along each line
  const o = g.el.getBoundingClientRect(), out = [];
  rs.filter(r => r.width > 1 && r.height > 1).sort((a, b) => a.top - b.top || a.left - b.left).forEach(r => { const l = out.find(q => Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) < (r.bottom - r.top) * .4 && r.left < q.right + 14 && r.right > q.left - 14); if (l) { l.left = Math.min(l.left, r.left); l.right = Math.max(l.right, r.right); l.top = Math.min(l.top, r.top); l.bottom = Math.max(l.bottom, r.bottom); } else out.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }); });
  return out.map(r => { const a = toPdf(g, (r.left - o.left) / V.zoom, (r.top - o.top) / V.zoom), b = toPdf(g, (r.right - o.left) / V.zoom, (r.bottom - o.top) / V.zoom); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; });
}
function wordsBetween(g, s, e) { // boxes of the text between two screen points; an area box when the page has no text there
  if (e.y < s.y - 6 || (Math.abs(e.y - s.y) <= 6 && e.x < s.x)) [s, e] = [e, s];
  const rs = [];
  for (const d of g.divs || []) {
    if (!d.textContent.trim() || !d.isConnected) continue; const r = d.getBoundingClientRect(), a = s.y > r.top && s.y < r.bottom, b = e.y > r.top && e.y < r.bottom, mid = (r.top + r.bottom) / 2;
    if (r.height > r.width * 2 && d.textContent.length > 2) { const l = Math.max(r.left, Math.min(s.x, e.x)), q = Math.min(r.right, Math.max(s.x, e.x)), t = Math.max(r.top, s.y), u = Math.min(r.bottom, e.y); if (q > l && u > t) rs.push({ left: r.left, right: r.right, top: t, bottom: u, width: r.width, height: u - t }); continue; } // sideways words
    if (!a && !b && (mid < s.y || mid > e.y)) continue;
    const L = a ? Math.max(r.left, s.x) : r.left, R = b ? Math.min(r.right, e.x) : r.right; if (R > L) rs.push({ left: L, right: R, top: r.top, bottom: r.bottom, width: R - L, height: r.height });
  }
  if (!rs.length && Math.abs(e.x - s.x) > 4) { const t = Math.min(s.y, e.y), b = Math.max(s.y, e.y, t + 10); rs.push({ left: Math.min(s.x, e.x), right: Math.max(s.x, e.x), top: t, bottom: b, width: 9, height: 9 }); }
  return mergeRects(g, rs);
}
let act = null;
function cancelDraw() { if (act) { const i = act.i; if (act.undo) V.d.ann = act.undo; act = null; drawAnn(i); } }
$('#pages').addEventListener('pointerdown', async e => {
  if (e.button || !V.pdf || e.target.closest('.typing,.forms *')) return;
  const el = e.target.closest('.page'); if (!el) return select(null);
  const i = +el.dataset.i, g = V.pages[i], [x, y] = local(g, e), p = toPdf(g, x, y);
  if (V.tool === 'select') {
    const n = e.target.closest('.a'); if (!n) return select(null);
    e.preventDefault(); getSelection().removeAllRanges(); const k = +n.dataset.k, was = V.sel?.i === i && V.sel.k === k; select({ i, k }); act = { i, mode: 'move', p, was, a: selAnn(), undo: structuredClone(V.d.ann), json: JSON.stringify([V.d.ann, V.d.form]) }; return;
  }
  e.preventDefault(); if (V.tool === 'text') return typeText(i, [x, y - V.size * .6]);
  if (V.tool === 'note') { const r = await ask({ title: 'New note', fields: [{ id: 's', label: 'Text', type: 'area' }], ok: 'Add note' }); if (r?.s.trim()) { add(i, { t: 'note', x: p[0], y: p[1], s: r.s, rot: total(g) }); } return; }
  if (!e.isPrimary) return;
  act = { i, mode: 'draw', from: { x: e.clientX, y: e.clientY }, a: { t: V.tool, c: V.color, w: V.width, rot: total(g), ...(['hl', 'ul', 'st'].includes(V.tool) ? { r: [] } : { p: [p, p] }) } };
});
$('#grip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); act = { i: V.sel.i, mode: 'size', a: selAnn(), o: structuredClone(selAnn()), undo: structuredClone(V.d.ann), json: JSON.stringify([V.d.ann, V.d.form]) }; });
addEventListener('pointermove', e => {
  if (!act || pinch) return; const g = V.pages[act.i], a = act.a, p = toPdf(g, ...local(g, e));
  if (act.mode === 'draw') {
    if (a.r) a.r = wordsBetween(g, act.from, { x: e.clientX, y: e.clientY }); else if (a.t === 'ink') { for (const c of e.getCoalescedEvents?.() || [e]) a.p.push(toPdf(g, ...local(g, c))); } else a.p = [a.p[0], p];
    drawAnn(act.i, a);
  } else if (act.mode === 'move') { if (a.r) return; const dx = p[0] - act.p[0], dy = p[1] - act.p[1]; if (!act.moved && Math.hypot(dx, dy) * V.zoom < 3) return; act.moved = true; shift(a, dx, dy); act.p = p; drawAnn(act.i); }
  else {
    act.moved = true;
    if (a.p) a.p = [a.p[0], p];
    else { const r = a.rot * Math.PI / 180, o = act.o, dx = p[0] - o.x, dy = p[1] - o.y, u = dx * Math.cos(r) + dy * Math.sin(r); // width along the mark's own baseline
      if (a.t === 'img') { const k = Math.max(.05, u / o.W), H = o.H * k, dh = o.H - H; a.W = o.W * k; a.H = H; a.x = o.x - Math.sin(r) * dh; a.y = o.y + Math.cos(r) * dh; }
      else { const w = act.w ||= Math.max(8, $(`[data-k="${V.sel.k}"]`, g.el).getBBox().width); a.size = clamp(Math.round(o.size * u / w), 6, 144); $('#textS').value = a.size; } }
    drawAnn(act.i);
  }
});
addEventListener('pointerup', () => {
  if (!act) return; const { i, a, mode, moved, was, json } = act; act = null;
  if (mode === 'draw') { const ok = a.r ? a.r.length : a.t === 'ink' ? a.p.length > 1 : Math.hypot(a.p[0][0] - a.p[1][0], a.p[0][1] - a.p[1][1]) > 4; if (a.t === 'ink' && ok) a.p = a.p.filter((q, n, l) => !n || n === l.length - 1 || Math.hypot(q[0] - l[n - 1][0], q[1] - l[n - 1][1]) > .4); ok ? add(i, a) : drawAnn(i); }
  else if (moved) { V.d.history.push(json); V.d.future = []; changed(); }
  else if (was && ['text', 'note'].includes(a.t)) editSel();
});
addEventListener('pointercancel', cancelDraw);

// Selected words get a small bar with highlight, underline, strike and copy.
document.addEventListener('selectionchange', () => { clearTimeout(document.selT); document.selT = setTimeout(() => {
  const s = getSelection(), bar = $('#wordbar'), n = s.anchorNode?.parentElement?.closest('.textLayer'); if (!n || s.isCollapsed || V.tool !== 'select') { bar.hidden = true; return; }
  const r = s.getRangeAt(0).getBoundingClientRect(), o = $('#stage').getBoundingClientRect(); bar.hidden = false; bar.style.left = clamp(r.left - o.left, 8, o.width - bar.offsetWidth - 8) + 'px'; bar.style.top = clamp(r.bottom - o.top + 10, 8, o.height - 60) + 'px';
}, 150); });
$('#wordbar').addEventListener('pointerdown', e => e.preventDefault());
$('#wordbar').onclick = async e => {
  const t = e.target.closest('button')?.dataset.w, s = getSelection(); if (!t || s.isCollapsed) return; const range = s.getRangeAt(0);
  if (t === 'copy') { try { await navigator.clipboard.writeText(s.toString()); toast('Copied'); } catch { toast('Copying is blocked here. Use your keyboard or the menu on the selection.', true); } return; }
  const rs = [...range.getClientRects()]; let once = false;
  V.pages.forEach((g, i) => { if (!g.live || !range.intersectsNode($('.textLayer', g.el))) return; const b = g.el.getBoundingClientRect(), mine = rs.filter(r => r.top >= b.top - 2 && r.bottom <= b.bottom + 2 && r.width < b.width * .98); const r = mergeRects(g, mine); if (r.length) { if (!once) { snap(); once = true; } list(i).push({ t, c: t === 'hl' ? COLORS[0] : COLORS[4], r, rot: total(g) }); drawAnn(i); } });
  s.removeAllRanges(); changed();
};

// ---------- form fields and links ----------
function drawForm(i) {
  const g = V.pages[i], host = $('.forms', g.el), F = V.d.form; host.innerHTML = '';
  const put = (el, rect) => { const [x1, y1, x2, y2] = g.v1.convertToViewportRectangle(rect), z = V.zoom; Object.assign(el.style, { left: Math.min(x1, x2) * z + 'px', top: Math.min(y1, y2) * z + 'px', width: Math.abs(x2 - x1) * z + 'px', height: Math.abs(y2 - y1) * z + 'px' }); host.append(el); return Math.abs(y2 - y1) * z; };
  for (const w of g.widgets || []) {
    let el; const name = w.fieldName, val = F[name], set = v => { snap(); F[name] = v; changed(); };
    if (w.fieldType === 'Tx') { el = document.createElement(w.multiLine ? 'textarea' : 'input'); el.value = val ?? w.fieldValue ?? ''; if (w.maxLen) el.maxLength = w.maxLen; el.onchange = () => set(el.value); }
    else if (w.checkBox) { el = document.createElement('input'); el.type = 'checkbox'; el.checked = val ?? (w.fieldValue && w.fieldValue !== 'Off' && (!w.exportValue || w.fieldValue === w.exportValue)); el.onchange = () => set(el.checked); }
    else if (w.radioButton) { el = document.createElement('input'); el.type = 'radio'; el.name = 'pdf-' + name; el.checked = (val ?? w.fieldValue) === w.buttonValue; el.onchange = () => { set(w.buttonValue); V.pages.forEach((q, n) => { if (q.live && n !== i) drawForm(n); }); }; }
    else if (w.fieldType === 'Ch') { el = document.createElement('select'); const v = val ?? [].concat(w.fieldValue ?? '')[0]; el.innerHTML = '<option value=""></option>' + (w.options || []).map(o => `<option value="${esc(o.displayValue)}">${esc(o.displayValue)}</option>`).join(''); el.value = v || ''; el.onchange = () => set(el.value); }
    else continue;
    el.disabled = w.readOnly; el.setAttribute('aria-label', w.alternativeText || name || 'Form field'); const h = put(el, w.rect); if (el.type !== 'checkbox' && el.type !== 'radio') el.style.fontSize = (w.multiLine ? 11 * V.zoom : clamp(h * .62, 7, 14 * V.zoom)) + 'px';
  }
  for (const l of g.links || []) { const a = document.createElement('a'); if (l.url) { a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.title = l.url; } else { a.href = '#read'; a.onclick = e => { e.preventDefault(); jump(l.dest); }; } a.setAttribute('aria-label', l.url || 'Go to another page'); put(a, l.rect); }
}
async function jump(dest) { try { const d = typeof dest === 'string' ? await V.pdf.getDestination(dest) : dest; gotoPage(typeof d[0] === 'number' ? d[0] : await V.pdf.getPageIndex(d[0])); if (innerWidth < 700) $('#side').hidden = true; } catch { toast('That link points nowhere in this file.', true); } }

// ---------- signature and pictures ----------
async function placeImage(src, w0) {
  const im = new Image(); im.src = src; await im.decode(); const i = V.cur, g = V.pages[i], W = Math.min(w0, g.v1.width * .7), H = W * im.height / im.width, id = uid(); V.d.imgs[id] = src;
  const r = scr().getBoundingClientRect(), b = g.el.getBoundingClientRect(), cy = clamp((r.top + r.height / 2 - b.top) / V.zoom, H, g.v1.height - H / 2), [x, y] = toPdf(g, (g.v1.width - W) / 2, cy + H / 2);
  setTool('select'); add(i, { t: 'img', img: id, x, y, W, H, rot: total(g) }); toast('Drag it into place. Pull the corner to resize.');
}
$('#pickPic').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const c = await fileCanvas(f, 1600); await placeImage(f.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .88), 220); } catch (x) { toast('That picture could not be read.', true); } };
let sigs = []; try { sigs = JSON.parse(localStorage.getItem('sheaf-signs') || '[]'); } catch { }
function signDialog() {
  const d = $('#signDlg'), c = $('#signPad'), g = c.getContext('2d'); let ink = '#10223a', strokes = [], cur = null;
  const redraw = () => { g.clearRect(0, 0, c.width, c.height); g.strokeStyle = ink; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; strokes.forEach(s => g.stroke(new Path2D(inkPath(s)))); };
  const saved = () => { $('#signSaved').innerHTML = sigs.map((s, i) => `<span><button type="button" data-u="${i}" aria-label="Use saved signature ${i + 1}"><img alt="" src="${esc(s)}"></button><button type="button" data-r="${i}" aria-label="Remove saved signature ${i + 1}">${icon('close')}</button></span>`).join(''); };
  saved(); redraw(); $('#signType').value = '';
  const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); $('#signType').value = ''; redraw(); }; c.onpointermove = e => { if (cur) { cur.push(pt(e)); redraw(); } }; c.onpointerup = c.onpointercancel = () => cur = null;
  $('#signClear').onclick = () => { strokes = []; $('#signType').value = ''; redraw(); };
  $('#signType').oninput = e => { strokes = []; redraw(); g.fillStyle = ink; let n = 130; const f = () => g.font = `italic ${n}px "Snell Roundhand","Segoe Script","Brush Script MT",cursive`; f(); while (g.measureText(e.target.value).width > c.width - 80 && n > 20) { n -= 6; f(); } g.textBaseline = 'middle'; g.fillText(e.target.value, 40, c.height / 2); };
  $$('#signDlg [data-ink]').forEach(b => b.onclick = () => { ink = b.dataset.ink; $$('#signDlg [data-ink]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#signType').value ? $('#signType').oninput({ target: $('#signType') }) : redraw(); });
  $('#signPhoto').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { // photo of a signature on paper: drop the paper, keep the ink
      const s = await fileCanvas(f, 900), q = s.getContext('2d'), m = q.getImageData(0, 0, s.width, s.height), a = m.data; let hi = 0; for (let i = 0; i < a.length; i += 400) hi = Math.max(hi, (a[i] + a[i + 1] + a[i + 2]) / 3);
      const rgbInk = [1, 3, 5].map(k => parseInt(ink.slice(k, k + 2), 16)); for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3 / hi; a[i + 3] = clamp((.66 - l) * 5, 0, 1) * 255; [a[i], a[i + 1], a[i + 2]] = rgbInk; } q.putImageData(m, 0, 0);
      strokes = []; redraw(); const k = Math.min(c.width / s.width, c.height / s.height); g.drawImage(s, (c.width - s.width * k) / 2, (c.height - s.height * k) / 2, s.width * k, s.height * k); } catch { toast('That picture could not be read.', true); } };
  $('#signSaved').onclick = e => { const u = e.target.closest('[data-u]'), r = e.target.closest('[data-r]'); if (u) { d.close(); placeImage(sigs[+u.dataset.u], 170); } if (r) { sigs.splice(+r.dataset.r, 1); keepSigs(); saved(); } };
  $('#signUse').onclick = () => { const t = trim(c); if (!t) return toast('Draw, type or upload a signature first.', true); const url = t.toDataURL('image/png'); if ($('#signKeep').checked) { sigs = [url, ...sigs].slice(0, 4); keepSigs(); } d.close(); placeImage(url, 170); };
  d.showModal();
}
const keepSigs = () => { try { localStorage.setItem('sheaf-signs', JSON.stringify(sigs)); } catch { } };
function trim(c) { const g = c.getContext('2d'), { data: a, width: w, height: h } = g.getImageData(0, 0, c.width, c.height); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++)for (let x = 0; x < w; x++)if (a[(y * w + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 <= x0) return null; const o = document.createElement('canvas'); o.width = x1 - x0 + 9; o.height = y1 - y0 + 9; o.getContext('2d').drawImage(c, 4 - x0, 4 - y0); return o; }

// ---------- search ----------
async function find(q) {
  V.hits = []; V.hit = -1; const run = find.run = (find.run || 0) + 1, gen = V.gen; q = q.toLowerCase(); V.q = q;
  if (q) for (let i = 0; i < V.pages.length; i++) {
    const g = V.pages[i]; if (g.txt === undefined) { const it = (await g.p.getTextContent()).items.filter(t => t.str !== undefined); g.map = []; g.txt = ''; it.forEach((t, n) => { g.map.push(g.txt.length); g.txt += t.str + (t.hasEOL && !t.str.endsWith(' ') ? ' ' : ''); }); g.txt = g.txt.toLowerCase(); }
    if (run !== find.run || gen !== V.gen) return; for (let at = -1; (at = g.txt.indexOf(q, at + 1)) >= 0;) V.hits.push({ i, at });
    if (i % 25 === 24) { $('#findN').textContent = 'Searching…'; await tick(); }
  }
  V.pages.forEach((g, i) => g.live && drawHits(i)); if (V.hits.length) { const n = V.hits.findIndex(h => h.i >= V.cur); showHit(n < 0 ? 0 : n); } else $('#findN').textContent = q ? 'No matches' : '';
}
function drawHits(i) {
  const g = V.pages[i], tl = $('.hits', g.el); $$('.hit', tl).forEach(n => n.remove()); if (!V.q || !g.map) return; const o = g.el.getBoundingClientRect();
  V.hits.forEach((h, n) => { if (h.i !== i) return; const end = h.at + V.q.length; g.map.forEach((s, k) => { const node = g.divs?.[k]?.firstChild, len = g.items[k]?.str.length; if (!node || s >= end || s + len <= h.at) return; const r = document.createRange(); r.setStart(node, clamp(h.at - s, 0, node.length)); r.setEnd(node, clamp(end - s, 0, node.length)); const b = r.getBoundingClientRect(), m = document.createElement('i'); m.className = 'hit' + (n === V.hit ? ' on' : ''); Object.assign(m.style, { left: b.left - o.left + 'px', top: b.top - o.top + 'px', width: b.width + 'px', height: b.height + 'px' }); tl.append(m); }); });
}
async function showHit(n) { if (!V.hits.length) return; const old = V.hits[V.hit]; V.hit = (n + V.hits.length) % V.hits.length; const h = V.hits[V.hit]; $('#findN').textContent = `${V.hit + 1} of ${V.hits.length}`; if (old) drawHits(old.i); const g = V.pages[h.i], r = g.el.getBoundingClientRect(), s = scr().getBoundingClientRect(); if (r.bottom < s.top || r.top > s.bottom) gotoPage(h.i); for (let k = 0; k < 40; k++) { drawHits(h.i); const m = $('.hit.on', g.el); if (m) { const b = m.getBoundingClientRect(); if (b.top < s.top + 60 || b.bottom > s.bottom - 60) scr().scrollTop += b.top - s.top - s.height / 3; return; } await new Promise(q => setTimeout(q, 60)); } }
let findT; $('#findQ').oninput = e => { clearTimeout(findT); findT = setTimeout(() => find(e.target.value), 250); };
$('#findQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); showHit(V.hit + (e.shiftKey ? -1 : 1)); } if (e.key === 'Escape') toggleFind(false); };
$('#findNext').onclick = () => showHit(V.hit + 1); $('#findPrev').onclick = () => showHit(V.hit - 1); $('#findX').onclick = () => toggleFind(false); $('#findBtn').onclick = () => toggleFind($('#findBar').hidden);
function toggleFind(on) { $('#findBar').hidden = !on; if (on) $('#findQ').focus(), $('#findQ').select(); else { find(''); $('#findBtn').focus(); } }

// ---------- side panel ----------
let sideTab = 'pages', thumbIO;
$('#sideTabs').onclick = e => { const t = e.target.closest('button')?.dataset.s; if (t) { sideTab = t; sidePanel(); } };
$('#sideBtn').onclick = () => { $('#side').hidden = !$('#side').hidden; const i = V.cur; if (!$('#side').hidden) sidePanel(); if (innerWidth >= 700) { fitWidth(); gotoPage(i); } };
async function sidePanel() {
  if (!V.pdf || $('#side').hidden) return; const b = $('#sideBody'), gen = V.gen, tab = sideTab; $$('#sideTabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.s === tab)); thumbIO?.disconnect();
  if (tab === 'pages') {
    b.innerHTML = V.pages.map((g, i) => `<button class="thumb" data-i="${i}" ${i === V.cur ? 'aria-current' : ''}><span style="aspect-ratio:${g.v1.width}/${g.v1.height}"></span>${i + 1}</button>`).join('');
    thumbIO = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; thumbIO.unobserve(e.target); const g = V.pages[e.target.dataset.i]; if (!g) return; try { const c = await renderPage(g.p, 220 / g.v1.width, { rot: V.rot }); if (gen === V.gen) $('span', e.target)?.replaceChildren(c); } catch { } }), { root: b, rootMargin: '300px' }); $$('.thumb', b).forEach(t => thumbIO.observe(t)); $('[aria-current]', b)?.scrollIntoView({ block: 'nearest' });
  } else if (tab === 'outline') {
    const o = await V.pdf.getOutline(); if (gen !== V.gen || tab !== sideTab) return; b.innerHTML = ''; if (!o?.length) { b.innerHTML = '<p class="none">This file has no contents list.</p>'; return; }
    const walk = (l, n) => l.forEach(x => { const k = document.createElement('button'); k.className = 'line'; k.style.paddingInlineStart = 12 + n * 14 + 'px'; k.textContent = x.title; k.onclick = () => x.dest && jump(x.dest); b.append(k); if (x.items?.length && n < 6) walk(x.items, n + 1); }); walk(o, 0);
  } else {
    const n = Object.fromEntries(TOOLS), rows = Object.entries(V.d.ann).flatMap(([i, l]) => l.map((a, k) => [+i, k, a])); b.innerHTML = rows.length ? rows.map(([i, k, a]) => `<button class="line" data-m="${i},${k}"><b>${esc(a.t === 'img' ? 'Picture or signature' : n[a.t] === 'Add text' ? 'Text' : n[a.t])}</b> page ${i + 1}${a.s ? `<br>${esc(a.s.slice(0, 160))}` : ''}</button>`).join('') : '<p class="none">Highlights, notes and other marks you add are listed here.</p>';
  }
}
$('#sideBody').onclick = async e => { const t = e.target.closest('.thumb'), m = e.target.closest('[data-m]'); if (t) { gotoPage(+t.dataset.i); if (innerWidth < 700) $('#side').hidden = true; } if (m) { const [i, k] = m.dataset.m.split(',').map(Number); if (innerWidth < 700) $('#side').hidden = true; gotoPage(i); setTool('select'); for (let q = 0; q < 20 && !V.pages[i].live; q++) await new Promise(r => setTimeout(r, 50)); select({ i, k }); const r = $('#selbox').getBoundingClientRect(), s = scr().getBoundingClientRect(); scr().scrollTop += r.top - s.top - s.height / 3; } };

// ---------- saving and the menu ----------
$('#saveBtn').onclick = async () => {
  const d = V.d, red = Object.values(d.ann).flat().some(a => a.t === 'redact'); $(':focus')?.blur();
  if (red && !await ask({ title: 'Save with redactions?', text: 'Pages with black boxes will be saved as pictures, so what is under the boxes is gone from the saved file. Your original stays here in Recent files.', ok: 'Redact and save' })) return;
  busy.show('Preparing your file'); try { const b = await bake(d, { relock: true }); busy.hide(); await saveFile(baseName(d.name) + (hasWork(d) ? red ? ' redacted' : ' edited' : '') + '.pdf', b); } catch (e) { toast('Could not save: ' + errText(e), true); } finally { busy.hide(); }
};
let wakeLock = null; async function wake() { if (pref('awake') && !wakeLock) try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.onrelease = () => { wakeLock = null; }; } catch { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && V.pdf) wake(); });
const pill = () => { $('#pill').textContent = `${V.cur + 1} / ${V.pages.length}`; };
$('#pill').onclick = async () => { const r = await ask({ title: 'Go to page', fields: [{ id: 'n', label: `1 to ${V.pages.length}`, type: 'number', value: V.cur + 1 }], ok: 'Go' }); if (r && +r.n) gotoPage(+r.n - 1); };
$('#shareBtn').onclick = () => { $(':focus')?.blur(); shareSheet([V.d]); };
$('#markDone').onclick = () => { setTool('select'); $('#read').classList.remove('marking'); };
$('#readNav').onclick = e => { const r = e.target.closest('button')?.dataset.r; if (r === 'side') $('#sideBtn').click(); if (r === 'mark') { $('#read').classList.add('marking'); setTool('hl'); } if (r === 'sign') signDialog(); if (r === 'flow') openFlow(); if (r === 'save') $('#saveBtn').click(); };
$('#menuBtn').onclick = () => { const m = $('#menu'); m.hidden = !m.hidden; if (!m.hidden) $('button', m).focus(); };
document.addEventListener('click', e => { if (!e.target.closest('#menu,#menuBtn')) $('#menu').hidden = true; });
$('#menu').onclick = async e => {
  const a = e.target.closest('button')?.dataset.a; if (!a) return; $('#menu').hidden = true;
  if (a === 'rotate') { const i = V.cur; V.rot = (V.rot + 90) % 360; layout(); fitWidth(); sidePanel(); gotoPage(i); }
  if (a === 'page') fitPage(); if (a === 'night') $('#pages').classList.toggle('night');
  if (a === 'full') { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { toast('Full screen is not available here.', true); } }
  if (a === 'rename') { const r = await ask({ title: 'Rename', fields: [{ id: 'n', label: 'File name', value: baseName(V.d.name) }], ok: 'Rename' }); if (r?.n.trim()) { V.d.name = r.n.trim() + '.pdf'; $('#docName').textContent = V.d.name; persist(); } }
  if (a === 'info') { const { info } = await V.pdf.getMetadata().catch(() => ({ info: {} })), v = V.pages[V.cur].v1, mm = n => Math.round(n / 72 * 25.4); await ask({ title: V.d.name, text: [plural(V.pages.length, 'page'), fmtSize(V.d.size), `This page is ${mm(v.width)} × ${mm(v.height)} mm`, info.Title && 'Title: ' + info.Title, info.Author && 'Author: ' + info.Author, info.Producer && 'Made with ' + info.Producer].filter(Boolean).join('. '), ok: 'Close', cancel: '' }); }
  if (a === 'print') { const u = URL.createObjectURL(new Blob([await bake(V.d)], { type: 'application/pdf' })), f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0'; f.src = u; f.onload = () => f.contentWindow.print(); document.body.append(f); }
  if (a === 'tool') toolPicker(V.d.id);
};
if (window.top !== window.self) $('[data-a=print]').remove();
addEventListener('keydown', e => {
  if ($('#read').hidden || $('dialog[open]')) return; const typing = e.target.closest('input,textarea,select'), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === 'f') { e.preventDefault(); toggleFind(true); } else if (mod && k === 's') { e.preventDefault(); $('#saveBtn').click(); } else if (mod && (k === '=' || k === '+')) { e.preventDefault(); setZoom(V.zoom * 1.2); } else if (mod && k === '-') { e.preventDefault(); setZoom(V.zoom / 1.2); }
  if (typing) return;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? step('future', 'history') : step('history', 'future'); } else if (mod && k === 'y') { e.preventDefault(); step('future', 'history'); }
  else if (k === 'delete' || k === 'backspace') delSel(); else if (k === 'escape') { setTool('select'); $('#menu').hidden = true; } else if (k === 'arrowright' && !mod) gotoPage(V.cur + 1); else if (k === 'arrowleft' && !mod) gotoPage(V.cur - 1);
});
let rsT; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { if (V.pdf && !$('#read').hidden && Math.abs(innerWidth - (V.iw || 0)) > 20) { V.iw = innerWidth; const i = V.cur; fitWidth(); gotoPage(i); } }, 200); });
