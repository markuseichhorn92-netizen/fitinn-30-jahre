// A-0598 „Kontakt zuerst“: Aufteilung der Besucher und Speichern des Kontakts aus Schritt 1.
// A = heutiges Formular, B = Kontakt zuerst. Anteil von B in Prozent = KONTAKT_ZUERST_ANTEIL (Server, 0 bis 100, fehlend/ungültig = 0 = aus).
// Bei 0 wird nichts gelesen, gespeichert oder gezählt. Im Browser steht nur der Buchstabe der Gruppe (60 Tage), keine Kennung.

export type Gruppe = 'a' | 'b';
export type Kanal = 'whatsapp' | 'email';
// A-0601: öffnet den Chat mit dem Startwort der Vorab-Fragen (Zentrale lib/waPtVorab.js, RX.start). Der Test dort prüft dasselbe Wort.
export const VORAB_WA = 'https://wa.me/17756184723?text=Vorab-Fragen';
export const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MERKER = 'fi_kz';
const MERKER_TAGE = 60;
const ID_MERKER = 'fi_kz_id'; // nur für diesen Tab (sessionStorage): Neuladen legt keinen zweiten Kontakt an

export function anteilLesen(v?: string): number {
  const s = String(v ?? '').trim();
  return /^\d{1,3}$/.test(s) && Number(s) <= 100 ? Number(s) : 0;
}

// Rein: gespeicherte Gruppe gilt weiter, außer der Schalter steht ganz auf A (0) oder ganz auf B (100). wurf = Zufall 0 ≤ x < 1.
export function gruppeWaehlen(anteil: number, gemerkt: string | null, wurf: number): Gruppe {
  if (anteil <= 0) return 'a';
  if (anteil >= 100) return 'b';
  if (gemerkt === 'a' || gemerkt === 'b') return gemerkt;
  return wurf * 100 < anteil ? 'b' : 'a';
}

// neu = dieser Besucher war noch nicht dabei (nur dann zählt er als Starter)
export function gruppeFuerBesucher(anteil: number): { gruppe: Gruppe; neu: boolean } {
  if (anteil <= 0) return { gruppe: 'a', neu: false };
  let gemerkt: string | null = null;
  try {
    const m = JSON.parse(window.localStorage.getItem(MERKER) || 'null');
    if (m && Date.now() - Number(m.ts) < MERKER_TAGE * 864e5) gemerkt = String(m.g);
  } catch { /* privater Modus */ }
  const gruppe = gruppeWaehlen(anteil, gemerkt, Math.random());
  const neu = gemerkt !== 'a' && gemerkt !== 'b';
  if (neu) { try { window.localStorage.setItem(MERKER, JSON.stringify({ g: gruppe, ts: Date.now() })); } catch { /* egal */ } }
  return { gruppe, neu };
}

export function neueId(): string {
  try { const alt = window.sessionStorage.getItem(ID_MERKER) || ''; if (ID_RE.test(alt)) return alt; } catch { /* egal */ }
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  try { window.sessionStorage.setItem(ID_MERKER, id); } catch { /* egal */ }
  return id;
}
export function idVergessen() { try { window.sessionStorage.removeItem(ID_MERKER); } catch { /* egal */ } }

export type Kontakt = { id: string; vorname: string; kanal: Kanal; wert: string; ja: true; nf: boolean; src: string };   // ja = Pflicht-Haken (A-0604), nf = freiwilliger Nachfass-Haken

// Im Hintergrund speichern, das Formular wartet nie darauf. Klappt es nicht, ein zweiter Versuch; danach geht die Buchung normal weiter.
export async function kontaktSenden(k: Kontakt | { id: string; stand: 'gebucht' | 'u18' }, pause = 1500): Promise<boolean> {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch('/api/kontakt', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(k) });
      if (r.ok) return true;
      if (r.status >= 400 && r.status < 500) return false;
    } catch { /* nochmal */ }
    if (i === 0) await new Promise((res) => setTimeout(res, pause));
  }
  return false;
}
