'use client';

import React, { useEffect, useState } from 'react';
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="nav">
      <div className="wrap">
        <Link className="logo" href="/v3" aria-label="Ingress Within, home">
          <img
            src="/v3/assets/iw-mark.png"
            width={36}
            height={36}
            alt=""
          />
          <span>
            Ingress <b>Within</b>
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

        <div className="nav-right">
          <div className="nav-actions">
            <a
              className="btn plum small"
              href="https://app.ingresswithin.com/login"
              aria-label="Self Help Login"
              data-v3-self-help-login="true"
            >
              Self Help Login
            </a>
            <a
              className="btn small"
              href="#v3-placeholder"
              data-v3-placeholder="https://YOUR-CALL-REQUEST-LINK"
              rel="noopener"
            >
              Book a free call
            </a>
          </div>

          <button
            type="button"
            className="nav-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="v3-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              {menuOpen ? (
                <>
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </>
              ) : (
                <>
                  <path d="M4 7h16" />
                  <path d="M4 12h16" />
                  <path d="M4 17h16" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="v3-mobile-menu" className="v3-mobile-menu">
          <div className="wrap v3-mobile-menu-inner">
            <ul className="v3-mobile-links">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMenuOpen(false)}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="v3-mobile-actions">
              <a
                className="btn plum small"
                href="https://app.ingresswithin.com/login"
                aria-label="Self Help Login"
                data-v3-self-help-login="true"
                onClick={() => setMenuOpen(false)}
              >
                Self Help Login
              </a>
              <a
                className="btn small"
                href="#v3-placeholder"
                data-v3-placeholder="https://YOUR-CALL-REQUEST-LINK"
                rel="noopener"
                onClick={() => setMenuOpen(false)}
              >
                Book a free call
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
