'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { V3PublicTherapistDTO } from '../../lib/v3/v3TherapistTypes';

interface V3TherapistProfileModalProps {
  therapist: V3PublicTherapistDTO | null;
  onClose: () => void;
  restoreFocusTo?: HTMLElement | null;
  isPreview?: boolean;
}

const FALLBACK_PORTRAIT =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#BFCAD7"/><circle cx="200" cy="155" r="56" fill="#795663" opacity="0.35"/><path d="M105 335c12-62 56-96 95-96s83 34 95 96" fill="#795663" opacity="0.35"/></svg>`
  );

/**
 * Shared V3 Therapist Profile Modal.
 * Used identically on `/v3/therapists` and in Admin Website Management Preview.
 */
export default function V3TherapistProfileModal({
  therapist,
  onClose,
  restoreFocusTo,
  isPreview = false,
}: V3TherapistProfileModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!therapist) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move initial focus into the dialog close button for keyboard accessibility
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (restoreFocusTo && typeof restoreFocusTo.focus === 'function') {
        restoreFocusTo.focus();
      }
    };
  }, [therapist, onClose, restoreFocusTo]);

  if (!therapist) return null;

  const bioParagraphs = therapist.professionalBio
    ? therapist.professionalBio
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return (
    <div
      className="v3-site v3-tmodal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`v3-tmodal-title-${therapist.id}`}
        className="tmodal v3-tmodal-dialog"
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="x"
          aria-label="Close therapist profile"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '14px',
            right: '16px',
            zIndex: 5,
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            border: 0,
            background: '#795663',
            color: '#F6F1EA',
            fontSize: '1.4rem',
            cursor: 'pointer',
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          &times;
        </button>

        <div className="inner v3-tmodal-inner">
          <div className="v3-tmodal-media">
            <div
              className="photo r45 tp"
              role="img"
              aria-label={`Photo of ${therapist.displayName}`}
              style={{
                width: '100%',
                aspectRatio: '4 / 5',
                borderRadius: '18px',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundColor: '#BFCAD7',
                backgroundImage: `url("${therapist.photoUrl || FALLBACK_PORTRAIT}"), url("${FALLBACK_PORTRAIT}")`,
              }}
            />
            {therapist.publicSessionFee !== null && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  background: '#FDFBF8',
                  border: '1px solid rgba(40, 61, 56, 0.12)',
                }}
              >
                <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: '#795663', fontWeight: 700 }}>
                  Session fee
                </div>
                <div style={{ fontSize: '1.2rem', fontFamily: 'Georgia, serif', marginTop: '2px', color: '#283D38' }}>
                  &#8377;{therapist.publicSessionFee.toLocaleString('en-IN')}
                </div>
              </div>
            )}
          </div>

          <div className="info v3-tmodal-info">
            {isPreview && (
              <span
                style={{
                  display: 'inline-block',
                  marginBottom: '8px',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  background: '#D9BCAF',
                  color: '#283D38',
                }}
              >
                Admin Preview
              </span>
            )}

            <h3
              id={`v3-tmodal-title-${therapist.id}`}
              style={{ fontFamily: 'Georgia, serif', fontWeight: 400, fontSize: '1.65rem', margin: 0 }}
            >
              {therapist.displayName}
            </h3>

            {therapist.designation && (
              <p className="cred" style={{ color: '#795663', margin: '4px 0 10px', fontWeight: 600 }}>
                {therapist.designation}
              </p>
            )}

            {therapist.shortIntro && (
              <p style={{ margin: '8px 0 12px', fontSize: '0.98rem', lineHeight: 1.5 }}>
                {therapist.shortIntro}
              </p>
            )}

            {therapist.qualifications.length > 0 && (
              <div style={{ margin: '10px 0' }}>
                <strong style={{ fontSize: '0.9rem' }}>Qualifications</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: '18px', fontSize: '0.92rem' }}>
                  {therapist.qualifications.map((q, idx) => (
                    <li key={`${q.title}-${idx}`} style={{ marginBottom: '2px' }}>
                      {q.title}
                      {q.institution ? ` — ${q.institution}` : ''}
                      {q.registrationNumber ? ` (Reg: ${q.registrationNumber})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(therapist.approachDescription || therapist.therapeuticApproaches.length > 0) && (
              <div style={{ margin: '12px 0' }}>
                <strong style={{ fontSize: '0.9rem' }}>Approach</strong>
                {therapist.therapeuticApproaches.length > 0 && (
                  <p style={{ margin: '4px 0', fontSize: '0.92rem', color: '#283D38' }}>
                    {therapist.therapeuticApproaches.join(' · ')}
                  </p>
                )}
                {therapist.approachDescription && (
                  <p style={{ margin: '4px 0', fontSize: '0.92rem', lineHeight: 1.5 }}>
                    {therapist.approachDescription}
                  </p>
                )}
              </div>
            )}

            {therapist.specialisations.length > 0 && (
              <div style={{ margin: '12px 0' }}>
                <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '6px' }}>
                  Areas of focus
                </strong>
                <ul className="chips" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {therapist.specialisations.map((spec) => (
                    <li
                      key={spec}
                      style={{
                        background: '#BFCAD7',
                        borderRadius: '999px',
                        padding: '4px 12px',
                        fontSize: '0.84rem',
                      }}
                    >
                      {spec}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {therapist.languages.length > 0 && (
              <p style={{ margin: '10px 0', fontSize: '0.92rem' }}>
                <strong>Languages:</strong> {therapist.languages.join(', ')}
              </p>
            )}

            {(therapist.yearsExperience !== null || therapist.completedSessionsCount !== null) && (
              <p style={{ margin: '8px 0', fontSize: '0.92rem' }}>
                {therapist.yearsExperience !== null && (
                  <>
                    <strong>{therapist.yearsExperience}+</strong> years experience
                  </>
                )}
                {therapist.yearsExperience !== null && therapist.completedSessionsCount !== null && ' · '}
                {therapist.completedSessionsCount !== null && (
                  <>
                    <strong>{therapist.completedSessionsCount.toLocaleString('en-IN')}</strong> sessions completed
                  </>
                )}
              </p>
            )}

            {therapist.professionalHighlights.length > 0 && (
              <ul style={{ margin: '8px 0', paddingLeft: '18px', fontSize: '0.9rem' }}>
                {therapist.professionalHighlights.map((h, i) => (
                  <li key={`${h}-${i}`}>{h}</li>
                ))}
              </ul>
            )}

            {bioParagraphs.length > 0 && (
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(40, 61, 56, 0.12)' }}>
                <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '6px' }}>
                  About {therapist.displayName}
                </strong>
                {bioParagraphs.map((para, idx) => (
                  <p key={idx} style={{ margin: '0 0 8px', fontSize: '0.92rem', lineHeight: 1.55 }}>
                    {para}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="v3-tmodal-footer">
          {isPreview ? (
            <button type="button" className="btn" disabled style={{ opacity: 0.7, cursor: 'default' }}>
              See if they are your fit
            </button>
          ) : (
            <Link href={therapist.fitUrl} className="btn">
              See if they are your fit
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
