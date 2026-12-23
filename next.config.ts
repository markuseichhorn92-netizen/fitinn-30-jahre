import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: false },
  images: {
    // Qualität 85: bei dunklen Verläufen im Hero kein sichtbarer Unterschied zum Original
    qualities: [85],
    formats: ['image/avif', 'image/webp'],
    // optimierte Bilder ein Jahr im CDN/Browser behalten (neue Bilder bekommen neue Dateinamen)
    minimumCacheTTL: 31536000,
  },
  // 04.11.2026: 5-€-Aktion beendet -> Angebotsseiten dauerhaft auf die Hauptseite.
  // Bleiben erreichbar: /start (TV-QR), /freunde, /bestaetigung, /api/*.
  // 23.12.2026 A-0631: Startadresse „/“ zeigt die Januar-Landingpage (Rewrite unten, keine Weiterleitung); nach Aktionsende (01.02.2027)
  // leitet die Seite selbst per 302 auf die Hauptseite. Rückweg: Zeile „/“ hier wieder einfügen, Rewrite entfernen.
  async redirects() {
    const ziel = 'https://fit-inn-trier.de';
    return [
      { source: '/deal', destination: ziel, permanent: true },
      { source: '/deal/:path*', destination: ziel, permanent: true },
      { source: '/ziel', destination: ziel, permanent: true },
      { source: '/ziel/:path*', destination: ziel, permanent: true },
    ];
  },
  // 19.11.2026 Markus: /black-week soll die neue Seite /klar zeigen, Adresse bleibt /black-week (keine Weiterleitung).
  // beforeFiles, damit die alte Seite src/app/black-week nicht greift. Rückweg: diesen Block entfernen.
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/', destination: '/angebot-start' },
        { source: '/black-week', destination: '/klar' },
        // 17.12.2026 A-0391: Lena-Website-Chat (Container lena-webchat) unter dieser Adresse einbinden:
        // <script src="https://angebot.fit-inn-trier.de/lena-chat/lena-chat.js" defer></script>. Rückweg: Zeile entfernen.
        { source: '/lena-chat/:path*', destination: 'https://briefing.fit-inn-trier.de/lena-chat/:path*' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: '/media/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // A-0085: Rezeptseite nur über die Terminal-QR-Codes – nicht in Suchmaschinen (zusätzlich zum Meta-Tag).
      // Bewusst KEIN Disallow in robots.txt: sonst liest Google die Seite nicht und sieht das noindex nie.
      { source: '/rezepte', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/rezepte/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;
