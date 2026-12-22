// Preferences, and the Settings screen with its collapsible groups.
const DEFAULTS = {
  theme: 'system', ui: '1', open: 'width', resume: true, night: false, awake: false, flow: 19,
  filter: 'auto', auto: true, buzz: true, scanSize: 'a4', scanQ: 'good', scanRead: false, prefix: 'Scan',
  author: '', penColor: '#e02d2d', penW: 2, share: 'edited', level: 'medium', strip: false, apps: ['whatsapp', 'telegram', 'viber', 'email'],
  keep: true, expire: '0', sort: 'recent', groups: ['look'], used: {}
};
let PREFS = { ...DEFAULTS }; try { PREFS = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('docora-settings') || '{}') }; } catch { }
const pref = k => PREFS[k];
function setPref(k, v) { PREFS[k] = v; try { localStorage.setItem('docora-settings', JSON.stringify(PREFS)); } catch { } applyPrefs(); }
let themed = false;
function applyPrefs() {
  const r = document.documentElement, t = pref('theme');
  if (t !== 'system') { r.dataset.theme = t; themed = true; } else if (themed) { delete r.dataset.theme; themed = false; }
  r.style.setProperty('--ui', pref('ui'));
}
applyPrefs();
const isDark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);

const sel = (k, label, options, hint) => ({ k, label, type: 'select', options, hint }), sw = (k, label, hint) => ({ k, label, type: 'switch', hint });
const GROUPS = [
  { id: 'look', icon: 'night', n: 'Appearance', s: 'Theme and text size', rows: [sel('theme', 'Theme', [['system', 'Same as my device'], ['light', 'Light'], ['dark', 'Dark']]), sel('ui', 'Menu and button size', [['1', 'Normal'], ['1.12', 'Large'], ['1.25', 'Extra large']])] },
  { id: 'reading', icon: 'number', n: 'Reading', s: 'How documents open', rows: [sel('open', 'Open pages at', [['width', 'Full width'], ['page', 'Whole page']]), sw('resume', 'Continue where I stopped'), sw('night', 'Dark pages in dark theme', 'Turns white pages dark when the app is dark'), sw('awake', 'Keep the screen on while reading'), { k: 'flow', label: 'Reading view text size', type: 'range', min: 15, max: 32 }] },
  { id: 'scanning', icon: 'scan', n: 'Scanning', s: 'Camera, clean-up and page size', rows: [sw('auto', 'Take the picture automatically', 'When the page is found and held still'), sw('buzz', 'Vibrate when a page is taken'), sel('filter', 'Clean-up', FILTERS_NAMES()), sel('scanSize', 'Page size', [['a4', 'A4'], ['letter', 'Letter'], ['fit', 'Same shape as the scan']]), sel('scanQ', 'Quality', [['small', 'Small file'], ['good', 'Good'], ['best', 'Best']]), sw('scanRead', 'Make scans searchable', 'Recognises English text. Takes a few seconds a page'), { k: 'prefix', label: 'Scan names start with', type: 'text' }] },
  { id: 'marks', icon: 'sign', n: 'Marks and signatures', s: 'Pen, your name, saved signatures', rows: [{ k: 'author', label: 'Your name on notes', type: 'text', hint: 'Shown to people who open your notes in other apps' }, { k: 'penColor', label: 'Pen colour', type: 'color' }, { k: 'penW', label: 'Pen width', type: 'range', min: 1, max: 14 }, { type: 'signs', label: 'Saved signatures' }] },
  { id: 'sharing', icon: 'share', n: 'Sharing', s: 'What you send and where', rows: [sel('share', 'Start with', [['edited', 'PDF with my marks'], ['small', 'Smaller PDF'], ['jpg', 'Pictures'], ['text', 'Text only']]), sel('level', '“Smaller PDF” means', [['light', 'Light: sharp pictures'], ['medium', 'Balanced'], ['strong', 'Strongest: pages become pictures']]), sw('strip', 'Remove hidden details', 'Leaves out the author, title and program name stored inside a PDF'), { type: 'apps', label: 'Buttons to show' }] },
  { id: 'privacy', icon: 'lock', n: 'Files and privacy', s: 'Storage, backup and clearing', rows: [{ type: 'space', label: 'Space used' }, sw('keep', 'Remember files I open', 'When off, files are forgotten as soon as you close the app'), sel('expire', 'Remove old files', [['0', 'Never'], ['30', 'Not opened for 30 days'], ['90', 'Not opened for 90 days']], 'Starred files are always kept'), { type: 'button', a: 'backup', label: 'Back up everything', b: 'Back up', hint: 'One file with all your documents, marks and folders' }, { type: 'button', a: 'restore', label: 'Bring back a backup', b: 'Choose file' }, { type: 'button', a: 'wipe', label: 'Delete all files in the app', b: 'Delete all', danger: true }] },
  { id: 'help', icon: 'note', n: 'Help and about', s: 'Tips, shortcuts and privacy', rows: [{ type: 'html', html: `<ul class="tips"><li><b>Send a file:</b> open it and press Share. Pick a version, then an app.</li><li><b>Open from other apps:</b> once Docora is installed on Android, choose it from the share menu in WhatsApp or Files.</li><li><b>Change a mark:</b> tap it to move, recolour or delete it.</li><li><b>Zoom:</b> pinch the page, or hold Ctrl and scroll.</li><li><b>Keyboard:</b> Ctrl+F search, Ctrl+S save, Ctrl+Z undo, arrow keys turn pages.</li></ul><p class="fine">Your documents are never uploaded. Docora has no account, no ads and no tracking. A file leaves this device only when you share or save it.</p>` }, { type: 'button', a: 'sample', label: 'Sample document', b: 'Add again' }, { type: 'button', a: 'reset', label: 'Put settings back to normal', b: 'Reset' }] }
];
function FILTERS_NAMES() { return [['auto', 'Clean colour'], ['none', 'Original'], ['light', 'Lighten'], ['gray', 'Grey'], ['bw', 'Black & white']]; }
function rowHtml(r) {
  const id = 'set-' + (r.k || r.a || r.type), hint = r.hint ? `<small>${r.hint}</small>` : '', v = r.k && pref(r.k);
  if (r.type === 'html') return `<div class="srow wide">${r.html}</div>`;
  if (r.type === 'signs') return `<div class="srow wide"><span>${r.label}</span><div class="signs">${sigs.map((s, i) => `<span><img alt="Signature ${i + 1}" src="${esc(s)}"><button data-sig="${i}" aria-label="Remove signature ${i + 1}">${icon('close')}</button></span>`).join('') || '<small>None yet. They are saved when you sign a document.</small>'}</div></div>`;
  if (r.type === 'apps') return `<fieldset class="srow wide"><legend>${r.label}</legend><div class="row">${Object.entries(APPS).map(([k, a]) => `<label class="pickapp"><input type="checkbox" data-app="${k}" ${pref('apps').includes(k) ? 'checked' : ''}>${a.n}</label>`).join('')}</div></fieldset>`;
  if (r.type === 'space') return `<div class="srow wide"><span>${r.label}</span><div class="track"><i id="spaceBar"></i></div><small id="spaceText">Checking…</small></div>`;
  if (r.type === 'button') return `<div class="srow"><span>${r.label}${hint}</span><button class="btn ${r.danger ? 'danger' : 'quiet'}" data-do="${r.a}">${r.b}</button></div>`;
  const ctl = r.type === 'select' ? `<select id="${id}" data-k="${r.k}">${r.options.map(([o, n]) => `<option value="${o}" ${o === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`
    : r.type === 'switch' ? `<input id="${id}" data-k="${r.k}" type="checkbox" role="switch" class="switch" ${v ? 'checked' : ''}>`
      : `<input id="${id}" data-k="${r.k}" type="${r.type}" value="${esc(v)}" ${r.type === 'range' ? `min="${r.min}" max="${r.max}"` : ''} autocomplete="off">`;
  return `<label class="srow" for="${id}"><span>${r.label}${hint}</span>${ctl}</label>`;
}
function drawSettings() {
  $('#groups').innerHTML = GROUPS.map(g => `<details data-g="${g.id}" ${pref('groups').includes(g.id) ? 'open' : ''}><summary>${icon(g.icon)}<span><b>${g.n}</b><small>${g.s}</small></span>${icon('down')}</summary><div>${g.rows.map(rowHtml).join('')}</div></details>`).join('');
  $$('#groups details').forEach(d => d.ontoggle = () => { setPref('groups', $$('#groups details[open]').map(x => x.dataset.g)); foldLabel(); }); foldLabel(); space();
}
const foldLabel = () => { $('#foldAll').textContent = $('#groups details:not([open])') ? 'Open all' : 'Close all'; };
async function space() {
  const all = await store.all(), mine = all.reduce((s, d) => s + (d.size || 0), 0); let left = ''; try { const e = await navigator.storage.estimate(); $('#spaceBar').style.width = clamp(mine / e.quota * 100, mine ? 1 : 0, 100) + '%'; left = `. About ${fmtSize(e.quota - e.usage)} free`; } catch { }
  if ($('#spaceText')) $('#spaceText').textContent = `${plural(all.length, 'file')}, ${fmtSize(mine)}${left}`;
}
$('#foldAll').onclick = () => { const open = !!$('#groups details:not([open])'); $$('#groups details').forEach(d => d.open = open); };
$('#groups').addEventListener('change', e => {
  const t = e.target; if (t.dataset.app) return setPref('apps', Object.keys(APPS).filter(k => $(`[data-app=${k}]`).checked)); if (!t.dataset.k) return;
  const old = DEFAULTS[t.dataset.k]; setPref(t.dataset.k, t.type === 'checkbox' ? t.checked : typeof old === 'number' ? +t.value : t.value);
  if (t.dataset.k === 'keep' && !t.checked) toast('Files you open from now on are not kept. Files already here stay until you remove them.');
  if (t.dataset.k === 'penColor') V.color = t.value; if (t.dataset.k === 'penW') { V.width = +t.value; $('#lineW').value = t.value; }
});
$('#groups').addEventListener('click', async e => {
  const s = e.target.closest('[data-sig]'); if (s) { sigs.splice(+s.dataset.sig, 1); keepSigs(); drawSettings(); return; }
  const a = e.target.closest('[data-do]')?.dataset.do; if (!a) return;
  if (a === 'reset') { const { groups, used } = PREFS; PREFS = { ...DEFAULTS, groups, used }; setPref('groups', groups); drawSettings(); toast('Settings are back to normal'); }
  if (a === 'sample') { await addFile('Sample document.pdf', await sample()); toast('Sample added to Files'); space(); }
  if (a === 'wipe') { const n = (await store.all()).length; if (n && await ask({ title: 'Delete every file?', text: `${plural(n, 'file')} and all their marks will be deleted from this app. Copies saved on your device are not touched. This cannot be undone.`, ok: 'Delete all', danger: true })) { for (const d of await store.all()) await store.del(d.id); space(); toast('All files deleted'); } }
  if (a === 'restore') $('#restoreFile').click();
  if (a === 'backup') { busy.show('Packing your files'); try { await loadLib('lib/jszip.min.js'); const z = new JSZip(), list = []; for (const m of await store.all()) { const { bytes, ...d } = await store.get(m.id); list.push(d); z.file(`files/${d.id}.pdf`, bytes); } if (!list.length) throw new Error('There are no files to back up.'); z.file('docora.json', JSON.stringify({ v: 1, list, sigs })); const b = await z.generateAsync({ type: 'blob' }); busy.hide(); await saveFile(`Docora backup ${stamp().slice(0, 10)}.zip`, b); } catch (x) { toast(errText(x), true); } finally { busy.hide(); } }
});
$('#restoreFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; busy.show('Bringing back your files');
  try {
    await loadLib('lib/jszip.min.js'); const z = await JSZip.loadAsync(f), j = z.file('docora.json'); if (!j) throw new Error('That is not a Docora backup.'); const { list, sigs: s } = JSON.parse(await j.async('string')); let n = 0;
    for (const d of list) { const p = z.file(`files/${String(d.id)}.pdf`); if (!p || await store.get(d.id)) continue; if (typeof d.thumb !== 'string' || !d.thumb.startsWith('data:image/')) d.thumb = ''; await store.put({ ...d, id: String(d.id).replace(/[^\w]/g, ''), bytes: await p.async('uint8array') }); n++; }
    for (const x of s || []) if (typeof x === 'string' && x.startsWith('data:image/') && !sigs.includes(x)) sigs.push(x); keepSigs(); drawSettings(); toast(n ? `${plural(n, 'file')} brought back` : 'Everything in that backup is already here');
  } catch (x) { toast(/zip/i.test(errText(x)) ? 'That is not a Docora backup.' : errText(x), true); } finally { busy.hide(); }
};
