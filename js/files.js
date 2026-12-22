// Home and Files: recent work, folders, stars, search and what you can do with a file.
const L = { all: [], q: '', chip: 'all', pick: null };
async function fullDoc(id) { if (V.d?.id === id) return V.d; const d = await store.get(id); if (d?.locked && !d.pw) { const p = await openPdf(d); p.destroy(); } return d; }
const when = t => { const d = new Date(t), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), g = Math.round((day(n) - day(d)) / 864e5); return g <= 0 ? 'Today' : g === 1 ? 'Yesterday' : g < 7 ? d.toLocaleDateString(undefined, { weekday: 'long' }) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
const pic = d => `<span class="pic">${d.thumb ? `<img alt="" loading="lazy" src="${esc(d.thumb)}">` : icon(d.locked ? 'lock' : 'number')}</span>`;
const row = d => `<li><button class="o" data-id="${d.id}" ${L.pick ? `aria-pressed="${L.pick.has(d.id)}"` : ''}>${pic(d)}<span><b>${esc(d.name)}</b><small>${when(d.when)}, ${plural(d.pages, 'page')}, ${fmtSize(d.size)}</small></span></button>${L.pick ? `<span class="tickbox" aria-hidden="true">${icon('check')}</span>` : `${d.star ? `<span class="star">${icon('star')}</span>` : ''}<button class="ib" data-more="${d.id}" aria-label="More for ${esc(d.name)}">${icon('more')}</button>`}</li>`;
const toolTile = t => `<button data-k="${t.k}"><i>${toolIcon(t)}</i><span>${t.n}</span></button>`;

async function drawHome() {
  L.all = await store.all(); const a = L.all, c = a[0], on = c && c.pages > 1 && c.last > 1;
  $('#resume').hidden = !on; if (on) $('#resume').innerHTML = `<button class="o" data-id="${c.id}">${pic(c)}<span><small>Continue reading</small><b>${esc(c.name)}</b><span class="track"><i style="width:${Math.round(c.last / c.pages * 100)}%"></i></span><small>Page ${c.last} of ${c.pages}</small></span></button>`;
  $('#recent').innerHTML = a.slice(on ? 1 : 0, on ? 6 : 5).map(row).join(''); $('#recentHead').hidden = !a.length; $('#noFiles').hidden = !!a.length;
  const used = pref('used'), fav = Object.keys(used).sort((x, y) => used[y] - used[x]), keys = [...new Set([...fav, 'merge', 'compress', 'signit', 'toword', 'fromjpg', 'ocr', 'protect', 'split'])].slice(0, 8); $('#quick').innerHTML = keys.map(k => TOOLBOX.find(t => t.k === k)).filter(Boolean).map(toolTile).join('');
}
async function drawFiles() {
  L.all = await store.all(); const folders = [...new Set(L.all.map(d => d.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b)); if (!['all', 'star'].includes(L.chip) && !folders.includes(L.chip.slice(2))) L.chip = 'all';
  $('#chips').innerHTML = [['all', 'All'], ['star', 'Starred'], ...folders.map(f => ['f:' + f, f])].map(([k, n]) => `<button data-c="${esc(k)}" aria-pressed="${k === L.chip}">${esc(n)}</button>`).join('');
  const q = L.q.toLowerCase(), l = L.all.filter(d => (L.chip === 'all' || (L.chip === 'star' ? d.star : d.folder === L.chip.slice(2))) && d.name.toLowerCase().includes(q)), s = pref('sort'); if (s === 'name') l.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); if (s === 'size') l.sort((a, b) => b.size - a.size); L.shown = l;
  $('#fileList').innerHTML = l.map(row).join(''); $('#fileNone').hidden = !!l.length; $('#fileNone').textContent = !L.all.length ? 'Files you open, scan or make are kept here.' : q ? `Nothing named “${L.q}”.` : L.chip === 'star' ? 'Star a file from its menu to find it here.' : 'This folder is empty.';
  $('#fileSort').value = s; $('#pickBar').hidden = !L.pick; $('#pickBtn').textContent = L.pick ? 'Done' : 'Select'; $('#pickBtn').hidden = !L.all.length; if (L.pick) { $('#pickN').textContent = `${L.pick.size} selected`; $$('#pickBar [data-p]').forEach(b => b.disabled = !L.pick.size || (b.dataset.p === 'merge' && L.pick.size < 2)); }
}
const refresh = () => { if (!$('#home').hidden) drawHome(); if (!$('#files').hidden) drawFiles(); };
$('#fileQ').oninput = e => { L.q = e.target.value; drawFiles(); }; $('#fileSort').onchange = e => { setPref('sort', e.target.value); drawFiles(); };
$('#chips').onclick = e => { const c = e.target.closest('button')?.dataset.c; if (c) { L.chip = c; drawFiles(); } };
$('#pickBtn').onclick = () => { L.pick = L.pick ? null : new Set(); drawFiles(); };
document.addEventListener('click', async e => {
  const o = e.target.closest('#home .o,#files .o'), m = e.target.closest('[data-more]'), q = e.target.closest('#quick [data-k]');
  if (q) return startTool(q.dataset.k); if (m) return fileMenu(m.dataset.more); if (!o) return; const id = o.dataset.id;
  if (L.pick && !$('#files').hidden) { L.pick.has(id) ? L.pick.delete(id) : L.pick.add(id); return drawFiles(); }
  const d = await store.get(id); if (d) openDoc(d);
});
// A list of actions that slides up from the bottom on phones
function sheet(title, items) {
  const d = document.createElement('dialog'); d.className = 'sheet'; d.innerHTML = `<h2>${esc(title)}</h2><div class="acts">${items.map((x, i) => `<button data-n="${i}" ${x.danger ? 'class="bad"' : ''}>${icon(x.i)}<span>${esc(x.n)}</span></button>`).join('')}</div><div class="row end"><button class="btn quiet" data-x>Close</button></div>`;
  document.body.append(d); d.onclick = e => { const b = e.target.closest('[data-n]'); if (b) { d.close(); items[+b.dataset.n].f(); } else if (e.target === d || e.target.closest('[data-x]')) d.close(); }; d.onclose = () => d.remove(); d.showModal();
}
async function tryShare(ids) { try { const l = []; for (const id of ids) { const d = await fullDoc(id); if (d) l.push(d); } if (l.length) shareSheet(l); } catch (e) { toast(errText(e), true); } }
async function fileMenu(id) {
  const d = L.all.find(x => x.id === id); if (!d) return;
  sheet(d.name, [
    { i: 'share', n: 'Share', f: () => tryShare([id]) }, { i: 'open', n: 'Open', f: async () => openDoc(await store.get(id)) }, { i: 'organize', n: 'Use in a tool', f: () => toolPicker(id) },
    { i: 'star', n: d.star ? 'Remove star' : 'Star', f: async () => { await store.patch(id, { star: !d.star }); refresh(); } }, { i: 'open', n: d.folder ? `Move from ${d.folder}` : 'Move to a folder', f: () => moveTo([id]) },
    { i: 'text', n: 'Rename', f: async () => { const r = await ask({ title: 'Rename', fields: [{ id: 'n', label: 'File name', value: baseName(d.name) }], ok: 'Rename' }); if (r?.n.trim()) { await store.patch(id, { name: r.n.trim() + '.pdf' }); refresh(); } } },
    { i: 'plus', n: 'Make a copy', f: async () => { const x = await store.get(id); await store.put({ ...x, id: uid(), name: baseName(x.name) + ' copy.pdf', when: Date.now(), star: false }); refresh(); } },
    { i: 'erase', n: 'Delete', danger: true, f: () => removeFiles([id]) }]);
}
async function moveTo(ids) {
  const fs = [...new Set(L.all.map(d => d.folder).filter(Boolean))].sort(), r = await ask({ title: ids.length > 1 ? `Move ${ids.length} files` : 'Move to a folder', fields: [...(fs.length ? [{ id: 'f', label: 'Folder', type: 'select', options: [['', 'No folder'], ...fs.map(f => [f, f])] }] : []), { id: 'n', label: fs.length ? 'Or make a new folder' : 'New folder name' }], ok: 'Move' });
  if (!r) return; const f = r.n.trim().slice(0, 40) || r.f || ''; for (const id of ids) await store.patch(id, { folder: f }); L.pick = null; refresh(); toast(f ? `Moved to ${f}` : 'Taken out of the folder');
}
async function removeFiles(ids) {
  const old = []; for (const id of ids) { const d = await store.get(id); if (d) { old.push(d); await store.del(id); } } L.pick = null; refresh();
  toast(old.length === 1 ? 'File deleted' : `${old.length} files deleted`, false, { n: 'Undo', f: async () => { for (const d of old) await store.put(d); refresh(); } });
}
$('#pickBar').onclick = async e => { const p = e.target.closest('button')?.dataset.p; if (!p) return; const ids = L.shown.filter(d => L.pick.has(d.id)).map(d => d.id); if (!ids.length) return toast('Select files first.'); if (p === 'share') tryShare(ids); if (p === 'merge') { L.pick = null; startTool('merge', ids); } if (p === 'move') moveTo(ids); if (p === 'del') removeFiles(ids); };
$('#toolQ').oninput = e => { const q = e.target.value.trim().toLowerCase(); let any = false; $$('#toolGrid section').forEach(s => { let n = 0; $$('button', s).forEach(b => { const on = b.textContent.toLowerCase().includes(q); b.hidden = !on; n += on; }); s.hidden = !n; any ||= !!n; }); $('#toolNone').hidden = any; };
async function clearOld() { const n = +pref('expire'); if (!n) return; for (const d of await store.all()) if (!d.star && d.when < Date.now() - n * 864e5) await store.del(d.id); }
