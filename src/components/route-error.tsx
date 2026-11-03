'use client';

import { AlertTriangle, RotateCw } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { Button } from '@/components/ui/button';

/**
 * Body of the Next.js error boundaries. Shows no error details (they can contain PHI or
 * internals); the digest lets support match the server log line.
 */
export function RouteError({
  error,
  reset,
  homeHref = '/',
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
}) {
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" aria-hidden />
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This page hit an unexpected error. Anything you already saved is unaffected. Try again, or
        go back and continue from there.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>
      )}
      <div className="mt-6 flex gap-3">
        <Button onClick={reset}>
          <RotateCw aria-hidden /> Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href={homeHref}>Go to home</Link>
        </Button>
      </div>
    </div>
  );
}
