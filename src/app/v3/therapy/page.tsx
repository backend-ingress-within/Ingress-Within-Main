import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "What Is Online Therapy Like? A Plain Guide | Ingress Within",
  description: "What to expect from online therapy: what it involves, your first session, privacy tips at home, and therapy in seven languages.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/therapy",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "What Is Online Therapy Like? A Plain Guide | Ingress Within",
    description: "What to expect from online therapy: what it involves, your first session, privacy tips at home, and therapy in seven languages.",
    url: "https://ingresswithin.com/v3/therapy",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3TherapyPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.therapy }} />
    </>
  );
}
