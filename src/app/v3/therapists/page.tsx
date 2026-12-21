import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';
import V3TherapistsInteractive from '../../../components/v3/V3TherapistsInteractive';

export const metadata: Metadata = {
  title: "Our Therapists and How We Choose Them | Ingress Within",
  description: "How Ingress Within vets therapists, and why: intro call, written assignments, panel, credential review, supervisor reference and ongoing supervision. Browse therapists in 7 Indian languages.",
  alternates: {
    canonical: "https://ingresswithin.com/v3/therapists",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Our Therapists and How We Choose Them | Ingress Within",
    description: "How Ingress Within vets therapists, and why: intro call, written assignments, panel, credential review, supervisor reference and ongoing supervision. Browse therapists in 7 Indian languages.",
    url: "https://ingresswithin.com/v3/therapists",
    type: 'website',
    images: [{ url: '/v3/assets/og-image.png' }],
  },
};

export default function V3TherapistsPage() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.therapists }} />
      <V3TherapistsInteractive />
    </>
  );
}
