'use client';

import { useEffect } from 'react';

/**
 * Interactive filter, pagination, quick-pick concern chips, and modal behavior
 * for `/v3/therapists` (faithful migration of the standalone therapists.html script).
 */
export default function V3TherapistsInteractive() {
  useEffect(() => {
    const PAGE = 5;
    let shownMax = PAGE;

    const c = document.getElementById('f-concern') as HTMLSelectElement | null;
    const g = document.getElementById('f-gender') as HTMLSelectElement | null;
    const l = document.getElementById('f-lang') as HTMLSelectElement | null;
    const n = document.getElementById('f-name') as HTMLInputElement | null;
    const clearBtn = document.getElementById('f-clear');
    const count = document.getElementById('count');
    const empty = document.getElementById('empty');
    const more = document.getElementById('more');
    const filtersEl = document.getElementById('filters');
    const cards = Array.from(document.querySelectorAll<HTMLElement>('#list .tc'));

    if (!c || !g || !l || !n || !count || !empty || !more || !filtersEl || cards.length === 0) {
      return;
    }

    function run(reset: boolean) {
      if (reset) shownMax = PAGE;
      const cv = c!.value;
      const gv = g!.value;
      const lv = l!.value;
      const nv = n!.value.trim().toLowerCase();
      const filtered = !!(cv || gv || lv || nv);
      let match = 0;
      let vis = 0;

      cards.forEach((el) => {
        const concerns = (el.dataset.concerns || '').split('|');
        const langs = (el.dataset.languages || '').split('|');
        const ok =
          (!cv || concerns.indexOf(cv) > -1) &&
          (!gv || el.dataset.gender === gv) &&
          (!lv || langs.indexOf(lv) > -1) &&
          (!nv || (el.dataset.name || '').indexOf(nv) > -1);
        if (ok) match++;
        const show = ok && (filtered || match <= shownMax);
        el.hidden = !show;
        if (show) vis++;
      });

      count!.textContent = filtered
        ? `Showing ${match} of ${cards.length} therapists`
        : `Showing ${vis} of ${cards.length} therapists`;
      empty!.hidden = match !== 0;
      more!.hidden = filtered || match <= shownMax;
    }

    const onFilterChange = () => run(true);
    const onNameInput = () => run(true);
    const onClear = () => {
      c.value = '';
      g.value = '';
      l.value = '';
      n.value = '';
      if (wrap) Array.from(wrap.children).forEach((x) => x.classList.remove('on'));
      run(true);
    };
    const onMore = () => {
      shownMax = 9999;
      run(false);
    };

    c.addEventListener('change', onFilterChange);
    g.addEventListener('change', onFilterChange);
    l.addEventListener('change', onFilterChange);
    n.addEventListener('input', onNameInput);
    clearBtn?.addEventListener('click', onClear);
    more.addEventListener('click', onMore);

    // Quick pick concern chips
    let wrap = filtersEl.parentElement?.querySelector('.chipsrow') as HTMLDivElement | null;
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'chipsrow';
      wrap.setAttribute('aria-label', 'Quick pick');
      Array.from(c.options)
        .slice(1, 7)
        .forEach((o) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = o.textContent || '';
          b.className = 'qchip';
          b.addEventListener('click', () => {
            const on = b.classList.contains('on');
            Array.from(wrap!.children).forEach((x) => x.classList.remove('on'));
            c.value = on ? '' : o.value;
            if (!on) b.classList.add('on');
            run(true);
          });
          wrap!.appendChild(b);
        });
      filtersEl.parentNode?.insertBefore(wrap, filtersEl);
    }

    const syncChipsWithSelect = () => {
      const selectedLabel = c.options[c.selectedIndex]?.textContent || '';
      Array.from(wrap!.children).forEach((x) => {
        x.classList.toggle('on', x.textContent === selectedLabel && c.value !== '');
      });
    };
    c.addEventListener('change', syncChipsWithSelect);

    // Therapist profile modals
    const cardCleanups: Array<() => void> = [];
    cards.forEach((b) => {
      const onCardClick = () => {
        const modalId = b.dataset.open;
        if (!modalId) return;
        const d = document.getElementById(modalId) as HTMLDialogElement | null;
        if (d && typeof d.showModal === 'function') d.showModal();
        else if (d) d.setAttribute('open', '');
      };
      b.addEventListener('click', onCardClick);
      cardCleanups.push(() => b.removeEventListener('click', onCardClick));
    });

    const dialogs = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog.tmodal'));
    const dialogCleanups: Array<() => void> = [];
    dialogs.forEach((d) => {
      const onDialogClick = (e: MouseEvent) => {
        const target = e.target as HTMLElement | null;
        if (target === d || target?.hasAttribute('data-close')) {
          if (typeof d.close === 'function') d.close();
          else d.removeAttribute('open');
        }
      };
      d.addEventListener('click', onDialogClick);
      dialogCleanups.push(() => d.removeEventListener('click', onDialogClick));
    });

    run(true);

    return () => {
      c.removeEventListener('change', onFilterChange);
      g.removeEventListener('change', onFilterChange);
      l.removeEventListener('change', onFilterChange);
      n.removeEventListener('input', onNameInput);
      clearBtn?.removeEventListener('click', onClear);
      more.removeEventListener('click', onMore);
      c.removeEventListener('change', syncChipsWithSelect);
      cardCleanups.forEach((fn) => fn());
      dialogCleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
