import React from 'react';
import { Hanken_Grotesk, Newsreader, IBM_Plex_Mono } from 'next/font/google';
import '../../styles/v3/v3.css';
import V3Header from './V3Header';
import V3Footer from './V3Footer';
import V3Runtime from './V3Runtime';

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

export default function V3Shell({ children }: { children: React.ReactNode }) {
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
