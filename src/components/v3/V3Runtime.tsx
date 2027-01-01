'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getSubdomainUrl } from '../../config/subdomains';

/**
 * Client-side runtime for V3 pages:
 * - Marks `.v3-site` with `.js` for reveal animations (respecting prefers-reduced-motion)
 * - Runs IntersectionObserver on `.rv` cards/sections
 * - Wires `.dbt .said` FAQ/doubt accordion click & keyboard handlers
 * - Intercepts internal `/v3...` links inside static page HTML for smooth Next.js navigation
 * - Intercepts placeholder links (`data-v3-placeholder`) with a clear preview notice
 */
export default function V3Runtime() {
  const pathname = usePathname();
  const router = useRouter();
  const [placeholderNotice, setPlaceholderNotice] = useState<string | null>(null);

  useEffect(() => {
    const root = document.querySelector('.v3-site');
    if (!root) return;
    root.classList.add('js');

    // 1. Doubt / FAQ accordions (.dbt .said)
    const cleanups: Array<() => void> = [];
    const accordions = Array.from(root.querySelectorAll<HTMLElement>('.dbt .said'));
    accordions.forEach((b) => {
      const toggle = () => {
        const p = b.parentElement;
        if (!p) return;
        const isOpen = p.classList.toggle('open');
        b.setAttribute('aria-expanded', String(isOpen));
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      };
      b.addEventListener('click', toggle);
      b.addEventListener('keydown', onKeyDown);
      cleanups.push(() => {
        b.removeEventListener('click', toggle);
        b.removeEventListener('keydown', onKeyDown);
      });
    });

    // 2. Reveal animations (.rv -> .in)
    const calm =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const sel =
      '.belief,.rcard,.pcard,.dbt,.lg,.tc,.tool,.fcard,.moment,.beat,.versus article,.softbox,.vizbox,.pricebox,.askcall,.soonstrip,.sample-dash,.heroart,.whyt article,.own article';
    const els = Array.from(root.querySelectorAll<HTMLElement>(sel));

    let io: IntersectionObserver | null = null;
    if (!calm && 'IntersectionObserver' in window) {
      els.forEach((el, i) => {
        el.classList.add('rv');
        el.style.transitionDelay = `${(i % 3) * 70}ms`;
      });
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              io?.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -8% 0px' }
      );
      els.forEach((el) => io?.observe(el));
    } else {
      els.forEach((el) => el.classList.add('in'));
    }

    // 3. Intercept placeholder links & internal /v3 links inside page body
    const onRootClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a') as HTMLAnchorElement | null;
      if (!anchor) return;

      const placeholder = anchor.getAttribute('data-v3-placeholder');
      if (placeholder) {
        e.preventDefault();
        setPlaceholderNotice(
          `Preview placeholder link (${placeholder}) — will be connected to the final destination before launch.`
        );
        return;
      }

      if (anchor.getAttribute('data-v3-self-help-login') === 'true') {
        e.preventDefault();
        window.location.href = getSubdomainUrl('app', '/login');
        return;
      }

      const href = anchor.getAttribute('href');
      if (
        href &&
        (href === '/' || href.startsWith('/#') || href.startsWith('/v3')) &&
        !anchor.getAttribute('target')
      ) {
        e.preventDefault();
        router.push(href);
      }
    };
    root.addEventListener('click', onRootClick);

    return () => {
      cleanups.forEach((fn) => fn());
      io?.disconnect();
      root.removeEventListener('click', onRootClick);
    };
  }, [pathname, router]);

  if (!placeholderNotice) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 9999,
        maxWidth: '420px',
        background: '#171b18',
        color: '#f7f4ee',
        padding: '12px 16px',
        borderRadius: '12px',
        boxShadow: '0 10px 28px rgba(0,0,0,0.22)',
        fontSize: '0.88rem',
        lineHeight: 1.45,
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
      }}
    >
      <span>{placeholderNotice}</span>
      <button
        type="button"
        onClick={() => setPlaceholderNotice(null)}
        aria-label="Dismiss placeholder notice"
        style={{
          background: 'transparent',
          border: 'none',
          color: '#d9d3c6',
          cursor: 'pointer',
          fontSize: '1rem',
          lineHeight: 1,
          padding: '2px 4px',
        }}
      >
        ×
      </button>
    </div>
  );
}
