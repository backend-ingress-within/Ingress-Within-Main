import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "Guided Journaling for Self-Reflection | Ingress Within",
  description: "A private guided journal made for India: a few minutes a day, a weekly report, exercises and short modules. 7-day free trial, then ₹499 a month.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/self-help",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Guided Journaling for Self-Reflection | Ingress Within",
    description: "A private guided journal made for India: a few minutes a day, a weekly report, exercises and short modules. 7-day free trial, then ₹499 a month.",
    url: "https://ingresswithin.com/v3/self-help",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3SelfHelpPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.selfHelp }} />
    </>
  );
}
