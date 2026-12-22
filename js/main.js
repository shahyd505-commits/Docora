// Moving between screens, the home screen, opening files and the first-run sample.
const TABS = ['home', 'files', 'toolbox', 'setup'], VIEWS = [...TABS, 'read', 'scan', 'tool'], DRAW = { home: drawHome, files: drawFiles, setup: drawSettings, scan: () => showShot() }; let tab = 'home';
function show(v) {
  if (v !== 'scan') stopCam(); if (v !== 'read') closeDoc(); if (v !== 'tool') { T.gpdf?.destroy(); T.gpdf = null; T.minis = null; } if (v !== 'files') L.pick = null; if (TABS.includes(v)) tab = v;
  VIEWS.forEach(x => $('#' + x).hidden = x !== v); document.body.dataset.v = v; $$('#nav [data-go]').forEach(b => b.toggleAttribute('aria-current', b.dataset.go === (v === 'tool' ? 'toolbox' : v))); DRAW[v]?.(); scrollTo(0, 0);
}
function go(v) { if ($('#' + v).hidden) show(v); if (location.hash !== '#' + v) try { history.pushState(null, '', '#' + v); } catch { } }
addEventListener('popstate', () => { const v = location.hash.slice(1) || 'home'; if (TABS.includes(v) || v === 'scan') { if ($('#' + v).hidden) show(v); } else if ($('#' + v)?.hidden !== false) show(tab); });
document.addEventListener('click', e => { if (e.target.closest('[data-home]')) go(tab); const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
const startScan = id => { S.id = id; scanWords(); go('scan'); };
$('#goScan').onclick = $('#navScan').onclick = () => startScan(false); $('#goId').onclick = () => startScan(true); $('#goSign').onclick = () => startTool('signit');
const scanWords = () => { $('#scanTitle').textContent = S.id ? 'Scan an ID card' : 'Scan a document'; $('#scanLead').textContent = S.id ? 'Take the front, then the back. Both sides go on one A4 page.' : 'Lay the paper on a darker surface. The edges are found for you, then shadows and slant are removed.'; };
// Keep the interface at one size: iPhones ignore the page setting, and trackpad pinches arrive as Ctrl + wheel.
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
$('#zoomV').onclick = () => setZoom(96 / 72);
$('#busyStop').onclick = () => { busy.stop = true; $('#busyMsg').textContent = 'Stopping…'; };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label[tabindex]')) { e.preventDefault(); $('#' + e.target.htmlFor).click(); } });

async function openFiles(fs) {
  if (!fs.length) return; const pics = fs.filter(f => f.type.startsWith('image/')), word = fs.find(f => /\.docx$/i.test(f.name)), pdfs = fs.filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (pdfs.length) { busy.show('Opening'); let d; try { for (const f of pdfs) d = await addFile(f.name, await blobBytes(f)); } catch (e) { busy.hide(); return toast(/Invalid PDF/i.test(errText(e)) ? 'That file is damaged or is not a PDF.' : errText(e), true); } finally { busy.hide(); } if (pdfs.length === 1) openDoc(d); else { go('files'); drawFiles(); toast(plural(pdfs.length, 'file') + ' added'); } }
  else if (pics.length) addPhotos(pics); else if (word) { await startTool('fromword'); takeFiles([word]); } else toast('Open a PDF, a picture or a Word .docx file.', true);
}
$('#openFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; openFiles(f); };
let depth = 0; const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; $('#dropHint').hidden = false; } }); addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; $('#dropHint').hidden = true; } }); addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; $('#dropHint').hidden = true; const f = [...e.dataTransfer.files]; if (!$('#tool').hidden && !$('#toolMain').hidden) takeFiles(f); else if (!$('#scan').hidden) addPhotos(f.filter(x => x.type.startsWith('image/'))); else openFiles(f); });

// A short sample so every tool has something to try on.
async function sample() {
  const d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.Helvetica), B = await d.embedFont(StandardFonts.HelveticaBold), ink = hex('#10223a'), form = d.getForm();
  const para = (p, s, x, y, size = 11.5, w = 460) => { let l = ''; for (const k of s.split(' ')) { if (R.widthOfTextAtSize(l + k, size) > w) { p.drawText(l.trim(), { x, y, size, font: R, color: ink }); y -= size * 1.55; l = ''; } l += k + ' '; } p.drawText(l.trim(), { x, y, size, font: R, color: ink }); return y - size * 2.3; };
  const p = d.addPage([595.28, 841.89]); p.drawRectangle({ x: 0, y: 742, width: 596, height: 100, color: hex('#4fb3e8') }); p.drawText('Try things out here', { x: 64, y: 780, size: 30, font: B, color: ink }); let y = 700;
  for (const [h, t] of [['Mark it up', 'Choose Highlight, then drag across this sentence. Tap any mark afterwards to move it, change its colour or delete it. Undo works on everything you do.'], ['Find a word', 'Press the magnifying glass and type a word such as sentence. Every match is shown on the page, and the arrows step through them.'], ['Sign it', 'Choose Sign, then draw with a finger, type your name or use a photo of your signature. Drag it onto the line on the next page.'], ['Then share', 'Share sends it as a full PDF, a smaller one, a locked one, pictures, Word or plain text. The file here stays as it was, so you can come back and change your mind.']]) { p.drawText(h, { x: 64, y, size: 16, font: B, color: ink }); y = para(p, t, 64, y - 24); }
  const q = d.addPage([595.28, 841.89]); q.drawText('Fill in a form', { x: 64, y: 760, size: 24, font: B, color: ink }); para(q, 'The blue boxes are real form fields. Type in them, then save.', 64, 728);
  ['Full name', 'Course or team', 'Date'].forEach((n, i) => { const yy = 676 - i * 56; q.drawText(n, { x: 64, y: yy, size: 11.5, font: R, color: ink }); const f = form.createTextField(n); f.addToPage(q, { x: 200, y: yy - 8, width: 300, height: 26, borderWidth: 1, borderColor: hex('#4fb3e8') }); });
  q.drawText('Meeting day', { x: 64, y: 508, size: 11.5, font: R, color: ink }); const dd = form.createDropdown('Meeting day'); dd.addOptions(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']); dd.addToPage(q, { x: 200, y: 500, width: 160, height: 26 }); const c = form.createCheckBox('Agree'); c.addToPage(q, { x: 64, y: 448, width: 16, height: 16 }); q.drawText('I have read the document', { x: 90, y: 451, size: 11.5, font: R, color: ink }); q.drawLine({ start: { x: 64, y: 340 }, end: { x: 330, y: 340 }, thickness: 1, color: ink }); q.drawText('Signature', { x: 64, y: 324, size: 10, font: R, color: ink });
  return d.save();
}
fillIcons(document); props();
(async () => {
  await store.init(); let seen = false; try { seen = localStorage.getItem('sheaf-sample'); } catch { }
  if (!seen && !(await store.all()).length) try { await addFile('Sample document.pdf', await sample()); try { localStorage.setItem('sheaf-sample', '1'); } catch { } } catch (e) { console.warn(e); }
  await clearOld(); const v = location.hash.slice(1); show(TABS.includes(v) || v === 'scan' ? v : 'home');
  if ('launchQueue' in window) launchQueue.setConsumer(async p => { if (p.files?.length) openFiles(await Promise.all(p.files.map(h => h.getFile()))); }); // opened from the computer's file manager
  if (new URLSearchParams(location.search).has('inbox')) { // sent here from another app's share menu; the service worker put the files aside
    history.replaceState(null, '', location.pathname + '#home'); try { const c = await caches.open('inbox-docora'), fs = []; for (const k of await c.keys()) { const r = await c.match(k), b = await r.blob(); fs.push(new File([b], decodeURIComponent(r.headers.get('x-name')), { type: b.type })); await c.delete(k); } openFiles(fs); } catch (e) { toast('The shared file did not arrive. Try sharing it again.', true); }
  }
})();
