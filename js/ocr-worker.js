// Runs the text recogniser with its English model from this app's own files, so nothing is fetched from elsewhere.
importScripts('../lib/ocr-english.js');
{
  const raw = atob(self.OCR_ENG), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  self.OCR_ENG = null;
  const net = self.fetch.bind(self);
  self.fetch = (u, o) => /traineddata/.test(String(u?.url || u)) ? Promise.resolve(new Response(bytes)) : net(u, o);
}
importScripts('../lib/tesseract.worker.min.js');
