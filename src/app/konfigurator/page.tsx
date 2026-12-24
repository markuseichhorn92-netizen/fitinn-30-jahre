import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Konfigurator from '@/components/konfigurator/Konfigurator';
import { ID_RE, anteilLesen } from '@/lib/kontaktTest';
import wizard from '@/content/11-wizard.json';
import ConsentLink from '@/components/ConsentLink';
import WhatsAppKontakt from '@/components/WhatsAppKontakt';

// /konfigurator – Probetraining-Konfigurator im Look C (echte Magicline-Buchung). Nicht im Index, nicht im Menü.
// Einstieg von /freunde und /black-week über ?q=… (nur diese Werte): bestimmt Quelle (Trichter) und Hinweis-Text in Magicline.
const outfit = localFont({ src: '../../fonts/outfit.woff', weight: '100 900', display: 'swap' });

export const metadata: Metadata = {
  title: 'Probetraining buchen | Fit-Inn Trier',
  description: 'Termin wählen, fünf Angaben, fertig. Kostenlos und unverbindlich.',
  robots: { index: false, follow: false },
};

const QUELLEN: Record<string, { source: string; note: string }> = {
  freunde: { source: 'freunde', note: 'Gebucht über Konfigurator (Freunde werben)' },
  'black-week': { source: 'black-week', note: 'Gebucht über Konfigurator (Black Week 2026)' },
  klar: { source: 'klar', note: 'Gebucht über Konfigurator (Angebotsseite klar)' },
  // A-0629: Januar-Landingpage „Dein Start zum halben Preis“ (angebot.fit-inn-trier.de/januar)
  januar: { source: 'januar', note: 'Gebucht über Konfigurator (Januar-Landingpage Start zum halben Preis)' },
  // A-0605: alle „Probetraining buchen“-Knöpfe der anderen Seiten öffnen diese Seite. q nennt nur die Herkunft (keine Personendaten).
  website: { source: 'website', note: 'Gebucht über Konfigurator (Hauptseite fit-inn-trier.de)' },
  blog: { source: 'blog', note: 'Gebucht über Konfigurator (Blog)' },
  linktree: { source: 'linktree', note: 'Gebucht über Konfigurator (Linktree)' },
  mitglieder: { source: 'mitglieder', note: 'Gebucht über Konfigurator (Mitgliederbereich/Einladung)' },
  hilfe: { source: 'hilfe', note: 'Gebucht über Konfigurator (Hilfe-Center)' },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[]; e?: string | string[] }> }) {
  const w = wizard as any;
  const { q, e } = await searchParams;
  // A-0598: ?e=… = Rückkehr aus der Erinnerung (zufällige Kennung, keine Daten). Anteil 0 = Test aus, Seite wie bisher.
  const rueckkehr = typeof e === 'string' && ID_RE.test(e) ? e : '';
  const anteil = anteilLesen(process.env.KONTAKT_ZUERST_ANTEIL);
  const quelle = QUELLEN[String(Array.isArray(q) ? q[0] : q || '')];
  return (
    <main style={{ background: 'linear-gradient(180deg,#eaf4f6 0%,#f7fbfc 30%,#f4fafb 100%)', minHeight: '100vh', ['--fc-outfit' as any]: outfit.style.fontFamily }}>
      <header style={{ maxWidth: 720, margin: '0 auto', padding: '22px 16px 6px', fontFamily: `${outfit.style.fontFamily}, system-ui, sans-serif`, color: '#14252D' }}>
        <img src="/media/c/logo-petrol.png" alt="Fit-Inn Trier" width={112} height={34} style={{ height: 34, width: 'auto', display: 'block' }} />
        <h1 style={{ margin: '18px 0 8px', fontWeight: 800, fontSize: 'clamp(30px,8vw,46px)', lineHeight: 1.04, letterSpacing: '-.03em' }}>Buch dein Probetraining.</h1>
        <p className="kf-intro-a" style={{ margin: 0, fontSize: 17, lineHeight: 1.4, color: '#475467' }}>{rueckkehr ? 'Termin wählen, kurz eintragen, fertig. Kostenlos und unverbindlich.' : 'Termin wählen, fünf Angaben, fertig. Kostenlos und unverbindlich.'}</p>
        {anteil > 0 && !rueckkehr ? <p className="kf-intro-b" style={{ margin: 0, fontSize: 17, lineHeight: 1.4, color: '#475467' }}>Kurz eintragen, Termin wählen, fertig. Kostenlos und unverbindlich.</p> : null}
      </header>
      <Konfigurator
        apiBaseUrl={w.apiBaseUrl}
        studioId={w.studioId}
        consentText={w.consentText}
        marketingText={w.marketingText}
        nachfassText={w.nachfassText}
        nachfassVariante={w.nachfassVariante}
        einHakenText={w.einHakenText}
        einHakenVersion={w.einHakenVersion}
        privacyHref={w.privacyHref}
        privacyLabel={w.privacyLabel}
        phoneDisplay={w.phoneDisplay}
        phoneHref={w.phoneHref}
        source={quelle?.source}
        noteSource={quelle?.note || 'Gebucht über Konfigurator'}
        confirmHref={w.confirmHref}
        kontaktAnteil={anteil}
        kontaktText={w.kontaktText}
        kontaktFehler={w.kontaktFehler}
        rueckkehr={rueckkehr}
        herkunftAn={process.env.HERKUNFT_AN === '1'}
      />
      <footer style={{ maxWidth: 720, margin: '0 auto', padding: '8px 16px 32px', textAlign: 'center', fontSize: 14, color: '#475467', fontFamily: `${outfit.style.fontFamily}, system-ui, sans-serif` }}>
        <WhatsAppKontakt tone="light" />
        <a href="https://fit-inn-trier.de/impressum-fit-inn-trier" style={{ color: '#475467', padding: '12px 6px', display: 'inline-block' }}>Impressum</a>
        <a href="https://fit-inn-trier.de/datenschutz-fit-inn-trier" style={{ color: '#475467', padding: '12px 6px', display: 'inline-block' }}>Datenschutz</a>
        <ConsentLink style={{ padding: '12px 6px', minHeight: 44 }} />
      </footer>
    </main>
  );
}
