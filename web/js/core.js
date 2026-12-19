const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('rs.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rs.' + k, JSON.stringify(v)); } catch {} }
};
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.role = 'status'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2500); }
function printPage(name) {
  if (window.AndroidBridge) return AndroidBridge.print(name);
  const old = document.title; document.title = name; window.print(); document.title = old;
}
function saveText(name, text, type) {
  if (window.AndroidBridge) return AndroidBridge.save(name, type, text);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const views = {};
function route() {
  const id = views[location.hash.slice(1)] ? location.hash.slice(1) : 'check';
  document.querySelectorAll('nav.tabs a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const v = $('#view'); v.innerHTML = ''; const box = document.createElement('div'); v.append(box); views[id](box); scrollTo(0, 0);
}
function start() {
  addEventListener('hashchange', route); route();
  if ('serviceWorker' in navigator && !window.AndroidBridge) navigator.serviceWorker.register('sw.js');
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); const b = $('#install'); b.hidden = false; b.onclick = () => { e.prompt(); b.hidden = true; }; });
}
