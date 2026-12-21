import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "Terms of Use | Ingress Within",
  description: "The terms for using Ingress Within: what is free, how fees and platform charges work, and what to expect from our service.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/terms",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Terms of Use | Ingress Within",
    description: "The terms for using Ingress Within: what is free, how fees and platform charges work, and what to expect from our service.",
    url: "https://ingresswithin.com/v3/terms",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3TermsPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.terms }} />
    </>
  );
}
