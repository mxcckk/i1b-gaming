import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';

export const metadata: Metadata = {
  description: 'Komunita, vlastní projekty a herní večery.',
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#5e5ce6',
  width: 'device-width',
  initialScale: 1,
};

const themeInit = `(function(){try{var r=document.documentElement;function g(k){try{return localStorage.getItem(k)}catch(e){return null}}var m=g('theme')||'light';var d=m==='dark'||(m==='auto'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);r.setAttribute('data-theme',d?'dark':'light');var p=g('palette')||'default';if(['neon','blurple','sunset','emerald'].indexOf(p)!==-1)r.setAttribute('data-palette',p);var z=parseInt(g('zoom'),10);if([90,100,110,120].indexOf(z)===-1)z=100;r.style.setProperty('--zoom',String(z/100));if(g('compact')==='on')r.classList.add('compact');if(g('anim')!=='off')r.classList.add('anim-on');r.setAttribute('lang',g('lang')==='en'?'en':'cs')}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') || undefined;

  return (
    <html lang="cs" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
