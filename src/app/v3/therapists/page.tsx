import React from 'react';
import type { Metadata } from 'next';
import { V3_PAGES_HTML } from '../../../components/v3/data/v3PagesHtml';
import V3TherapistsCatalog from '../../../components/v3/V3TherapistsCatalog';
import { V3TherapistProfileService } from '../../../lib/v3/v3TherapistProfileService';

export const dynamic = 'force-dynamic';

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

export default async function V3TherapistsPage() {
  const initialData = await V3TherapistProfileService.listPublicTherapists({
    page: 1,
    limit: 6,
  });

  const rawHtml = V3_PAGES_HTML.therapists;
  const browseStart = rawHtml.indexOf('<section class="band" id="browse"');
  const processStart = rawHtml.indexOf('<section class="band" id="process"');

  const topHtml =
    browseStart > -1 ? rawHtml.slice(0, browseStart) : '<main id="main">';
  const bottomHtml =
    processStart > -1 ? rawHtml.slice(processStart) : '</main>';

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: topHtml }} />
      <V3TherapistsCatalog initialData={initialData} />
      <div dangerouslySetInnerHTML={{ __html: bottomHtml }} />
    </>
  );
}
