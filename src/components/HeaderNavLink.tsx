'use client';

import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';

/**
 * A header icon link to a page that needs an account. Signed-out visitors
 * still see it (it leads to sign-in), but it is not prefetched for them:
 * the prefetch is redirected to the sign-in host, which the browser blocks
 * and reports as a console error on every page.
 */
export default function HeaderNavLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  const { isSignedIn } = useAuth();

  return (
    <Link
      href={href}
      prefetch={isSignedIn ? undefined : false}
      title={label}
      aria-label={label}
      className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors duration-150"
    >
      {children}
    </Link>
  );
}
