import React from 'react';
import Link from 'next/link';

export default function V3Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="fgrid">
          <div className="fbrand">
            <Link className="logo v3-footer-logo" href="/v3" aria-label="Ingress Within, home">
              <img src="/v3/assets/iw-mark.png" width={46} height={46} alt="" />
              <span className="v3-footer-logo-text">
                <span className="v3-footer-logo-wordmark">
                  Ingress <b>Within</b>
                </span>
                <span className="v3-footer-logo-tagline">Understand. Grow. Continue</span>
              </span>
            </Link>
            <p>Therapy, self-help and tools to understand your patterns, at your own pace.</p>
          </div>
          <div>
            <h2>Explore</h2>
            <ul>
              <li>
                <Link href="/v3/therapy">Therapy</Link>
              </li>
              <li>
                <Link href="/v3/self-help">Self-Help</Link>
              </li>
              <li>
                <Link href="/v3/about">About Us</Link>
              </li>
              <li>
                <Link href="/v3/therapists">Find a therapist</Link>
              </li>
              <li>
                <Link href="/v3#faq">FAQ</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Contact</h2>
            <ul>
              <li>
                <Link href="/v3/contact">Contact us</Link>
              </li>
              <li>
                <Link href="/v3/privacy">Privacy policy</Link>
              </li>
              <li>
                <Link href="/v3/terms">Terms of use</Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="fine">
          Online therapy is not a substitute for emergency care. If you or someone else is in immediate danger, call your local emergency number. In India, Tele-MANAS: 14416. © 2026 Ingress Within.
        </p>
      </div>
    </footer>
  );
}
