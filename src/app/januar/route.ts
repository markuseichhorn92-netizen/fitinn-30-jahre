// A-0629: Januar-Landingpage „Dein Start zum halben Preis“. Seit A-0631 liegt sie auf der Startadresse angebot.fit-inn-trier.de/;
// /januar bleibt als Alias mit gleicher Seite (bereits verteilte Links brechen nicht, Query/UTM bleiben erhalten, canonical = Startadresse).
// Ablauf der Aktion: ab 01.02.2027 (Berliner Zeit) Weiterleitung auf die Hauptseite – siehe antwort.ts.
// Rückweg: diesen Ordner und public/januar entfernen (oder rueckweg.sh).
import { landingAntwort } from './antwort';

export const dynamic = 'force-dynamic';

export function GET() {
  return landingAntwort();
}
