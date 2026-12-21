import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "Online Therapy in India from ₹799 | Ingress Within",
  description: "Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.",
  alternates: {
    canonical: "https://ingresswithin.com/v3",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Online Therapy in India from ₹799 | Ingress Within",
    description: "Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.",
    url: "https://ingresswithin.com/v3",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3HomePage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.home }} />
    </>
  );
}
