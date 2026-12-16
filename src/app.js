const $ = (s) => document.querySelector(s);
const DEFAULTS = { theme:'dark', accent:'#7c5cff', radius:10, font:'Segoe UI', size:14,
  bg:'aurora', engine:'google', home:'', bmbar:true, compact:false };
const ENGINES = {
  google:'https://www.google.com/search?q=', duckduckgo:'https://duckduckgo.com/?q=',
  yandex:'https://yandex.ru/search/?text=', bing:'https://www.bing.com/search?q=' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let S = { ...DEFAULTS, ...load('weex.settings', {}) };
let bookmarks = load('weex.bookmarks', [
  { title:'YouTube', url:'https://www.youtube.com' }, { title:'Wikipedia', url:'https://ru.wikipedia.org' },
  { title:'GitHub', url:'https://github.com' }, { title:'Яндекс', url:'https://yandex.ru' }]);
let tabs = [], active = null, nextId = 1;

/* ---------- настройки ---------- */
function applySettings() {
  const r = document.documentElement, st = r.style;
  r.dataset.theme = S.theme; r.dataset.bg = S.bg;
  r.dataset.compact = S.compact; r.dataset.bmbar = S.bmbar;
  st.setProperty('--accent', S.accent); st.setProperty('--r', S.radius + 'px');
  st.setProperty('--font', `'${S.font}'`); st.setProperty('--fs', S.size + 'px');
  const cs = getComputedStyle(r);
  weex.setTitlebar({ color: cs.getPropertyValue('--bg').trim(), symbolColor: cs.getPropertyValue('--text').trim() });
  localStorage.setItem('weex.settings', JSON.stringify(S));
}
const bind = { theme:'s-theme', accent:'s-accent', radius:'s-radius', font:'s-font', size:'s-size',
  bg:'s-bg', engine:'s-engine', home:'s-home', bmbar:'s-bmbar', compact:'s-compact' };
function syncPanel() {
  for (const [k, id] of Object.entries(bind)) {
    const el = document.getElementById(id);
    if (el.type === 'checkbox') el.checked = S[k]; else el.value = S[k];
  }
  $('#v-radius').textContent = S.radius; $('#v-size').textContent = S.size;
}
for (const [k, id] of Object.entries(bind)) {
  const el = document.getElementById(id);
  el.addEventListener('input', () => {
    S[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    applySettings(); syncPanel();
  });
}
$('#reset').onclick = () => { S = { ...DEFAULTS }; applySettings(); syncPanel(); };
$('#settingsBtn').onclick = () => $('#panel').classList.toggle('hidden');
$('#closePanel').onclick = () => $('#panel').classList.add('hidden');

/* ---------- адреса ---------- */
function toUrl(v) {
  v = v.trim(); if (!v) return '';
  if (/^(https?|file|about):/i.test(v)) return v;
  if (/^localhost(:\d+)?(\/|$)/i.test(v) || (!/\s/.test(v) && /^[^\s]+\.[a-zа-я]{2,}(\/.*)?$/i.test(v))) return 'https://' + v;
  return ENGINES[S.engine] + encodeURIComponent(v);
}

/* ---------- вкладки ---------- */
function newTab(url) {
  const t = { id: nextId++, title: 'Новая вкладка', url: '', icon: '', wv: null, el: document.createElement('div') };
  t.el.className = 'tab';
  t.el.onclick = () => activate(t);
  t.el.onauxclick = (e) => { if (e.button === 1) closeTab(t); };
  tabs.push(t); $('#tabs').appendChild(t.el);
  renderTab(t);
  if (url) openIn(t, url);
  activate(t);
}
function renderTab(t) {
  t.el.className = 'tab' + (t === active ? ' active' : '');
  t.el.innerHTML = (t.icon ? `<img src="${t.icon}">` : '') + `<span></span><button class="x">×</button>`;
  t.el.querySelector('span').textContent = t.title;
  t.el.querySelector('.x').onclick = (e) => { e.stopPropagation(); closeTab(t); };
}
function openIn(t, url) {
  if (!t.wv) {
    const wv = document.createElement('webview');
    wv.setAttribute('allowpopups', '');
    wv.src = url; t.wv = wv; $('#views').appendChild(wv);
    wv.addEventListener('page-title-updated', (e) => { t.title = e.title; renderTab(t); });
    wv.addEventListener('page-favicon-updated', (e) => { t.icon = e.favicons[0] || ''; renderTab(t); });
    const nav = (e) => { if (e.isMainFrame === false) return; t.url = e.url; if (t === active) updateToolbar(); };
    wv.addEventListener('did-navigate', nav);
    wv.addEventListener('did-navigate-in-page', nav);
  } else t.wv.loadURL(url);
  t.url = url;
}
function activate(t) {
  active = t;
  tabs.forEach((x) => { renderTab(x); if (x.wv) x.wv.classList.toggle('active', x === t); });
  $('#start').classList.toggle('show', !t.wv);
  updateToolbar();
  if (!t.wv) $('#startInput').focus();
}
function closeTab(t) {
  const i = tabs.indexOf(t); tabs.splice(i, 1);
  t.el.remove(); t.wv?.remove();
  if (!tabs.length) return newTab();
  if (t === active) activate(tabs[Math.max(0, i - 1)]);
}
function updateToolbar() {
  $('#url').value = active.wv ? active.url : '';
  $('#star').textContent = bookmarks.some((b) => b.url === active.url) ? '★' : '☆';
  $('#star').classList.toggle('on', $('#star').textContent === '★');
}
function go(v) { const u = toUrl(v); if (u) { openIn(active, u); activate(active); } }

/* ---------- закладки ---------- */
function renderBookmarks() {
  localStorage.setItem('weex.bookmarks', JSON.stringify(bookmarks));
  for (const [sel, cls] of [['#bm', ''], ['#tiles', 'tile']]) {
    const box = $(sel); box.innerHTML = '';
    bookmarks.forEach((b, i) => {
      const btn = document.createElement('button');
      if (cls) btn.className = cls;
      btn.textContent = b.title; btn.title = b.url + ' (ПКМ — удалить)';
      btn.onclick = () => go(b.url);
      btn.oncontextmenu = (e) => { e.preventDefault(); bookmarks.splice(i, 1); renderBookmarks(); updateToolbar(); };
      box.appendChild(btn);
    });
  }
}
$('#star').onclick = () => {
  if (!active.wv) return;
  const i = bookmarks.findIndex((b) => b.url === active.url);
  if (i >= 0) bookmarks.splice(i, 1); else bookmarks.push({ title: active.title.slice(0, 18), url: active.url });
  renderBookmarks(); updateToolbar();
};

/* ---------- кнопки и клавиши ---------- */
$('#back').onclick = () => active.wv?.canGoBack() && active.wv.goBack();
$('#fwd').onclick = () => active.wv?.canGoForward() && active.wv.goForward();
$('#reload').onclick = () => active.wv?.reload();
$('#home').onclick = () => (S.home ? go(S.home) : (active.wv?.remove(), active.wv = null, active.url = '', active.title = 'Новая вкладка', renderTab(active), activate(active)));
$('#newtab').onclick = () => newTab();
$('#url').addEventListener('keydown', (e) => e.key === 'Enter' && go(e.target.value));
$('#url').addEventListener('focus', (e) => e.target.select());
$('#startForm').onsubmit = (e) => { e.preventDefault(); go($('#startInput').value); $('#startInput').value = ''; };
addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 't') { e.preventDefault(); newTab(); }
  else if (e.ctrlKey && e.key === 'w') { e.preventDefault(); closeTab(active); }
  else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); $('#url').focus(); }
  else if (e.key === 'F5') active.wv?.reload();
  else if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); activate(tabs[(tabs.indexOf(active) + 1) % tabs.length]); }
});
weex.onOpenTab((url) => newTab(url));

applySettings(); syncPanel(); renderBookmarks(); newTab();
