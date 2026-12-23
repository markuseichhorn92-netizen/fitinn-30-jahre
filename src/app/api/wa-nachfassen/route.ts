// Haken „Nachfrage, falls ich mein Probetraining verpasse“ (A-0594): reicht die Einwilligung serverseitig an Lena (anwesend) weiter.
// A-0622: Variante C = der eine Haken für Kontakt, Angebote und Nachfrage (Lena speichert alle drei Merker).
// Gespeichert wird nur Nummer + Wortlaut-Variante, sonst nichts. Das Geheimnis bleibt auf dem Server.
// Ohne WA_OPTIN_URL/WA_OPTIN_SECRET passiert nichts (ok:false) – die Buchung ist davon nie betroffen.
import { NextResponse } from 'next/server';
import { handyPruefen } from '@/lib/handy';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  let b: any;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const h = handyPruefen(String(b?.phone ?? '').slice(0, 30));
  const variante = b?.variante === 'A' || b?.variante === 'B' || b?.variante === 'C' ? b.variante : '';
  if (b?.checked !== true || !variante || !h.ok || !h.mobil) return NextResponse.json({ ok: false }, { status: 400 });
  const url = process.env.WA_OPTIN_URL; const secret = process.env.WA_OPTIN_SECRET;
  if (!url || !secret) return NextResponse.json({ ok: false, off: true });
  try {
    const r = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-optin-secret': secret },
      body: JSON.stringify({ phone: h.e164, nachfassen: variante }), signal: AbortSignal.timeout(5000),
    });
    return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
  } catch { return NextResponse.json({ ok: false }, { status: 502 }); }
}
