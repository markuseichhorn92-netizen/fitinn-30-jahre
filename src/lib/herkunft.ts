// A-0661 Herkunft des Probetraining-Interessenten: welche Seite/welcher Weg hat zum Formular geführt?
// Nur Seitenkennung, Kanal und Kampagne (keine Namen, Nummern, Fingerabdrücke). Erste Quelle (First Touch) = Adresse beim ersten Aufruf der Seite.
// Rangfolge: ?quelle= (geprüft) > ?q= (bekannte Seiten) > Seite, von der man kam (Referrer) > „direkt“.
export type Herkunft = { kennung: string; kanal: string; kampagne: string };

const Q_MAP: Record<string, string> = {
  website: 'hauptseite', blog: 'blog', linktree: 'linktree', mitglieder: 'mitglieder', hilfe: 'hilfe',
  klar: 'angebot-klar', januar: 'angebot-januar', 'black-week': 'angebot-black-week', freunde: 'angebot-freunde',
};
const QUELLE_OK = /^(hauptseite|blog|linktree|mitglieder|hilfe|firmenfitness|infoterminal|(angebot|keyword|qr)-[a-z0-9]+(-[a-z0-9]+){0,2})$/;
const clean = (v: string | null | undefined, max: number) => String(v || '').replace(/[^A-Za-z0-9_.\-]/g, '').slice(0, max);

function ausReferrer(ref: string): string {
  try {
    if (!ref) return '';
    const u = new URL(ref); const h = u.hostname.toLowerCase();
    if (h === 'fit-inn-trier.de' || h === 'www.fit-inn-trier.de') return u.pathname.toLowerCase().startsWith('/blog') ? 'blog' : 'hauptseite';
    if (h === 'angebot.fit-inn-trier.de') { const seg = clean(u.pathname.split('/')[1] || 'start', 20).toLowerCase(); return seg === 'konfigurator' ? '' : `angebot-${seg || 'start'}`; }
    if (h === 'linktree.fit-inn-trier.de') return 'linktree';
    if (h === 'hilfe.fit-inn-trier.de') return 'hilfe';
    if (h === 'mitglieder.fit-inn-trier.de') return 'mitglieder';
    return '';
  } catch { return ''; }
}

export function herkunftErmitteln(search: string, referrer = ''): Herkunft {
  let q: URLSearchParams;
  try { q = new URLSearchParams(search || ''); } catch { q = new URLSearchParams(); }
  const quelle = clean(q.get('quelle'), 40).toLowerCase();
  const seite = clean(q.get('q'), 30).toLowerCase();
  let kennung = QUELLE_OK.test(quelle) ? quelle : (Q_MAP[seite] || ausReferrer(referrer) || 'direkt');
  const src = clean(q.get('utm_source'), 30).toLowerCase();
  const med = clean(q.get('utm_medium'), 30).toLowerCase();
  let kanal = 'direkt';
  if (['meta', 'facebook', 'instagram', 'fb', 'ig'].includes(src) || q.get('fbclid')) kanal = 'meta';
  else if (src === 'google' || q.get('gclid') || q.get('gbraid') || q.get('wbraid')) kanal = 'google';
  else if (med === 'qr' || kennung.startsWith('qr-')) kanal = 'qr';
  else if (kennung !== 'direkt') kanal = kennung === 'blog' ? 'blog' : 'organisch';
  const kampagne = clean(q.get('utm_campaign'), 40);
  if (kennung === 'direkt' && kanal !== 'direkt') kennung = kanal === 'meta' ? 'angebot-start' : kanal === 'google' ? 'angebot-start' : kennung;
  return { kennung, kanal, kampagne };
}

const KANAL_TEXT: Record<string, string> = { meta: 'Meta-Anzeige', google: 'Google-Anzeige', qr: 'QR-Code', organisch: 'ohne Anzeige', blog: 'Blog', direkt: 'direkt' };
// Eine Zeile für die Magicline-Anmerkung, z. B. „Herkunft: angebot-januar · Meta-Anzeige · januar27“. Keine Personendaten.
export function herkunftZeile(h: Herkunft): string {
  return `Herkunft: ${h.kennung}${h.kanal !== 'direkt' ? ` · ${KANAL_TEXT[h.kanal] || h.kanal}` : ' · direkt/unbekannt'}${h.kampagne ? ` · ${h.kampagne}` : ''}`;
}

let erste: Herkunft | null = null;   // First Touch: einmal je Seitenaufruf, spätere Schritte ändern sie nicht
export function herkunftErste(): Herkunft {
  if (!erste) erste = herkunftErmitteln(typeof window === 'undefined' ? '' : window.location.search, typeof document === 'undefined' ? '' : document.referrer);
  return erste;
}
