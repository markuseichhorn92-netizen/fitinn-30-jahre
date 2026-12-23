// A-0629: Januar-Landingpage „Dein Start zum halben Preis“ unter angebot.fit-inn-trier.de/januar.
// Die Seite ist ein fertiges HTML-Dokument (src/app/januar/seite.ts, erzeugt aus der freigegebenen Vorschau), bewusst ohne das Layout der
// übrigen Angebotsseiten: Messung (Umami, cookielos) und Lena-Chat sind in der Seite selbst eingebaut, Meta Pixel / Google-Tag gibt es hier nicht.
// Ablauf der Aktion: ab 01.02.2027 (Berliner Zeit) leitet die Adresse auf die Hauptseite – wird bei jedem Aufruf geprüft, kein neuer Bau nötig.
// Rückweg: diesen Ordner und die Dateien unter public/januar entfernen (oder live.sh-Gegenstück rueckweg.sh).
import { SEITE } from './seite';

export const dynamic = 'force-dynamic';

const ENDE = Date.parse('2027-02-01T00:00:00+01:00');

export function GET() {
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
