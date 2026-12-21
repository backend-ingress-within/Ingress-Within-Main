'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/v3/therapy', label: 'Therapy' },
  { href: '/v3/self-help', label: 'Self-Help' },
  { href: '/v3/about', label: 'About Us' },
  { href: '/v3/therapists', label: 'Our therapists' },
  { href: '/v3/contact', label: 'Contact' },
];

export default function V3Header() {
  const pathname = usePathname();

  return (
    <header className="nav">
      <div className="wrap">
        <Link className="logo v3-logo" href="/v3" aria-label="Ingress Within, home">
          <img
            className="v3-logo-mark"
            src="/v3/assets/iw-mark.png"
            width={40}
            height={40}
            alt=""
          />
          <span className="v3-logo-text">
            <span className="v3-logo-wordmark">
              Ingress <b>Within</b>
            </span>
            <span className="v3-logo-tagline">Understand. Grow. Continue</span>
          </span>
        </Link>
        <nav aria-label="Page sections">
          <ul>
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <a
          className="btn small"
          href="#v3-placeholder"
          data-v3-placeholder="https://YOUR-CALL-REQUEST-LINK"
          rel="noopener"
        >
          Book a free call
        </a>
      </div>
    </header>
  );
}
