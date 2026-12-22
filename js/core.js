// Shared helpers: DOM, storage, saving files, and the PDF operations used by the viewer, scanner and tools.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(1) + ' GB';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const baseName = n => n.replace(/\.[a-z0-9]{2,5}$/i, '');
const tick = () => new Promise(r => setTimeout(r));
const errText = e => String(e?.message || e || 'Something went wrong').slice(0, 240);

const ICON = {
  extract: '<path d="M13 4H5v16h14v-8M12 12l8-8M14.500 4H20v5.500"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>', share: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1"/>', star: '<path d="M12 4l2.500 5.200 5.500.7-4 3.900 1 5.700-5-2.800-5 2.800 1-5.700-4-3.900 5.500-.7z"/>', flow: '<path d="M4 6h16M4 10.500h16M4 15h16M4 19.500h9"/>', talk: '<path d="M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>',
  open: '<path d="M3 7h6l2 2h10v10H3z"/>', scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  side: '<path d="M4 5h16v14H4zM9 5v14"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-3"/>', redo: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 000 10h3"/>',
  rotate: '<path d="M19 12a7 7 0 11-2-5M19 3v5h-5"/>', night: '<path d="M19 14A8 8 0 0110 5a8 8 0 109 9z"/>', more: '<g fill="currentColor"><circle cx="5.5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18.5" cy="12" r="1"/></g>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  select: '<path d="M6 4l12 8-6 1-3 6z"/>', hl: '<path d="M8 13l7-8 4 4-8 7zM8 13l3 3-3 2H5zM4 21h16"/>', ul: '<path d="M7 4v7a5 5 0 0010 0V4M6 20h12"/>', st: '<path d="M4 12h16M16 7c-1-2-7-3-8 0s1 4 4 5 5 2 4 5-7 2-8 0"/>',
  ink: '<path d="M4 18c3-9 6-13 8-12s-4 9-2 10 4-6 6-5-1 5 4 4"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', sign: '<path d="M4 20h16M5 16l1-4 9-9 3 3-9 9z"/>', note: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>',
  rect: '<path d="M4 6h16v12H4z"/>', ellipse: '<ellipse cx="12" cy="12" rx="8" ry="6"/>', arrow: '<path d="M5 19L19 5M10 5h9v9"/>', white: '<path d="M4 15l9-10 7 6-8 9H8zM9 10l7 6"/>', redact: '<path d="M4 5h16M4 19h10"/><path fill="currentColor" d="M4 9h16v6H4z"/>', erase: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', image: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15" cy="9" r="1"/>',
  merge: '<path d="M4 4h7v7M20 4h-7v7M12 11v9M8 16l4 4 4-4"/>', split: '<path d="M12 4v5l-6 8M12 9l6 8M3 14l3 4 4-2M21 14l-3 4-4-2"/>', organize: '<path d="M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', compress: '<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>', crop: '<path d="M7 3v14h14M3 7h14v14"/>',
  jpg: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>', word: '<path d="M6 3h9l4 4v14H6zM9 11l1.5 6 1.5-5 1.5 5 1.5-6"/>', txt: '<path d="M6 3h9l4 4v14H6zM9 10h7M9 13h7M9 16h4"/>', lock: '<path d="M5 11h14v9H5zM8 11V8a4 4 0 018 0v3"/>', unlock: '<path d="M5 11h14v9H5zM8 11V8a4 4 0 017-2"/>',
  stamp: '<path d="M9 13c1-3-1-4-1-6a4 4 0 018 0c0 2-2 3-1 6h4v4H5v-4zM5 21h14"/>', number: '<path d="M6 3h12v18H6zM10 17h4"/>', flat: '<path d="M12 4l9 5-9 5-9-5zM3 14l9 5 9-5"/>', ocr: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9h6M12 9v7"/>', cam: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3"/>', check: '<path d="M5 13l4 4L19 7"/>', print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>', fit: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', id: '<path d="M3 6h18v12H3zM13 10h5M13 14h5"/><circle cx="8" cy="11" r="2"/><path d="M5 16c1-3 5-3 6 0"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
const fillIcons = r => $$('[data-i]', r).forEach(e => { e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)); e.removeAttribute('data-i'); });

// ---------- messages ----------
let toastT;
function toast(msg, bad, act) { const t = $('#toast'); t.textContent = msg; if (act) { const b = document.createElement('button'); b.textContent = act.n; b.onclick = () => { t.className = ''; act.f(); }; t.append(b); } t.className = 'show' + (bad ? ' bad' : '') + (act ? ' act' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', bad || act ? 6000 : 3000); }
const busy = {
  stop: false,
  show(m, cancel) { busy.stop = false; $('#busy').hidden = false; $('#busyMsg').textContent = m; $('#busyBar').style.width = '0'; $('#busyStop').hidden = !cancel; },
  async set(p, m) { $('#busyBar').style.width = Math.round(p * 100) + '%'; if (m) $('#busyMsg').textContent = m; await tick(); if (busy.stop) throw new Error('Stopped'); },
  hide() { $('#busy').hidden = true; }
};
// A small form dialog. fields: [{id,label,type,value,options,placeholder}]. Resolves to values, or null when dismissed.
function ask({ title, text = '', fields = [], ok = 'OK', cancel = 'Cancel', danger }) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${fields.map(f => `<label for="ask-${f.id}">${esc(f.label)}</label>${f.type === 'area' ? `<textarea id="ask-${f.id}" rows="4">${esc(f.value || '')}</textarea>` : f.type === 'select' ? `<select id="ask-${f.id}">${f.options.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select>` : `<input id="ask-${f.id}" type="${f.type || 'text'}" value="${esc(f.value || '')}" autocomplete="off">`}`).join('')}<div class="row end">${cancel ? `<button type="button" class="btn quiet" data-x>${esc(cancel)}</button>` : ''}<button class="btn ${danger ? 'danger' : 'main'}">${esc(ok)}</button></div></form>`;
    document.body.append(d);
    let out = null;
    $('form', d).onsubmit = () => { out = Object.fromEntries(fields.map(f => [f.id, $('#ask-' + f.id, d).value])); };
    const x = $('[data-x]', d); if (x) x.onclick = () => d.close();
    d.onclose = () => { d.remove(); res(out); };
    d.showModal(); $('input,textarea', d)?.select();
  });
}

// ---------- library kept in this browser ----------
const mem = new Map();
const store = {
  db: null,
  async init() {
    try {
      store.db = await new Promise((ok, no) => { const r = indexedDB.open('sheaf', 1); /* first name of the app: keep it, or saved files vanish */ r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = no; });
    } catch { store.db = null; }
  },
  run(mode, f) { return new Promise((ok, no) => { const t = store.db.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); },
  async put(d) { const { pdf, history, future, ...rec } = d; if (!store.db || mem.has(d.id) || (!pref('keep') && !await store.run('readonly', s => s.getKey(d.id)))) return void mem.set(d.id, rec); try { await store.run('readwrite', s => s.put(rec)); } catch { mem.set(d.id, rec); toast('This browser is out of space, so this file is kept only until you close the page.', true); } },
  async get(id) { return mem.get(id) || (store.db ? store.run('readonly', s => s.get(id)) : undefined); },
  async patch(id, change) { const d = await store.get(id); if (d) await store.put({ ...d, ...change }); },
  // The list without the documents themselves, read one at a time so a big library does not fill the memory
  async all() {
    const a = []; if (store.db) await store.run('readonly', s => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (c) { const { bytes, imgs, ann, form, ...d } = c.value; a.push(d); c.continue(); } }; });
    return [...a.filter(d => !mem.has(d.id)), ...mem.values()].sort((a, b) => b.when - a.when);
  },
  async del(id) { mem.delete(id); if (store.db) await store.run('readwrite', s => s.delete(id)); }
};

// ---------- saving to the device ----------
let saver = null;
if (window.claude?.use) window.claude.use('downloads').then(d => { saver = d; }).catch(() => {});
async function saveFile(name, data) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  if (window.claude?.use) {
    saver = saver || await window.claude.use('downloads');
    if (!saver) return toast('Saving is not available in this view. Open the page on claude.ai in a browser.', true);
    try { await saver.save({ filename: name, data: blob }); toast('Saved ' + name); }
    catch (e) { if (e.code !== 'declined') toast(e.code === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser instead.' : e.code === 'rate_limited' ? 'Another save is still open. Finish it, then try again.' : 'Could not save: ' + errText(e), true); }
    return;
  }
  if (navigator.standalone) { // installed on an iPhone or iPad: the share sheet is the dependable way to save
    const file = new File([blob], name, { type: { pdf: 'application/pdf', zip: 'application/zip', jpg: 'image/jpeg', txt: 'text/plain' }[name.split('.').pop()] || 'application/octet-stream' });
    if (navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }); } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError' && await ask({ title: 'Your file is ready', text: name, ok: 'Save or share' })) try { return await navigator.share({ files: [file] }); } catch (x) { if (x.name === 'AbortError') return; } else if (e.name === 'NotAllowedError') return;
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const libs = {};
const loadLib = src => libs[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; no(new Error('A part of the app did not load. Check your connection and try again.')); }; document.head.append(s); });

// ---------- PDF basics ----------
const { PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFArray, PDFRawStream, PDFString, PDFHexString, PDFNumber, BlendMode, TextRenderingMode, setTextRenderingMode } = PDFLib;
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

// Open for display. Asks for the password when one is needed and keeps it on the record for this session.
function openPdf(d) {
  const task = pdfjsLib.getDocument({ data: d.bytes.slice(), password: d.pw, isEvalSupported: false });
  let tries = 0;
  task.onPassword = async (give, why) => {
    const hid = !$('#busy').hidden; busy.hide();
    const r = await ask({ title: 'This file is locked', text: tries++ || why === 2 ? 'That password did not work. Try again.' : `Enter the password for ${d.name}.`, fields: [{ id: 'pw', label: 'Password', type: 'password' }], ok: 'Unlock' });
    if (hid) $('#busy').hidden = false;
    if (r) { d.pw = r.pw; give(r.pw); } else give(new Error('Password needed to open this file'));
  };
  return task.promise;
}
async function loadEdit(bytes, pw) {
  const probe = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  if (!probe.isEncrypted) return probe;
  const d = await PDFDocument.load(bytes, { password: pw || '', updateMetadata: false }), N = PDFName.of;
  // The library carries the old lock record and index along; drop them or the saved file still claims to be locked.
  for (const [ref, x] of d.context.enumerateIndirectObjects()) { const k = x.dict instanceof PDFLib.PDFDict ? x.dict : x; if (k instanceof PDFLib.PDFDict && (k.get(N('Type')) === N('XRef') || (k.get(N('Filter')) === N('Standard') && k.has(N('O')) && k.has(N('U'))))) d.context.delete(ref); }
  return d;
}
async function renderPage(page, scale, opts = {}) {
  let vp = page.getViewport({ scale, rotation: (page.rotate + (opts.rot || 0)) % 360 });
  const max = 16e6, area = vp.width * vp.height; if (area > max) vp = page.getViewport({ scale: scale * Math.sqrt(max / area), rotation: vp.rotation });
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
  const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, viewport: vp, annotationMode: opts.forms === false ? pdfjsLib.AnnotationMode.ENABLE_FORMS : pdfjsLib.AnnotationMode.ENABLE }).promise;
  return c;
}
const toBlob = (c, type = 'image/jpeg', q = .85) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The picture is too large for this device.')), type, q));
const blobBytes = async b => new Uint8Array(await b.arrayBuffer());

async function addFile(name, bytes, extra = {}) {
  const d = { id: uid(), name, bytes, size: bytes.length, when: Date.now(), pages: 0, ann: {}, form: {}, imgs: {}, last: 1, ...extra };
  const pdf = await openPdf(d); d.pages = pdf.numPages;
  if (d.pw && !extra.pw) d.locked = true;
  try { const p = await pdf.getPage(1), w = p.getViewport({ scale: 1 }).width; d.thumb = d.locked ? '' : (await renderPage(p, 240 / w)).toDataURL('image/jpeg', .75); } catch { d.thumb = ''; }
  pdf.destroy();
  const { pw, ...rec } = d; await store.put(rec);
  return d;
}

// Text drawing that also copes with scripts the built-in PDF fonts lack (they are drawn as a picture).
const canEncode = (font, s) => /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/.test(s);
async function drawText(doc, page, font, s, { x, y, size, color = '#000000', rot = 0, opacity = 1, css = '' }) {
  if (!s) return;
  if (canEncode(font, s)) return page.drawText(s, { x, y, size, font, color: hex(color), rotate: degrees(rot), opacity });
  const k = 4, c = document.createElement('canvas'); let g = c.getContext('2d'); const f = `${css} ${size * k}px Arial, sans-serif`; g.font = f;
  const w = g.measureText(s).width; c.width = Math.ceil(w) + 8; c.height = Math.ceil(size * k * 1.6);
  g = c.getContext('2d'); g.font = f; g.fillStyle = color; g.direction = 'ltr'; g.fillText(s, 0, size * k * 1.15); // same order as the page shows on screen
  const im = await doc.embedPng(await blobBytes(await toBlob(c, 'image/png'))), a = rot * Math.PI / 180, dy = -(c.height / k - size * 1.15);
  page.drawImage(im, { x: x - Math.sin(a) * dy, y: y + Math.cos(a) * dy, width: c.width / k, height: c.height / k, rotate: degrees(rot), opacity });
}
function textWidth(font, s, size) {
  if (canEncode(font, s)) return font.widthOfTextAtSize(s, size);
  const g = document.createElement('canvas').getContext('2d'); g.font = size + 'px Arial, sans-serif'; return g.measureText(s).width;
}

// Shape outline shared by the screen overlay and the saved file. Points are in PDF units.
function arrowHead([x1, y1], [x2, y2], w) {
  const a = Math.atan2(y2 - y1, x2 - x1), n = 8 + w * 2.5;
  return [-.45, .45].map(d => [x2 - n * Math.cos(a + d), y2 - n * Math.sin(a + d)]);
}
const box = a => ({ x: Math.min(a.p[0][0], a.p[1][0]), y: Math.min(a.p[0][1], a.p[1][1]), width: Math.abs(a.p[0][0] - a.p[1][0]), height: Math.abs(a.p[0][1] - a.p[1][1]) });
const hasWork = d => Object.values(d.ann || {}).some(a => a.length) || Object.keys(d.form || {}).length > 0;

// Produce the file with every mark, form answer and redaction written in.
async function bake(d, { relock } = {}) {
  if (!hasWork(d)) return relock || !d.locked ? d.bytes : (await loadEdit(d.bytes, d.pw)).save();
  const doc = await loadEdit(d.bytes, d.pw), font = await doc.embedFont(StandardFonts.Helvetica), imgs = {};
  if (Object.keys(d.form || {}).length) {
    const form = doc.getForm();
    for (const [k, v] of Object.entries(d.form)) try {
      const f = form.getField(k);
      if (f instanceof PDFLib.PDFTextField) { const m = f.getMaxLength(); f.setText(m ? v.slice(0, m) : v); }
      else if (f instanceof PDFLib.PDFCheckBox) v ? f.check() : f.uncheck();
      else if (f instanceof PDFLib.PDFRadioGroup) {
        const opts = f.getOptions(); if (opts.includes(v)) f.select(v); else if (opts[+v] !== undefined) f.select(opts[+v]);
      } else if (f.select) v ? f.select(v) : f.clear();
    } catch (e) { console.warn('Form field', k, e); }
    try { form.updateFieldAppearances(font); } catch { form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFLib.PDFBool.True); }
  }
  const pages = doc.getPages(), burn = [];
  for (const [i, list] of Object.entries(d.ann || {})) {
    const pg = pages[i]; if (!pg) continue;
    for (const a of list) {
      const color = hex(a.c || '#000000'), line = { thickness: a.w, color, lineCap: PDFLib.LineCapStyle.Round };
      if (a.t === 'hl') a.r.forEach(r => pg.drawRectangle({ x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1], color, blendMode: BlendMode.Multiply }));
      else if (a.t === 'ul' || a.t === 'st') a.r.forEach(r => { const [p, q] = markLine(a, r); pg.drawLine({ start: { x: p[0], y: p[1] }, end: { x: q[0], y: q[1] }, thickness: 1.2, color }); });
      else if (a.t === 'ink') pg.drawSvgPath(inkPath(a.p, true), { x: 0, y: 0, borderColor: color, borderWidth: a.w, borderLineCap: PDFLib.LineCapStyle.Round });
      else if (a.t === 'rect') pg.drawRectangle({ ...box(a), borderColor: color, borderWidth: a.w });
      else if (a.t === 'white') pg.drawRectangle({ ...box(a), color: rgb(1, 1, 1) });
      else if (a.t === 'ellipse') { const b = box(a); pg.drawEllipse({ x: b.x + b.width / 2, y: b.y + b.height / 2, xScale: b.width / 2, yScale: b.height / 2, borderColor: color, borderWidth: a.w }); }
      else if (a.t === 'arrow') { const L = (p, q) => pg.drawLine({ start: { x: p[0], y: p[1] }, end: { x: q[0], y: q[1] }, ...line }); L(a.p[0], a.p[1]); arrowHead(a.p[0], a.p[1], a.w).forEach(h => L(a.p[1], h)); }
      else if (a.t === 'text') { const r = a.rot * Math.PI / 180; let n = 0; for (const ln of a.s.split('\n')) { const dy = -(n++) * a.size * 1.25; await drawText(doc, pg, font, ln, { x: a.x - Math.sin(r) * dy, y: a.y + Math.cos(r) * dy, size: a.size, color: a.c, rot: a.rot }); } }
      else if (a.t === 'img') { const src = d.imgs[a.img]; imgs[a.img] ||= await (src.startsWith('data:image/png') ? doc.embedPng(src) : doc.embedJpg(src)); pg.drawImage(imgs[a.img], { x: a.x, y: a.y, width: a.W, height: a.H, rotate: degrees(a.rot) }); }
      else if (a.t === 'note') {
        const n = doc.context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [a.x, a.y - 20, a.x + 20, a.y], C: [.48, .17, 1], F: 28, Name: 'Comment', Open: false });
        n.set(PDFName.of('Contents'), PDFHexString.fromText(a.s)); n.set(PDFName.of('T'), PDFHexString.fromText(pref('author') || 'Docora')); pg.node.addAnnot(doc.context.register(n));
      }
      else if (a.t === 'redact') { pg.drawRectangle({ ...box(a), color: rgb(0, 0, 0) }); burn.push(+i); }
    }
  }
  let bytes = await doc.save();
  if (burn.length) bytes = await flattenPages(bytes, new Set(burn), 200);
  if (relock && d.locked) { const x = await PDFDocument.load(bytes); x.encrypt({ userPassword: d.pw, ownerPassword: d.pw }); bytes = await x.save(); }
  return bytes;
}
// Replace pages with pictures of themselves, in a brand new file, so covered text and old objects do not survive.
async function flattenPages(bytes, which, dpi, q = .88, step) {
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise, src = await PDFDocument.load(bytes), out = await PDFDocument.create();
  for (let i = 0; i < pdf.numPages; i++) {
    if (step) await step(i / pdf.numPages);
    if (which && !which.has(i)) { const [c] = await out.copyPages(src, [i]); out.addPage(c); continue; }
    const p = await pdf.getPage(i + 1), v = p.getViewport({ scale: 1 }), im = await out.embedJpg(await blobBytes(await toBlob(await renderPage(p, dpi / 72), 'image/jpeg', q)));
    out.addPage([v.width, v.height]).drawImage(im, { x: 0, y: 0, width: v.width, height: v.height }); p.cleanup();
  }
  pdf.destroy(); return out.save();
}
function inkPath(p, flip) {
  const y = v => (flip ? -v : v).toFixed(2), x = v => v.toFixed(2);
  if (p.length < 3) { const q = p[1] || [p[0][0] + .1, p[0][1]]; return `M${x(p[0][0])} ${y(p[0][1])}L${x(q[0])} ${y(q[1])}`; }
  let s = `M${x(p[0][0])} ${y(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) s += `Q${x(p[i][0])} ${y(p[i][1])} ${x((p[i][0] + p[i + 1][0]) / 2)} ${y((p[i][1] + p[i + 1][1]) / 2)}`;
  const l = p[p.length - 1]; return s + `L${x(l[0])} ${y(l[1])}`;
}
// Where an underline or strike line sits in a text box, given how the page was turned when it was made.
function markLine(a, [x1, y1, x2, y2]) {
  const k = a.t === 'ul' ? .06 : .48, w = x2 - x1, h = y2 - y1;
  return { 0: [[x1, y1 + h * k], [x2, y1 + h * k]], 90: [[x2 - w * k, y1], [x2 - w * k, y2]], 180: [[x1, y2 - h * k], [x2, y2 - h * k]], 270: [[x1 + w * k, y1], [x1 + w * k, y2]] }[a.rot || 0];
}

// ---------- reading text ----------
async function pageText(page) {
  const items = (await page.getTextContent()).items.filter(i => i.str !== undefined), v = page.getViewport({ scale: 1 }), lines = [];
  for (const it of items) {
    if (!it.str) { if (it.hasEOL && lines.length) lines[lines.length - 1].end = true; continue; }
    const m = pdfjsLib.Util.transform(v.transform, it.transform), size = Math.hypot(m[2], m[3]) || 10, x = m[4], y = m[5], last = lines[lines.length - 1];
    if (last && !last.end && Math.abs(last.y - y) < size * .5) { last.s += (x - last.x2 > size * .15 && !/\s$/.test(last.s) && !/^\s/.test(it.str) ? ' ' : '') + it.str; last.x2 = x + it.width; }
    else if (it.str.trim()) lines.push({ s: it.str, x, y, x2: x + it.width, size, font: it.fontName });
    if (it.hasEOL && lines.length) lines[lines.length - 1].end = true;
  }
  return lines;
}
function paragraphs(lines) {
  const out = [], right = Math.max(...lines.map(l => l.x2), 0);
  for (const l of lines) {
    const p = out[out.length - 1], prev = p?.last, bullet = /^\s*([•●▪–-]|\d{1,2}[.)])\s/.test(l.s);
    if (p && !bullet && Math.abs(prev.size - l.size) < 1 && l.y > prev.y && l.y - prev.y < l.size * 1.75 && prev.x2 > right - (right - l.x) * .22) { p.s = p.s.trimEnd() + (/[a-z]-$/.test(p.s) ? '' : ' ') + l.s.trimStart(); p.last = l; }
    else out.push({ s: l.s, size: l.size, x: l.x, last: l });
  }
  return out;
}

// ---------- text recognition ----------
let ocrW;
async function ocrWorker() {
  await loadLib('lib/tesseract.min.js');
  return ocrW ||= Tesseract.createWorker('eng', 1, { workerPath: new URL('js/ocr-worker.js', document.baseURI).href, workerBlobURL: false, corePath: new URL('lib', document.baseURI).href, langPath: 'local', gzip: false, cacheMethod: 'none' }).catch(e => { ocrW = null; throw e; });
}
async function readImage(canvas) { return (await (await ocrWorker()).recognize(canvas)).data; }
// Lay recognised words invisibly over a page. map(x, y) turns picture pixels into PDF points; rot is the page turn.
function layWords(page, font, words, map, rot = 0) {
  page.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));
  for (const w of words) {
    const s = [...w.text].filter(c => canEncode(font, c)).join(''); if (!s.trim()) continue;
    const { x0, y0, x1, y1 } = w.bbox, [ax, ay] = map(x0, y1), [bx, by] = map(x1, y1), [cx, cy] = map(x0, y0);
    const wide = Math.hypot(bx - ax, by - ay), tall = Math.hypot(cx - ax, cy - ay), size = clamp(wide / font.widthOfTextAtSize(s, 1), tall * .5, tall * 1.6), r = rot * Math.PI / 180, up = tall * .18;
    page.drawText(s, { x: ax - Math.sin(r) * up, y: ay + Math.cos(r) * up, size, font, rotate: degrees(rot) });
  }
  page.pushOperators(setTextRenderingMode(TextRenderingMode.Fill));
}
