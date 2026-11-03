'use client';

import { RouteError } from '@/components/route-error';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main">
      <RouteError error={error} reset={reset} />
    </main>
  );
}
