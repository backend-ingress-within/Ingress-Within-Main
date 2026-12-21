import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';

export const metadata: Metadata = {
  title: "Contact Ingress Within | Talk to Our Team",
  description: "Reach Ingress Within on WhatsApp, request a free consultation call, fill in the therapist form or email us. Online therapy in India from ₹799.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/contact",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Contact Ingress Within | Talk to Our Team",
    description: "Reach Ingress Within on WhatsApp, request a free consultation call, fill in the therapist form or email us. Online therapy in India from ₹799.",
    url: "https://ingresswithin.com/v3/contact",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3ContactPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.contact }} />
    </>
  );
}
