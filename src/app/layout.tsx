import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Barlow_Condensed, Inter, Space_Grotesk } from 'next/font/google';
import ConsentBanner from '@/components/ConsentBanner';
import FunnelView from '@/components/FunnelView';
import HideOn from '@/components/HideOn';
import GoogleTag from '@/components/GoogleTag';
import MetaPixel from '@/components/MetaPixel';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const grotesk = Space_Grotesk({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-space-grotesk', display: 'swap' });

const barlow = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-barlow', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://angebot.fit-inn-trier.de'),
  alternates: { canonical: '/' },
  title: 'Fitnessstudio in Trier-Feyen mit Betreuung | Fit-Inn Trier',
  description:
    'Fit-Inn Trier-Feyen: Technogym-Gerätetraining mit Betreuung, familiengeführt seit 1996, kostenlose Parkplätze. Probetraining kostenlos buchen.',
  openGraph: {
    title: 'Fitnessstudio in Trier-Feyen mit Betreuung | Fit-Inn Trier',
    description: 'Technogym-Gerätetraining mit Betreuung, familiengeführt seit 1996. Probetraining kostenlos buchen.',
    images: ['/media/833da1bc-191f-4c62-a865-5783d332fd28.jpg'],
    locale: 'de_DE',
    type: 'website',
  },
};

const NO_BANNER = ['/start', '/app', '/app/fitinn', '/app/technogym'];
const NO_BANNER_PREFIX = ['/rezepte'];

export const viewport: Viewport = { themeColor: '#05090B', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${inter.variable} ${grotesk.variable} ${barlow.variable}`}>
      <head>
        {/* A-0451: Besucher-Messung (Umami, cookielos, ohne Speicher im Browser) – daher ohne Einwilligungs-Sperre.
            /_m/ beantwortet Traefik auf dem VPS (gemeinsamer Lader /docker/umami/tor/m.js); im Dev 404, schadet nicht.
            Eigene Ereignisse über src/lib/messung.ts. Rückweg: diese Zeile entfernen. */}
        <script defer src="/_m/m.js" data-website-id="55757dc5-6a4f-437e-81d8-e1de11c00820" />
      </head>
      <body>
        {children}
        <FunnelView />
        {/* A-0394: Lena-Website-Chat (Messenger-Look) ersetzt den Magicline-Chat-Launcher. Skript kommt same-origin über den Rewrite /lena-chat (next.config.ts, A-0391).
            Rückweg: git revert des A-0394-Commits (bringt den Magicline-Launcher zurück). */}
        <Script id="lena-chat" src="/lena-chat/lena-chat.js" data-projekt="website" strategy="lazyOnload" />
        {/* /start (Studio-QR „Apps & WLAN“) und /rezepte (Terminal-QR): bewusst ohne Cookie-Banner und Meta Pixel;
            dort nur „Cookie-Einstellungen“ im Fuß (Banner öffnet sich nicht von selbst), damit ein Widerruf überall geht */}
        <HideOn paths={NO_BANNER} prefixes={NO_BANNER_PREFIX}>
          <MetaPixel />
          <GoogleTag />
          <ConsentBanner />
        </HideOn>
        <HideOn paths={NO_BANNER} prefixes={NO_BANNER_PREFIX} only>
          <ConsentBanner passive />
        </HideOn>
      </body>
    </html>
  );
}
