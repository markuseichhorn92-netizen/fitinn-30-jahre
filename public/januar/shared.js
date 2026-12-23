(function () {
  var WA = 'https://wa.me/17756184723?text=' + encodeURIComponent('Hallo, ich möchte im Januar mein kostenloses Probetraining sichern.');
  document.querySelectorAll('[data-wa]').forEach(function (a) { a.href = WA; a.target = '_blank'; a.rel = 'noopener'; });
  document.querySelectorAll('[data-chat]').forEach(function (b) {
    b.addEventListener('click', function (e) { if (window.LenaChat) { e.preventDefault(); window.LenaChat.oeffnen(); } });
  });
  try {
    if (window.__lenaSeite) return; window.__lenaSeite = 1;
    var s = document.createElement('script'); s.async = true; s.referrerPolicy = 'origin'; s.setAttribute('data-projekt', 'website'); s.src = '/lena-chat/lena-chat.js';
    document.body.appendChild(s);
  } catch (e) {}
})();
