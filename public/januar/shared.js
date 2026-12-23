(function () {
  var WA = 'https://wa.me/17756184723?text=' + encodeURIComponent('Hallo, ich möchte im Januar mein kostenloses Probetraining sichern.');
  document.querySelectorAll('[data-wa]').forEach(function (a) { a.href = WA; a.target = '_blank'; a.rel = 'noopener'; });
  // A-0639: Anzeigen-Herkunft (UTM, gclid/gbraid/wbraid, fbclid) von der Landingpage bis zum Formular mitnehmen.
  // Nur Weitergabe in der Adresse (nichts gespeichert, kein Tracking-Aufruf, keine Einwilligung nötig); gleiche Auswahl und Bereinigung wie src/lib/klickIds.ts.
  try {
    var q = new URLSearchParams(window.location.search), out = new URLSearchParams();
    ['gclid', 'gbraid', 'wbraid', 'fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      var v = (q.get(k) || '').replace(/[^A-Za-z0-9_.\-]/g, '').slice(0, 200);
      if (v) out.set(k, v);
    });
    var extra = out.toString();
    if (extra) document.querySelectorAll('a[href^="/konfigurator"]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.indexOf('utm_') < 0 && h.indexOf('clid=') < 0) a.setAttribute('href', h + (h.indexOf('?') < 0 ? '?' : '&') + extra);
    });
  } catch (e) {}
  document.querySelectorAll('[data-chat]').forEach(function (b) {
    b.addEventListener('click', function (e) { if (window.LenaChat) { e.preventDefault(); window.LenaChat.oeffnen(); } });
  });
  try {
    if (window.__lenaSeite) return; window.__lenaSeite = 1;
    var s = document.createElement('script'); s.async = true; s.referrerPolicy = 'origin'; s.setAttribute('data-projekt', 'website'); s.src = '/lena-chat/lena-chat.js';
    document.body.appendChild(s);
  } catch (e) {}
})();
