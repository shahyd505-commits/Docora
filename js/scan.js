// The scanner: find the paper in a photo, straighten it, clean it up and build a PDF.
const S = { shots: [], cur: 0, stream: null, view: 'crop' };
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
async function fileCanvas(f, max = 2600) {
  const url = URL.createObjectURL(f), im = new Image(); im.src = url;
  try { await im.decode(); } catch { throw new Error(`${f.name || 'That picture'} is in a format this browser cannot read. Try a JPG or PNG.`); }
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = canvasOf(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); return c;
}

// Find the sheet: strong edges vote for straight lines, then the four-sided shape best supported by edges wins.
// Returns corners as fractions [tl, tr, br, bl], or null when nothing convincing is there.
function findPaper(src) {
  const W0 = src.videoWidth || src.width, H0 = src.videoHeight || src.height, k = 260 / Math.max(W0, H0), w = Math.round(W0 * k), h = Math.round(H0 * k), c = canvasOf(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h); const px = x.getImageData(0, 0, w, h).data, M = new Float32Array(w * h), A = new Float32Array(w * h), mags = [], K = [1, 4, 6, 4, 1];
  for (let t = 0; t < 3; t++) { // each colour on its own, keeping the strongest edge: a blue band on brown wood can match in brightness
    const L = new Float32Array(w * h), B = new Float32Array(w * h); for (let i = 0; i < L.length; i++) L[i] = px[i * 4 + t];
    for (let pass = 0; pass < 2; pass++) { const a = pass ? B : L, b = pass ? L : B; for (let j = 0; j < h; j++)for (let i = 0; i < w; i++) { let v = 0; for (let q = -2; q <= 2; q++) v += a[pass ? clamp(j + q, 0, h - 1) * w + i : j * w + clamp(i + q, 0, w - 1)] * K[q + 2]; b[j * w + i] = v / 16; } }
    for (let j = 1; j < h - 1; j++)for (let i = 1; i < w - 1; i++) { const n = j * w + i, gx = L[n + 1] - L[n - 1] + (L[n + 1 - w] - L[n - 1 - w] + L[n + 1 + w] - L[n - 1 + w]) / 2, gy = L[n + w] - L[n - w] + (L[n + w - 1] - L[n - w - 1] + L[n + w + 1] - L[n - w + 1]) / 2, m = Math.hypot(gx, gy); if (m > M[n]) { M[n] = m; A[n] = Math.atan2(gy, gx); } }
  }
  for (const m of M) mags.push(m);
  mags.sort((a, b) => a - b); const th = Math.max(7, mags[Math.floor(mags.length * .86)]);
  const D = Math.ceil(Math.hypot(w, h)), T = 180, acc = new Float32Array(T * 2 * D), cos = [], sin = []; for (let t = 0; t < T; t++) { cos.push(Math.cos(t * Math.PI / T)); sin.push(Math.sin(t * Math.PI / T)); }
  for (let j = 1; j < h - 1; j++)for (let i = 1; i < w - 1; i++) { const n = j * w + i; if (M[n] < th) continue; const a0 = Math.round(A[n] * 180 / Math.PI); for (let q = -4; q <= 4; q++) { const t = ((a0 + q) % T + T) % T, r = Math.round(i * cos[t] + j * sin[t]) + D; acc[t * 2 * D + r] += Math.min(M[n] / th, 2.5); } }
  const peaks = { v: [], h: [] };
  for (const [name, ok] of [['v', t => t < 40 || t > 140], ['h', t => t > 50 && t < 130]]) {
    const cand = []; for (let t = 0; t < T; t++) if (ok(t)) for (let r = 0; r < 2 * D; r++) { const s = acc[t * 2 * D + r]; if (s > Math.min(w, h) * .22) cand.push([s, t, r - D]); }
    cand.sort((a, b) => b[0] - a[0]); for (const [s, t, r] of cand) { if (peaks[name].every(p => { let dt = Math.abs(p.t - t), rr = r; if (dt > 90) { dt = 180 - dt; rr = -r; } return dt > 7 || Math.abs(p.r - rr) > 7; })) peaks[name].push({ t, r }); if (peaks[name].length > 10) break; }
  }
  const meet = (a, b) => { const d = cos[a.t] * sin[b.t] - sin[a.t] * cos[b.t]; return Math.abs(d) < .2 ? null : [(a.r * sin[b.t] - b.r * sin[a.t]) / d, (cos[a.t] * b.r - cos[b.t] * a.r) / d]; };
  const support = (p, q) => { const n = 36, dx = (q[1] - p[1]), dy = -(q[0] - p[0]), l = Math.hypot(dx, dy) || 1; let hit = 0; for (let s = 1; s < n; s++) { let best = false; for (let o = -2; o <= 2 && !best; o++) { const i = Math.round(p[0] + (q[0] - p[0]) * s / n + dx / l * o), j = Math.round(p[1] + (q[1] - p[1]) * s / n + dy / l * o); if (i > 0 && j > 0 && i < w - 1 && j < h - 1) { const m = j * w + i; if (M[m] > th * .8 && Math.abs(Math.cos(A[m]) * dx / l + Math.sin(A[m]) * dy / l) > .85) best = true; } } hit += best; } return hit / (n - 1); };
  let best = null, top = 0; const pad = 6, inside = p => p && p[0] > -pad && p[1] > -pad && p[0] < w + pad && p[1] < h + pad;
  for (let a = 0; a < peaks.v.length; a++)for (let b = a + 1; b < peaks.v.length; b++)for (let c2 = 0; c2 < peaks.h.length; c2++)for (let d = c2 + 1; d < peaks.h.length; d++) {
    const v = [peaks.v[a], peaks.v[b]], hh = [peaks.h[c2], peaks.h[d]], q = order([meet(v[0], hh[0]), meet(v[1], hh[0]), meet(v[1], hh[1]), meet(v[0], hh[1])]); if (!q || !q.every(inside)) continue;
    const ar = area(q) / (w * h); if (ar < .1 || !convex(q)) continue; const s = q.map((p, i) => support(p, q[(i + 1) % 4])), lo = Math.min(...s), mean = (s[0] + s[1] + s[2] + s[3]) / 4; if (lo < .35 || mean < .55) continue; const sc = mean * mean * (.4 + .6 * lo) * Math.pow(ar, .9); if (sc > top) { top = sc; best = q; }
  }
  return best && best.map(p => [clamp(p[0] / w, 0, 1), clamp(p[1] / h, 0, 1)]);
}
function order(p) { if (p.some(q => !q)) return null; const cx = p.reduce((s, q) => s + q[0], 0) / 4, cy = p.reduce((s, q) => s + q[1], 0) / 4, r = [...p].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)); let k = 0, m = 1e9; r.forEach((q, i) => { if (q[0] + q[1] < m) { m = q[0] + q[1]; k = i; } }); return [...r.slice(k), ...r.slice(0, k)]; }
const area = q => Math.abs(q.reduce((s, p, i) => s + p[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * p[1], 0)) / 2;
const convex = q => { const c = q.map((p, i) => { const a = q[(i + 1) % 4], b = q[(i + 2) % 4]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]); }); return c.every(v => v > 0) || c.every(v => v < 0); };

// Straighten: map the output rectangle back onto the four corners and sample the photo.
function warp(src, quad, max) {
  const q = quad.map(p => [p[0] * src.width, p[1] * src.height]), len = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]); let w = Math.max(len(0, 1), len(3, 2)), h = Math.max(len(0, 3), len(1, 2)); const k = Math.min(1, max / Math.max(w, h)); w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const [p0, p1, p2, p3] = q, dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1], den = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den, a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + hh * p3[0], d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + hh * p3[1];
  const sw = src.width, sh = src.height, S0 = src.getContext('2d').getImageData(0, 0, sw, sh).data, c = canvasOf(w, h), cx = c.getContext('2d', { willReadFrequently: true }), im = cx.createImageData(w, h), O = im.data;
  for (let y = 0, o = 0; y < h; y++)for (let x = 0; x < w; x++, o += 4) { const u = (x + .5) / w, v = (y + .5) / h, z = g * u + hh * v + 1, X = clamp((a * u + b * v + p0[0]) / z - .5, 0, sw - 1.001), Y = clamp((d * u + e * v + p0[1]) / z - .5, 0, sh - 1.001), xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, n = (yi * sw + xi) * 4, r = xi < sw - 1 ? 4 : 0, dn = yi < sh - 1 ? sw * 4 : 0; for (let t = 0; t < 3; t++) O[o + t] = (S0[n + t] * (1 - fx) + S0[n + r + t] * fx) * (1 - fy) + (S0[n + dn + t] * (1 - fx) + S0[n + dn + r + t] * fx) * fy; O[o + 3] = 255; }
  cx.putImageData(im, 0, 0); return c;
}
const FILTERS = [['auto', 'Clean colour'], ['none', 'Original'], ['light', 'Lighten'], ['gray', 'Grey'], ['bw', 'Black & white']];
// Clean-up: estimate the light falling on the paper block by block, then divide it out so shadows vanish.
function clean(c, mode, bright = 0, contrast = 0) {
  if (mode === 'none' && !bright && !contrast) return c;
  const w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), a = im.data;
  if (mode === 'light') for (let i = 0; i < a.length; i++) { if (i % 4 !== 3) a[i] = 255 * Math.pow(a[i] / 255, .62); }
  else if (mode !== 'none') {
    const n = Math.max(8, Math.round(Math.max(w, h) / 44)), gw = Math.ceil(w / n), gh = Math.ceil(h / n); let P = new Float32Array(gw * gh * 3); const st = Math.max(1, n >> 3);
    for (let j = 0; j < gh; j++)for (let i = 0; i < gw; i++)for (let t = 0; t < 3; t++) { const v = []; for (let y = j * n; y < Math.min(h, j * n + n); y += st)for (let q = i * n; q < Math.min(w, i * n + n); q += st) v.push(a[(y * w + q) * 4 + t]); v.sort((m, k) => m - k); P[(j * gw + i) * 3 + t] = v[Math.floor(v.length * .88)]; }
    const near = f => { const R = new Float32Array(P.length); for (let j = 0; j < gh; j++)for (let i = 0; i < gw; i++)for (let t = 0; t < 3; t++) { let s = 0, m = 0, k = 0; for (let dj = -1; dj <= 1; dj++)for (let di = -1; di <= 1; di++) { const jj = j + dj, ii = i + di; if (jj < 0 || ii < 0 || jj >= gh || ii >= gw) continue; const v = P[(jj * gw + ii) * 3 + t]; s += v; m = Math.max(m, v); k++; } R[(j * gw + i) * 3 + t] = f ? m : s / k; } P = R; }; near(1); near(0); near(0);
    let gl = 0; for (let i = 0; i < P.length; i++) gl = Math.max(gl, P[i]); const floor = gl * .35;
    for (let y = 0, o = 0; y < h; y++) { const gy = clamp((y + .5) / n - .5, 0, gh - 1), j = Math.min(gh - 1, gy | 0), j2 = Math.min(gh - 1, j + 1), fy = gy - j; for (let q = 0; q < w; q++, o += 4) {
      const gx = clamp((q + .5) / n - .5, 0, gw - 1), i = Math.min(gw - 1, gx | 0), i2 = Math.min(gw - 1, i + 1), fx = gx - i, v = [0, 0, 0];
      for (let t = 0; t < 3; t++) { const L = (P[(j * gw + i) * 3 + t] * (1 - fx) + P[(j * gw + i2) * 3 + t] * fx) * (1 - fy) + (P[(j2 * gw + i) * 3 + t] * (1 - fx) + P[(j2 * gw + i2) * 3 + t] * fx) * fy; v[t] = Math.min(1, a[o + t] / Math.max(floor, L)); }
      if (mode === 'auto') { const l = v[0] * .3 + v[1] * .59 + v[2] * .11; for (let t = 0; t < 3; t++) { const s = clamp(l + (v[t] - l) * 1.35, 0, 1); a[o + t] = 255 * clamp((s - .1) / .82, 0, 1); } }
      else { const l = v[0] * .3 + v[1] * .59 + v[2] * .11, r = mode === 'bw' ? clamp((l - .66) * 9 + .5, 0, 1) : clamp((l - .08) / .84, 0, 1); a[o] = a[o + 1] = a[o + 2] = 255 * r; }
    } }
  }
  if (bright || contrast) { const k = 1 + contrast / 60, lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = (i - 128) * k + 128 + bright * 1.6; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) a[i] = lut[a[i]]; }
  x.putImageData(im, 0, 0); return c;
}
function turn(c, r) { r = (r % 360 + 360) % 360; if (!r) return c; const o = canvasOf(r % 180 ? c.height : c.width, r % 180 ? c.width : c.height), g = o.getContext('2d'); g.translate(o.width / 2, o.height / 2); g.rotate(r * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2); return o; }
const develop = (s, max) => turn(clean(warp(s.src, s.quad, max), s.filter, s.bright, s.contrast), s.rot);

// ---------- screen ----------
const FULL = () => [[.02, .02], [.98, .02], [.98, .98], [.02, .98]];
$('#filters').innerHTML = FILTERS.map(([k, n]) => `<button data-f="${k}" aria-pressed="false">${n}</button>`).join('');
async function addShots(cs) {
  const at = S.shots.length; busy.show('Finding the page edges');
  try { let n = 0; for (const c of cs) { await busy.set(n++ / cs.length); let q = null; try { q = findPaper(c); } catch (e) { console.warn(e); } S.shots.push({ src: c, quad: q || FULL(), found: !!q, rot: 0, filter: pref('filter'), bright: 0, contrast: 0 }); } } finally { busy.hide(); }
  S.cur = at; showShot(S.shots[at]?.found ? 'clean' : 'crop'); if (S.shots[at] && !S.shots[at].found) toast('No clear page edges found. Drag the corners to fit.');
}
async function addPhotos(files) { const cs = []; for (const f of files) try { cs.push(await fileCanvas(f)); } catch (e) { toast(errText(e), true); } if (cs.length) { go('scan'); stopCam(); await addShots(cs); } }
const shot = () => S.shots[S.cur];
function showShot(view) {
  if (view) S.view = view; const s = shot(), has = !!s; $('#scanStart').hidden = has || !!S.stream; $('#scanEdit').hidden = !has || !!S.stream; $('#scanCam').hidden = !S.stream; $('#scanSave').disabled = !has; $('#scanCount').textContent = has ? plural(S.shots.length, 'page') : 'Scan';
  if (!has || S.stream) return;
  $$('#scanModes button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === S.view)); $('#cropTools').hidden = S.view !== 'crop'; $('#cleanTools').hidden = S.view !== 'clean';
  $$('#filters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === s.filter)); $('#bright').value = s.bright; $('#contrast').value = s.contrast;
  strip(); drawStage();
}
function strip() {
  $('#strip').innerHTML = S.shots.map((s, i) => `<button data-i="${i}" ${i === S.cur ? 'aria-current="true"' : ''} aria-label="Scanned page ${i + 1}"></button>`).join('') + `<label class="add" for="addPhotos" title="Add photos">${icon('plus')}<span>Add</span></label>`;
  S.shots.forEach((s, i) => { const key = JSON.stringify([s.quad, s.filter, s.bright, s.contrast, s.rot]); if (s.tk !== key && !(s.drag)) { s.tk = key; s.mini = develop(s, 150); } $(`#strip [data-i="${i}"]`).append(s.mini); });
}
function drawStage() {
  const s = shot(), c = $('#scanView'), box = $('#scanStage'), W = box.clientWidth - 40, H = box.clientHeight - 40, dpr = Math.min(devicePixelRatio || 1, 2); if (W < 20 || H < 20) return;
  const im = S.view === 'crop' ? s.src : develop(s, Math.min(1500, Math.max(W, H) * dpr)), k = Math.min(W / im.width, H / im.height); c.width = im.width * k * dpr; c.height = im.height * k * dpr; c.style.width = im.width * k + 'px'; c.style.height = im.height * k + 'px'; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const o = $('#cropper'); o.toggleAttribute('hidden', S.view !== 'crop'); if (S.view === 'crop') { o.style.width = c.style.width; o.style.height = c.style.height; o.setAttribute('viewBox', `0 0 ${im.width * k} ${im.height * k}`); cropper(im.width * k, im.height * k); }
}
function cropper(w, h) {
  const q = shot().quad.map(p => [p[0] * w, p[1] * h]); $('#cropper').innerHTML = `<path d="M0 0H${w}V${h}H0ZM${q.join('L')}Z" fill="#060c3f" fill-opacity=".55" fill-rule="evenodd"/><path d="M${q.join('L')}Z" fill="none" stroke="#19b5ff" stroke-width="2.5"/>` + q.map((p, i) => { const n = q[(i + 1) % 4]; return `<circle data-e="${i}" cx="${(p[0] + n[0]) / 2}" cy="${(p[1] + n[1]) / 2}" r="7" fill="#fff" stroke="#19b5ff" stroke-width="2"/>`; }).join('') + q.map((p, i) => `<g data-c="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="24" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="11" fill="#7a2cff" stroke="#fff" stroke-width="3"/></g>`).join('');
}
let grab = null;
$('#cropper').addEventListener('pointerdown', e => { const c = e.target.closest('[data-c]'), m = e.target.closest('[data-e]'); if (!c && !m) return; e.preventDefault(); $('#cropper').setPointerCapture(e.pointerId); grab = c ? { k: [+c.dataset.c] } : { k: [+m.dataset.e, (+m.dataset.e + 1) % 4] }; grab.x = e.clientX; grab.y = e.clientY; shot().drag = true; });
$('#cropper').addEventListener('pointermove', e => { if (!grab) return; const r = $('#cropper').getBoundingClientRect(), s = shot(), old = s.quad, dx = (e.clientX - grab.x) / r.width, dy = (e.clientY - grab.y) / r.height; s.quad = old.map((p, i) => grab.k.includes(i) ? [clamp(p[0] + dx, 0, 1), clamp(p[1] + dy, 0, 1)] : p); if (!convex(s.quad)) s.quad = old; else { grab.x = e.clientX; grab.y = e.clientY; } cropper(r.width, r.height); loupe(s, s.quad[grab.k[0]], grab.k.length === 1); });
const dropGrab = () => { if (!grab) return; grab = null; shot().drag = false; $('#loupe').hidden = true; strip(); }; $('#cropper').addEventListener('pointerup', dropGrab); $('#cropper').addEventListener('pointercancel', dropGrab);
function loupe(s, p, on) { const l = $('#loupe'); l.hidden = !on; if (!on) return; const g = l.getContext('2d'), z = Math.max(s.src.width, s.src.height) * .09; g.fillStyle = '#060c3f'; g.fillRect(0, 0, 220, 220); g.drawImage(s.src, p[0] * s.src.width - z / 2, p[1] * s.src.height - z / 2, z, z, 0, 0, 220, 220); g.strokeStyle = '#7a2cff'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 80); g.lineTo(110, 140); g.moveTo(80, 110); g.lineTo(140, 110); g.stroke(); l.style.left = p[0] < .5 ? 'auto' : '12px'; l.style.right = p[0] < .5 ? '12px' : 'auto'; }
$('#scanModes').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) showShot(v); };
$('#filters').onclick = e => { const f = e.target.dataset.f; if (f) { shot().filter = f; showShot(); } };
for (const k of ['bright', 'contrast']) { $('#' + k).oninput = e => { shot()[k] = +e.target.value; cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(drawStage); }; $('#' + k).onchange = strip; }
$('#applyAll').onclick = () => { const { filter, bright, contrast } = shot(); S.shots.forEach(s => Object.assign(s, { filter, bright, contrast })); showShot(); toast('Applied to every page'); };
$('#autoCrop').onclick = () => { const q = findPaper(shot().src); if (q) { shot().quad = q; showShot(); } else toast('No clear page edges found. Drag the corners to fit.', true); };
$('#fullCrop').onclick = () => { shot().quad = [[0, 0], [1, 0], [1, 1], [0, 1]]; showShot(); };
$('#shotTurn').onclick = () => { const s = shot(); s.rot = (s.rot + 90) % 360; showShot('clean'); };
$('#shotDel').onclick = () => { S.shots.splice(S.cur, 1); S.cur = clamp(S.cur, 0, S.shots.length - 1); showShot(); };
const swap = d => { const j = S.cur + d; if (!S.shots[j]) return;[S.shots[j], S.shots[S.cur]] = [S.shots[S.cur], S.shots[j]]; S.cur = j; showShot(); }; $('#shotLeft').onclick = () => swap(-1); $('#shotRight').onclick = () => swap(1);
$('#strip').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { S.cur = +b.dataset.i; showShot(); } };
for (const id of ['addPhotos', 'takePhoto']) $('#' + id).onchange = async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await addPhotos(f); };
new ResizeObserver(() => { if (!$('#scan').hidden && shot() && !S.stream) drawStage(); }).observe($('#scanStage'));

// ---------- live camera ----------
async function startCam() {
  try { S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 } } }); }
  catch (e) { S.stream = null; showShot(); $('#camLive').hidden = true; return toast(e?.name === 'NotFoundError' ? 'No camera found on this device. Add photos instead.' : 'The live camera is not available here. Use Take a photo or Add photos instead.', true); }
  const v = $('#cam'); v.srcObject = S.stream; S.took = 0; S.calm = 0; S.wait = false; S.lastQ = null; $('#camAuto').setAttribute('aria-pressed', pref('auto')); $('#camTorch').setAttribute('aria-pressed', false); $('#camTorch').hidden = !S.stream.getVideoTracks()[0].getCapabilities?.().torch; $('#camN').textContent = ''; showShot(); await v.play(); let last = null;
  const loop = () => { if (!S.stream) return; try { const q = findPaper(v) || null; last = q && last ? q.map((p, i) => Math.hypot(p[0] - last[i][0], p[1] - last[i][1]) < .15 ? [(p[0] + last[i][0]) / 2, (p[1] + last[i][1]) / 2] : p) : q; autoShot(q); $('#camEdge').setAttribute('viewBox', `0 0 ${v.videoWidth} ${v.videoHeight}`); $('#camEdge').innerHTML = last ? `<path d="M${last.map(p => [p[0] * v.videoWidth, p[1] * v.videoHeight]).join('L')}Z" fill="#19b5ff" fill-opacity=".25" stroke="#19b5ff" stroke-width="${v.videoWidth / 160}"/>` : ''; } catch { } setTimeout(loop, 180); }; loop();
}
// Take the picture by itself once the page has been found and held still; then wait for the next page.
function autoShot(q) {
  const tip = $('#camTip'), old = S.lastQ; S.lastQ = q; if (!q) { S.calm = 0; S.gone = (S.gone || 0) + 1; if (S.gone > 3) S.wait = false; tip.textContent = 'Point the camera at the page'; return; }
  S.gone = 0; const move = old ? Math.max(...q.map((p, i) => Math.hypot(p[0] - old[i][0], p[1] - old[i][1]))) : 1; if (S.wait && S.doneQ && Math.max(...q.map((p, i) => Math.hypot(p[0] - S.doneQ[i][0], p[1] - S.doneQ[i][1]))) > .12) S.wait = false;
  if (!pref('auto')) { tip.textContent = 'Page found. Press the button'; return; } if (S.wait) { tip.textContent = 'Got it. Show the next page, or press Done'; return; }
  S.calm = move < .025 ? S.calm + 1 : 0; tip.textContent = S.calm ? 'Hold still…' : 'Page found. Hold still'; if (S.calm >= 6) { takeShot(); S.doneQ = q; }
}
$('#camAuto').onclick = () => { setPref('auto', !pref('auto')); $('#camAuto').setAttribute('aria-pressed', pref('auto')); };
$('#camTorch').onclick = async () => { const t = S.stream?.getVideoTracks()[0], on = $('#camTorch').getAttribute('aria-pressed') !== 'true'; try { await t.applyConstraints({ advanced: [{ torch: on }] }); $('#camTorch').setAttribute('aria-pressed', on); } catch { toast('The light is not available on this camera.', true); } };
function stopCam() { S.stream?.getTracks().forEach(t => t.stop()); S.stream = null; $('#cam').srcObject = null; }
$('#camLive').onclick = startCam; $('#camMore').onclick = startCam; $('#camDone').onclick = () => { stopCam(); showShot('clean'); };
$('#camShot').onclick = takeShot; function takeShot() { if (pref('buzz')) navigator.vibrate?.(30); S.calm = 0; S.wait = true; const v = $('#cam'); if (!v.videoWidth) return; const c = canvasOf(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0); const q = findPaper(c); S.shots.push({ src: c, quad: q || FULL(), found: !!q, rot: 0, filter: pref('filter'), bright: 0, contrast: 0 }); S.cur = S.shots.length - 1; $('#camN').textContent = plural(++S.took, 'page') + ' taken'; v.animate?.([{ opacity: .2 }, { opacity: 1 }], 200); }
if (!navigator.mediaDevices?.getUserMedia) { $('#camLive').hidden = true; $('#camMore').hidden = true; }

// ---------- make the PDF ----------
const SIZES = { a4: [595.28, 841.89], letter: [612, 792] };
async function imagesToPdf(items, { size = 'fit', margin = 0, perPage = 1, read = false, q = .82, idCard = false }) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica); let page, n = 0;
  for (const [i, it] of items.entries()) {
    await busy.set(i / items.length, `${read ? 'Reading' : 'Adding'} page ${i + 1} of ${items.length}`);
    const c = await it(), im = await doc.embedJpg(await blobBytes(await toBlob(c, 'image/jpeg', q))); let W, H, x, y, w, h;
    if (size === 'fit') { const k = c.width > c.height ? 841.89 / c.width : 595.28 / c.width; w = c.width * k; h = c.height * k; W = w + margin * 2; H = h + margin * 2; page = doc.addPage([W, H]); x = y = margin; }
    else {
      [W, H] = SIZES[size]; if (perPage === 1 && c.width > c.height) [W, H] = [H, W]; if (n % perPage === 0) page = doc.addPage([W, H]);
      const slot = H / perPage, k = idCard ? Math.min(242.65 * 1.25 / Math.max(c.width, c.height)) : Math.min((W - margin * 2) / c.width, (slot - margin * 2) / c.height); w = c.width * k; h = c.height * k; x = (W - w) / 2; y = H - slot * (n % perPage) - slot / 2 - h / 2;
    }
    page.drawImage(im, { x, y, width: w, height: h }); n++;
    if (read) { const d = await readImage(c), k = w / c.width; layWords(page, font, d.words, (px, py) => [x + px * k, y + h - py * k]); }
  }
  return doc.save();
}
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`; };
$('#scanSave').onclick = () => { $('#scanName').value = `${pref('prefix').trim() || 'Scan'} ${stamp()}`; $('#scanSize').value = pref('scanSize'); $('#scanQ').value = pref('scanQ'); $('#scanRead').checked = pref('scanRead'); if (S.id) $('#scanSize').value = 'id'; $('#scanDlg').showModal(); };
$('#scanDlg form').onsubmit = async () => {
  const size = $('#scanSize').value, id = size === 'id'; busy.show('Making your PDF', true);
  try {
    const bytes = await imagesToPdf(S.shots.map(s => async () => develop(s, 2300)), { size: id ? 'a4' : size, perPage: id ? 2 : 1, idCard: id, read: $('#scanRead').checked, q: { small: .6, good: .82, best: .93 }[$('#scanQ').value] });
    const d = await addFile(($('#scanName').value.trim() || 'Scan') + '.pdf', bytes); S.shots = []; S.id = false; showShot(); busy.hide(); await openDoc(d); toast(`${plural(d.pages, 'page')}, ${fmtSize(d.size)}. Ready to share or save.`);
  } catch (e) { toast(errText(e), true); } finally { busy.hide(); }
};
$('#scanReset').onclick = async () => { if (S.shots.length && !await ask({ title: 'Discard these pages?', text: `${plural(S.shots.length, 'scanned page')} will be lost.`, ok: 'Discard', danger: true })) return; S.shots = []; stopCam(); showShot(); };
