// Reading view: the words of a PDF re-set to fit the screen, with adjustable size and reading aloud.
const F = { next: 0, busy: false, gen: 0, say: -1 };
async function openFlow() {
  if (!V.pdf) return; setTool('select'); $('#flow').hidden = false; $('#read').classList.add('flowing'); F.next = V.cur; F.gen++; F.words = 0; F.first = V.cur; $('#flowText').innerHTML = ''; flowSize(0); $('#flowTalk').hidden = !('speechSynthesis' in window);
  if (F.next) { const b = document.createElement('button'); b.className = 'btn quiet'; b.textContent = 'Start from page 1'; b.onclick = () => { V.cur = 0; openFlow(); }; $('#flowText').append(b); }
  await moreFlow(); $('#flow').scrollTop = 0; $('#flow').focus();
}
async function moreFlow() {
  if (F.busy || !V.pdf || F.next >= V.pages.length) return; F.busy = true; const gen = F.gen, end = Math.min(F.next + 6, V.pages.length), box = $('#flowText');
  try {
    for (; F.next < end; F.next++) {
      const i = F.next, lines = await pageText(V.pages[i].p); if (gen !== F.gen || !V.pdf) return; const ps = paragraphs(lines), sizes = {}; lines.forEach(l => { const k = Math.round(l.size); sizes[k] = (sizes[k] || 0) + l.s.length; }); const body = +(Object.entries(sizes).sort((a, b) => b[1] - a[1])[0]?.[0] || 11);
      const h = document.createElement('p'); h.className = 'pgmark'; h.textContent = `Page ${i + 1}`; h.dataset.p = i; box.append(h);
      for (const p of ps) { F.words += p.s.length; const r = p.size / body, e = document.createElement(p.s.length < 140 && r > 1.6 ? 'h2' : p.s.length < 140 && r > 1.15 ? 'h3' : 'p'); e.dir = 'auto'; e.className = 'say'; e.textContent = p.s; box.append(e); }
      if (!ps.length) { const e = document.createElement('p'); e.className = 'none'; e.textContent = 'No text on this page. It may be a picture or a scan.'; box.append(e); }
    }
    if (F.next >= V.pages.length && F.words < 20) { box.innerHTML = '<div class="empty"><h2>This looks like a scan</h2><p>Recognise the text first, then Reading view can use it.</p><button class="btn main" id="flowOcr">Recognise text</button></div>'; $('#flowOcr').onclick = async () => { const id = V.d.id; await store.put(stripPw(V.d)); startTool('ocr', [id]); }; }
  } finally { F.busy = false; if (gen !== F.gen && V.pdf && !$('#flow').hidden) moreFlow(); }
}
function closeFlow() { if ($('#flow').hidden) return; hush(); F.gen++; const top = $('#flow').getBoundingClientRect().top + 80, m = $$('#flowText .pgmark').filter(e => e.getBoundingClientRect().top < top).pop(); $('#flow').hidden = true; $('#read').classList.remove('flowing'); if (V.pdf) gotoPage(m ? +m.dataset.p : F.first); }
function flowSize(d) { const n = clamp(pref('flow') + d, 15, 32); if (d) setPref('flow', n); $('#flowText').style.fontSize = n + 'px'; }
function hush() { if ('speechSynthesis' in window) speechSynthesis.cancel(); F.say = -1; $$('.say.now').forEach(e => e.classList.remove('now')); $('#flowTalk').setAttribute('aria-pressed', false); }
async function talk(i) {
  const l = $$('#flowText .say'), e = l[i]; if (!e) { if (F.next < V.pages.length) { await moreFlow(); if ($$('#flowText .say')[i]) return talk(i); } return hush(); }
  F.say = i; $$('.say.now').forEach(x => x.classList.remove('now')); e.classList.add('now'); e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const u = new SpeechSynthesisUtterance(e.textContent); u.onend = () => { if (F.say === i) talk(i + 1); }; u.onerror = x => { if (F.say === i && !/cancel|interrupt/.test(x.error)) { hush(); toast('Reading aloud is not available here.', true); } }; speechSynthesis.speak(u);
}
$('#flowTalk').onclick = () => { if (F.say >= 0) return hush(); const t = $('#flow').getBoundingClientRect().top; $('#flowTalk').setAttribute('aria-pressed', true); talk(Math.max(0, $$('#flowText .say').findIndex(e => e.getBoundingClientRect().bottom > t + 60))); };
$('#flowLess').onclick = () => flowSize(-2); $('#flowMore').onclick = () => flowSize(2); $('#flowX').onclick = closeFlow; $('#flowBtn').onclick = openFlow;
$('#flow').addEventListener('scroll', e => { const f = e.currentTarget; if (f.scrollTop + f.clientHeight > f.scrollHeight - 1200) moreFlow(); }, { passive: true });
