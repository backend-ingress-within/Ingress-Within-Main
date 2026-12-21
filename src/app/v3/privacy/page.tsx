import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "Privacy Policy | Ingress Within",
  description: "How Ingress Within collects, uses and protects your information, and the choices you have over your data.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/privacy",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Privacy Policy | Ingress Within",
    description: "How Ingress Within collects, uses and protects your information, and the choices you have over your data.",
    url: "https://ingresswithin.com/v3/privacy",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3PrivacyPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.privacy }} />
    </>
  );
}
