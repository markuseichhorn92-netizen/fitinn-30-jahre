// A-0763: Schalter für die Weiter-Leiste über dem Cookie-Hinweis im Probetraining-Konfigurator (Handy).
// false = nur wer „?kfv=1“ an die Adresse hängt (Test für Markus), true = für alle Besucher. Umstellen nur über fuer-alle.sh im Paket outbox/konfigurator-a0763.
export const KF_FIX_ALLE = false;

export function kfFixAktiv(search?: string): boolean {
  if (KF_FIX_ALLE) return true;
  try {
    const q = search ?? (typeof window === 'undefined' ? '' : window.location.search);
    return new URLSearchParams(q).get('kfv') === '1';
  } catch { return false; }
}
