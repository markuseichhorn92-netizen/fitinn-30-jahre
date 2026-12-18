// A-0451: Besucher-Messung über Umami (cookielos, ohne Speicher im Browser, ohne IP-Speicherung).
// Der gemeinsame Lader /_m/m.js (Traefik auf jeder Domain, Quelle /docker/umami/tor/m.js) stellt window.fiMess bereit
// und puffert Ereignisse, bis Umami geladen ist. Fehlt der Lader (Dev, Blocker), passiert einfach nichts.
// Regel: NIE Namen, Telefon, E-Mail oder Freitext übergeben – nur feste Schlüsselwörter (Schritt, Quelle, Weg).

export type MessDaten = Record<string, string | number | boolean>;

declare global {
  interface Window {
    fiMess?: (name: string, daten?: MessDaten) => void;
  }
}

export function mess(name: string, daten: MessDaten = {}) {
  if (typeof window === 'undefined') return;
  try { window.fiMess?.(name, daten); } catch { /* Messung optional */ }
}

// Trichter-Schritte (src/lib/funnel.ts) in lesbare Umami-Ereignisse übersetzen. Unbekannte Schritte (view, sec, depth, consent_* …)
// bleiben nur im eigenen Trichter-Zähler, damit Umami übersichtlich bleibt.
export function messTrichter(step: string, src: string) {
  const quelle = src || 'direkt';
  if (step.startsWith('kf_')) return mess('Konfigurator', { schritt: step.slice(3), quelle });
  if (step.startsWith('s_')) return mess('Formular', { schritt: step.slice(2), quelle });
  switch (step) {
    case 'open': return mess('Probetraining Start', { quelle }); // jeder Buchungs-Knopf (fi:book) und der alte Dialog
    case 'submit': return mess('Formular abgesendet', { quelle });
    case 'fail': return mess('Formular Fehler', { quelle });
    case 'rueckruf_open': return mess('Rückruf', { schritt: 'geöffnet' });
    case 'rueckruf_ok': return mess('Rückruf', { schritt: 'gesendet' });
    case 'rueckruf_fail': return mess('Rückruf', { schritt: 'Fehler' });
    default: return;
  }
}
