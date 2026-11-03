'use client';

import { RouteError } from '@/components/route-error';

/** Keeps the navigation shell when a page in this area fails. */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteError error={error} reset={reset} homeHref="/staff/calendar" />;
}
