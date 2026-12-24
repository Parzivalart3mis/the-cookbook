'use client';

import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Shared with the toolbar, which makes room for the field in step with it. */
export const UNROLL_TIMING = 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * A search icon that unrolls into the search field.
 *
 * Collapsed it is a square icon button; opening it widens the same box into
 * an input (full row on phones, a fixed width from `sm` up). It sits absolutely
 * at the start of its positioned parent, so the parent decides how the rest of
 * the row gives way.
 */
export default function SearchUnroll({
  value,
  onChange,
  open,
  onOpenChange,
}: {
  value: string;
  onChange: (value: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const iconRef = useRef<HTMLButtonElement>(null);
  const hasValue = value.length > 0;

  function openAndFocus() {
    onOpenChange(true);
    inputRef.current?.focus({ preventScroll: true });
  }

  function close() {
    onChange('');
    onOpenChange(false);
    // Hand focus back to the icon so keyboard users stay where they were.
    iconRef.current?.focus({ preventScroll: true });
  }

  // "/" jumps to search from anywhere on the page, as on most recipe sites.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      onOpenChange(true);
      inputRef.current?.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onOpenChange]);

  return (
    <div
      role="search"
      // Leaving an empty field rolls it back up; a field with text stays open.
      onBlur={e => {
        if (!hasValue && !e.currentTarget.contains(e.relatedTarget)) onOpenChange(false);
      }}
      className={cn(
        'absolute left-0 top-0 z-20 flex h-9 items-center overflow-hidden rounded-lg border bg-surface-card transition-[width,border-color,box-shadow]',
        UNROLL_TIMING,
        open
          ? 'w-full border-accent/50 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 sm:w-80'
          : 'w-9 border-border hover:border-accent/30',
      )}
    >
      <button
        ref={iconRef}
        type="button"
        // Keep focus in the field when the icon is pressed while open.
        onMouseDown={e => { if (open) e.preventDefault(); }}
        onClick={openAndFocus}
        tabIndex={open ? -1 : 0}
        aria-label="Search recipes"
        aria-expanded={open}
        aria-keyshortcuts="/"
        title={open ? undefined : 'Search ( / )'}
        className={cn(
          'flex h-full w-[34px] shrink-0 items-center justify-center transition-colors duration-150 focus-visible:-outline-offset-2',
          open ? 'cursor-text text-ink-faint' : 'text-ink-muted hover:text-ink',
        )}
      >
        <Search size={15} aria-hidden="true" />
      </button>

      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        placeholder="Search recipes…"
        aria-label="Search recipes"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => onOpenChange(true)}
        onKeyDown={e => { if (e.key === 'Escape') close(); }}
        tabIndex={open ? 0 : -1}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent pr-1 text-sm text-ink placeholder:text-ink-faint focus:outline-none transition-opacity duration-200',
          open ? 'opacity-100 delay-100' : 'pointer-events-none opacity-0',
        )}
      />

      <button
        type="button"
        onMouseDown={e => e.preventDefault()}
        onClick={() => (hasValue ? onChange('') : close())}
        tabIndex={open ? 0 : -1}
        aria-label={hasValue ? 'Clear search' : 'Close search'}
        className={cn(
          'flex h-full w-8 shrink-0 items-center justify-center text-ink-faint transition-[opacity,color] duration-150 hover:text-ink focus-visible:-outline-offset-2',
          open ? 'opacity-100 delay-150' : 'pointer-events-none opacity-0',
        )}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
