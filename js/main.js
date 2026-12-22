// Moving between screens, the home screen, opening files and the first-run sample.
const VIEWS = ['home', 'read', 'scan', 'tool'];
function show(v) { if (v !== 'scan') stopCam(); if (v !== 'read') closeDoc(); if (v !== 'tool') { T.gpdf?.destroy(); T.gpdf = null; T.minis = null; } VIEWS.forEach(x => $('#' + x).hidden = x !== v); $('#home').hidden = v !== 'home'; if (v === 'home') recent(); if (v === 'scan') showShot(); scrollTo(0, 0); }
function go(v) { if ($('#' + v).hidden) show(v); if (location.hash !== '#' + v) try { history.pushState(null, '', '#' + v); } catch { } }
addEventListener('popstate', () => { const v = location.hash.slice(1); if (v === 'scan' || v === 'home' || !v) { if ($('#' + (v || 'home')).hidden) show(v || 'home'); } else if ($('#' + v)?.hidden !== false) show('home'); });
document.addEventListener('click', e => { if (e.target.closest('[data-home]')) go('home'); });
$('#goScan').onclick = () => { S.id = false; scanWords(); go('scan'); }; $('#goId').onclick = () => { S.id = true; scanWords(); go('scan'); };
const scanWords = () => { $('#scanTitle').textContent = S.id ? 'Scan an ID card' : 'Scan a document'; $('#scanLead').textContent = S.id ? 'Take the front, then the back. Both sides go on one A4 page.' : 'Lay the paper on a darker surface. The edges are found for you, then shadows and slant are removed.'; $('#scanSize').value = 'a4'; };
// Keep the interface at one size: iPhones ignore the page setting, and trackpad pinches arrive as Ctrl + wheel.
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
$('#zoomV').onclick = () => setZoom(96 / 72);
$('#busyStop').onclick = () => { busy.stop = true; $('#busyMsg').textContent = 'Stopping…'; };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label[tabindex]')) { e.preventDefault(); $('#' + e.target.htmlFor).click(); } });

async function recent() {
  const all = await store.all(); $('#recent').innerHTML = all.map(d => `<div class="file"><button class="o" data-id="${d.id}"><span class="pic">${d.thumb ? `<img alt="" src="${d.thumb}">` : icon('lock')}</span><b>${esc(d.name)}</b><small>${plural(d.pages, 'page')}, ${fmtSize(d.size)}</small></button><button class="del" data-del="${d.id}" aria-label="Remove ${esc(d.name)} from recent files">${icon('close')}</button></div>`).join('');
  $('#recentNote').textContent = !all.length ? 'Files you open or make will be listed here.' : store.db ? 'Kept in this browser only. Save the ones that matter to your device.' : 'This browser is not letting the app keep files, so they are gone when you close the page.';
}
$('#recent').onclick = async e => {
  const o = e.target.closest('[data-id]'), x = e.target.closest('[data-del]');
  if (o) { const d = await store.get(o.dataset.id); if (d) openDoc(d); }
  if (x) { const d = await store.get(x.dataset.del); if (d && await ask({ title: 'Remove this file?', text: `${d.name} and the marks on it will be removed from this browser. Copies saved on your device are not touched.`, ok: 'Remove', danger: true })) { await store.del(d.id); recent(); } }
};
async function openFiles(fs) {
  if (!fs.length) return; const pics = fs.filter(f => f.type.startsWith('image/')), word = fs.find(f => /\.docx$/i.test(f.name)), pdfs = fs.filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (pdfs.length) { busy.show('Opening'); let d; try { for (const f of pdfs) d = await addFile(f.name, await blobBytes(f)); } catch (e) { busy.hide(); return toast(/Invalid PDF/i.test(errText(e)) ? 'That file is damaged or is not a PDF.' : errText(e), true); } finally { busy.hide(); } if (pdfs.length === 1) openDoc(d); else { show('home'); toast(plural(pdfs.length, 'file') + ' added'); } }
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
  for (const [h, t] of [['Mark it up', 'Pick Highlight above and drag across this sentence. Tap any mark afterwards to move it, change its colour or delete it. Undo works on everything you do.'], ['Find a word', 'Press the magnifying glass and type a word such as sentence. Every match is shown on the page, and the arrows step through them.'], ['Sign it', 'Choose Sign, then draw with a finger, type your name or use a photo of your signature. Drag it onto the line on the next page.'], ['Then save', 'Save writes your marks into a new PDF that opens in any reader. The file here stays as it was, so you can come back and change your mind.']]) { p.drawText(h, { x: 64, y, size: 16, font: B, color: ink }); y = para(p, t, 64, y - 24); }
  const q = d.addPage([595.28, 841.89]); q.drawText('Fill in a form', { x: 64, y: 760, size: 24, font: B, color: ink }); para(q, 'The blue boxes are real form fields. Type in them, then save.', 64, 728);
  ['Full name', 'Course or team', 'Date'].forEach((n, i) => { const yy = 676 - i * 56; q.drawText(n, { x: 64, y: yy, size: 11.5, font: R, color: ink }); const f = form.createTextField(n); f.addToPage(q, { x: 200, y: yy - 8, width: 300, height: 26, borderWidth: 1, borderColor: hex('#4fb3e8') }); });
  q.drawText('Meeting day', { x: 64, y: 508, size: 11.5, font: R, color: ink }); const dd = form.createDropdown('Meeting day'); dd.addOptions(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']); dd.addToPage(q, { x: 200, y: 500, width: 160, height: 26 }); const c = form.createCheckBox('Agree'); c.addToPage(q, { x: 64, y: 448, width: 16, height: 16 }); q.drawText('I have read the document', { x: 90, y: 451, size: 11.5, font: R, color: ink }); q.drawLine({ start: { x: 64, y: 340 }, end: { x: 330, y: 340 }, thickness: 1, color: ink }); q.drawText('Signature', { x: 64, y: 324, size: 10, font: R, color: ink });
  return d.save();
}
fillIcons(document); props();
(async () => {
  await store.init(); let seen = false; try { seen = localStorage.getItem('sheaf-sample'); } catch { }
  if (!seen && !(await store.all()).length) try { await addFile('Sample document.pdf', await sample()); try { localStorage.setItem('sheaf-sample', '1'); } catch { } } catch (e) { console.warn(e); }
  show(location.hash === '#scan' ? 'scan' : 'home');
})();
