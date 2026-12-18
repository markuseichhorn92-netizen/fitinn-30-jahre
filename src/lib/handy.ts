// Handynummer prüfen und vereinheitlichen (A-0444: Pflichtfeld für die WhatsApp-Terminbestätigung).
// Deutschland: nur Mobilnummern (015x/016x/017x), Festnetz wird freundlich abgelehnt.
// Ausland mit +/00: Luxemburg, Frankreich, Belgien, Niederlande nur Mobil-Vorwahlen, sonst 8–15 Ziffern.
// Gleiche Regeln in /docker/lena-webchat/probetraining.mjs (handyPruefen) – bei Änderungen beide anpassen.

export type HandyErgebnis = { ok: true; nummer: string; e164: string } | { ok: false; fehler: string };

const MOBIL_AUSLAND: Record<string, RegExp> = {
  '352': /^6\d{8}$/, // Luxemburg 6xx xxx xxx
  '33': /^[67]\d{8}$/, // Frankreich 06/07
  '32': /^4\d{8}$/, // Belgien 04xx
  '31': /^6\d{8}$/, // Niederlande 06
};

export const HANDY_LEER = 'Bitte deine Handynummer eintragen, damit wir dir die Terminbestätigung per WhatsApp schicken können.';
export const HANDY_FESTNETZ = 'Das sieht nach einer Festnetznummer aus. Bitte nimm deine Handynummer (beginnt mit 015, 016 oder 017), damit die WhatsApp-Bestätigung ankommt.';
export const HANDY_FORMAT = 'Diese Nummer stimmt so noch nicht ganz. Bitte so eintragen: 0151 23456789 oder +352 621 123456.';

export function handyPruefen(roh: string): HandyErgebnis {
  const s = String(roh || '').trim();
  if (!s) return { ok: false, fehler: HANDY_LEER };
  if (/[^\d\s+()\/.-]/.test(s)) return { ok: false, fehler: HANDY_FORMAT };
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
        if (!MOBIL_AUSLAND[land].test(rest)) return { ok: false, fehler: /^\d{6,12}$/.test(rest) ? HANDY_FESTNETZ : HANDY_FORMAT };
        return { ok: true, nummer: `+${land}${rest}`, e164: `+${land}${rest}` };
      }
      if (d.length < 8 || d.length > 15) return { ok: false, fehler: HANDY_FORMAT };
      return { ok: true, nummer: `+${d}`, e164: `+${d}` };
    }
  } else if (d.startsWith('0')) national = d.slice(1);
  else if (/^1[567]/.test(d)) national = d; // führende 0 vergessen
  else return { ok: false, fehler: HANDY_FORMAT };
  if (!/^1[567]/.test(national)) return { ok: false, fehler: national.length >= 6 ? HANDY_FESTNETZ : HANDY_FORMAT };
  if (national.length < 10 || national.length > 11) return { ok: false, fehler: HANDY_FORMAT };
  return { ok: true, nummer: `0${national}`, e164: `+49${national}` };
}
