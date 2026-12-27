'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { funnel } from '@/lib/funnel';
import { mess } from '@/lib/messung';
import { motivAusUrl } from '@/lib/absprung';
import * as interest from '@/lib/interest';
import { herkunftNotiz } from '@/lib/klickIds';
import { herkunftErste, herkunftZeile } from '@/lib/herkunft';
import { hasConsent } from '@/lib/consent';
import { handyPruefen } from '@/lib/handy';
import { KF_FIX_ALLE, kfFixAktiv } from '@/lib/kfFix';
import { gruppeFuerBesucher, idVergessen, kontaktSenden, neueId, type Gruppe, type Kanal } from '@/lib/kontaktTest';
import {
  ZIELE, ERFAHRUNGEN, SCHWERPUNKTE, VORSCHLAG,
  baueBausteine, trainerEmpfohlen, istErfahren, fokusBereinigen, NUR_MIT_TRAINER, type Auswahl,
} from './plan';
import './konfigurator.css';

// Probetraining-Konfigurator (kurz): Termin → Daten → Fertig. Ziel und Erfahrung sind optional im Daten-Schritt (nur für die Vorbereitung des Trainers).
// Slots live aus Magicline (GET /trialsession), Buchung über POST /trialsession/book (wie der bisherige Wizard).
// Mit dryRun wird nichts gebucht (nur für Vorschauen). Meta-Lead und Analytics nur nach Einwilligung (interest.reportBooking).
// A-0444/A-0477: Telefon ist freiwillig (Festnetz erlaubt, E-Mail bleibt Pflicht). Eine Nummer geht als leadCustomer.phone an Magicline
// wie bei der Hauptseite (Handy → WhatsApp-Bestätigung); lehnt Magicline die Buchung mit Nummer ab, einmal ohne Nummer nochmal (Nummer steht dann in der Notiz).
// A-0598: Test „Kontakt zuerst“ (kontaktAnteil > 0): Gruppe B beginnt mit Vorname + EINEM Kontaktweg, der bei „Weiter“ sofort gespeichert wird.
// Gruppe A und kontaktAnteil 0 = Formular wie bisher. rueckkehr = Link aus der Erinnerung: gleich zum Termin, die Buchung wird dem Kontakt zugeordnet.
// A-0601: Gruppe B und rueckkehr sind schlank: Name, ein Kontaktweg und Geburtsdatum zuerst, ohne PLZ (in Magicline seit A-0600 freiwillig), Ziel, Erfahrung und Trainer-Hinweis.
// Danach fragt Lena über die Vorab-Wege (A-0478 WhatsApp, A-0493 Link in der Mail), Hinweis dazu auf /bestaetigung. Immer mit Trainer. Wer WhatsApp wählt, gibt die E-Mail im letzten Schritt an (Magicline-Pflicht).
// Lena-Weitergabe: gleicher sessionStorage-Schlüssel wie der bisherige Wizard (fi_booking), damit /bestaetigung greift.

type Slot = { startDateTime: string; endDateTime?: string };
type Step = 'kontakt' | 'termin' | 'daten' | 'fertig';
const STEPS_A: Step[] = ['termin', 'daten'];
const STEPS_B: Step[] = ['kontakt', 'termin', 'daten'];
const TITEL: Record<Step, string> = { kontakt: 'Wer kommt zum Probetraining?', termin: 'Wann passt es dir?', daten: 'Fast geschafft', fertig: 'Dein Termin steht' };
const SUB: Partial<Record<Step, string>> = {};

type Props = {
  apiBaseUrl?: string; studioId?: number | string; bookingWindowDays?: number; dryRun?: boolean; source?: string;
  consentText: string; marketingText: string; nachfassText?: string; nachfassVariante?: string; einHakenText?: string; einHakenVersion?: string; privacyHref: string; privacyLabel?: string;
  phoneDisplay: string; phoneHref: string; noteSource?: string; confirmHref?: string;
  kontaktAnteil?: number; kontaktText?: Record<Kanal, string>; kontaktFehler?: string; rueckkehr?: string; herkunftAn?: boolean;   // A-0661: Herkunft erfassen (Schalter HERKUNFT_AN, Standard aus)
};

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const fmtFull = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }) + ', ' + fmtTime(iso) + ' Uhr';
const daypart = (iso: string) => { const h = Number(fmtTime(iso).slice(0, 2)); return h < 12 ? 'Vormittag' : h < 17 ? 'Nachmittag' : 'Abend'; };
const parts = (key: string) => { const [y, m, d] = key.split('-').map(Number); const dt = new Date(y, m - 1, d); return { wd: dt.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', ''), d: pad(d), mon: dt.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '') }; };

function dobToIso(v: string): string | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v); if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3]; const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d || y < 1900) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}
function ageOk(iso: string) { const [y, m, d] = iso.split('-').map(Number); const l = new Date(); l.setFullYear(l.getFullYear() - 18); return new Date(y, m - 1, d) <= l; }
function autoDots(v: string) { const s = v.replace(/\D/g, '').slice(0, 8); return s.length > 4 ? `${s.slice(0, 2)}.${s.slice(2, 4)}.${s.slice(4)}` : s.length > 2 ? `${s.slice(0, 2)}.${s.slice(2)}` : s; }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TYPOS: Record<string, string> = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.de': 'gmail.com', 'gmx.dee': 'gmx.de', 'web.dee': 'web.de', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com' };
function typoHint(e: string) { const dom = e.split('@')[1]?.toLowerCase(); return dom && TYPOS[dom] ? e.split('@')[0] + '@' + TYPOS[dom] : ''; }

function Icon({ kind }: { kind?: string }) {
  const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const k = kind || '';
  const p = k === 'flame' ? <path d="M12 3c1 3 4 4 4 8a4 4 0 0 1-8 0c0-1 .3-2 1-3 0 2 1 3 2 3 0-3-1-5 1-8z" />
    : k === 'dumbbell' ? <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" />
    : k === 'heart' ? <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
    : k === 'spine' ? <path d="M12 3v18M8 7h8M8 12h8M8 17h8" />
    : k === 'leaf' ? <><path d="M4 20c0-8 6-14 16-14-1 9-6 14-14 14z" /><path d="M4 20c4-4 8-7 12-9" /></>
    : k === 'restart' ? <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></>
    : <circle cx="12" cy="12" r="8" />;
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...P}>{p}</svg>;
}
const KanalIcon = ({ k }: { k: Kanal }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {k === 'whatsapp' ? <><path d="M4 20l1.3-4A8.2 8.2 0 1 1 8.4 19z" /><path d="M9.2 8.6c-.3 3 3.3 6.5 6.2 6.2l.7-1.7-1.9-1-.9.8c-1-.5-1.7-1.2-2.2-2.2l.8-.9-1-1.9z" /></> : <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M4 7.5l8 6 8-6" /></>}
  </svg>
);
const Check = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" /></svg>;


function Feld({ id, label, fehler, hinweis, wide, input }: { id: string; label: string; fehler?: string | false; hinweis?: React.ReactNode; wide?: boolean; input: React.InputHTMLAttributes<HTMLInputElement> }) {
  const eid = `kf-${id}-m`;
  return (
    <div className={`kf-field ${wide ? 'wide' : ''} ${fehler ? 'bad' : ''}`}>
      <label htmlFor={`kf-${id}`}>{label}</label>
      <input id={`kf-${id}`} aria-invalid={!!fehler} aria-describedby={fehler || hinweis ? eid : undefined} {...input} />
      {fehler ? <em id={eid} role="alert">{fehler}</em> : hinweis ? <em id={eid} className="hint">{hinweis}</em> : null}
    </div>
  );
}

export default function Konfigurator(props: Props) {
  const {
    apiBaseUrl = 'https://fit-inn-trier.api.magicline.com/connect/v1', studioId = 1210005460, bookingWindowDays = 14,
    dryRun = false, source = 'konfigurator', consentText, marketingText, nachfassText, nachfassVariante, einHakenText, einHakenVersion = '', privacyHref, privacyLabel = 'Datenschutz',
    phoneDisplay, phoneHref, noteSource = 'Gebucht über Konfigurator', confirmHref, kontaktAnteil = 0, kontaktText, kontaktFehler = 'Bitte setze den Haken, damit wir dir Bestätigung und Terminerinnerung schicken dürfen.', rueckkehr = '', herkunftAn = false,
  } = props;
  const testLaeuft = kontaktAnteil > 0 && !rueckkehr && !!kontaktText;

  const [fix, setFix] = useState<boolean>(KF_FIX_ALLE);   // A-0763: Leiste über dem Cookie-Hinweis (zuerst nur mit ?kfv=1)
  useEffect(() => { if (kfFixAktiv()) setFix(true); }, []);
  const [gruppe, setGruppe] = useState<Gruppe | null>(testLaeuft ? null : 'a'); // null = noch nicht zugeteilt (nur bei laufendem Test, bis die Seite bereit ist)
  const STEPS = gruppe === 'b' ? STEPS_B : STEPS_A;
  const schlank = gruppe === 'b' || !!rueckkehr;
  const [step, setStep] = useState<Step>('termin');
  const [kanal, setKanal] = useState<Kanal>('whatsapp');
  const [kontaktJa, setKontaktJa] = useState(false);       // PFLICHT (A-0604): Bestätigung + Terminerinnerung
  const kontaktId = useRef(rueckkehr);
  const gesendet = useRef(''); // letzter gespeicherter Stand, damit „Zurück“ und „Weiter“ nichts doppelt schicken
  const u18Gemeldet = useRef(false);
  const [ziel, setZiel] = useState('');
  const [regelmaessig, setRegelmaessig] = useState(false);
  const [trainer, setTrainer] = useState(true);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotState, setSlotState] = useState<'loading' | 'ok' | 'empty' | 'error'>('loading');
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [f, setF] = useState({ vorname: '', nachname: '', email: '', handy: '', dob: '', zip: '', consent: false, marketing: false, nachfass: false, hint: '', hintOk: false, bio: false });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const headRef = useRef<HTMLHeadingElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  // Test-Gruppe zuteilen (einmal je Besucher, siehe src/lib/kontaktTest.ts)
  useEffect(() => {
    if (!testLaeuft) return;
    const { gruppe: g, neu } = gruppeFuerBesucher(kontaktAnteil);
    if (g === 'b') {
      setStep('kontakt');
      // Lenas Begrüßungsblase würde am Handy genau den Einwilligungstext verdecken; der Chat-Knopf bleibt (Merker des Chats, gilt nur für diesen Tab)
      try { window.sessionStorage.setItem('lenaChat.blase', '1'); } catch { /* egal */ }
    }
    setGruppe(g);
    if (neu) funnel('kz_start', g);
  }, [testLaeuft, kontaktAnteil]);

  // Echte freie Termine aus Magicline
  useEffect(() => {
    const today = new Date(); const end = new Date(today); end.setDate(end.getDate() + Number(bookingWindowDays));
    const iso = (d: Date) => d.toISOString().split('T')[0];
    const ctrl = new AbortController();
    fetch(`${apiBaseUrl}/trialsession?studioId=${studioId}&startDate=${iso(today)}&endDate=${iso(end)}`, { signal: ctrl.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: any) => { const now = Date.now(); const arr: Slot[] = (Array.isArray(d.slots) ? d.slots : []).filter((s: Slot) => new Date(s.startDateTime).getTime() > now); setSlots(arr); setSlotState(arr.length ? 'ok' : 'empty'); funnel('kf_slots', arr.length ? 'ok' : 'leer'); })   // A-0763: Messung, ob Termine ankommen
      .catch((e) => { if (e?.name !== 'AbortError') { setSlotState('error'); funnel('kf_slots', 'fehler'); } });
    return () => ctrl.abort();
  }, [apiBaseUrl, studioId, bookingWindowDays]);

  const countFor = useCallback((d: string) => slots.filter((s) => dayKey(s.startDateTime) === d).length, [slots]);
  const strip = useMemo(() => {
    const out: { key: string; n: number }[] = []; const t = new Date();
    for (let i = 0; i < Number(bookingWindowDays); i++) { const d = new Date(t); d.setDate(t.getDate() + i); const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; out.push({ key: k, n: countFor(k) }); }
    return out;
  }, [bookingWindowDays, countFor]);
  const nextSlot = slots[0];
  const times = day ? slots.filter((s) => dayKey(s.startDateTime) === day) : [];
  const groups = ['Vormittag', 'Nachmittag', 'Abend'].map((l) => ({ l, items: times.filter((s) => daypart(s.startDateTime) === l) })).filter((g) => g.items.length);

  const erfahrung = regelmaessig ? 'regelmaessig' : '';
  const erfahren = istErfahren(erfahrung, ziel);
  // Ohne Trainer keine Biostrength/Biocircuit-Empfehlung (die gibt es nur mit Trainer, A-0411)
  const fokus = useMemo(() => fokusBereinigen(VORSCHLAG[ziel] || [], erfahrung, ziel).filter((k) => trainer || !NUR_MIT_TRAINER.includes(k)), [ziel, erfahrung, trainer]);
  const auswahl: Auswahl = { ziel, erfahrung, zeit: '', fokus, trainer };
  const bausteine = useMemo(() => baueBausteine(auswahl), [ziel, erfahrung, fokus, trainer]); // eslint-disable-line react-hooks/exhaustive-deps
  const idx = STEPS.indexOf(step);
  const zielLabel = ZIELE.find((z) => z.key === ziel)?.label;
  const erfLabel = ERFAHRUNGEN.find((z) => z.key === erfahrung)?.label;
  const fokusLabels = fokus.map((k) => SCHWERPUNKTE.find((s) => s.key === k)?.label).filter(Boolean) as string[];

  // Trichter zählt den Schritt (kf_termin, kf_daten), Fokus springt auf die Überschrift (nicht beim ersten Laden)
  const erster = useRef(true);
  useEffect(() => { if (!gruppe) return; funnel(`kf_${step}`, source); if (erster.current) { erster.current = false; return; } headRef.current?.focus({ preventScroll: true }); }, [step, source, gruppe]);
  const scrollTop = () => { const r = rootRef.current; if (r) { const top = r.getBoundingClientRect().top + window.scrollY - 12; if (top < window.scrollY) window.scrollTo({ top, behavior: 'smooth' }); } };
  const go = (s: Step) => { setDir(STEPS.indexOf(s) >= idx ? 1 : -1); setStep(s); setFailed(false); scrollTop(); };
  const next = () => go(STEPS[Math.min(idx + 1, STEPS.length - 1)]);
  const back = () => go(STEPS[Math.max(idx - 1, 0)]);

  // Validierung: Magicline-Pflicht (Name, E-Mail, Geburtsdatum ab 18, PLZ); Telefon freiwillig, aber wenn eingetragen, dann gültig (A-0477)
  const dobIso = dobToIso(f.dob);
  const handy = handyPruefen(gruppe === 'b' && kanal === 'email' ? '' : f.handy); // E-Mail gewählt: eine vorher getippte Nummer zählt nicht und geht nicht mit
  const err: Record<string, string> = {};
  if (f.vorname.trim().length < 2) err.vorname = 'Bitte deinen Vornamen eintragen.';
  if (f.nachname.trim().length < 2) err.nachname = 'Bitte deinen Nachnamen eintragen.';
  if (!EMAIL.test(f.email.trim())) err.email = 'Bitte eine gültige E-Mail eintragen, dort kommt deine Bestätigung an.';
  if (!handy.ok) err.handy = handy.fehler;
  if (!dobIso) err.dob = 'Bitte als TT.MM.JJJJ eintragen, z. B. 14.03.1985.';
  else if (!ageOk(dobIso)) err.dob = 'Das Probetraining ist ab 18 Jahren. Wir freuen uns, wenn du volljährig bist.';
  if (!schlank && !/^\d{5}$/.test(f.zip.trim())) err.zip = 'Bitte die 5-stellige PLZ eintragen.';
  if (!trainer && !f.bio) err.bio = 'Bitte bestätige den Hinweis oder wähle „Doch mit Trainer“.';
  if (!f.consent) err.consent = 'Bitte bestätige den Datenschutzhinweis, damit wir den Termin buchen dürfen.';
  if (gruppe === 'b' && !kontaktJa) err.kontaktja = kontaktFehler;
  const kontaktFeld = kanal === 'whatsapp' ? 'handy' : 'email';
  if (gruppe === 'b' && kanal === 'whatsapp' && (handy.leer || !handy.ok || !handy.mobil)) err.handy = 'Bitte deine Handynummer eintragen, z. B. 0151 23456789.';
  if (gruppe === 'b' && kanal === 'whatsapp' && err.email) err.email = 'Bitte eine gültige E-Mail eintragen, z. B. anna@beispiel.de.';
  if (gruppe === 'b' && step === 'kontakt' && kanal === 'email' && err.email) err.email = 'Bitte eine gültige E-Mail eintragen, z. B. anna@beispiel.de.';
  const formValid = Object.keys(err).length === 0 && (!f.hint.trim() || f.hintOk);
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const show = (k: string) => (touched[k] || touched._all) && err[k];
  // Absprung-Messung (anonyme Zähler, siehe src/lib/absprung.ts): Motiv der Anzeige, Fehlermeldung je Feld, Abbruch je Schritt/Feld.
  const abgeschlossen = useRef(false);
  const letztesFeld = useRef('');
  const stepRef = useRef<Step>(step);
  stepRef.current = step;
  const bereit = useRef(!!gruppe);
  bereit.current = !!gruppe;
  useEffect(() => { funnel('from_kf', motivAusUrl('c')); }, []);
  useEffect(() => { for (const k of ['vorname', 'nachname', 'email', 'handy', 'dob', 'zip', 'bio', 'consent', 'kontaktja']) if (show(k)) funnel('kf_err', k); });
  useEffect(() => {
    const onFocus = (e: FocusEvent) => { const m = /^kf-(vorname|nachname|email|handy|dob|zip|bio|consent|kontaktja)$/.exec((e.target as HTMLElement | null)?.id || ''); if (m) letztesFeld.current = m[1]; };
    const root = rootRef.current;
    root?.addEventListener('focusin', onFocus);
    const raus = () => {
      if (!bereit.current || abgeschlossen.current || stepRef.current === 'fertig') return;
      funnel('kf_exit', stepRef.current !== 'termin' && letztesFeld.current ? `${stepRef.current}-${letztesFeld.current}` : stepRef.current);
    };
    const onVis = () => { if (document.visibilityState === 'hidden') raus(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', raus);
    return () => { root?.removeEventListener('focusin', onFocus); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', raus); };
  }, []);

  // Schritt „Kontakt“ (Gruppe B): sofort im Hintergrund speichern und ohne Warten weiter zum Termin.
  const kontaktWeiter = () => {
    const felder = ['vorname', 'nachname', kontaktFeld, 'dob', 'kontaktja'];
    setTouched((t) => ({ ...t, ...Object.fromEntries(felder.map((k) => [k, true])) }));
    const falsch = felder.find((k) => err[k]);
    if (falsch) { document.getElementById(`kf-${falsch}`)?.focus(); return; }
    if (!kontaktId.current) kontaktId.current = neueId();
    const k = { id: kontaktId.current, vorname: f.vorname.trim(), kanal, wert: kanal === 'whatsapp' ? handy.e164 : f.email.trim(), ja: true as const, nf: true, src: source };
    const stand = JSON.stringify(k);
    if (!dryRun && gesendet.current !== stand) { gesendet.current = stand; kontaktSenden(k).then((ok) => { if (!ok && gesendet.current === stand) gesendet.current = ''; }); }
    letztesFeld.current = '';
    setTouched({});
    next();
  };
  // Unter 18: Das Probetraining geht erst ab 18, deshalb wird dieser Kontakt nie erinnert.
  useEffect(() => {
    if (dryRun || !kontaktId.current || u18Gemeldet.current || !dobIso || ageOk(dobIso)) return;
    u18Gemeldet.current = true; kontaktSenden({ id: kontaktId.current, stand: 'u18' });
  }, [dobIso, dryRun]);

  const ics = () => {
    if (!slot) return;
    const z = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = slot.endDateTime || new Date(new Date(slot.startDateTime).getTime() + 90 * 60000).toISOString();
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fit-Inn Trier//Probetraining//DE', 'BEGIN:VEVENT', `UID:${z(slot.startDateTime)}@fit-inn-trier.de`, `DTSTAMP:${z(new Date().toISOString())}`, `DTSTART:${z(slot.startDateTime)}`, `DTEND:${z(end)}`, 'SUMMARY:Probetraining bei Fit-Inn Trier', 'LOCATION:Fit-Inn Trier\\, Auf Hirtenberg 8\\, 54296 Trier', 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Probetraining bei Fit-Inn in 2 Stunden', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'probetraining-fit-inn.ics'; a.click();
  };

  const submit = async () => {
    setTouched({ _all: true });
    if (!formValid || !slot || !dobIso || !handy.ok) { if (err.handy) document.getElementById('kf-handy')?.focus(); else if (err.bio) document.getElementById('kf-bio')?.focus(); else if (schlank && err.email) document.getElementById('kf-email')?.focus(); return; }
    const note = [
      noteSource, handy.leer ? 'Kein Telefon angegeben' : `${handy.mobil ? 'Handy' : 'Telefon (Festnetz)'}: ${handy.nummer}`, herkunftAn ? herkunftZeile(herkunftErste()) : herkunftNotiz(), zielLabel && `Ziel: ${zielLabel}`, erfLabel && `Erfahrung: ${erfLabel}`,
      `Begleitung: ${trainer ? 'mit Trainer' : 'ohne Trainer'}`, einHakenText ? `Einwilligung: ein Kästchen (Kontakt, Angebote, Nachfrage) ${einHakenVersion}`.trim() : '', !trainer && f.bio ? 'Bio-Hinweis bestätigt' : '', f.hint.trim() && f.hintOk ? `Hinweis für Trainer: ${f.hint.trim().slice(0, 300)}` : '',
    ].filter(Boolean).join(' · ');
    setSending(true); setFailed(false); funnel('submit', source); funnel('kf_tel', handy.leer ? 'leer' : handy.mobil ? 'mobil' : 'festnetz');
    try {
      if (!dryRun) {
        const werbeJa = !!einHakenText || f.marketing;     // A-0622: der eine Haken deckt auch die Angebote ab (Werbe-Kanäle in Magicline an)
        const buchen = (mitNummer: boolean) => fetch(`${apiBaseUrl}/trialsession/book`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          studioId: Number(studioId), startDateTime: slot.startDateTime, trainerRequired: trainer, note,
          leadCustomer: { firstname: f.vorname.trim(), lastname: f.nachname.trim(), email: f.email.trim(), ...(mitNummer && !handy.leer ? { phone: handy.nummer } : {}), dateOfBirth: dobIso, ...(schlank ? {} : { address: { zip: f.zip.trim(), country: 'DE' } }),
            privacyConfiguration: { email: werbeJa, phone: werbeJa, letter: false, textMessage: werbeJa, mySportsMessage: false } } }) });
        let r = await buchen(true);
        if (!handy.leer && r.status >= 400 && r.status < 500) { funnel('kf_ohne_nummer', String(r.status)); r = await buchen(false); }
        if (!r.ok) throw new Error(String(r.status));
      } else { await new Promise((res) => setTimeout(res, 700)); }
      // A-0661: Herkunft an die Zentrale (Lena, intern) – im Hintergrund, die Buchung hängt nicht davon ab; Fehler sieht der Kunde nie.
      if (!dryRun && herkunftAn) {
        try { const h = herkunftErste(); fetch('/api/herkunft', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...h, email: f.email.trim(), phone: handy.mobil ? handy.e164 : '' }) }).catch(() => null); } catch { /* egal */ }
      }
      // A-0594: freiwilliges Ja zur Nachfrage bei verpasstem Probetraining speichern (eigener Haken A bzw. Werbe-Haken B).
      // Klappt das nicht, gilt die Buchung trotzdem und es wird später einfach nicht nachgefragt.
      const nachJa = einHakenText ? true : nachfassVariante === 'B' ? f.marketing : !!nachfassText && f.nachfass;     // A-0622: der eine Haken gilt auch für die Nachfrage
      if (!dryRun && nachJa && handy.mobil) {
        await Promise.race([
          fetch('/api/wa-nachfassen', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: handy.e164, variante: einHakenText ? 'C' : nachfassVariante, checked: true }) }).catch(() => null),
          new Promise((res) => setTimeout(res, 2500)),
        ]);
      }
      // A-0598: Kontakt als gebucht melden, damit keine Erinnerung mehr kommt (kurz warten, die Buchung hängt nicht davon ab)
      if (!dryRun && kontaktId.current) {
        await Promise.race([kontaktSenden({ id: kontaktId.current, stand: 'gebucht' }, 300), new Promise((res) => setTimeout(res, 1500))]);
        idVergessen();
      }
      if (!dryRun && (testLaeuft || rueckkehr)) funnel('kz_ok', rueckkehr ? 'b' : gruppe || 'a');
      if (!dryRun) {
        interest.reportBooking('success', source, { email: f.email, firstname: f.vorname, lastname: f.nachname, zip: f.zip });
        abgeschlossen.current = true; funnel('from_ok', motivAusUrl('c'));
        mess('Probetraining gebucht', { weg: 'konfigurator', quelle: source, trainer: trainer ? 'mit' : 'ohne' }); // A-0451, keine Personendaten
        window.dispatchEvent(new CustomEvent('fi:booked', { detail: { startDateTime: slot.startDateTime, source } }));
      } else funnel('ok', source);
      try {
        window.sessionStorage.setItem('fi_booking', JSON.stringify({ v: 1, vorname: f.vorname.trim().slice(0, 40), start: slot.startDateTime, end: slot.endDateTime || '', trainer, ziel: zielLabel || '', erfahrung: erfLabel || '', zeit: '', fokus: fokusLabels.join(', '), goalKey: ziel, expKey: erfahrung, focusKeys: fokus, focusLabels: fokusLabels, plan: ziel ? bausteine.map((b) => b.titel) : [], planTrainer: trainer, ...(schlank ? { vorab: handy.mobil ? 'whatsapp' : 'email' } : {}), at: Date.now() }));
        if (!dryRun && confirmHref) {
          // Mit Marketing-Einwilligung kurz warten, damit Meta-Pixel und Google-Tag die Buchung vor dem Seitenwechsel absenden.
          if (hasConsent('marketing')) await new Promise((res) => setTimeout(res, 800));
          window.location.assign(confirmHref); return;
        }
      } catch { /* privater Modus */ }
      setDir(1); setStep('fertig'); scrollTop();
    } catch { funnel('fail', source); setFailed(true); } finally { setSending(false); }
  };

  // A-0628: Auf dem Handy (bis 719 px) sitzt der Haupt-Knopf in einer festen unteren Leiste (CSS .kf-bar), links daneben „Fragen?“ (Chat) und „Zurück“.
  // Die schwebende Chat-Taste des Widgets wird dort ausgeblendet (wie auf der Januar-Seite, A-0623); beim Tippen weicht die Leiste der Tastatur.
  const leisteAktiv = !!gruppe && step !== 'fertig';
  // Tastatur: Die Leiste wandert über die Tastatur (visualViewport) und blendet sich nur aus, wenn sie das Feld im Fokus verdecken würde.
  const [tippt, setTippt] = useState(false);
  useEffect(() => {
    if (!leisteAktiv) return;
    const vv = window.visualViewport;
    const upd = () => {
      const root = rootRef.current; if (!root) return;
      const bar = root.querySelector('.kf-bar') as HTMLElement | null; if (!bar) return;
      const mobil = window.matchMedia('(max-width:719px)').matches;
      const kb = vv && mobil ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      const offen = kb > 120;
      root.style.setProperty('--kf-kb', offen ? `${kb}px` : '0px');
      let verdeckt = false;
      const a = document.activeElement as HTMLElement | null;
      if (offen && vv && a && root.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes((a as HTMLInputElement).type)))) {
        const r = a.getBoundingClientRect(); const barTop = vv.offsetTop + vv.height - bar.offsetHeight;
        verdeckt = r.bottom + 8 > barTop && r.top < vv.offsetTop + vv.height;
      }
      setTippt(verdeckt);
    };
    upd();
    vv?.addEventListener('resize', upd); vv?.addEventListener('scroll', upd);
    document.addEventListener('focusin', upd); window.addEventListener('resize', upd); window.addEventListener('scroll', upd, { passive: true });
    return () => { vv?.removeEventListener('resize', upd); vv?.removeEventListener('scroll', upd); document.removeEventListener('focusin', upd); window.removeEventListener('resize', upd); window.removeEventListener('scroll', upd); rootRef.current?.style.removeProperty('--kf-kb'); setTippt(false); };
  }, [leisteAktiv, step]);
  // Achtung: Das Skript-Tag im Layout trägt dieselbe id „lena-chat“ wie der Widget-Host, deshalb den Host mit Shadow-Root suchen.
  const chatHost = () => Array.from(document.querySelectorAll<HTMLElement>('[id="lena-chat"]')).find((e) => !!e.shadowRoot) || null;
  const chatOeffnen = () => {
    const lc = (window as unknown as { LenaChat?: { oeffnen?: () => void } }).LenaChat;
    if (lc && typeof lc.oeffnen === 'function') lc.oeffnen(); else window.open('https://fit-inn-trier.de/kontakt', '_blank', 'noopener');
  };
  useEffect(() => {
    const mq = window.matchMedia('(max-width:719px)');
    let n = 0;
    const sync = () => {
      const host = chatHost(); const sr = host?.shadowRoot;
      if (!host || !sr) return;
      let st = sr.getElementById('kf-leiste') as HTMLStyleElement | null;
      if (!st) { st = document.createElement('style'); st.id = 'kf-leiste'; st.textContent = '@media(max-width:719px){.knopf,.gruss{display:none!important}}'; sr.appendChild(st); }
      st.disabled = !leisteAktiv;
      const bar = document.querySelector('.kf-bar') as HTMLElement | null;
      host.style.setProperty('--lena-unten', leisteAktiv && mq.matches && bar ? `${bar.offsetHeight + 12}px` : '');
    };
    sync();
    const iv = window.setInterval(() => { sync(); if (++n > 60) window.clearInterval(iv); }, 500);
    window.addEventListener('resize', sync);
    return () => {
      window.clearInterval(iv); window.removeEventListener('resize', sync);
      const host = chatHost(); const st = host?.shadowRoot?.getElementById('kf-leiste') as HTMLStyleElement | null;
      if (st) st.disabled = true; host?.style.removeProperty('--lena-unten');
    };
  }, [leisteAktiv, tippt]);
  const leiste = (cta: React.ReactNode) => (
    <div className="kf-bar">
      <button type="button" className="kf-chat" onClick={chatOeffnen} aria-label="Fragen? Chat öffnen">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.6.5-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5v-8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
        <span>Fragen?</span>
      </button>
      {idx > 0 ? <button type="button" className="kf-bar-back" onClick={back} aria-label="Zurück zum vorherigen Schritt"><span aria-hidden="true">←</span></button> : null}
      {cta}
    </div>
  );

  const pct = step === 'fertig' ? 100 : Math.round(((idx + 1) / STEPS.length) * 100);
  const vorname = f.vorname.trim();

  return (
    <div className="kf" ref={rootRef} data-dir={dir} data-leiste={leisteAktiv ? '1' : undefined} data-tippt={tippt ? '1' : undefined} data-gruppe={testLaeuft ? gruppe || 'offen' : undefined} data-fix={fix ? '1' : undefined}>
      {dryRun ? <p className="kf-vorschau" role="note">Vorschau: Alles ist klickbar und die Termine sind echt, gebucht wird nichts.</p> : null}

      {!gruppe ? <div className="kf-card kf-warten" aria-busy="true"><p className="kf-muted">Einen Moment …</p></div> : <>
      <div className="kf-top">
        <div className="kf-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Fortschritt deines Plans">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="kf-topline">
          <span>{step === 'fertig' ? 'Alles erledigt' : `Schritt ${idx + 1} von ${STEPS.length}`}</span>
          {step !== 'fertig' && idx > 0 ? <button type="button" className="kf-back" onClick={back}>← Zurück</button> : <span />}
        </div>
      </div>

      <section key={step} className="kf-card" aria-labelledby="kf-h">
        <h2 id="kf-h" ref={headRef} tabIndex={-1}>
          {step === 'fertig' && vorname ? `${vorname}, dein Termin steht` : TITEL[step]}
        </h2>
        {SUB[step] ? <p className="kf-sub">{SUB[step]}</p> : null}

        {step === 'kontakt' && kontaktText ? (
          <form noValidate onSubmit={(e) => { e.preventDefault(); kontaktWeiter(); }}>
            <div className="kf-fields">
              <Feld id="vorname" label="Vorname" fehler={show('vorname')} input={{ type: 'text', autoComplete: 'given-name', enterKeyHint: 'next', maxLength: 40, value: f.vorname, onChange: (e) => setF({ ...f, vorname: e.target.value }), onBlur: () => { if (f.vorname) touch('vorname'); } }} />
              <Feld id="nachname" label="Nachname" fehler={show('nachname')} input={{ type: 'text', autoComplete: 'family-name', enterKeyHint: 'next', maxLength: 60, value: f.nachname, onChange: (e) => setF({ ...f, nachname: e.target.value }), onBlur: () => { if (f.nachname) touch('nachname'); } }} />
            </div>
            <p className="kf-frage" id="kf-kanal-h">Wie sollen wir dich erreichen?</p>
            <div className="kf-kanal" role="group" aria-labelledby="kf-kanal-h">
              {(['whatsapp', 'email'] as Kanal[]).map((k) => (
                <button key={k} type="button" className={`kf-opt ${kanal === k ? 'on' : ''}`} aria-pressed={kanal === k} onClick={() => { if (kanal === k) return; setKanal(k); }}>
                  <span className="kf-ico"><KanalIcon k={k} /></span><strong>{k === 'whatsapp' ? 'WhatsApp' : 'E-Mail'}</strong>
                </button>
              ))}
            </div>
            <div className="kf-fields">
              {kanal === 'whatsapp' ? (
                <Feld key="handy" id="handy" label="Deine Handynummer" wide fehler={show('handy')} input={{ type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '0151 23456789', maxLength: 24, enterKeyHint: 'next', value: f.handy, onChange: (e) => setF({ ...f, handy: e.target.value }), onBlur: () => { if (f.handy) touch('handy'); } }} />
              ) : (
                <Feld key="email" id="email" label="Deine E-Mail" wide fehler={show('email')} hinweis={typoHint(f.email) ? <>Meintest du <button type="button" onClick={() => setF({ ...f, email: typoHint(f.email) })}>{typoHint(f.email)}</button>?</> : null} input={{ type: 'email', inputMode: 'email', autoComplete: 'email', enterKeyHint: 'next', value: f.email, onChange: (e) => setF({ ...f, email: e.target.value }), onBlur: () => { if (f.email) touch('email'); } }} />
              )}
              <Feld id="dob" label="Geburtsdatum" wide fehler={show('dob')} hinweis="Das Probetraining ist ab 18 Jahren." input={{ type: 'text', inputMode: 'numeric', autoComplete: 'bday', placeholder: 'TT.MM.JJJJ', maxLength: 10, enterKeyHint: 'done', value: f.dob, onChange: (e) => setF({ ...f, dob: autoDots(e.target.value) }), onBlur: () => { if (f.dob) touch('dob'); } }} />
            </div>
            <div className={`kf-bio ${show('kontaktja') ? 'bad' : ''}`}>
              <label className={`kf-check ${show('kontaktja') ? 'bad' : ''}`}><input id="kf-kontaktja" type="checkbox" checked={kontaktJa} onChange={(e) => setKontaktJa(e.target.checked)} onBlur={() => touch('kontaktja')} aria-required="true" aria-invalid={!!show('kontaktja')} aria-describedby={show('kontaktja') ? 'kf-kontaktja-m' : undefined} /><span>{kontaktText[kanal]}</span></label>
              {show('kontaktja') ? <em id="kf-kontaktja-m" className="kf-err" role="alert">{err.kontaktja}</em> : null}
            </div>
            <div className="kf-foot">{leiste(<button type="submit" className="kf-cta">Weiter zum Termin</button>)}</div>
            <p className="kf-why">Mit „Weiter“ speichern wir Vorname und Kontakt für deine Buchung. Buchst du nicht, löschen wir beides nach spätestens 30 Tagen. Nachname und Geburtsdatum senden wir erst, wenn du buchst. <a href={privacyHref} target="_blank" rel="noopener noreferrer">{privacyLabel}</a></p>
          </form>
        ) : null}

        {step === 'termin' ? (
          <>
            {slotState === 'loading' ? <p className="kf-muted">Freie Termine werden geladen …</p> : null}
            {slotState === 'empty' ? <p className="kf-alert">Online sind gerade keine Termine frei. Ruf uns gern an: <a href={phoneHref}>{phoneDisplay}</a></p> : null}
            {slotState === 'error' ? <p className="kf-alert">Die Termine konnten nicht geladen werden. Ruf uns gern an: <a href={phoneHref}>{phoneDisplay}</a></p> : null}
            {slotState === 'ok' ? (
              <>
                {nextSlot ? (
                  <button type="button" className={`kf-next ${slot?.startDateTime === nextSlot.startDateTime ? 'on' : ''}`} onClick={() => { setDay(dayKey(nextSlot.startDateTime)); setSlot(nextSlot); funnel('kf_slot', 'naechster'); }}>
                    <span>Nächster freier Termin</span><strong>{fmtFull(nextSlot.startDateTime)}</strong>
                  </button>
                ) : null}
                <p className="kf-label">Oder wähl deinen Tag</p>
                <div className="kf-days" role="listbox" aria-label="Tag">
                  {strip.map(({ key, n }) => {
                    const p = parts(key); const free = n > 0; const on = day === key;
                    return (
                      <button key={key} type="button" role="option" aria-selected={on} disabled={!free} className={`kf-day ${on ? 'on' : ''}`} onClick={() => { setDay(key); setSlot(null); }}>
                        <span className="wd">{p.wd}</span><span className="d">{p.d}</span><span className="mon">{p.mon}</span>
                        <span className="n">{free ? (n <= 2 ? `nur noch ${n}` : `${n} frei`) : 'kein Termin'}</span>
                      </button>
                    );
                  })}
                </div>
                {day ? groups.map((g) => (
                  <div key={g.l} className="kf-tg"><span className="kf-label">{g.l}</span>
                    <div className="kf-times">{g.items.map((s) => (
                      <button key={s.startDateTime} type="button" className={`kf-time ${slot?.startDateTime === s.startDateTime ? 'on' : ''}`} aria-pressed={slot?.startDateTime === s.startDateTime} onClick={() => { setSlot(s); funnel('kf_slot', 'tag'); }}>{fmtTime(s.startDateTime)}</button>
                    ))}</div></div>
                )) : <p className="kf-muted">Wähl oben einen Tag, die Uhrzeiten erscheinen dann hier.</p>}
                <p className="kf-muted kf-live">Die Termine kommen live aus unserem Buchungssystem.</p>
              </>
            ) : null}
            <div className="kf-foot">{leiste(<button type="button" className="kf-cta" disabled={!slot} onClick={next}>{slot ? <>Weiter<small>{fmtFull(slot.startDateTime)}</small></> : 'Uhrzeit wählen'}</button>)}</div>
          </>
        ) : null}

        {step === 'daten' && slot ? (
          <>
            <p className="kf-sub">{fmtFull(slot.startDateTime)} · {trainer ? 'mit Trainer' : 'ohne Trainer'}. {gruppe === 'b' ? (kanal === 'whatsapp' ? 'Nur noch deine E-Mail, dann steht dein Termin.' : 'Kurz bestätigen, dann steht dein Termin.') : schlank ? 'Nur diese Angaben brauchen wir für die Buchung, Telefon ist freiwillig.' : 'Nur diese 5 Angaben brauchen wir für die Buchung, Telefon ist freiwillig.'}</p>
            {gruppe === 'b' ? <p className="kf-wer"><span><b>{vorname} {f.nachname.trim()}</b> · {kanal === 'whatsapp' ? `WhatsApp ${handy.nummer}` : f.email.trim()}</span><button type="button" className="kf-link" onClick={() => go('kontakt')}>Ändern</button></p> : null}
            {gruppe === 'b' && kanal === 'email' ? null : <div className="kf-fields">
              {gruppe === 'b' ? null : <Feld id="vorname" label="Vorname" fehler={show('vorname')} input={{ type: 'text', autoComplete: 'given-name', enterKeyHint: 'next', value: f.vorname, onChange: (e) => setF({ ...f, vorname: e.target.value }), onBlur: () => touch('vorname') }} />}
              {gruppe === 'b' ? null : <Feld id="nachname" label="Nachname" fehler={show('nachname')} input={{ type: 'text', autoComplete: 'family-name', enterKeyHint: 'next', value: f.nachname, onChange: (e) => setF({ ...f, nachname: e.target.value }), onBlur: () => touch('nachname') }} />}
              <Feld id="email" label="E-Mail" wide fehler={show('email')} hinweis={typoHint(f.email) ? <>Meintest du <button type="button" onClick={() => setF({ ...f, email: typoHint(f.email) })}>{typoHint(f.email)}</button>?</> : null} input={{ type: 'email', inputMode: 'email', autoComplete: 'email', enterKeyHint: 'next', value: f.email, onChange: (e) => setF({ ...f, email: e.target.value }), onBlur: () => touch('email') }} />
              {gruppe === 'b' ? null : <Feld id="handy" label="Telefon (freiwillig)" wide fehler={show('handy')} hinweis="Mit Handynummer kommt die Bestätigung auch per WhatsApp. Festnetz geht auch – oder einfach leer lassen." input={{ type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '0151 23456789', maxLength: 24, enterKeyHint: 'next', value: f.handy, onChange: (e) => setF({ ...f, handy: e.target.value }), onBlur: () => touch('handy') }} />}
              {gruppe === 'b' ? null : <Feld id="dob" label="Geburtsdatum" fehler={show('dob')} input={{ type: 'text', inputMode: 'numeric', autoComplete: 'bday', placeholder: 'TT.MM.JJJJ', maxLength: 10, enterKeyHint: 'next', value: f.dob, onChange: (e) => setF({ ...f, dob: autoDots(e.target.value) }), onBlur: () => touch('dob') }} />}
              {schlank ? null : <Feld id="zip" label="PLZ" fehler={show('zip')} input={{ type: 'text', inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 5, enterKeyHint: 'done', value: f.zip, onChange: (e) => setF({ ...f, zip: e.target.value.replace(/\D/g, '') }), onBlur: () => touch('zip') }} />}
            </div>}
            {!schlank ? <p className="kf-why">Warum Geburtsdatum und PLZ? Unser Buchungssystem verlangt sie, und das Probetraining ist ab 18.</p>
              : gruppe === 'b' && kanal === 'email' ? null : <p className="kf-why">{gruppe === 'b' ? 'Warum noch die E-Mail? Unser Buchungssystem legt den Termin nur mit E-Mail an.' : 'Warum das Geburtsdatum? Das Probetraining ist ab 18.'}</p>}

            {schlank ? null : <><fieldset className="kf-ziel"><legend>Was ist dein Ziel? <i>(optional, dein Trainer bereitet sich darauf vor)</i></legend>
              <div className="kf-chipsel">
                {ZIELE.map((z) => <button key={z.key} type="button" className={ziel === z.key ? 'on' : ''} aria-pressed={ziel === z.key} onClick={() => { const neu = ziel === z.key ? '' : z.key; setZiel(neu); if (!istErfahren(regelmaessig ? 'regelmaessig' : '', neu)) setTrainer(true); }}>{z.label}</button>)}
              </div>
              <label className="kf-check"><input type="checkbox" checked={regelmaessig} onChange={(e) => { setRegelmaessig(e.target.checked); setTrainer(trainerEmpfohlen(e.target.checked ? 'regelmaessig' : '', ziel)); }} /><span>Ich trainiere schon regelmäßig <i>(dann geht das Probetraining auch ohne Trainer)</i></span></label>
              {erfahren ? (
                <div className="kf-seg" role="group" aria-label="Begleitung beim Probetraining">
                  <button type="button" aria-pressed={trainer} className={trainer ? 'on' : ''} onClick={() => setTrainer(true)}>Mit Trainer (Standard)</button>
                  <button type="button" aria-pressed={!trainer} className={!trainer ? 'on' : ''} onClick={() => setTrainer(false)}>Ohne Trainer</button>
                </div>
              ) : null}
              {erfahren && !trainer ? (
                <div className={`kf-bio ${show('bio') ? 'bad' : ''}`}>
                  <strong>Kurz noch wichtig zu unseren Bio-Geräten</strong>
                  <p>Biostrength und Biocircuit sind unsere computergesteuerten Technogym-Kraftgeräte mit Display. Sie stellen sich automatisch auf dich ein – dafür legen wir beim ersten Mal gemeinsam mit einem Trainer dein Profil an und erklären dir die Bedienung. Deshalb nutzt du diese Geräte nur mit Trainer. Alles andere steht dir frei: die übrigen Kraftgeräte, alle Cardio-Geräte (z. B. Laufband, Rad, Crosstrainer, Rudergerät), der Freihantelbereich und der Mattenbereich.</p>
                  <label className="kf-check"><input id="kf-bio" type="checkbox" checked={f.bio} onChange={(e) => setF({ ...f, bio: e.target.checked })} onBlur={() => touch('bio')} aria-invalid={!!show('bio')} aria-describedby={show('bio') ? 'kf-bio-m' : undefined} /><span>Ich habe verstanden: Die Biostrength- und Biocircuit-Geräte (computergesteuert, mit Display) nutze ich nur mit Trainer. Alle anderen Kraft- und Cardio-Geräte sowie den Freihantel- und Mattenbereich kann ich ohne Trainer nutzen.</span></label>
                  {show('bio') ? <em id="kf-bio-m" className="kf-err" role="alert">{err.bio}</em> : null}
                  <button type="button" className="kf-ghost kf-biobtn" onClick={() => setTrainer(true)}>Doch mit Trainer</button>
                </div>
              ) : null}
            </fieldset>

            <button type="button" className="kf-link kf-hintbtn" aria-expanded={showHint} onClick={() => setShowHint(!showHint)}>{showHint ? '− Hinweis ausblenden' : '+ Soll dein Trainer etwas wissen? (optional)'}</button>
            {showHint ? (
              <div className="kf-hint">
                <textarea rows={3} maxLength={300} placeholder="z. B. Knieprobleme, Bandscheibe, Schwangerschaft …" value={f.hint} onChange={(e) => setF({ ...f, hint: e.target.value })} aria-label="Hinweis für den Trainer" />
                <p className="kf-muted">Das liest nur dein Trainer.</p>
                {f.hint.trim() ? <label className="kf-check"><input type="checkbox" checked={f.hintOk} onChange={(e) => setF({ ...f, hintOk: e.target.checked })} /><span>Ich willige ein, dass Fit-Inn Trier diese Angabe (auch gesundheitsbezogen) speichert, um mein Probetraining vorzubereiten. Widerruf jederzeit möglich.</span></label> : null}
              </div>
            ) : null}</>}

            <label className={`kf-check ${show('consent') ? 'bad' : ''}`}><input id="kf-consent" type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} onBlur={() => touch('consent')} aria-required={einHakenText ? 'true' : undefined} /><span>{einHakenText || consentText} <a href={privacyHref} target="_blank" rel="noopener noreferrer">{privacyLabel}</a></span></label>
            {show('consent') ? <em className="kf-err" role="alert">{err.consent}</em> : null}
            {einHakenText ? null : <>
            <label className="kf-check"><input type="checkbox" checked={f.marketing} onChange={(e) => setF({ ...f, marketing: e.target.checked })} /><span>{marketingText} <i>(freiwillig)</i></span></label>
            {nachfassText && nachfassVariante !== 'B' && handy.mobil ? (
              <label className="kf-check"><input id="kf-nachfass" type="checkbox" checked={f.nachfass} onChange={(e) => setF({ ...f, nachfass: e.target.checked })} /><span>{nachfassText} <i>(freiwillig)</i></span></label>
            ) : null}</>}

            {failed ? <p className="kf-alert" role="alert">Die Buchung hat leider nicht geklappt. Versuch es nochmal oder ruf uns an: <a href={phoneHref}>{phoneDisplay}</a> <button type="button" className="kf-link" onClick={() => go('termin')}>Anderen Termin wählen</button></p> : null}

            <div className="kf-foot">
              {leiste(<button type="button" className="kf-cta kf-book" disabled={sending} onClick={submit}>{sending ? 'Wird gebucht …' : 'Probetraining kostenlos buchen'}</button>)}
              <p className="kf-risk">Kostenlos und unverbindlich. Einen Vertrag gibt es erst nach dem Probetraining, nur wenn du willst.</p>
            </div>
            <p className="kf-trust"><b>4,8 ★ bei Google</b> · familiengeführt seit 1996</p>
          </>
        ) : null}

        {step === 'fertig' && slot ? (
          <div className="kf-done">
            <span className="kf-ring" aria-hidden="true"><svg width="38" height="38" viewBox="0 0 24 24" fill="none"><path d="M5 12.5 10 17.5 19 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <p className="kf-big">{fmtFull(slot.startDateTime)}</p>
            <p className="kf-sub">{trainer ? 'Mit Trainer' : 'Ohne Trainer'} · Auf Hirtenberg 8, 54296 Trier · rund 90 Minuten</p>
            {dryRun ? <p className="kf-vorschau">Vorschau: Es wurde nichts gebucht und nichts gesendet.</p> : <p className="kf-sub">Die Bestätigung kommt per E-Mail.</p>}
            {!dryRun ? (
              <div className="kf-wa">
                <strong>Per WhatsApp erinnern lassen?</strong>
                <p>Tippe auf den Knopf und sende „START“. Dann erinnert dich Lena, die KI von Fit-Inn, an deinen Termin und schickt dir Tipps zum Einstieg (höchstens zwei Nachrichten pro Woche). Abmelden geht jederzeit mit „STOP“.</p>
                <a className="kf-ghost" href="https://wa.me/17756184723?text=START" target="_blank" rel="noopener noreferrer">WhatsApp öffnen und START senden</a>
              </div>
            ) : null}
            {ziel ? <div className="kf-recap"><strong>Dein Plan</strong><ul>{bausteine.map((b) => <li key={b.key}><Check />{b.titel}</li>)}</ul></div> : null}
            <div className="kf-actions">
              <button type="button" className="kf-cta" onClick={ics}>Zum Kalender hinzufügen</button>
              <a className="kf-ghost" href="https://maps.google.com/?q=Fit-Inn+Trier+Auf+Hirtenberg+8+54296+Trier" target="_blank" rel="noopener noreferrer">Anfahrt öffnen</a>
              <a className="kf-ghost" href={phoneHref}>Termin verschieben: {phoneDisplay}</a>
            </div>
          </div>
        ) : null}
      </section>
      </>}
    </div>
  );
}
