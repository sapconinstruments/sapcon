import { useEffect, useRef } from 'react';

export function useScrollAnimation(trigger?: unknown) {
  useEffect(() => {
    const selector = '.fade-up, .fade-left, .fade-right';
    const observed = new WeakSet<Element>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );

    const register = (el: Element) => {
      if (observed.has(el)) return;
      observed.add(el);
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.classList.add('visible');
        return;
      }
      observer.observe(el);
    };

    document.querySelectorAll(selector).forEach(register);

    const mutationObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches(selector)) register(node);
          node.querySelectorAll(selector).forEach(register);
        });
      }
    });

    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, [trigger]);
}

export function useCounterAnimation(targetValue: number, isVisible: boolean) {
  const countRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isVisible || !countRef.current) return;

    const duration = 2000;
    const start = Date.now();
    const isDecimal = targetValue % 1 !== 0;

    const tick = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = eased * targetValue;

      if (countRef.current) {
        countRef.current.textContent = isDecimal
          ? current.toFixed(1)
          : Math.floor(current).toString();
      }

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else if (countRef.current) {
        countRef.current.textContent = isDecimal
          ? targetValue.toFixed(1)
          : targetValue.toString();
      }
    };

    requestAnimationFrame(tick);
  }, [isVisible, targetValue]);

  return countRef;
}
