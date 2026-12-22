// Sharing: make the version you want to send, then hand it to the phone's share menu, a chat app, email or the device.
const APPS = {
  whatsapp: { n: 'WhatsApp', c: '#1fa855', url: 'https://web.whatsapp.com/', p: '<path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-4-1z"/><path d="M9 8.5c0 4 2.500 6.500 6.500 6.500l.5-2-2-1-1 1c-1-.5-2-1.500-2.500-2.500l1-1-1-2z"/>' },
  telegram: { n: 'Telegram', c: '#1c8fd1', url: 'https://web.telegram.org/', p: '<path d="M3 11.500L21 4l-3 16-6-4.500-3 3-.5-5.500z"/><path d="M8.500 13L18 7"/>' },
  viber: { n: 'Viber', c: '#7360f2', url: 'viber://chats', p: '<path d="M5 5c4-2 10-2 14 0 2 4 2 8 0 11-2 1-5 1.500-8 1.300L8 21v-4c-1-.2-2-.5-3-1-2-3-2-7 0-11z"/><path d="M9 8c0 3.500 2 5.500 5.500 5.500l.5-1.500-1.500-1-1 .7-1.500-1.500.7-1-1-1.500z"/>' },
  email: { n: 'Email', c: '#d9482b', url: 'mailto:', p: '<path d="M3 6h18v13H3zM3 7l9 7 9-7"/>' }
};
const KINDS = [['edited', 'PDF with your marks', 'Exactly as you see it', 'hl'], ['original', 'Original PDF', 'Without your marks', 'number'], ['small', 'Smaller PDF', 'Quick to send, light on data', 'compress'], ['locked', 'Locked PDF', 'Opens only with a password', 'lock'], ['jpg', 'Pictures', 'Shows right in the chat', 'jpg'], ['word', 'Word document', 'Text they can edit', 'word'], ['text', 'Text only', 'Paste it into a message', 'txt']];
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip: 'application/zip' };
const asFile = (name, data) => new File([data], name, { type: MIME[name.split('.').pop()] || 'application/octet-stream' });
const canSend = files => { try { return !!navigator.canShare?.({ files }); } catch { return false; } };
const H = { docs: [], kind: '', files: null, run: 0 };

async function shareSheet(docs) {
  H.docs = docs; H.files = null; const one = docs.length === 1, marks = docs.some(hasWork), d = $('#shareDlg');
  const kinds = KINDS.filter(([k]) => k !== 'original' || marks).map(k => k[0] === 'edited' && !marks ? ['edited', 'PDF', 'The document as it is', 'number'] : k);
  H.kind = kinds.some(k => k[0] === pref('share')) ? pref('share') : 'edited';
  $('#shareTitle').textContent = one ? 'Share' : `Share ${docs.length} files`; $('#shareName').value = one ? baseName(docs[0].name) : ''; $('#shareNameBox').hidden = !one;
  $('#shareKinds').innerHTML = kinds.map(([k, n, s, i]) => `<label><input type="radio" name="kind" value="${k}" ${k === H.kind ? 'checked' : ''}>${icon(i)}<span><b>${n}</b><small>${s}</small></span></label>`).join('');
  $('#sharePagesBox').hidden = !one || docs[0].pages < 2; $('#sharePages').value = 'all'; $('#sharePages').options[1].hidden = V.d !== docs[0]; $('#shareRange').hidden = true; $('#shareRange').value = ''; $('#sharePw').value = '';
  $('#shareApps').innerHTML = pref('apps').filter(k => APPS[k]).map(k => `<button type="button" data-app="${k}"><i style="background:${APPS[k].c}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${APPS[k].p}</svg></i>${APPS[k].n}</button>`).join('') + (canSend([asFile('a.pdf', 'x')]) ? `<button type="button" data-app="more"><i class="plain">${icon('share')}</i>More apps</button>` : '') + `<button type="button" data-app="save"><i class="plain">${icon('save')}</i>Save</button><button type="button" data-app="copy" id="shareCopy"><i class="plain">${icon('txt')}</i>Copy text</button>`;
  d.showModal(); makeShare();
}
// Build the chosen version straight away, so the tap on an app can open the share menu at once (browsers insist on that).
async function makeShare() {
  const run = ++H.run, kind = H.kind, note = $('#shareNote'), live = () => run === H.run && $('#shareDlg').open; H.files = null; H.text = '';
  $('#sharePwBox').hidden = kind !== 'locked'; const ready = on => $$('#shareApps button').forEach(b => b.disabled = !on || (b.id === 'shareCopy' && !H.text)); ready(false); $('#shareCopy').hidden = kind !== 'text';
  const pw = $('#sharePw').value; if (kind === 'locked' && pw.length < 4) { note.textContent = 'Type a password of at least 4 characters. Send it to them separately.'; return; }
  note.textContent = 'Getting it ready…'; note.classList.add('wait'); busy.stop = false; await tick();
  try {
    const files = [], extra = [];
    for (const d of H.docs) {
      const src = kind === 'original' ? { ...d, ann: {}, form: {} } : d, base = (H.docs.length === 1 && $('#shareName').value.trim() || baseName(d.name)).replace(/[\\/:*?"<>|]/g, ' '); let bytes = await bake(src);
      const which = $('#sharePages').value; if (which !== 'all' && H.docs.length === 1) { const list = which === 'this' ? [V.cur] : parseRanges($('#shareRange').value, d.pages).flat(); bytes = await pick(await PDFDocument.load(bytes), list.map(i => ({ i, r: 0 }))); }
      const f = { name: base + '.pdf', bytes, ann: {}, form: {}, imgs: {} }; if (!live()) return;
      if (kind === 'jpg') { const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise, n = pdf.numPages; for (let i = 1; i <= n; i++) { if (!live()) return pdf.destroy(); note.textContent = `Picture ${i} of ${n}…`; const p = await pdf.getPage(i); files.push(asFile(n === 1 ? base + '.jpg' : `${base} ${String(i).padStart(String(n).length, '0')}.jpg`, await toBlob(await renderPage(p, 150 / 72), 'image/jpeg', .85))); p.cleanup(); } pdf.destroy(); }
      else if (kind === 'word') { const r = await toWord(f); files.push(asFile(base + '.docx', r.data)); extra.push('Text and headings only, not pictures or layout'); }
      else if (kind === 'text') { const r = await RUN.totext([f]); H.text += (H.text ? '\n\n' : '') + r.text; files.push(asFile(base + '.txt', r.text)); }
      else {
        if (kind === 'small') { const was = bytes.length, now = await compressBytes(bytes, pref('level')); if (now.length < was * .97) { bytes = now; extra.push(`${Math.round(100 - now.length / was * 100)}% smaller`); } else extra.push('This file was already small'); }
        const lock = kind === 'locked' ? pw : d.locked ? d.pw : ''; if (kind !== 'locked' && lock) extra.push('Still locked with its own password');
        if (pref('strip') || lock) bytes = await finish(bytes, lock); files.push(asFile(base + '.pdf', bytes));
      }
    }
    if (kind === 'original' && H.docs.some(d => Object.values(d.ann || {}).flat().some(a => a.t === 'redact'))) extra.push('Careful: your redactions are not in this version, so the hidden text can be read');
    if (!live()) return; H.files = files; const size = files.reduce((s, f) => s + f.size, 0); note.textContent = [files.length > 1 ? plural(files.length, kind === 'jpg' ? 'picture' : 'file') : '', fmtSize(size), ...new Set(extra)].filter(Boolean).join('. ') + '.'; ready(true);
  } catch (e) { if (live()) note.textContent = errText(e); } finally { if (run === H.run) note.classList.remove('wait'); }
}
async function finish(bytes, lock) { // drop hidden details and add a password
  const d = await PDFDocument.load(bytes, { updateMetadata: false }), c = d.context, N = PDFName.of;
  if (pref('strip')) { if (c.trailerInfo.Info) { if (c.trailerInfo.Info instanceof PDFLib.PDFRef) c.delete(c.trailerInfo.Info); delete c.trailerInfo.Info; } const m = d.catalog.get(N('Metadata')); if (m) { if (m instanceof PDFLib.PDFRef) c.delete(m); d.catalog.delete(N('Metadata')); } }
  if (lock) d.encrypt({ userPassword: lock, ownerPassword: lock }); return d.save();
}
$('#shareKinds').onchange = e => { H.kind = e.target.value; makeShare(); };
$('#sharePages').onchange = e => { const r = e.target.value === 'range'; $('#shareRange').hidden = !r; if (r) { $('#shareRange').focus(); H.run++; $('#shareNote').textContent = 'Type the pages, such as 1-3, 5.'; $$('#shareApps button').forEach(b => b.disabled = true); } else makeShare(); };
let shT; for (const k of ['#shareRange', '#sharePw', '#shareName']) $(k).oninput = () => { H.files = null; $$('#shareApps button').forEach(b => b.disabled = true); clearTimeout(shT); shT = setTimeout(makeShare, 500); };
$('#shareDlg').onclose = () => { H.run++; busy.stop = false; };
$('#shareApps').onclick = e => { const k = e.target.closest('button')?.dataset.app; if (k && H.files) send(k, H.files, H.text); };

async function send(app, files, text) {
  if (app === 'copy') { try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into your message.'); $('#shareDlg').close(); } catch { toast('Copying is blocked here. Use Save instead.', true); } return; }
  if (app === 'save') { $('#shareDlg').close(); return saveAll(files); }
  if (app === 'whatsapp' && text && text.length < 1500) { openOut('https://wa.me/?text=' + encodeURIComponent(text)); return $('#shareDlg').close(); }
  if (canSend(files)) {
    try { await navigator.share(text && text.length < 4000 ? { text } : { files }); $('#shareDlg').close(); return; }
    catch (e) { if (e.name === 'AbortError') return; console.warn('Share menu refused', e); }
  }
  // No share menu for this kind of file here: save it, then open the app so it can be attached.
  $('#shareDlg').close(); await saveAll(files); const a = APPS[app]; if (!a) return;
  if (await ask({ title: `Attach it in ${a.n}`, text: `This browser cannot pass ${files.length > 1 ? 'these files' : 'this file'} to ${a.n} directly, so it was saved to your device first. Open ${a.n}, choose the person, then attach ${files.length > 1 ? 'the saved file' : files[0].name}.`, ok: 'Open ' + a.n, cancel: 'Not now' })) openOut(app === 'email' ? `mailto:?subject=${encodeURIComponent(baseName(files[0].name))}` : a.url);
}
function openOut(url) { const a = document.createElement('a'); a.href = url; if (/^http/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; } document.body.append(a); a.click(); a.remove(); }
async function saveAll(files) { if (files.length === 1) return saveFile(files[0].name, files[0]); busy.show('Packing files'); let z; try { z = await zip(files.map(f => ({ name: f.name, data: f }))); } finally { busy.hide(); } return saveFile(baseName(files[0].name) + ' and more.zip', z); }
