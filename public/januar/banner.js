/* A-0641 Einwilligungs-Banner der Landingpage (angebot.fit-inn-trier.de/).
   Gleiche Logik wie der Banner im Konfigurator (Fassung 18.12.2026, src/components/ConsentBanner.tsx + src/lib/consent.ts):
   - gleicher Speicher (localStorage + Cookie „fi_consent“, 12 Monate): wer hier entscheidet, wird im Konfigurator nicht noch einmal gefragt – und umgekehrt
   - „Nur notwendige“ und „Alle akzeptieren“ gleich groß, gleich gestaltet, nebeneinander (DSK-Leitlinie)
   - Meta Pixel und Google-Tag werden NIE vorher geladen: erst nach „Marketing“-Okay, bei Widerruf Stopp + Cookies löschen + einmal neu laden
   - Nachweis wie im Konfigurator an /api/f (consent_log: zufällige ID, Fassung, Auswahl, Zeit; ohne IP, ohne Namen)
   - Auf dieser Seite gibt es nur „Notwendig“ und „Marketing“ (kein Maps/YouTube/Statistik-Baustein); stats/media werden unverändert aus einer früheren Entscheidung übernommen, sonst false.
   Texte geändert? BV unten hochsetzen. Rückweg: Skript-Zeile in der Seite und diese Datei entfernen (rueckweg.sh). */
(function () {
  'use strict';
  if (window.__fiBanner) return; window.__fiBanner = 1;

  var KEY = 'fi_consent';
  var BV = '2026-12-23'; // Fassung dieses Banners (Format wie im Konfigurator: JJJJ-MM-TT)
  var META_ID = '847643619850700';
  var GA4_ID = 'G-Z8ZGP4RK08';
  var ADS_ID = 'AW-16623457481';
  var PRIVACY = 'https://fit-inn-trier.de/datenschutz-fit-inn-trier';
  var IMPRINT = 'https://fit-inn-trier.de/impressum-fit-inn-trier';
  var TRACKING_COOKIE = /^(_ga|_ga_.*|_gid|_gat.*|_gcl_.*|_fbp|_fbc)$/;
  var w = window, d = document;

  // ---------- Einwilligung lesen / speichern (Format identisch zu src/lib/consent.ts) ----------
  function valid(o) {
    return o && o.v === 1 && typeof o.stats === 'boolean' && typeof o.media === 'boolean' && Date.now() - Number(o.ts || 0) < 365 * 864e5 ? o : null;
  }
  function read() {
    var c = null;
    try { c = valid(JSON.parse(w.localStorage.getItem(KEY) || 'null')); } catch (e) { /* gesperrt */ }
    if (!c) {
      try { var m = d.cookie.match(new RegExp('(?:^|; )' + KEY + '=([^;]*)')); if (m) c = valid(JSON.parse(decodeURIComponent(m[1]))); } catch (e) { /* ignore */ }
    }
    return c || valid(w.__fiConsent);
  }
  function newId() {
    try { if (w.crypto && w.crypto.randomUUID) return w.crypto.randomUUID(); } catch (e) { /* älter */ }
    var a = new Uint8Array(16);
    try { w.crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function clearCookies() {
    var names = d.cookie.split('; ').map(function (x) { return x.split('=')[0]; }).filter(function (n) { return TRACKING_COOKIE.test(n); });
    if (!names.length) return;
    var parts = location.hostname.split('.'), doms = [''];
    for (var i = 0; i < parts.length - 1; i++) doms.push('; domain=.' + parts.slice(i).join('.'));
    names.forEach(function (n) { doms.forEach(function (dm) { d.cookie = n + '=; Max-Age=0; Path=/' + dm; }); });
  }
  function post(obj) {
    try {
      var body = JSON.stringify(obj);
      if (navigator.sendBeacon && navigator.sendBeacon('/api/f', new Blob([body], { type: 'application/json' }))) return;
      fetch('/api/f', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* egal */ }
  }
  function funnel(step) { post({ step: step, page: '/' }); }
  function logConsent(c, how) {
    post({ step: 'consent_log', id: c.id, bv: c.bv, stats: c.stats, media: c.media, marketing: !!c.marketing, how: how, ts: c.ts, page: '/' });
  }
  function save(marketing, how) {
    var prev = read();
    var c = { v: 1, stats: !!(prev && prev.stats), media: !!(prev && prev.media), marketing: !!marketing, ts: Date.now(), id: (prev && prev.id) || newId(), bv: BV };
    try { w.localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* Cookie unten */ }
    try { d.cookie = KEY + '=' + encodeURIComponent(JSON.stringify(c)) + '; Max-Age=' + 365 * 86400 + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) { /* ignore */ }
    w.__fiConsent = c;
    logConsent(c, how);
    var revoked = !!(prev && prev.marketing && !marketing);
    if (!marketing) {
      w['ga-disable-' + GA4_ID] = true;
      try { if (typeof w.gtag === 'function') w.gtag('consent', 'update', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }); } catch (e) { /* ignore */ }
      try { if (typeof w.fbq === 'function') w.fbq('consent', 'revoke'); } catch (e) { /* ignore */ }
      clearCookies();
    }
    if (revoked) { setTimeout(function () { clearCookies(); location.reload(); }, 300); return; }
    if (marketing) loadMarketing();
  }

  // ---------- Meta Pixel + Google-Tag: ausschließlich nach „Marketing“-Okay ----------
  var loaded = false;
  function loadMarketing() {
    var c = read();
    if (loaded || !(c && c.marketing)) return;
    loaded = true;
    // Meta Pixel (Basis-Snippet, Pixel „Website Evelan“, wie src/lib/metaPixel.ts)
    if (!w.fbq) {
      var n = (w.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
      if (!w._fbq) w._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      var s = d.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; d.head.appendChild(s);
    }
    w.fbq('init', META_ID);
    w.fbq('track', 'PageView');
    // Google-Tag mit Consent Mode v2 (wie src/lib/googleTag.ts). gclid/UTM liest der Tag aus der Adresse dieser Einstiegsseite.
    w['ga-disable-' + GA4_ID] = false;
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer.push(arguments); };
    w.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500 });
    w.gtag('js', new Date());
    w.gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
    w.gtag('config', GA4_ID, { send_page_view: false });
    w.gtag('config', ADS_ID);
    var g = d.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID; d.head.appendChild(g);
    w.gtag('event', 'page_view', { page_location: location.href, page_path: location.pathname, page_title: d.title });
  }

  // ---------- Darstellung ----------
  var css = '' +
    'html.fi-consent-open #fi-lw,html.fi-consent-open #fi-gb,html.fi-consent-open .fix{visibility:hidden!important;pointer-events:none!important}' +
    '.fib-wrap{position:fixed;left:0;right:0;bottom:var(--fib-vv,0px);z-index:2147483600;isolation:isolate;transform:translateZ(0);padding:0 8px calc(8px + env(safe-area-inset-bottom,0px));pointer-events:none;font:400 14px/1.4 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}' +
    '.fib-wrap.iab{padding-bottom:max(76px,calc(24px + env(safe-area-inset-bottom,0px)))}' +
    '.fib-box{pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;max-width:560px;margin:0 auto;max-height:78vh;max-height:78dvh;overflow-y:auto;overscroll-behavior:contain;padding:10px 12px;border-radius:16px;background:#fff;color:#14252D;box-shadow:0 -10px 40px -12px rgba(20,37,45,.35),inset 0 0 0 1px #CFE5EA;animation:fib-up .35s cubic-bezier(.22,1,.36,1)}' +
    '@keyframes fib-up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.fib-box{animation:none}}' +
    '.fib-title{margin:0 0 6px;font:700 18px/1.2 Outfit,-apple-system,"Segoe UI",Arial,sans-serif;display:none}' +
    '.fib-text{margin:0;font-size:12px;line-height:1.35;color:#475467}' +
    '.fib-text a{color:#0A4958}' +
    '.fib-long{display:none}' +
    '.fib-open .fib-title,.fib-open .fib-long{display:block}.fib-open .fib-short{display:none}.fib-open .fib-text{font-size:14px;line-height:1.5}' +
    '.fib-opts{display:flex;flex-direction:column;gap:8px;margin-top:12px}' +
    '.fib-opt{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:#E6F2F5;font-size:14px;line-height:1.4;cursor:pointer}' +
    '.fib-opt input{flex:none;width:20px;height:20px;margin:1px 0 0;accent-color:#0A4958}' +
    '.fib-opt strong{display:block;font-size:15px;margin-bottom:2px}' +
    '.fib-btns{display:grid;grid-template-columns:1fr 1fr auto;gap:6px;margin-top:6px;align-items:center}' +
    '.fib-btn{min-height:48px;padding:8px 4px;border-radius:12px;cursor:pointer;font:700 13px/1.2 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;white-space:nowrap;background:#fff;color:#0A4958;border:2px solid #0A4958}' +
    '.fib-btn:hover{background:#E6F2F5}' +
    '.fib-link{min-height:48px;padding:6px 6px;background:none;border:0;color:#14252D;text-decoration:underline;font:600 13px -apple-system,"Segoe UI",Roboto,Arial,sans-serif;white-space:nowrap;cursor:pointer}' +
    '.fib-btn:focus-visible,.fib-link:focus-visible{outline:3px solid #14252D;outline-offset:2px}' +
    '.fib-open .fib-btns{position:sticky;bottom:-12px;margin:14px 0 -12px;padding:10px 0 12px;background:#fff;grid-template-columns:1fr 1fr}' +
    '.fib-open .fib-btns .fib-link{grid-column:1/-1;justify-self:center}' +
    '.fib-open .fib-btn{font-size:15px}' +
    '@media (min-width:768px){.fib-wrap{padding:0 16px calc(12px + env(safe-area-inset-bottom,0px))}' +
    '.fib-box:not(.fib-open){display:flex;align-items:center;gap:24px;max-width:1120px;max-height:none;overflow:visible;padding:10px 14px 10px 22px;border-radius:18px}' +
    '.fib-box:not(.fib-open) .fib-text{flex:1;font-size:14px;line-height:1.4}' +
    '.fib-box:not(.fib-open) .fib-btns{display:flex;flex:none;gap:8px;margin:0}' +
    '.fib-box:not(.fib-open) .fib-btn{min-width:150px;min-height:46px;font-size:15px}}';

  var state = { open: false, details: false, marketing: false, vvOn: false };
  var host = null;

  function render() {
    if (!host) {
      var st = d.createElement('style'); st.setAttribute('data-fib', ''); st.textContent = css; d.head.appendChild(st);
      host = d.createElement('div'); d.body.appendChild(host);
      host.addEventListener('click', onClick);
    }
    if (!state.open) { host.innerHTML = ''; d.documentElement.classList.remove('fi-consent-open'); d.documentElement.style.removeProperty('--fib-vv'); return; }
    d.documentElement.classList.add('fi-consent-open');
    var iab = /FBAN|FBAV|FB_IAB|FBIOS|Instagram/i.test(navigator.userAgent || '');
    var det = state.details;
    host.innerHTML =
      '<div class="fib-wrap' + (iab ? ' iab' : '') + '" role="dialog" aria-modal="false" aria-labelledby="fib-title">' +
      '<div class="fib-box' + (det ? ' fib-open' : '') + '">' +
      '<p id="fib-title" class="fib-title">Kurz zu Cookies 🍪</p>' +
      '<p class="fib-text">' +
      '<span class="fib-long">Notwendiges (deine Auswahl hier, Buchung) läuft immer. Die Messung unserer Anzeigen (Meta, Google) nur mit deinem Okay. Ändern oder widerrufen kannst du das jederzeit unten auf der Seite unter „Cookie-Einstellungen“. </span>' +
      '<span class="fib-short">Notwendiges läuft immer. Anzeigen-Messung (Meta, Google) nur mit deinem Okay, jederzeit widerrufbar. </span>' +
      '<a href="' + PRIVACY + '" target="_blank" rel="noopener noreferrer">Datenschutz</a> · <a href="' + IMPRINT + '" target="_blank" rel="noopener noreferrer">Impressum</a></p>' +
      (det ?
        '<div class="fib-opts">' +
        '<label class="fib-opt"><input type="checkbox" checked disabled><span><strong>Notwendig</strong>Deine Auswahl hier (Cookie fi_consent, 12 Monate) und die Buchung. Der Lena-Chat lädt erst, wenn du ihn antippst. Immer aktiv.</span></label>' +
        '<label class="fib-opt"><input type="checkbox" id="fib-mk"' + (state.marketing ? ' checked' : '') + '><span><strong>Marketing</strong>Meta Pixel und Google-Tag (Google Analytics/Ads): messen, ob unsere Anzeigen auf Facebook, Instagram und Google zu Probetrainings führen. Buchst du online, melden wir Meta außerdem verschlüsselt, ob du zum Probetraining gekommen bist und Mitglied wirst. Empfänger: Meta Platforms Ireland und Google Ireland, auch in die USA. Cookies: _fbp und _gcl_au (90 Tage), _ga (bis 2 Jahre).</span></label>' +
        '</div>' : '') +
      '<div class="fib-btns">' +
      '<button type="button" class="fib-btn" data-a="no">Nur notwendige</button>' +
      '<button type="button" class="fib-btn" data-a="yes">Alle akzeptieren</button>' +
      (det ? '<button type="button" class="fib-link" data-a="save">Auswahl speichern</button>' : '<button type="button" class="fib-link" data-a="set">Einstellungen</button>') +
      '</div></div></div>';
    var vv = w.visualViewport;
    if (vv && !state.vvOn) {
      state.vvOn = true;
      var set = function () { if (state.open) d.documentElement.style.setProperty('--fib-vv', Math.max(0, Math.round(w.innerHeight - vv.height - vv.offsetTop)) + 'px'); };
      vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
    }
  }

  function decide(marketing, how) {
    funnel(marketing ? 'consent_accept' : 'consent_necessary');
    state.open = false; state.details = false; state.marketing = marketing;
    save(marketing, how);
    render();
  }
  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-a]') : null;
    if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'no') decide(false, 'all');
    else if (a === 'yes') decide(true, 'all');
    else if (a === 'set') { state.details = true; render(); }
    else if (a === 'save') { var m = host.querySelector('#fib-mk'); decide(!!(m && m.checked), 'custom'); }
  }
  function openSettings() {
    var cur = read();
    state.marketing = !!(cur && cur.marketing); state.details = true; state.open = true; render();
  }

  // „Cookie-Einstellungen“ in der Fußzeile (Widerruf so leicht wie die Einwilligung, Art. 7 Abs. 3 DSGVO)
  function footerLink() {
    var nav = d.querySelector('nav.legal');
    if (!nav || nav.querySelector('[data-fib-link]')) return;
    var a = d.createElement('a');
    a.href = '#cookie-einstellungen'; a.setAttribute('data-fib-link', ''); a.textContent = 'Cookie-Einstellungen';
    a.addEventListener('click', function (e) { e.preventDefault(); openSettings(); });
    nav.appendChild(a);
  }

  function start() {
    footerLink();
    var c = read();
    if (c) {
      state.marketing = !!c.marketing;
      if (c.marketing) loadMarketing(); else { w['ga-disable-' + GA4_ID] = true; clearCookies(); }
      return;
    }
    w['ga-disable-' + GA4_ID] = true; clearCookies();
    state.open = true; render(); funnel('consent_shown');
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
