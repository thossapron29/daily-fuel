import './style.css';
import './layout-spacing.css';
import './nutrition-analysis.css';
import './household-dashboard.css';
import './training.css';
import './mobile-shell.css';
import './ai-usage.css';
import './appearance.css';
import './settings.css';
import './personal-pages.css';
import { AppearanceProvider } from './appearance';
import { headerColors, initialAppearance } from '../lib/appearance';
import { brandIcon, tabIcon, touchIcon } from '../lib/app-icons';
import PwaRegistration from './pwa-registration';
export const metadata = {
  title: 'Daily Fuel — Nutrition & Training',
  description: 'บันทึกอาหาร น้ำหนัก และการฝึกของนิวและเบ้น',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Daily Fuel', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: tabIcon, type: 'image/png', sizes: '32x32' },
      { url: brandIcon, type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: [{ url: touchIcon, type: 'image/png', sizes: '180x180' }],
  },
};
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content={headerColors.light} suppressHydrationWarning/>
        <script dangerouslySetInnerHTML={{ __html: initialAppearance }}/>
      </head>
      <body>
        <PwaRegistration />
        <AppearanceProvider>{children}</AppearanceProvider>
      </body>
    </html>
  );
}
