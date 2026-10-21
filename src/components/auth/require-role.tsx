'use client';

import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { homeFor } from '@/lib/api';
import type { Role } from '@/lib/shared';
import { useAuth } from './auth-provider';

/** Client-side routing guard. The API enforces every rule again; this only picks the screen. */
export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!user && roles.includes(user.role);

  React.useEffect(() => {
    if (status === 'unauthenticated') router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (status === 'authenticated' && user && !roles.includes(user.role)) router.replace(homeFor(user.role));
  }, [status, user, roles, router, pathname]);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-8" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  return <>{children}</>;
}
