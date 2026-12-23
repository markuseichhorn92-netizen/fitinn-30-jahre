// A-0631: interne Adresse der Landingpage. Die Startadresse „/“ wird per Rewrite (next.config.ts) hierher gelegt – ohne Weiterleitung,
// die Adresse im Browser bleibt angebot.fit-inn-trier.de/. Nicht direkt verlinken.
import { landingAntwort } from '../januar/antwort';

export const dynamic = 'force-dynamic';

export function GET() {
  return landingAntwort();
}
