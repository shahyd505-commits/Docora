// Installing Docora as an app and using it offline. Only runs on the app's own web address, not inside another page.
if (!window.claude && window.top === window.self && 'serviceWorker' in navigator && window.isSecureContext) {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, btn = $('#install'), note = $('#offline');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const link = document.createElement('link'); link.rel = 'manifest'; link.href = 'manifest.webmanifest'; document.head.append(link);
  let offer = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { offer = null; btn.hidden = true; toast('Docora is installed'); });
  if (ios && !installed) btn.hidden = false;
  btn.onclick = async () => {
    if (offer) { const o = offer; offer = null; btn.hidden = true; await o.prompt(); if ((await o.userChoice).outcome !== 'accepted') toast('You can install it later from your browser menu.'); }
    else ask({ title: 'Add Docora to your home screen', text: 'Open this page in Safari, tap the Share button, then choose Add to Home Screen. Files you opened here in Safari stay in Safari, so save the ones you need first.', ok: 'Got it', cancel: '' });
  };
  (async () => {
    try {
      await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready, ch = new MessageChannel();
      ch.port1.onmessage = e => { note.textContent = e.data ? 'Ready to use offline.' : 'Works offline, except text recognition. That part will finish downloading when your connection is better.'; note.hidden = false; };
      reg.active.postMessage('keep-reader', [ch.port2]);
      if (installed) navigator.storage?.persist?.(); // ask the browser not to clear saved files when space runs low
    } catch (e) { console.warn('Offline use is not available', e); }
  })();
}
