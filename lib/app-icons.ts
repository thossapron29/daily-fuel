// Bump when the artwork changes so browsers and installed apps can fetch new icons.
const version = '3';
const url = (file: string) => `/icons/${file}?v=${version}`;

export const brandIcon = url('daily-fuel.svg');
export const tabIcon = url('favicon-32.png');
export const touchIcon = url('apple-touch-icon.png');
export const installIcons = [
  { src: url('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' as const },
  { src: url('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' as const },
  {
    src: url('icon-maskable-512.png'),
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable' as const,
  },
];
