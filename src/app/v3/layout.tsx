import React from 'react';
import type { Metadata } from 'next';
import V3Shell from '../../components/v3/V3Shell';

export const metadata: Metadata = {
  title: {
    default: 'Online Therapy in India from ₹799 | Ingress Within',
    template: '%s',
  },
  description:
    'Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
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
  return <V3Shell>{children}</V3Shell>;
}
