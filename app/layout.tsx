import './style.css';
import './layout-spacing.css';
import './nutrition-analysis.css';
import './household-dashboard.css';
import './training.css';
import './mobile-shell.css';
import './ai-usage.css';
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
  themeColor: '#FFF0BC',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <PwaRegistration />
        {children}
      </body>
    </html>
  );
}
