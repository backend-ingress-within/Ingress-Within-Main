'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  V3PublicListingResponse,
  V3PublicTherapistDTO,
} from '../../lib/v3/v3TherapistTypes';
import V3TherapistProfileModal from './V3TherapistProfileModal';

interface V3TherapistsCatalogProps {
  initialData: V3PublicListingResponse;
}

const FALLBACK_CARD_PHOTO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#BFCAD7"/><circle cx="200" cy="155" r="56" fill="#795663" opacity="0.35"/><path d="M105 335c12-62 56-96 95-96s83 34 95 96" fill="#795663" opacity="0.35"/></svg>`
  );

export default function V3TherapistsCatalog({ initialData }: V3TherapistsCatalogProps) {
  const [therapists, setTherapists] = useState<V3PublicTherapistDTO[]>(initialData.therapists);
  const [totalCount, setTotalCount] = useState<number>(initialData.totalCount);
  const [filteredCount, setFilteredCount] = useState<number>(initialData.filteredCount);
  const [page, setPage] = useState<number>(initialData.page);
  const [hasMore, setHasMore] = useState<boolean>(initialData.hasMore);
  const [filterOptions, setFilterOptions] = useState(initialData.filterOptions);

  const [concern, setConcern] = useState<string>('');
  const [gender, setGender] = useState<string>('');
  const [language, setLanguage] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTherapist, setActiveTherapist] = useState<V3PublicTherapistDTO | null>(null);
  const triggerBtnRef = useRef<HTMLElement | null>(null);
  const isFirstRender = useRef(true);

  const fetchTherapists = useCallback(
    async (params: {
      nextPage: number;
      append: boolean;
      concernVal: string;
      genderVal: string;
      languageVal: string;
      searchVal: string;
    }) => {
      if (params.append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg(null);

      try {
        const qs = new URLSearchParams({
          page: String(params.nextPage),
          limit: String(initialData.limit || 5),
        });
        if (params.concernVal) qs.set('concern', params.concernVal);
        if (params.genderVal) qs.set('gender', params.genderVal);
        if (params.languageVal) qs.set('language', params.languageVal);
        if (params.searchVal.trim()) qs.set('search', params.searchVal.trim());

        const res = await fetch(`/api/v3/therapists?${qs.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data?.error?.message || 'Unable to load therapists.');
        }

        setTherapists((prev) => {
          if (!params.append) return data.therapists || [];
          const seen = new Set(prev.map((t) => t.id));
          const merged = [...prev];
          for (const item of data.therapists || []) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              merged.push(item);
            }
          }
          return merged;
        });

        setTotalCount(data.totalCount ?? 0);
        setFilteredCount(data.filteredCount ?? 0);
        setPage(data.page ?? params.nextPage);
        setHasMore(Boolean(data.hasMore));
        if (data.filterOptions) {
          setFilterOptions(data.filterOptions);
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load therapists right now.');
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [initialData.limit]
  );

  // Refetch when filters or search change (skipping initial SSR mount)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      fetchTherapists({
        nextPage: 1,
        append: false,
        concernVal: concern,
        genderVal: gender,
        languageVal: language,
        searchVal: search,
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [concern, gender, language, search, fetchTherapists]);

  const handleClear = () => {
    setConcern('');
    setGender('');
    setLanguage('');
    setSearch('');
  };

  const handleSeeMore = () => {
    if (isLoadingMore || !hasMore) return;
    fetchTherapists({
      nextPage: page + 1,
      append: true,
      concernVal: concern,
      genderVal: gender,
      languageVal: language,
      searchVal: search,
    });
  };

  const quickChips = filterOptions.concerns.slice(0, 6);
  const isFiltered = Boolean(concern || gender || language || search.trim());

  return (
    <section className="band" id="browse" style={{ background: '#F6F1EA' }} aria-labelledby="browse-title">
      <div className="wrap">
        <h2 id="browse-title" className="blocktitle" style={{ textAlign: 'center' }}>
          Meet our therapists
        </h2>
        <p className="lead" style={{ textAlign: 'center' }}>
          Tap a photo to see qualification, registration, approach and languages.
        </p>

        {quickChips.length > 0 && (
          <div className="chipsrow" aria-label="Quick pick">
            {quickChips.map((chip) => {
              const isOn = concern === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  className={`qchip${isOn ? ' on' : ''}`}
                  aria-pressed={isOn}
                  onClick={() => setConcern(isOn ? '' : chip)}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        )}

        <form
          className="filters"
          id="filters"
          role="search"
          aria-label="Filter therapists"
          onSubmit={(e) => e.preventDefault()}
        >
          <label>
            What is on your mind?
            <select
              id="f-concern"
              value={concern}
              onChange={(e) => setConcern(e.target.value)}
            >
              <option value="">All concerns</option>
              {filterOptions.concerns.map((cOpt) => (
                <option key={cOpt} value={cOpt}>
                  {cOpt}
                </option>
              ))}
            </select>
          </label>

          <label>
            Therapist
            <select
              id="f-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="">Any</option>
              {filterOptions.genders.map((gOpt) => (
                <option key={gOpt} value={gOpt}>
                  {gOpt}
                </option>
              ))}
            </select>
          </label>

          <label>
            Language
            <select
              id="f-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="">All languages</option>
              {filterOptions.languages.map((lOpt) => (
                <option key={lOpt} value={lOpt}>
                  {lOpt}
                </option>
              ))}
            </select>
          </label>

          <label>
            Search by name
            <input
              id="f-name"
              type="search"
              placeholder="Type a name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn line small"
            id="f-clear"
            onClick={handleClear}
          >
            Clear
          </button>
        </form>

        <p className="count" id="count" aria-live="polite">
          {isLoading
            ? 'Updating therapists...'
            : isFiltered
              ? `Showing ${therapists.length} of ${filteredCount} matching therapists (${totalCount} total)`
              : `Showing ${therapists.length} of ${totalCount} therapists`}
        </p>

        {errorMsg && (
          <p className="empty" role="alert" style={{ color: '#795663', marginBottom: '12px' }}>
            {errorMsg}
          </p>
        )}

        <div className="tgrid" id="list">
          {therapists.map((therapist) => (
            <button
              key={therapist.id}
              type="button"
              className="tc"
              aria-haspopup="dialog"
              onClick={(e) => {
                triggerBtnRef.current = e.currentTarget;
                setActiveTherapist(therapist);
              }}
            >
              <div
                className="photo r45 tp"
                role="img"
                aria-label={`Photo of ${therapist.displayName}`}
                style={{
                  backgroundImage: `url("${therapist.photoUrl || FALLBACK_CARD_PHOTO}"), url("${FALLBACK_CARD_PHOTO}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
              <h3>{therapist.displayName}</h3>
              {therapist.designation && (
                <span
                  style={{
                    display: 'block',
                    fontSize: '0.8rem',
                    color: '#283D38',
                    opacity: 0.8,
                    marginTop: '3px',
                  }}
                >
                  {therapist.designation}
                </span>
              )}
              <span className="view">View profile</span>
            </button>
          ))}
        </div>

        {!isLoading && therapists.length === 0 && (
          <p className="empty" id="empty" style={{ textAlign: 'center', marginTop: '24px' }}>
            {totalCount === 0
              ? 'Therapist profiles are currently being updated. Please check back shortly or contact our care team.'
              : 'No therapists match those filters right now. Try clearing a filter or broadening your search.'}
          </p>
        )}

        {hasMore && (
          <div style={{ textAlign: 'center', marginTop: '28px' }}>
            <button
              type="button"
              className="btn line"
              id="more"
              disabled={isLoadingMore}
              onClick={handleSeeMore}
            >
              {isLoadingMore ? 'Loading more...' : <>See more therapists &#9662;</>}
            </button>
          </div>
        )}
      </div>

      <V3TherapistProfileModal
        therapist={activeTherapist}
        onClose={() => setActiveTherapist(null)}
        restoreFocusTo={triggerBtnRef.current}
      />
    </section>
  );
}
