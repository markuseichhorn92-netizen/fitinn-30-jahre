// A-0171: Rückruf-Wunsch von /klar (nur Name + Telefon). Schickt eine E-Mail an das Studio (Resend, gleiche Einstellungen wie /api/lead).
// Es wird nichts gespeichert oder geloggt. Ohne Mail-Einstellungen oder bei Fehler antwortet die Route mit Fehler,
// damit die Seite dem Besucher die Telefonnummer zeigt statt „Danke“ vorzutäuschen.
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function POST(req: Request) {
  let b: any;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 }); }
  // Honigtopf (Bots füllen das versteckte Feld) und Mindestzeit seit Öffnen des Formulars
  if (String(b?.website || '') !== '' || !(Number(b?.dauer) >= 2000)) return NextResponse.json({ ok: true, sent: false });
  const name = String(b?.name || '').replace(/\s+/g, ' ').trim();
  const tel = String(b?.tel || '').trim();
  const ziffern = tel.replace(/\D/g, '');
  if (name.length < 2 || name.length > 80 || !/^[+0-9 ()\/.-]{6,24}$/.test(tel) || ziffern.length < 6 || ziffern.length > 15) {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }
  const quelle = String(b?.quelle || 'klar').replace(/[^a-z0-9-]/gi, '').slice(0, 24);

  const key = process.env.RESEND_API_KEY, to = process.env.LEAD_EMAIL_TO, from = process.env.LEAD_EMAIL_FROM;
  if (!key || !to || !from) return NextResponse.json({ ok: false, error: 'unconfigured' }, { status: 503 });

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: to.split(',').map((s) => s.trim()).filter(Boolean),
      subject: `Rückruf-Wunsch (Angebotsseite): ${name}`,
      html: `<p>Rückruf-Wunsch über die Angebotsseite (noch nicht in Magicline). Bitte zu den Öffnungszeiten zurückrufen:</p><table><tr><td style="padding:4px 12px 4px 0;color:#555">Name</td><td><b>${esc(name)}</b></td></tr><tr><td style="padding:4px 12px 4px 0;color:#555">Telefon</td><td><b>${esc(tel)}</b></td></tr><tr><td style="padding:4px 12px 4px 0;color:#555">Quelle</td><td>${esc(quelle)}</td></tr></table>`,
    }),
  });
  return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
}
