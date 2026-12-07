import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'HERO SCHOOL MANAGER', description: 'School administration portal for Hero of Knowledge School', manifest: '/manifest.webmanifest' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
