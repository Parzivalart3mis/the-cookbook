'use client';

import { useRef, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

/**
 * The <html> class is the single source of truth for theme (an inline script
 * in the layout sets it before paint). Reading it via useSyncExternalStore
 * keeps this component in sync without mirroring the value into state.
 */
function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  return () => observer.disconnect();
}

const getIsDark = () => document.documentElement.classList.contains('dark');

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribeToTheme, getIsDark, () => false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function toggle() {
    const next = !isDark;
    const root = document.documentElement;

    // Mutating the class fires the observer above, which re-renders us.
    const apply = () => {
      root.classList.toggle('dark', next);
      try {
        localStorage.setItem('theme', next ? 'dark' : 'light');
      } catch {
        // Storage can be blocked (private mode); the theme still switches.
      }
    };

    const button = buttonRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!button || reducedMotion || typeof document.startViewTransition !== 'function') {
      apply();
      return;
    }

    // The new theme is revealed through a circle that grows from the button
    // until it reaches the farthest corner of the window (see globals.css).
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    root.style.setProperty('--theme-x', `${x}px`);
    root.style.setProperty('--theme-y', `${y}px`);
    root.style.setProperty('--theme-r', `${Math.ceil(radius)}px`);
    root.classList.add('theme-reveal');

    const done = () => root.classList.remove('theme-reveal');
    try {
      document.startViewTransition(apply).finished.then(done, done);
    } catch {
      done();
      apply();
    }
  }

  return (
    <button
      ref={buttonRef}
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex items-center justify-center w-9 h-9 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {isDark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
