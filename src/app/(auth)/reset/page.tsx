'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { AuthCard } from '@/components/auth/auth-card';
import { NewPasswordForm } from '@/components/auth/new-password-form';
import { api, errorMessage } from '@/lib/api';

function Reset() {
  const token = useSearchParams().get('token');
  const router = useRouter();
  if (!token) return <AuthCard title="Missing link" description="Open the link from your reset email." />;
  return (
    <AuthCard title="Choose a new password" description="This signs you out on every device.">
      <NewPasswordForm
        submitLabel="Save password"
        onSubmit={async (password) => {
          try {
            await api('/auth/reset', { method: 'POST', body: { token, password }, noRefresh: true });
            toast.success('Password updated. Sign in with your new password.');
            router.replace('/login');
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </AuthCard>
  );
}

export default function ResetPage() {
  return (
    <React.Suspense>
      <Reset />
    </React.Suspense>
  );
}
