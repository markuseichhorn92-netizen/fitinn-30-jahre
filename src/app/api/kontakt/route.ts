// A-0598 „Kontakt zuerst“: Kontakt aus Schritt 1 (oder „gebucht“) an die Zentrale weiterreichen. Hier wird nichts gespeichert und nichts geloggt.
// Gleicher geschützter Weg wie die anderen Einwilligungen (POST /api/wa-optin der Zentrale, Geheimnis nur auf dem Server).
// Steht der Schalter auf 0, werden keine neuen Kontakte angenommen; „gebucht“ geht weiter, damit niemand nach der Buchung noch erinnert wird.
import { NextResponse } from 'next/server';
import { handyPruefen } from '@/lib/handy';
import { ID_RE, anteilLesen } from '@/lib/kontaktTest';

export const runtime = 'nodejs';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// Bremse je Absender, nur im Arbeitsspeicher (keine IP wird gespeichert): 30 Aufrufe in 10 Minuten
const zuletzt = new Map<string, number[]>();
function gebremst(req: Request): boolean {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',').pop()!.trim() || 'unbekannt';
  const jetzt = Date.now();
  if (zuletzt.size > 5000) zuletzt.clear();
  const l = (zuletzt.get(ip) || []).filter((t) => jetzt - t < 600_000);
  l.push(jetzt); zuletzt.set(ip, l);
  return l.length > 30;
}

export async function POST(req: Request) {
  let b: any;
  try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const id = String(b?.id || '');
  if (!ID_RE.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  if (gebremst(req)) return NextResponse.json({ ok: false }, { status: 429 });
  let kontakt: Record<string, unknown>;
  if (b.stand === 'gebucht' || b.stand === 'u18') kontakt = { id, stand: b.stand };
  else {
    if (anteilLesen(process.env.KONTAKT_ZUERST_ANTEIL) <= 0) return NextResponse.json({ ok: false, off: true });
    const vorname = String(b?.vorname || '').replace(/\s+/g, ' ').trim();
    const roh = String(b?.wert || '').trim();
    const h = handyPruefen(roh.slice(0, 30));
    const wert = b.kanal === 'whatsapp' ? (h.ok && h.mobil ? h.e164 : '') : b.kanal === 'email' && EMAIL.test(roh) ? roh : '';
    if (vorname.length < 2 || vorname.length > 40 || !wert) return NextResponse.json({ ok: false }, { status: 400 });
    if (b.ja !== true) return NextResponse.json({ ok: false, error: 'einwilligung' }, { status: 400 });   // A-0604: ohne Pflicht-Haken wird nichts angenommen, auch nicht an der Oberfläche vorbei
    kontakt = { id, vorname, kanal: b.kanal, wert, ja: true, nf: b.nf === true, src: String(b?.src || '').replace(/[^a-z0-9-]/g, '').slice(0, 24) };
  }
  const url = process.env.WA_OPTIN_URL; const secret = process.env.WA_OPTIN_SECRET;
  if (!url || !secret) return NextResponse.json({ ok: false, off: true });
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-optin-secret': secret }, body: JSON.stringify({ kontakt }), signal: AbortSignal.timeout(5000) });
    return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : r.status === 400 ? 400 : 502 });
  } catch { return NextResponse.json({ ok: false }, { status: 502 }); }
}
