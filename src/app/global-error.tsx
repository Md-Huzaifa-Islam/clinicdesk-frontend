'use client';

import './globals.css';

/**
 * Last-resort boundary: replaces the root layout when it fails, so it renders its own <html>
 * and cannot rely on providers (theme, auth, query client).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <main
          id="main"
          className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center"
        >
          <h1 className="text-xl font-semibold">ClinicDesk is having trouble</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Something went wrong while loading the app. Anything you already saved is unaffected.
            Please try again in a moment.
          </p>
          {error.digest && (
            <p className="mt-3 font-mono text-xs text-muted-foreground">
              Reference: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
