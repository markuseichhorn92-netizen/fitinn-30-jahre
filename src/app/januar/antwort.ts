// A-0629/A-0631: gemeinsame Antwort der Januar-Landingpage. Wird von der Startadresse (/ über Rewrite auf /angebot-start)
// und vom Alias /januar benutzt – gleiche Seite, canonical zeigt auf die Startadresse (kein doppelter Inhalt).
// Ablauf der Aktion: ab 01.02.2027 (Berliner Zeit) leiten beide Adressen auf die Hauptseite (302, wird bei jedem Aufruf geprüft).
import { SEITE } from './seite';

const ENDE = Date.parse('2027-02-01T00:00:00+01:00');

export function landingAntwort(): Response {
  if (Date.now() >= ENDE) {
    return new Response(null, { status: 302, headers: { Location: 'https://fit-inn-trier.de', 'Cache-Control': 'no-store' } });
  }
  return new Response(SEITE, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
