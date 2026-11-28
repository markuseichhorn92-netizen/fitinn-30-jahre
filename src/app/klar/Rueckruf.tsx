'use client';
// A-0171: ruhiger zweiter Weg unter dem Hauptknopf – Rückruf mit nur Name und Telefon (Fenster, kein Seitenwechsel).
// Schickt an /api/rueckruf. Bei Fehler steht die Telefonnummer da, es wird nie „Danke“ vorgetäuscht.
import { useRef, useState } from 'react';
import { funnel } from '@/lib/funnel';

const DATENSCHUTZ = 'https://fit-inn-trier.de/datenschutz-fit-inn-trier';

export default function Rueckruf({ telLabel, telHref }: { telLabel: string; telHref: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const t0 = useRef(0);
  const [stand, setStand] = useState<'offen' | 'sendet' | 'ok' | 'fehler'>('offen');

  const oeffnen = () => {
    t0.current = Date.now(); setStand('offen');
    funnel('rueckruf_open', 'klar');
    dlg.current?.showModal();
  };
  const schliessen = () => dlg.current?.close();

  const senden = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStand('sendet');
    try {
      const r = await fetch('/api/rueckruf', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: f.get('name'), tel: f.get('tel'), website: f.get('website'), dauer: Date.now() - t0.current, quelle: 'klar' }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { setStand('ok'); funnel('rueckruf_ok', 'klar'); } else { setStand('fehler'); funnel('rueckruf_fail', 'klar'); }
    } catch { setStand('fehler'); funnel('rueckruf_fail', 'klar'); }
  };

  return (
    <>
      <button type="button" className="kl-rueck" onClick={oeffnen}>Lieber Rückruf? <u>Name und Nummer reichen.</u></button>
      <dialog ref={dlg} className="kl-dlg" aria-labelledby="kl-rr-h" onClick={(e) => { if (e.target === dlg.current) schliessen(); }}>
        <div className="kl-dlg-in">
          <button type="button" className="kl-dlg-x" onClick={schliessen} aria-label="Schließen">×</button>
          {stand === 'ok' ? (
            <>
              <h2 id="kl-rr-h">Danke, wir rufen dich zurück.</h2>
              <p>Zu unseren Öffnungszeiten, so schnell es geht. Kostenlos und unverbindlich.</p>
              <button type="button" className="kl-btn kl-btn-klein" onClick={schliessen}>Schließen</button>
            </>
          ) : stand === 'fehler' ? (
            <>
              <h2 id="kl-rr-h">Das hat leider nicht geklappt.</h2>
              <p>Ruf uns bitte kurz an: <a href={telHref}>{telLabel}</a></p>
              <button type="button" className="kl-btn kl-btn-klein" onClick={() => setStand('offen')}>Nochmal versuchen</button>
            </>
          ) : (
            <form onSubmit={senden}>
              <h2 id="kl-rr-h">Wir rufen dich zurück.</h2>
              <p>Name und Telefonnummer reichen. Kostenlos und unverbindlich.</p>
              <label>Dein Name<input name="name" type="text" autoComplete="name" required minLength={2} maxLength={80} /></label>
              <label>Deine Telefonnummer<input name="tel" type="tel" inputMode="tel" autoComplete="tel" required minLength={6} maxLength={24} /></label>
              <input className="kl-sr" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" />
              <button type="submit" className="kl-btn" disabled={stand === 'sendet'}>{stand === 'sendet' ? 'Wird gesendet …' : 'Rückruf anfordern'}</button>
              <small>Wir rufen dich zu den Öffnungszeiten an und nutzen deine Angaben nur dafür. <a href={DATENSCHUTZ} target="_blank" rel="noopener noreferrer">Datenschutz</a></small>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
