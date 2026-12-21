import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ScrollableTableWrapperProps {
  children: React.ReactNode;
  className?: string;
  scrollStep?: number;
}

/**
 * Reusable horizontal-scroll wrapper for data tables.
 * Displays unobtrusive left/right scroll buttons only when the table overflows
 * horizontally and disables/hides each button at the respective scroll boundary.
 */
export const ScrollableTableWrapper: React.FC<ScrollableTableWrapperProps> = ({
  children,
  className = '',
  scrollStep = 280,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });
    resizeObserver.observe(el);

    const mutationObserver = new MutationObserver(() => {
      updateScrollState();
    });
    mutationObserver.observe(el, { childList: true, subtree: true });

    window.addEventListener('resize', updateScrollState);
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState]);

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="relative group/table-scroll">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-scrollStep)}
          aria-label="Scroll table left"
          title="Scroll left"
          className="absolute left-1.5 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white/95 backdrop-blur border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:text-brand-600 hover:border-brand-300 hover:bg-white transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className={`overflow-x-auto ${className}`}
      >
        {children}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(scrollStep)}
          aria-label="Scroll table right"
          title="Scroll right"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white/95 backdrop-blur border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:text-brand-600 hover:border-brand-300 hover:bg-white transition-all"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
