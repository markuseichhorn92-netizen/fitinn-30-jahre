// A-0661 Herkunft des Probetraining-Interessenten an die Zentrale weiterreichen (Lena kennt sie intern, Auswertungen). Hier wird nichts gespeichert oder geloggt.
// Gleicher geschützter Weg wie /api/kontakt (POST /api/wa-optin der Zentrale, Geheimnis nur auf dem Server). Schalter HERKUNFT_AN=1, sonst passiert nichts.
import { NextResponse } from 'next/server';
import { handyPruefen } from '@/lib/handy';

export const runtime = 'nodejs';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const zuletzt = new Map<string, number[]>();
function gebremst(req: Request): boolean {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',').pop()!.trim() || 'unbekannt';
  const jetzt = Date.now();
  if (zuletzt.size > 5000) zuletzt.clear();
  const l = (zuletzt.get(ip) || []).filter((t) => jetzt - t < 600_000); l.push(jetzt); zuletzt.set(ip, l);
  return l.length > 20;
}

export async function POST(req: Request) {
  if (process.env.HERKUNFT_AN !== '1') return NextResponse.json({ ok: false, off: true });
  let b: any;
  try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (gebremst(req)) return NextResponse.json({ ok: false }, { status: 429 });
  const email = String(b?.email || '').trim().toLowerCase();
  const h = b?.phone ? handyPruefen(String(b.phone).slice(0, 30)) : null;
  const herkunft = {
    kennung: String(b?.kennung || '').slice(0, 40), kanal: String(b?.kanal || '').slice(0, 20), kampagne: String(b?.kampagne || '').slice(0, 40),
    email: EMAIL.test(email) ? email : '', phone: h && h.ok && h.mobil ? h.e164 : '',
  };
  if (!herkunft.email && !herkunft.phone) return NextResponse.json({ ok: false }, { status: 400 });
  const url = process.env.WA_OPTIN_URL; const secret = process.env.WA_OPTIN_SECRET;
  if (!url || !secret) return NextResponse.json({ ok: false, off: true });
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-optin-secret': secret }, body: JSON.stringify({ herkunft }), signal: AbortSignal.timeout(5000) });
    return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : r.status === 400 ? 400 : 502 });
  } catch { return NextResponse.json({ ok: false }, { status: 502 }); }
}
