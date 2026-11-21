import type { MetadataRoute } from 'next';

/** Makes the gate POS installable. Its scope is /pos, so the app opens straight to the till. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Raveable POS',
    short_name: 'Raveable POS',
    description: 'Sell tickets at the gate, online or offline.',
    start_url: '/pos',
    scope: '/pos',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0a0a0a',
    icons: [
      { src: '/icons/pos-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/pos-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/pos-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
