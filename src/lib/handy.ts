// Telefonnummer prüfen und vereinheitlichen.
// A-0444: Handynummer war Pflicht. A-0477 (Markus 19.12.2026: „blöd für die, die keine Handynummer haben, gerade ältere Leute“):
// Telefon ist freiwillig, Festnetz erlaubt. Mit Handynummer kommt die Bestätigung zusätzlich per WhatsApp, sonst per E-Mail
// (E-Mail ist bei Magicline Pflicht, ein Kontaktweg ist also immer da).
// Deutschland: Mobil = 015x/016x/017x, sonst Festnetz. Ausland mit +/00: Luxemburg, Frankreich, Belgien, Niederlande nach
// Mobil-Vorwahlen unterschieden, andere Länder nach Länge (gelten als mobil, weil wir es nicht wissen).
// Gleiche Regeln in /docker/lena-webchat/probetraining.mjs (handyPruefen) – bei Änderungen beide anpassen.

// Ein Typ ohne Union, weil das Projekt ohne strictNullChecks baut (keine Einengung über ok).
// leer = nichts eingetragen (ok), mobil = Handy (WhatsApp möglich).
export type HandyErgebnis = { ok: boolean; leer: boolean; mobil: boolean; nummer: string; e164: string; fehler: string };
const nein = (fehler: string): HandyErgebnis => ({ ok: false, leer: false, mobil: false, nummer: '', e164: '', fehler });
const ja = (nummer: string, e164: string, mobil: boolean): HandyErgebnis => ({ ok: true, leer: false, mobil, nummer, e164, fehler: '' });

const MOBIL_AUSLAND: Record<string, RegExp> = {
  '352': /^6\d{8}$/, // Luxemburg 6xx xxx xxx
  '33': /^[67]\d{8}$/, // Frankreich 06/07
  '32': /^4\d{8}$/, // Belgien 04xx
  '31': /^6\d{8}$/, // Niederlande 06
};

export const HANDY_FORMAT = 'Diese Nummer stimmt so noch nicht ganz. Bitte so eintragen: 0151 23456789 oder 0651 123456 – oder das Feld einfach leer lassen.';

export function handyPruefen(roh: string): HandyErgebnis {
  const s = String(roh || '').trim();
  if (!s) return { ok: true, leer: true, mobil: false, nummer: '', e164: '', fehler: '' };
  if (/[^\d\s+()\/.-]/.test(s)) return nein(HANDY_FORMAT);
  let d = s.replace(/\D/g, '');
  const international = s.startsWith('+') || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  let national: string;
  if (international) {
    if (d.startsWith('49')) national = d.slice(2).replace(/^0/, '');
    else {
      const land = Object.keys(MOBIL_AUSLAND).find((k) => d.startsWith(k));
      if (land) {
        const rest = d.slice(land.length).replace(/^0/, '');
        if (MOBIL_AUSLAND[land].test(rest)) return ja(`+${land}${rest}`, `+${land}${rest}`, true);
        if (/^\d{6,12}$/.test(rest)) return ja(`+${land}${rest}`, `+${land}${rest}`, false);
        return nein(HANDY_FORMAT);
      }
      if (d.length < 8 || d.length > 15) return nein(HANDY_FORMAT);
      return ja(`+${d}`, `+${d}`, true);
    }
  } else if (d.startsWith('0')) national = d.slice(1);
  else if (/^1[567]/.test(d)) national = d; // führende 0 vergessen
  else return nein(HANDY_FORMAT);
  if (/^1[567]/.test(national)) {
    if (national.length < 10 || national.length > 11) return nein(HANDY_FORMAT);
    return ja(`0${national}`, `+49${national}`, true);
  }
  // Festnetz: Vorwahl ohne 0 beginnt mit 2–9, mit Rufnummer 6–11 Ziffern (z. B. 651 308524)
  if (!/^[2-9]\d{5,10}$/.test(national)) return nein(HANDY_FORMAT);
  return ja(`0${national}`, `+49${national}`, false);
}
