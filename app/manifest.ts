import { headerColors } from '../lib/appearance';
import { installIcons } from '../lib/app-icons';
import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Daily Fuel — Nutrition & Training',
    short_name: 'Daily Fuel',
    description: 'บันทึกอาหาร น้ำหนัก และการฝึกของนิวและเบ้น',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: headerColors.light,
    theme_color: headerColors.light,
    lang: 'th',
    icons: installIcons,
  };
}
