import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { generatePageMetadata } from '../../lib/seo/metadata';
import { getSubdomain } from '../../config/subdomains';
import AppClient from './AppClient';
import V3Shell from '../../components/v3/V3Shell';
import { V3_PAGES_HTML } from '../../components/v3/data/v3PagesHtml';

const KNOWN_PUBLIC_ROUTES = new Set([
  '',
  'feedback',
  'login',
  'signup',
  'auth',
  'auth/login',
  'auth/signup',
  'user/login',
  'user/auth',
  'user/signup',
  'therapist',
  'therapist/auth',
  'therapist/login',
  'therapist/onboarding',
  'therapist/application',
  'therapist/clients',
  'therapist/calendar',
  'therapist/sessions',
  'therapist/earnings',
  'therapist/profile',
  'solution',
  'what-it-is',
  'how',
  'how-it-works',
  'about',
  'pricing',
  'faq',
  'start',
  'contact',
  'ai',
  'ai-data',
  'evidence',
  'policies',
  'crisis',
  'guided-journaling',
  'self-reflection',
  'emotional-patterns',
  'self-awareness',
  'journaling-prompts-for-self-discovery',
  'how-to-start-journaling',
  'how-to-practice-self-reflection',
  'privacy-policy',
  'privacy',
  'terms',
  'terms-of-service',
  'v2',
  'v2/what-it-is',
  'v2/how-it-works',
  'v2/about',
  'v2/pricing',
  'v2/faq',
  'v2/contact',
  'v2/ai-data',
  'v2/guided-journaling',
  'v2/self-reflection',
  'v2/emotional-patterns',
  'v2/self-awareness',
  'v2/journaling-prompts-for-self-discovery',
  'v2/how-to-start-journaling',
  'v2/how-to-practice-self-reflection',
  'razorpay-verification',
]);

function isKnownRoute(rawPath) {
  if (!rawPath || KNOWN_PUBLIC_ROUTES.has(rawPath)) return true;
  if (rawPath.startsWith('v2')) return true;

  if (
    rawPath === 'auth' ||
    rawPath === 'login' ||
    rawPath === 'signup' ||
    rawPath === 'auth/login' ||
    rawPath === 'auth/signup' ||
    rawPath === 'user/login' ||
    rawPath === 'user/auth' ||
    rawPath === 'user/signup'
  ) {
    return true;
  }

  if (
    rawPath.startsWith('onboarding') ||
    rawPath.startsWith('therapy') ||
    rawPath.startsWith('dashboard') ||
    rawPath.startsWith('settings') ||
    rawPath.startsWith('write') ||
    rawPath.startsWith('reports') ||
    rawPath.startsWith('patterns') ||
    rawPath.startsWith('vocab') ||
    rawPath.startsWith('knowledge') ||
    rawPath.startsWith('kb') ||
    rawPath.startsWith('interventions') ||
    rawPath.startsWith('modules') ||
    rawPath.startsWith('exercise') ||
    rawPath.startsWith('exercises') ||
    rawPath.startsWith('assessment') ||
    rawPath.startsWith('support') ||
    rawPath.startsWith('session') ||
    rawPath.startsWith('threads') ||
    rawPath.startsWith('thread') ||
    rawPath.startsWith('entry') ||
    rawPath.startsWith('test') ||
    rawPath.startsWith('admin') ||
    rawPath.startsWith('therapist')
  ) {
    return true;
  }

  return false;
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const slug = resolvedParams?.slug;
  const rawPath = Array.isArray(slug)
    ? slug.join('/').toLowerCase()
    : (typeof slug === 'string' ? slug.toLowerCase() : '');

  try {
    const headerList = await headers();
    const host = headerList.get('host') || headerList.get('x-forwarded-host') || '';
    const sub = getSubdomain(host);

    if (sub === 'app' && (!rawPath || rawPath === 'dashboard')) {
      return {
        title: 'Dashboard | Ingress Within',
        description: 'Your continuous self-help practice, journal entries, and longitudinal patterns.',
      };
    }
    if (sub === 'therapy' && (!rawPath || rawPath === 'therapy')) {
      return {
        title: 'Clinical Therapy Care | Ingress Within',
        description: 'Connect with verified clinical psychologists and psychotherapists.',
      };
    }
    if (sub === 'therapist' && (!rawPath || rawPath === 'therapist')) {
      return {
        title: 'Practitioner Workspace | Ingress Within Clinicians',
        description: 'Clinical practitioner workspace, client records, and appointment management.',
      };
    }
  } catch {}

  if (!isKnownRoute(rawPath)) {
    return {
      title: 'Page Not Found | Ingress Within',
      robots: { index: false, follow: false },
    };
  }

  if (!rawPath) {
    return {
      title: 'Online Therapy in India from ₹799 | Ingress Within',
      description:
        'Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.',
      alternates: {
        canonical: 'https://ingresswithin.com/',
      },
      robots: {
        index: true,
        follow: true,
      },
      openGraph: {
        title: 'Online Therapy in India from ₹799 | Ingress Within',
        description:
          'Share your concerns and get three therapist matches, or book a free consultation call and let our team match you. Video therapy from ₹799 in 7 languages.',
        url: 'https://ingresswithin.com/',
        type: 'website',
        images: [{ url: '/v3/assets/og-image.png' }],
      },
    };
  }

  return generatePageMetadata({ slug });
}

export function generateStaticParams() {
  return [
    { slug: [] },
    { slug: ['feedback'] },
    { slug: ['auth'] },
    { slug: ['login'] },
    { slug: ['signup'] },
    { slug: ['auth', 'login'] },
    { slug: ['auth', 'signup'] },
    { slug: ['user', 'login'] },
    { slug: ['user', 'auth'] },
    { slug: ['user', 'signup'] },
    { slug: ['therapy'] },
    { slug: ['therapist'] },
    { slug: ['therapist', 'auth'] },
    { slug: ['therapist', 'login'] },
    { slug: ['therapist', 'onboarding'] },
    { slug: ['therapist', 'application'] },
    { slug: ['therapist', 'clients'] },
    { slug: ['therapist', 'calendar'] },
    { slug: ['therapist', 'sessions'] },
    { slug: ['therapist', 'earnings'] },
    { slug: ['therapist', 'profile'] },
    { slug: ['admin'] },
    { slug: ['admin', 'login'] },
    { slug: ['admin', 'overview'] },
    { slug: ['admin', 'users'] },
    { slug: ['admin', 'therapists'] },
    { slug: ['admin', 'applications'] },
    { slug: ['admin', 'clients'] },
    { slug: ['admin', 'sessions'] },
    { slug: ['admin', 'payments'] },
    { slug: ['admin', 'payouts'] },
    { slug: ['admin', 'api-usage'] },
    { slug: ['admin', 'health'] },
    { slug: ['admin', 'webhooks'] },
    { slug: ['admin', 'emails'] },
    { slug: ['admin', 'feedback'] },
    { slug: ['admin', 'audit-logs'] },
    { slug: ['admin', 'security'] },
    { slug: ['admin', 'leads'] },
    { slug: ['admin', 'therapy-relationships'] },
    { slug: ['admin', 'matching-reviews'] },
    { slug: ['admin', 'manual-matching-reviews'] },
    { slug: ['admin', 'therapist-overview'] },
    { slug: ['admin', 'acuity-clearance'] },
    { slug: ['admin', 'complimentary-access'] },
    { slug: ['what-it-is'] },
    { slug: ['how-it-works'] },
    { slug: ['about'] },
    { slug: ['pricing'] },
    { slug: ['faq'] },
    { slug: ['contact'] },
    { slug: ['ai-data'] },
    { slug: ['guided-journaling'] },
    { slug: ['self-reflection'] },
    { slug: ['emotional-patterns'] },
    { slug: ['self-awareness'] },
    { slug: ['journaling-prompts-for-self-discovery'] },
    { slug: ['how-to-start-journaling'] },
    { slug: ['how-to-practice-self-reflection'] },
    { slug: ['privacy-policy'] },
    { slug: ['privacy'] },
    { slug: ['terms'] },
    { slug: ['terms-of-service'] },
    { slug: ['v2'] },
    { slug: ['v2', 'what-it-is'] },
    { slug: ['v2', 'how-it-works'] },
    { slug: ['v2', 'about'] },
    { slug: ['v2', 'pricing'] },
    { slug: ['v2', 'faq'] },
    { slug: ['v2', 'contact'] },
    { slug: ['v2', 'ai-data'] },
    { slug: ['v2', 'guided-journaling'] },
    { slug: ['v2', 'self-reflection'] },
    { slug: ['v2', 'emotional-patterns'] },
    { slug: ['v2', 'self-awareness'] },
    { slug: ['v2', 'journaling-prompts-for-self-discovery'] },
    { slug: ['v2', 'how-to-start-journaling'] },
    { slug: ['v2', 'how-to-practice-self-reflection'] },
  ];
}

export default async function CatchAllPage({ params }) {
  const resolvedParams = await params;
  const slug = resolvedParams?.slug;
  const rawPath = Array.isArray(slug)
    ? slug.join('/').toLowerCase()
    : (typeof slug === 'string' ? slug.toLowerCase() : '');

  if (!isKnownRoute(rawPath)) {
    notFound();
  }

  let initialRoute = 'home';

  try {
    const headerList = await headers();
    const host = headerList.get('host') || headerList.get('x-forwarded-host') || '';
    const sub = getSubdomain(host);

    if (sub === 'app' && (!rawPath || rawPath === 'dashboard')) {
      initialRoute = 'dashboard';
    } else if (sub === 'therapy' && (!rawPath || rawPath === 'therapy')) {
      initialRoute = 'therapy';
    } else if (sub === 'therapist' && (!rawPath || rawPath === 'therapist')) {
      initialRoute = 'therapist';
    }
  } catch {}

  if (initialRoute === 'home') {
    if (rawPath === 'what-it-is') initialRoute = 'what-it-is';
    else if (rawPath === 'guided-journaling') initialRoute = 'guided-journaling';
    else if (rawPath === 'self-reflection') initialRoute = 'self-reflection';
    else if (rawPath === 'emotional-patterns') initialRoute = 'emotional-patterns';
    else if (rawPath === 'self-awareness') initialRoute = 'self-awareness';
    else if (rawPath === 'journaling-prompts-for-self-discovery') initialRoute = 'journaling-prompts-for-self-discovery';
    else if (rawPath === 'how-to-start-journaling') initialRoute = 'how-to-start-journaling';
    else if (rawPath === 'how-to-practice-self-reflection') initialRoute = 'how-to-practice-self-reflection';
    else if (rawPath === 'how-it-works') initialRoute = 'how-it-works';
    else if (rawPath === 'about') initialRoute = 'about';
    else if (rawPath === 'pricing') initialRoute = 'pricing';
    else if (rawPath === 'faq') initialRoute = 'faq';
    else if (rawPath === 'contact') initialRoute = 'contact';
    else if (rawPath === 'ai-data') initialRoute = 'ai-data';
    else if (rawPath === 'therapy') initialRoute = 'therapy';
    else if (
      rawPath === 'auth' ||
      rawPath === 'login' ||
      rawPath === 'signup' ||
      rawPath === 'auth/login' ||
      rawPath === 'auth/signup' ||
      rawPath === 'user/login' ||
      rawPath === 'user/auth' ||
      rawPath === 'user/signup'
    ) initialRoute = 'auth';
    else if (rawPath === 'therapist' || rawPath.startsWith('therapist/')) initialRoute = rawPath;
    else if (rawPath === 'admin' || (rawPath.startsWith('admin/') && !rawPath.startsWith('admin/psychoeducation-lab'))) initialRoute = rawPath;
    else if (rawPath === 'v2') initialRoute = 'v2-home';
    else if (rawPath.startsWith('v2/')) initialRoute = `v2-${rawPath.slice(3)}`;
    else if (rawPath) initialRoute = rawPath;
  }

  if (initialRoute === 'home') {
    return (
      <V3Shell>
        <div dangerouslySetInnerHTML={{ __html: V3_PAGES_HTML.home }} />
      </V3Shell>
    );
  }

  return <AppClient initialRoute={initialRoute} />;
}
