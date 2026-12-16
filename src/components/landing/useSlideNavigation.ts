import { useEffect, useRef, useState, useCallback } from 'react';

interface UseSlideNavigationOptions {
  slideCount: number;
  disabled?: boolean;
}

export function useSlideNavigation({ slideCount, disabled = false }: UseSlideNavigationOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [visitedSlides, setVisitedSlides] = useState<Set<number>>(() => new Set([0]));

  const registerSlide = useCallback(
    (index: number) => (el: HTMLElement | null) => {
      slideRefs.current[index] = el;
    },
    []
  );

  const scrollToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(slideCount - 1, index));
      const target = slideRefs.current[clamped];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [slideCount]
  );

  // Observe visible slides inside the scroll container
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const visibleHeights = new Map<number, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.slideIndex);
          if (Number.isNaN(idx)) continue;

          if (entry.isIntersecting) {
            visibleHeights.set(idx, entry.intersectionRect.height);
            setVisitedSlides((prev) => {
              if (prev.has(idx)) return prev;
              const next = new Set(prev);
              next.add(idx);
              return next;
            });
          } else {
            visibleHeights.set(idx, 0);
          }
        }

        let bestIndex = -1;
        let bestVisibleHeight = 0;
        for (const [idx, height] of visibleHeights.entries()) {
          if (height > bestVisibleHeight) {
            bestVisibleHeight = height;
            bestIndex = idx;
          }
        }

        if (bestIndex !== -1 && bestVisibleHeight > 0) {
          setActiveSlide(bestIndex);
        }
      },
      {
        root,
        threshold: [0, 0.05, 0.15, 0.35, 0.6, 0.85],
      }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [slideCount]);

  // Keyboard navigation (ArrowUp/Down, PageUp/Down) when not typing, in modal, or scrolling inside tall slides
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      if (!window.matchMedia('(min-width: 1024px)').matches) {
        return;
      }

      const container = containerRef.current;
      const currentSlideEl = slideRefs.current[activeSlide];
      if (container && currentSlideEl && currentSlideEl.scrollHeight > container.clientHeight + 24) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        if (activeSlide < slideCount - 1) {
          e.preventDefault();
          scrollToSlide(activeSlide + 1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (activeSlide > 0) {
          e.preventDefault();
          scrollToSlide(activeSlide - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSlide, slideCount, disabled, scrollToSlide]);

  return {
    containerRef,
    activeSlide,
    visitedSlides,
    registerSlide,
    scrollToSlide,
  };
}
