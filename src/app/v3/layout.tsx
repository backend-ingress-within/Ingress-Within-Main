import React from 'react';
import { Hanken_Grotesk, Newsreader, IBM_Plex_Mono } from 'next/font/google';
import type { Metadata } from 'next';
import '../../styles/v3/v3.css';
import V3Header from '../../components/v3/V3Header';
import V3Footer from '../../components/v3/V3Footer';
import V3Runtime from '../../components/v3/V3Runtime';

const hankenGrotesk = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-v3-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-v3-serif',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-v3-mono',
  display: 'swap',
});

/**
 * Preview-stage metadata for V3.
 * Indexing is disabled (`noindex, nofollow`) while V3 is reviewed in parallel with `/`.
 * When approving V3 for production cutover, update `robots` to `{ index: true, follow: true }`.
 */
export const metadata: Metadata = {
  title: {
    default: 'Online Therapy in India from ₹799 | Ingress Within',
    template: '%s',
  },
  description:
    'Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.',
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
  icons: {
    icon: [
      { url: '/v3/assets/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/v3/assets/favicon-48.png', sizes: '48x48', type: 'image/png' },
    ],
    apple: [{ url: '/v3/assets/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'Ingress Within',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3Layout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`v3-site ${hankenGrotesk.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}
      id="top"
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <V3Header />
      {children}
      <V3Footer />
      <V3Runtime />
    </div>
  );
}
