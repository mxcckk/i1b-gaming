/* Scroll-reveal manager shared by all screens.
   Watches the DOM for new [data-reveal] nodes so async data, client-side
   navigation and large panels never stay hidden at opacity: 0. */

const REVEAL = '[data-reveal]';
const SAFETY_MS = 1600;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function revealAll(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(REVEAL).forEach((node) => node.classList.add('is-visible'));
}

function isInOrAboveViewport(node: HTMLElement): boolean {
  const rect = node.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  // True for nodes in the viewport and for nodes already scrolled past
  // (above it), so they never stay hidden when scrolling back up.
  return rect.top < height;
}

function applyStagger(node: HTMLElement): void {
  const parent = node.parentElement;
  if (!parent || !parent.hasAttribute('data-stagger')) return;
  const index = Array.prototype.indexOf.call(parent.children, node);
  if (index >= 0) node.style.setProperty('--d', `${(index % 4) * 90}ms`);
}

/* Returns a cleanup function that disconnects every observer and timer. */
export function initReveal(): () => void {
  if (typeof window === 'undefined') return () => {};

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    revealAll();
    return () => {};
  }

  let active = true;
  const tracked = new Set<HTMLElement>();
  const timers = new Map<HTMLElement, number>();

  function clearTimer(node: HTMLElement): void {
    const timer = timers.get(node);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.delete(node);
    }
  }

  function reveal(node: HTMLElement): void {
    if (!active) return;
    node.classList.add('is-visible');
    tracked.delete(node);
    observer.unobserve(node);
    clearTimer(node);
  }

  // Low threshold: even a sliver of a tall panel counts as visible.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) reveal(entry.target as HTMLElement);
      }
    },
    { threshold: 0.01, rootMargin: '0px' },
  );

  function register(node: HTMLElement): void {
    if (!active || tracked.has(node) || node.classList.contains('is-visible')) return;
    tracked.add(node);
    applyStagger(node);

    if (isInOrAboveViewport(node)) {
      reveal(node);
      return;
    }

    observer.observe(node);
    // Safety net: if layout shifts bring the node into view without an
    // IntersectionObserver callback, reveal it after a short delay.
    const timer = window.setTimeout(() => {
      timers.delete(node);
      if (active && tracked.has(node) && isInOrAboveViewport(node)) reveal(node);
    }, SAFETY_MS);
    timers.set(node, timer);
  }

  function scan(root: ParentNode): void {
    if (root instanceof HTMLElement && root.matches(REVEAL)) register(root);
    root.querySelectorAll<HTMLElement>(REVEAL).forEach(register);
  }

  // Start from a clean state and reveal everything already on screen.
  document.querySelectorAll<HTMLElement>(REVEAL).forEach((node) => {
    node.classList.remove('is-visible');
  });
  scan(document);

  // Catch nodes mounted later by React (route change, fetched data, lists).
  const mutationObserver = new MutationObserver((records) => {
    if (!active) return;
    for (const record of records) {
      record.addedNodes.forEach((added) => {
        if (added.nodeType === Node.ELEMENT_NODE) scan(added as HTMLElement);
      });
    }
    // Stop tracking nodes that left the document.
    for (const node of Array.from(tracked)) {
      if (!document.contains(node)) {
        tracked.delete(node);
        observer.unobserve(node);
        clearTimer(node);
      }
    }
  });
  mutationObserver.observe(document.documentElement, { childList: true, subtree: true });

  return () => {
    active = false;
    mutationObserver.disconnect();
    observer.disconnect();
    timers.forEach((timer) => window.clearTimeout(timer));
    timers.clear();
    tracked.clear();
  };
}
