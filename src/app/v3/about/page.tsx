import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "About Ingress Within | Our Philosophy and Research",
  description: "Why Ingress Within exists: measurement-based care, the right therapist for your current concern, and the research behind how we work.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/about",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "About Ingress Within | Our Philosophy and Research",
    description: "Why Ingress Within exists: measurement-based care, the right therapist for your current concern, and the research behind how we work.",
    url: "https://ingresswithin.com/v3/about",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3AboutPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.about }} />
    </>
  );
}
